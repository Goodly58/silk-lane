/** What sits just outside the answers: cars that missed by one thing, answers worth loosening, and other budgets. */
import { evaluate, misfits, POWER_LABEL, powerWord, scoreOf, type Evaluation } from '@/lib/engine';
import { aed, num } from '@/lib/format';
import type { Answers, Body, Car, Scored, Weights } from '@/lib/types';

export interface Fix { label: string; patch: Partial<Answers> }
export interface Miss { car: Car; total: number; reason: string; fix: Fix }

export const A_BODY: Record<Body, string> = { SUV: 'an SUV', 'Off-roader': 'an off-roader', Sedan: 'a sedan', MPV: 'a people carrier', Pickup: 'a pickup', 'Hatch or wagon': 'a hatch or wagon' };
export const MANY_BODY: Record<Body, string> = { SUV: 'SUVs', 'Off-roader': 'off-roaders', Sedan: 'sedans', MPV: 'people carriers', Pickup: 'pickups', 'Hatch or wagon': 'hatches and wagons' };
const FUEL = new Set(['Petrol or plain hybrid', 'Not fully electric', 'Not a plug-in hybrid', 'Not a petrol car']);
const roundUp = (n: number, to: number) => Math.ceil(n / to) * to;

function explain(m: Car, why: string, q: Answers): { reason: string; fix: Fix } | null {
  if (FUEL.has(why)) return { reason: m.pt === 'BEV' ? 'It is fully electric' : m.pt === 'ICE' ? `It runs on ${powerWord(m).toLowerCase()} only` : `It is a ${POWER_LABEL[m.pt].toLowerCase()}`, fix: { label: 'Allow any fuel', patch: { power: 'any', ice: true } } };
  if (why === 'Over budget') {
    if (m.priceFrom == null) return null;
    const next = roundUp(m.priceFrom, 1000);
    return { reason: `${aed(m.priceFrom - q.budget)} over your budget`, fix: { label: `Raise my budget to ${aed(next)}`, patch: { budget: next } } };
  }
  if (/seat/i.test(why)) {
    if (!m.seats.length) return { reason: 'The number of seats is not published', fix: { label: 'Allow any number of seats', patch: { seats: [] } } };
    const n = m.seats[0];
    return { reason: why.startsWith('Not') ? why.replace(/^Not (.*) seats$/, 'No trim with $1 seats') : why, fix: { label: `Also allow ${n} seats`, patch: { seats: [...q.seats, n].sort((a, b) => a - b) } } };
  }
  if (why === 'Different body type') return { reason: q.bodies.length === 1 ? `It is ${A_BODY[m.body]}, not ${A_BODY[q.bodies[0]]}` : `It is ${A_BODY[m.body]}`, fix: { label: `Also allow ${MANY_BODY[m.body]}`, patch: { bodies: [...q.bodies, m.body] } } };
  if (why === 'Not in showrooms yet') return { reason: m.status === 'pre' ? 'Pre-order only, not in showrooms yet' : 'Announced, not in showrooms yet', fix: { label: 'Include cars that are not here yet', patch: { onSale: false } } };
  if (why.startsWith('CarPlay')) return { reason: 'CarPlay or Android Auto is not confirmed', fix: { label: 'Do without CarPlay', patch: { mustCarplay: false } } };
  if (why.startsWith('No 5-star')) { const st = num(m.ncap.stars); return { reason: st ? `${st} stars in the crash test, not 5` : 'No crash test result found', fix: { label: 'Do without the 5 stars', patch: { mustNcap: false } } }; }
  if (why.startsWith('Warranty')) { const y = num(m.brand.uae?.warranty_vehicle?.years); return { reason: y ? `The warranty is ${y} years, not 5` : 'The warranty is not published', fix: { label: 'Accept a shorter warranty', patch: { mustWarranty: false } } }; }
  if (why === 'No four-wheel drive') return { reason: 'No four-wheel drive', fix: { label: 'Do without four-wheel drive', patch: { offroad: 'light' } } };
  return null;
}
/** Fuel can fail two checks at once, but for a buyer it is one reason. */
const reasonsOf = (m: Car, q: Answers) => { const r = misfits(m, q); return [...r.filter((x) => !FUEL.has(x)), ...r.filter((x) => FUEL.has(x)).slice(0, 1)]; };

/** Good cars that fell out for one reason only, best first. */
export function nearMisses(ev: Evaluation, q: Answers, w: Weights, n = 4): Miss[] {
  const list: (Miss & { rank: number; why: string })[] = [];
  for (const { car } of ev.out) {
    const one = (car.trims || [car]).map((m) => ({ m, r: reasonsOf(m, q) })).filter((x) => x.r.length === 1 && (x.m.priceFrom != null || x.r[0] === 'Not in showrooms yet'));
    if (!one.length) continue;
    // the cheapest version is the one that came closest
    one.sort((a, b) => (a.m.priceFrom ?? 9e9) - (b.m.priceFrom ?? 9e9));
    const { m, r } = one[0], over = r[0] === 'Over budget' ? (m.priceFrom! - q.budget) / q.budget : 0;
    if (over > 0.25) continue;
    const e = explain(m, r[0], q);
    if (!e) continue;
    const total = scoreOf(m, ev, q, w).total;
    list.push({ car: m, total, ...e, why: r[0], rank: total - over * 30 });
  }
  list.sort((a, b) => b.rank - a.rank);
  const seen = new Map<string, number>(), out: Miss[] = [];
  for (const x of list) {
    const k = seen.get(x.why) ?? 0;
    if (k >= 2) continue;
    seen.set(x.why, k + 1);
    out.push(x);
    if (out.length === n) break;
  }
  return out;
}

