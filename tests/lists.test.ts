import { describe, expect, it } from 'vitest';
import { EMPTY, readAsk, writeAsk, type Ask } from '@/features/cars/ask';
import { SORTS } from '@/features/cars/columns';
import { chapters, loosen, named, pick, rowOf, sorter } from '@/features/cars/pick';
import { bestOf } from '@/features/compare/rows';
import { carById, cars, defaultScores, settings } from '@/lib/data';
import { warnings } from '@/lib/engine';
import { costInputs } from '@/stores';

const costs = costInputs(settings.costs, {});
const rows = cars.map((c) => rowOf(c, defaultScores[c.id], undefined, costs));
const ask = (x: Partial<Ask>): Ask => ({ ...EMPTY, ...x });
const ids = (x: Partial<Ask>) => pick(rows, ask(x), []).fits.map((f) => f.row.id);

describe('the address bar', () => {
  it('gives back what was asked', () => {
    const tries: Partial<Ask>[] = [{}, { bodies: ['SUV', 'Off-roader'], max: 150000, seats: [6, 7, 8] }, { fuel: 'electric', range: 400, phone: true, stars: true }, { q: 'ti 7', saved: true, sort: 'price' }, { brands: ['byd', 'mg'], warranty: true, awd: true, fast: true, now: true, view: 'table', cols: ['price', 'boot'] }];
    for (const t of tries) expect(readAsk(writeAsk(ask(t)))).toEqual(ask(t));
  });
  it('ignores nonsense', () => expect(readAsk('?max=lots&seats=99,x&body=ufo&fuel=water&sort=luck&cols=zzz&range=-4')).toEqual(EMPTY));
  it('still understands old links', () => {
    expect(readAsk('?view=rank&body=suv').bodies).toEqual(['SUV', 'Off-roader']);
    expect(readAsk('?power=bev&budget=200000&sort=cheap')).toMatchObject({ fuel: 'electric', max: 200000, sort: 'price' });
  });
});

describe('finding a car by name', () => {
  it.each(['ti7', 'Ti 7', 'byd ti', 'BYD Ti 7'])('"%s" finds the BYD Ti 7 first', (q) => expect(ids({ q })[0]).toBe('byd-ti7'));
  it('"tank" gives Tanks, not every car of the group that makes them', () => { const found = ids({ q: 'tank' }); expect(found.length).toBeGreaterThan(3); expect(found.every((id) => id.startsWith('tank-'))).toBe(true); });
  it('says no to a car we do not have', () => { expect(ids({ q: 'toyota' })).toEqual([]); expect(named(carById['byd-seal'], 'corolla')).toBe(0); });
});

describe('filters', () => {
  it('only list trims that fit', () => {
    for (const f of pick(rows, ask({ max: 100000 }), []).fits) expect((f.row.car.trims ?? [f.row.car]).some((t) => t.priceFrom != null && t.priceFrom <= 100000), f.row.id).toBe(true);
    for (const f of pick(rows, ask({ seats: [7] }), []).fits) expect((f.row.car.trims ?? [f.row.car]).some((t) => t.seats.includes(7)), f.row.id).toBe(true);
    for (const f of pick(rows, ask({ fuel: 'electric' }), []).fits) expect((f.row.car.trims ?? [f.row.car]).some((t) => t.pt === 'BEV'), f.row.id).toBe(true);
  });
  it('never put a car in both lists, and count every car once', () => {
    for (const a of [ask({}), ask({ max: 120000, seats: [7] }), ask({ range: 400 }), ask({ phone: true, awd: true })]) {
      const p = pick(rows, a, []), all = [...p.fits, ...p.maybe].map((f) => f.row.id);
      expect(new Set(all).size).toBe(all.length);
      expect(chapters(p, a, settings.checked).reduce((n, c) => n + c.fits.length, 0)).toBe(p.fits.length + (a.maybe ? p.maybe.length : 0));
    }
    expect(ids({}).length).toBe(cars.length);
  });
  it('offer a way out that really helps', () => {
    const a = ask({ max: 60000, seats: [7], fuel: 'electric' }), now = pick(rows, a, []).fits.length, out = loosen(rows, a, []);
    expect(out.length).toBeGreaterThan(0);
    for (const w of out) expect(w.n).toBeGreaterThanOrEqual(now);
  });
  it('show saved cars only when asked', () => expect(pick(rows, ask({ saved: true }), ['byd-seal']).fits.map((f) => f.row.id)).toEqual(['byd-seal']));
});

describe('sorting', () => {
  it.each(Object.keys(SORTS))('by %s puts the best first and the unknown last', (k) => {
    const s = SORTS[k], list = [...rows].sort(sorter(s));
    const v = list.map((r) => s.col.value(r)), known = v.filter((x) => x != null) as (number | string)[];
    expect(v.slice(0, known.length).every((x) => x != null)).toBe(true);
    if (typeof known[0] === 'number') for (let i = 1; i < known.length; i++) expect(s.up ? Number(known[i]) >= Number(known[i - 1]) : Number(known[i]) <= Number(known[i - 1]), list[i].id).toBe(true);
  });
});

describe('trims', () => {
  it('do not borrow a figure that belongs to another trim', () => {
    const luxury = carById['jetour-dashing'].trims!.find((t) => /Luxury/.test(t.trimName))!;
    expect(luxury.l100).toBeNull();
    expect(luxury.acc).toBe(8.5);
  });
  it('have names of their own', () => { for (const c of cars) if (c.trims) expect(new Set(c.trims.map((t) => t.trimName)).size, c.id).toBe(c.trims.length); });
  it('of cars with five seats never get a boot size for three rows', () => { for (const c of cars) for (const t of c.trims ?? [c]) if ((t.seatsMax ?? 0) < 6) expect(t.bootThird, c.id).toBeNull(); });
});

describe('comparing', () => {
  it('marks the best, but not when all are the same or only one is known', () => {
    expect(bestOf([{ v: 'a', n: 1 }, { v: 'b', n: 3 }, { v: 'c', n: 3 }], 'high')).toEqual([false, true, true]);
    expect(bestOf([{ v: 'a', n: 2 }, { v: 'b', n: 2 }], 'low')).toEqual([false, false]);
    expect(bestOf([{ v: 'a', n: 2 }, { v: 'b', known: false }], 'low')).toEqual([false, false]);
  });
  it('warns that an import has no warranty from the maker', () => expect(warnings(carById['hongqi-eh7']).map((w) => w.text)).toContain('No warranty from the maker here'));
});
