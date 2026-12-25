/** Answers as a web address people can read, and back again. Example: ?budget=150000&seats=7&shape=suv&first=safety */
import { CRITERIA, DEFAULT_ANSWERS } from '@/lib/engine';
import { clamp, num } from '@/lib/format';
import type { Answers, Body, Criterion, Weights } from '@/lib/types';

const SHAPES: Record<string, Body> = { suv: 'SUV', 'off-roader': 'Off-roader', sedan: 'Sedan', mpv: 'MPV', pickup: 'Pickup', hatch: 'Hatch or wagon' };
const FUELS: Record<string, Pick<Answers, 'power' | 'ice'>> = {
  electric: { power: 'bev', ice: true }, 'plug-in': { power: 'plug', ice: true }, petrol: { power: 'petrol', ice: true }, 'with-a-plug': { power: 'any', ice: false },
};
export const KEYS = ['budget', 'seats', 'shape', 'fuel', 'home', 'trips', 'km', 'sand', 'keep', 'must', 'soon', 'first', 'counts'] as const;
const keyOf = <T,>(o: Record<string, T>, test: (v: T) => boolean) => Object.keys(o).find((k) => test(o[k]));

export interface Shared { answers: Answers; km: number | null; weights: Weights | null }

export function toQuery(q: Answers, km?: number, weights?: Weights | null): string {
  const p: [string, string][] = [['budget', q.nolimit ? 'any' : String(q.budget)]];
  if (q.seats.length) p.push(['seats', q.seats.join(',')]);
  if (q.bodies.length) p.push(['shape', q.bodies.map((b) => keyOf(SHAPES, (v) => v === b)).join(',')]);
  const fuel = q.power === 'any' ? (q.ice ? undefined : 'with-a-plug') : keyOf(FUELS, (v) => v.power === q.power);
  if (fuel) p.push(['fuel', fuel]);
  if (q.home === 'no') p.push(['home', 'no']);
  if (q.trips !== 'some') p.push(['trips', q.trips]);
  if (km) p.push(['km', String(km)]);
  if (q.offroad !== 'none') p.push(['sand', q.offroad]);
  if (q.keep !== 'mid') p.push(['keep', q.keep]);
  const must = [q.mustCarplay && 'carplay', q.mustNcap && '5-star', q.mustWarranty && 'warranty'].filter(Boolean);
  if (must.length) p.push(['must', must.join(',')]);
  if (!q.onSale) p.push(['soon', 'yes']);
  if (q.prio.length) p.push(['first', q.prio.join(',')]);
  if (weights) p.push(['counts', CRITERIA.map((c) => `${c.k}-${Math.round(weights[c.k])}`).join(',')]);
  return `?${p.map(([k, v]) => `${k}=${v}`).join('&')}`;
}

/** Reads the address. Returns null when it holds no answers. Anything it does not understand is left out. */
export function fromQuery(search: string): Shared | null {
  const p = new URLSearchParams(search);
  if (!KEYS.some((k) => p.has(k))) return null;
  const list = (k: string) => (p.get(k) || '').toLowerCase().split(',').filter(Boolean);
  const oneOf = <T extends string>(k: string, ok: T[], start: T) => (ok.includes(p.get(k) as T) ? (p.get(k) as T) : start);
  const budget = num(p.get('budget')), must = list('must'), known = new Set<string>(CRITERIA.map((c) => c.k));
  const answers: Answers = {
    ...DEFAULT_ANSWERS,
    ...(FUELS[p.get('fuel') || ''] ?? {}),
    budget: budget ? clamp(Math.round(budget), 20000, 5e6) : DEFAULT_ANSWERS.budget,
    nolimit: p.get('budget') === 'any',
    seats: list('seats').map(Number).filter((n) => n > 0 && n < 20),
    bodies: list('shape').map((k) => SHAPES[k]).filter(Boolean),
    home: oneOf('home', ['yes', 'no'], 'yes'), trips: oneOf('trips', ['rare', 'some', 'often'], 'some'),
    offroad: oneOf('sand', ['none', 'light', 'dunes'], 'none'), keep: oneOf('keep', ['short', 'mid', 'long'], 'mid'),
    mustCarplay: must.includes('carplay'), mustNcap: must.includes('5-star'), mustWarranty: must.includes('warranty'),
    onSale: p.get('soon') !== 'yes',
    prio: list('first').filter((k) => known.has(k)).slice(0, 3) as Criterion[],
  };
  const pairs = list('counts').map((x) => x.split('-')).filter(([k, v]) => known.has(k) && num(v) != null);
  const weights = pairs.length ? (Object.fromEntries(CRITERIA.map((c) => [c.k, clamp(num(pairs.find(([k]) => k === c.k)?.[1]) ?? 0, 0, 40)])) as Weights) : null;
  const km = num(p.get('km'));
  return { answers, km: km ? clamp(Math.round(km / 1000) * 1000, 5000, 60000) : null, weights };
}
/** The rest of the address, without our own words in it. */
export function withoutAnswers(search: string) {
  const p = new URLSearchParams(search);
  for (const k of KEYS) p.delete(k);
  return p.size ? `?${p}` : '';
}
