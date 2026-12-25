import { describe, expect, it } from 'vitest';
import { EMPTY } from '@/features/cars/ask';
import { SORTS } from '@/features/cars/columns';
import { pick, rowOf } from '@/features/cars/pick';
import { reasons } from '@/features/car/rival-words';
import { ownership } from '@/lib/cost';
import { brandById, carById, cars, defaultEvaluation, defaultScores, defaultWeights, news, settings } from '@/lib/data';
import { CRITERIA, DEFAULT_ANSWERS, evaluate, weightsFor } from '@/lib/engine';
import { round10 } from '@/lib/format';
import { rivals } from '@/lib/rivals';
import { costInputs } from '@/stores';

const costs = costInputs(settings.costs, {});
const rows = cars.map((c) => rowOf(c, defaultScores[c.id], undefined, costs));

describe('prices', () => {
  it('a car starts at the price of its cheapest trim', () => {
    for (const c of cars) {
      const p = (c.trims ?? []).map((t) => t.priceFrom).filter((x): x is number => x != null);
      if (p.length) { expect(c.priceFrom, c.id).toBe(Math.min(...p)); expect(c.priceTo ?? c.priceFrom, c.id).toBe(Math.max(...p)); }
    }
  });
  it('a budget is a budget', () => {
    for (const budget of [80000, 100000, 120000, 350000]) {
      const q = { ...DEFAULT_ANSWERS, budget }, ev = evaluate(cars, q, weightsFor(q));
      for (const r of ev.fits) if (r.car.priceFrom != null) expect(r.car.priceFrom, r.car.id).toBeLessThanOrEqual(budget);
    }
  });
});

describe('a row in the list of cars', () => {
  it.each(Object.keys(SORTS))('sorted by %s, shows figures of one trim only', (sort) => {
    for (const { row } of pick(rows, { ...EMPTY, sort }, []).fits) {
      const c = row.car, o = ownership(c, costs);
      if (c.base) expect(c.base.trims).toContain(c);
      expect(row.month, row.id).toBe(o ? round10(o.perMonth) : null);
    }
  });
  it('sorted by speed, shows the fastest trim with its own price', () => {
    const f = pick(rows, { ...EMPTY, sort: 'fastest' }, []).fits.find((x) => x.row.id === 'xiaomi-su7')!.row.car, t = carById['xiaomi-su7'].trims!.filter((x) => x.priceFrom != null && x.acc != null);
    expect(f.acc).toBe(Math.min(...t.map((x) => x.acc!)));
    expect(f.priceFrom).toBe(t.find((x) => x.acc === f.acc)!.priceFrom);
  });
});

describe('what somebody picks', () => {
  it.each(CRITERIA.map((c) => c.k))('%s, picked alone, counts most', (k) => {
    for (const x of [{}, { keep: 'long' as const }, { offroad: 'dunes' as const }, { home: 'no' as const, trips: 'often' as const }]) {
      const w = weightsFor({ ...DEFAULT_ANSWERS, ...x, prio: [k] });
      for (const c of CRITERIA) if (c.k !== k) expect(w[k], c.k).toBeGreaterThan(w[c.k]);
    }
  });
});

describe('words we can stand behind', () => {
  it('never send a low or two-wheel-drive car into the desert', () => {
    for (const c of cars) {
      const near = rivals(c, cars, defaultEvaluation, DEFAULT_ANSWERS, defaultWeights);
      reasons(defaultScores[c.id], near).forEach((r, i) => { if (/desert/.test(r.head)) { expect(near[i].car.awd, near[i].car.id).toBe(true); expect(near[i].car.ground, near[i].car.id).toBeGreaterThanOrEqual(200); } });
    }
  });
  it('gives every rival its own reason', () => {
    const twice: string[] = [];
    for (const c of cars) { const heads = reasons(defaultScores[c.id], rivals(c, cars, defaultEvaluation, DEFAULT_ANSWERS, defaultWeights)).map((r) => r.head); if (new Set(heads).size < heads.length) twice.push(`${c.id}: ${heads.join(' / ')}`); }
    expect(twice).toEqual([]);
  });
  it('percentages in the news match the prices next to them', () => {
    for (const n of news.items as { title: string; text?: string }[]) {
      const pct = n.title.match(/(\d+)% cheaper/), p = [...(n.text ?? '').matchAll(/AED ([\d.,]+\d)/g)].map((m) => Number(m[1].replace(/,/g, '')));
      if (pct && p.length === 2) expect(Math.round((1 - Math.min(...p) / Math.max(...p)) * 100)).toBe(Number(pct[1]));
    }
  });
  it('the boot with every seat in use is smaller than with the back row folded', () => { for (const c of cars) for (const t of c.trims ?? [c]) if (t.boot && t.bootThird) expect(t.boot, `${c.id} ${t.trimName}`).toBeGreaterThan(t.bootThird); });
  it('offers that end have a day we can check', () => { for (const b of Object.values(brandById)) if (/^Until (31|the end of) December 2026/.test(b.uae.offers ?? '')) expect(b.uae.offers_until, b.id).toBe('2026-12-31'); });
});
