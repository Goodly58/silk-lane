import { describe, expect, it } from 'vitest';
import { aimFor, zones } from '@/features/quote/model';
import { WATCH } from '@/features/find/reasons';
import { chargeHours, hoursText, roundHours } from '@/lib/charge';
import { cars } from '@/lib/data';
import { warnings } from '@/lib/engine';
import { judge, type Yardstick } from '@/lib/market';
import { nameFit } from '@/lib/search';

describe('sentences', () => {
  it('every warning has words that fit after "Watch out for"', () => {
    const kinds = new Map(cars.flatMap((c) => warnings(c).map((w) => [w.k, c] as const)));
    for (const [k, c] of kinds) expect(WATCH[k]?.(c), k).toMatch(/^[a-zA-Z]/);
  });
  it('a full charge takes the same time wherever it is written', () => {
    expect(hoursText(chargeHours(96.3, 7.4))).toEqual(['14', 'hours']);
    for (const h of [0.4, 1.2, 3.26, 9.8, 13.7]) expect(hoursText(roundHours(h))[0]).toBe(hoursText(h)[0]);
  });
});

describe('the price scale', () => {
  const list = 255000, alone: Yardstick = { nearlyNew: null, ads: 0, basis: null, list, good: null, scarce: false }, ads: Yardstick = { nearlyNew: 200000, ads: 5, basis: 't', list, good: 227500, scarce: false };
  it.each([['without second-hand prices', alone], ['with them', ads]])('%s, the colour under a quote is the colour of the verdict', (_, k) => {
    const parts = zones(k, false, 150000, 300000), cls = { great: 'good', good: 'good', fair: 'warn', odd: 'odd', high: 'bad' };
    for (let p = 150000; p <= 300000; p += 500) {
      const at = parts.find((z) => p >= z.from && p <= z.to)!, v = judge(p, k);
      // right on a border both colours are fine
      if (parts.some((z) => Math.abs(z.to - p) <= 1000)) continue;
      expect(cls[v.tone], `${p}: ${v.title}`).toBe(at.cls);
    }
    expect(judge(aimFor(k).price, k).tone).toMatch(/good|great/);
  });
});

describe('searching', () => {
  it('knows the Arabic word for "the"', () => {
    expect(nameFit('Jetour T2', 'Jetour', 'الجيتور')).toBeGreaterThan(0);
    expect(nameFit('BYD Seal', 'BYD', 'الجيتور')).toBe(0);
  });
});