export interface Loosen extends Fix { count: number }
const countFits = (cars: Car[], q: Answers, w: Weights) => evaluate(cars, q, w).fits.length;
/** Which single answer lets the most cars back in. If no single one helps, it tries two together. */
export function loosen(cars: Car[], q: Answers, w: Weights, n = 3): Loosen[] {
  const now = countFits(cars, q, w), tries: Fix[] = [];
  if (!q.nolimit) {
    const free = evaluate(cars, { ...q, nolimit: true }, w).fits, prices = free.map((r) => r.car.base?.trims ?? [r.car]).flat().filter((m) => !reasonsOf(m, { ...q, nolimit: true }).length && m.priceFrom != null && m.priceFrom > q.budget).map((m) => m.priceFrom!).sort((a, b) => a - b);
    // enough for at least three more cars, when they are not far away
    const near = prices.filter((p) => p <= prices[0] * 1.15), to = near[Math.min(2, near.length - 1)];
    if (to) { const b = roundUp(to, 5000); tries.push({ label: `Raise the budget to ${aed(b)}`, patch: { budget: b } }); }
  }
  if (q.seats.length) tries.push({ label: 'Allow any number of seats', patch: { seats: [] } });
  if (q.bodies.length) tries.push({ label: 'Allow any shape', patch: { bodies: [] } });
  if (q.power !== 'any' || !q.ice) tries.push({ label: 'Allow any fuel', patch: { power: 'any', ice: true } });
  if (q.offroad === 'dunes') tries.push({ label: 'Do without four-wheel drive', patch: { offroad: 'light' } });
  if (q.mustNcap) tries.push({ label: 'Do without the 5 stars', patch: { mustNcap: false } });
  if (q.mustCarplay) tries.push({ label: 'Do without CarPlay', patch: { mustCarplay: false } });
  if (q.mustWarranty) tries.push({ label: 'Accept a shorter warranty', patch: { mustWarranty: false } });
  if (q.onSale) tries.push({ label: 'Include cars that are not here yet', patch: { onSale: false } });
  const test = (l: Fix[]) => l.map((f) => ({ ...f, count: countFits(cars, { ...q, ...f.patch }, w) })).filter((f) => f.count > now).sort((a, b) => b.count - a.count);
  const one = test(tries);
  if (one.length) return one.slice(0, n);
  const pairs = tries.flatMap((a, i) => tries.slice(i + 1).map((b) => ({ label: `${a.label} and ${b.label.charAt(0).toLowerCase()}${b.label.slice(1)}`, patch: { ...a.patch, ...b.patch } })));
  return test(pairs).slice(0, n);
}

export interface OtherBudget {
  way: 'less' | 'more' | 'limit';
  /** the limit this is about */
  budget: number;
  best: Scored | null;
  /** AED 20,000 did not change the winner, so this shows the first limit that does. null when no limit does */
  further?: boolean;
}
const winner = (cars: Car[], q: Answers, w: Weights) => evaluate(cars, q, w).fits[0] ?? null;
const idOf = (r: Scored | null) => r && (r.car.base?.id ?? r.car.id);
/** Who would win with AED 20,000 less and AED 20,000 more. Without a limit: who wins under two common ones. */
export function otherBudgets(cars: Car[], q: Answers, w: Weights, step = 20000): OtherBudget[] {
  const at = (budget: number) => winner(cars, { ...q, nolimit: false, budget }, w);
  if (q.nolimit) return [100000, 200000].map((budget) => ({ way: 'limit', budget, best: at(budget) }));
  const now = idOf(at(q.budget)), look = (way: 'less' | 'more'): OtherBudget | null => {
    const sign = way === 'less' ? -1 : 1, first = q.budget + sign * step;
    if (first < 40000) return null;
    const best = at(first);
    if (idOf(best) !== now) return { way, budget: first, best };
    // Going up, a car is only worth a mention when it needs the extra money and its price is close to that limit.
    // Otherwise it wins just because a high limit makes every price look low, which says nothing to a buyer.
    const by = way === 'less' ? 10000 : 20000, rounds = way === 'less' ? 24 : 5;
    for (let i = 1, b = first + sign * by; i <= rounds && b >= 40000; i++, b += sign * by) {
      const r = at(b), p = r?.car.priceFrom ?? 0;
      if (r && idOf(r) !== now && (way === 'less' || (p > q.budget && p > b * 0.8))) return { way, budget: b, best: r, further: true };
    }
    return { way, budget: first, best, further: false };
  };
  return [look('less'), look('more')].filter((x): x is OtherBudget => !!x);
}
