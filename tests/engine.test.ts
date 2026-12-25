import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CRITERIA, DEFAULT_ANSWERS, evaluate, prepare, scoreOf, weightsFor } from '../src/lib/engine';
import { ownership } from '../src/lib/cost';
import { yardstick, type Market } from '../src/lib/market';
import type { Answers, RawBrand, RawCar, Weights } from '../src/lib/types';

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const golden = json('tests/golden.json') as { q: Record<string, unknown>; fits: [string, string, number][]; out: number; all: [string, string, number | null, number, number | null, [number, number, number, boolean] | null][] }[];
const snapshot = json('tests/golden-data.json') as { cars: RawCar[]; brands: Record<string, RawBrand>; market: Market };
// in the old data an empty VAT answer on a trim meant "unclear"; now it means "the same as the car"
const cars = snapshot.cars.map((c) => prepare({ ...c, variants: c.variants?.map((t) => ({ ...t, vat_incl: t.vat_incl === null ? 'unclear' as const : t.vat_incl })) }, snapshot.brands[c.brand]));

// The old site gave a picked point less weight than some points nobody picked. That is fixed now, so the old rule lives here only.
function oldWeights(q: Answers): Weights {
  const w = weightsFor({ ...q, prio: [], keep: 'mid', home: 'yes', trips: 'some', seats: [], offroad: 'none' });
  for (const c of CRITERIA) w[c.k] = c.w;
  if (q.keep === 'short') { w.resale *= 1.5; w.warranty *= 0.8; w.reliability *= 0.85; }
  if (q.keep === 'long') { w.reliability *= 1.4; w.warranty *= 1.3; w.brand *= 1.25; w.resale *= 0.7; }
  if (q.home === 'no') w.range *= 1.5;
  if (q.trips === 'often') w.range *= 1.4; else if (q.trips === 'rare') w.range *= 0.85;
  if (q.seats.some((s) => s >= 6)) w.space *= 1.3;
  if (q.offroad === 'light') w.offroad = 6;
  if (q.offroad === 'dunes') w.offroad = 14;
  for (const p of q.prio) w[p] = (w[p] || 2) * 1.7 + 3;
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  for (const c of CRITERIA) w[c.k] = Math.round((w[c.k] / total) * 1000) / 10;
  return w;
}
// The first version of the site scored these cars. The rewrite has to give exactly the same answers for the same data.
describe('scores match the original site', () => {
  golden.forEach((g, i) => {
    const q = { ...DEFAULT_ANSWERS, ...g.q, bodies: (g.q.bodies as string[]).map((b) => (b === 'Hatch/Wagon' ? 'Hatch or wagon' : b)) } as Answers;
    const w = oldWeights(q);
    const ev = evaluate(cars, q, w);
    it(`set of answers ${i + 1}: the same cars fit`, () => {
      // the old site let a car cost 3% more than the budget; now a budget is a budget
      const low = (id: string) => Math.min(...(cars.find((c) => c.id === id)!.trims ?? [cars.find((c) => c.id === id)!]).map((t) => t.priceFrom ?? Infinity));
      const kept = g.fits.map((f) => f[0]).filter((id) => q.nolimit || low(id) === Infinity || low(id) <= q.budget);
      expect(new Set(ev.fits.map((r) => r.car.base?.id ?? r.car.id))).toEqual(new Set(kept));
      expect(ev.out.length).toBe(g.out + g.fits.length - kept.length);
    });
    it(`set of answers ${i + 1}: the same trim, price, score, cost and price check`, () => {
      const byId = new Map(cars.map((c) => [c.id, c]));
      for (const [id, trim, price, total, cost, market] of g.all) {
        const r = scoreOf(byId.get(id)!, ev, q, w);
        expect([id, r.car.trimName, r.car.priceFrom]).toEqual([id, trim, price]);
        // private imports no longer get credit for the official dealer
        if (r.car.status !== 'grey') expect(r.total, id).toBeCloseTo(total, 3);
        const t = ownership(r.car, { years: 5, km: 20000, home: 80, homeTariff: 0.38, publicTariff: 1.26, petrol: 3.16, diesel: 3.16, insPct: 4.25 }); // the old site counted diesel at the petrol price
        // the old site used a petrol car's fuel use for hybrids with no published figure; that is fixed now
        if (!(r.car.pt === 'HEV' && !r.car.l100)) expect(t ? Math.round(t.total) : null, id).toBe(cost);
        const k = yardstick(snapshot.market, r.car);
        expect(k?.basis ? [k.nearlyNew, k.list, k.good, k.scarce] : null, id).toEqual(market);
      }
    });
  });
});

describe('the small browser copy of the data', () => {
  const current = readdirSync('data/cars').map((f) => json(`data/cars/${f}`) as RawCar);
  const brands = Object.fromEntries(readdirSync('data/brands').map((f) => json(`data/brands/${f}`) as RawBrand).map((b) => [b.id, b]));
  it('gives the same scores as the full data', async () => {
    const { slimBrand, slimCar } = await import('../src/lib/slim');
    const run = (list: RawCar[], b: Record<string, RawBrand>) => {
      const cs = list.map((c) => prepare(c, b[c.brand]));
      const w = weightsFor(DEFAULT_ANSWERS), ev = evaluate(cs, DEFAULT_ANSWERS, w);
      return cs.map((c) => { const r = scoreOf(c, ev, DEFAULT_ANSWERS, w); return [c.id, r.car.trimName, r.total.toFixed(6)]; });
    };
    const slim = current.map((c) => JSON.parse(JSON.stringify(slimCar(c))));
    expect(run(slim, Object.fromEntries(Object.values(brands).map((b) => [b.id, slimBrand(b)])))).toEqual(run(current, brands));
    expect(JSON.stringify(slim).length).toBeLessThan(420_000);
  });
});
