/** What the visitor asks the list for, and how that is written in the address bar. No browser code here, so it can be tested. */
import { listOf } from '@/lib/format';
import type { Answers, Body } from '@/lib/types';
import { COLUMNS, SORTS, type ColKey } from './columns';

export type Fuel = '' | 'petrol' | 'plug' | 'electric' | 'anyplug' | 'hybrid';
export interface Ask {
  bodies: Body[];
  max: number | null;
  seats: number[];
  fuel: Fuel;
  brands: string[];
  phone: boolean;
  stars: boolean;
  warranty: boolean;
  awd: boolean;
  fast: boolean;
  /** electric km in summer, at least */
  range: number | null;
  /** only cars you can buy from a dealer here today */
  now: boolean;
  saved: boolean;
  /** also list cars that might fit, where something is not published */
  maybe: boolean;
  q: string;
  sort: string;
  view: 'pictures' | 'table';
  /** columns of the table, or null for the usual ones */
  cols: ColKey[] | null;
}
export const EMPTY: Ask = {
  bodies: [], max: null, seats: [], fuel: '', brands: [], phone: false, stars: false, warranty: false, awd: false, fast: false,
  range: null, now: false, saved: false, maybe: false, q: '', sort: 'score', view: 'pictures', cols: null,
};
/** Everything that decides which cars are listed. The rest is only about how they are shown. */
export type FilterKey = 'bodies' | 'max' | 'seats' | 'fuel' | 'brands' | 'range' | 'phone' | 'stars' | 'warranty' | 'awd' | 'fast' | 'now' | 'saved' | 'q';
export const FILTERS: FilterKey[] = ['bodies', 'max', 'seats', 'fuel', 'brands', 'range', 'phone', 'stars', 'warranty', 'awd', 'fast', 'now', 'saved', 'q'];
/** The ones behind "More to ask for". */
export const EXTRAS: FilterKey[] = ['brands', 'range', 'phone', 'stars', 'warranty', 'awd', 'fast', 'now', 'saved'];
const isOn = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v);
export const active = (a: Ask) => FILTERS.filter((k) => isOn(a[k]));
export const without = (a: Ask, k: FilterKey): Ask => ({ ...a, [k]: EMPTY[k] });
export const cleared = (a: Ask): Ask => ({ ...EMPTY, sort: a.sort, view: a.view, cols: a.cols });

/* ---------- words ---------- */
const BODY_WORD: Record<Body, string> = { SUV: 'SUVs', 'Off-roader': 'off-roaders', Sedan: 'sedans', MPV: 'people carriers', Pickup: 'pickups', 'Hatch or wagon': 'hatchbacks and wagons' };
export const bodiesText = (b: Body[]) => (b.length ? listOf(b.map((x) => BODY_WORD[x])) : 'every kind of car');
export const seatsText = (s: number[]) => (!s.length ? 'any number of' : s.join() === '6,7,8' ? '6 or more' : listOf(s.map(String), 'or'));
export const FUEL_WORD: Record<Fuel, string> = { '': 'anything', petrol: 'petrol', plug: 'petrol and a plug', electric: 'electricity only', anyplug: 'anything with a plug', hybrid: 'petrol, with a small battery (hybrid)' };
/** Said as part of the sentence, after "and also". */
export function extraText(k: FilterKey, a: Ask, brandName: (id: string) => string) {
  if (k === 'brands') return `From ${listOf(a.brands.map(brandName), 'or')}`;
  if (k === 'range') return `At least ${a.range} km on battery`;
  return { phone: 'CarPlay or Android Auto', stars: '5-star crash test', warranty: 'Warranty of 5 years or more', awd: 'Four-wheel drive', fast: 'Fast charging', now: 'Sold here now', saved: 'My saved cars' }[k as 'phone'];
}
/** What a button says when it takes one filter away. */
export function loosenText(k: FilterKey) {
  return {
    bodies: 'Every kind of car', max: 'Any price', seats: 'Any number of seats', fuel: 'Any kind of fuel', brands: 'Every brand', range: 'Any electric range', phone: 'With or without CarPlay',
    stars: 'With or without 5 stars', warranty: 'Any warranty', awd: 'Two-wheel drive too', fast: 'With or without fast charging', now: 'Announced cars and imports too', saved: 'Not only my saved cars', q: 'Any name',
  }[k];
}

/* ---------- the address bar ---------- */
const BODY_TOKEN: Record<Body, string> = { SUV: 'suv', 'Off-roader': 'off-roader', Sedan: 'sedan', MPV: 'mpv', Pickup: 'pickup', 'Hatch or wagon': 'hatch' };
const BODY_IN: Record<string, Body[]> = {
  ...Object.fromEntries(Object.entries(BODY_TOKEN).map(([b, t]) => [t, [b as Body]])),
  suvonly: ['SUV'], offroad: ['Off-roader'], offroader: ['Off-roader'], 'off-road': ['Off-roader'], saloon: ['Sedan'], van: ['MPV'], wagon: ['Hatch or wagon'], 'hatch or wagon': ['Hatch or wagon'],
};
const FUEL_IN: Record<string, Fuel> = { petrol: 'petrol', ice: 'petrol', plug: 'plug', phev: 'plug', erev: 'plug', electric: 'electric', bev: 'electric', ev: 'electric', anyplug: 'anyplug', hybrid: 'hybrid', hev: 'hybrid' };
/** Names used by the first version of the site, and ones people are likely to type. */
const SORT_IN: Record<string, string> = { new: 'newest', cheap: 'price', cheapest: 'price', cost: 'month', fast: 'fastest', long: 'longest', short: 'shortest', stars: 'safety', risk: 'score', match: 'score' };
/** Sections of the first version of the site that are pages of their own now. */
export const OLD_VIEW: Record<string, string> = { compare: '/compare/', brands: '/brands/', costs: '/costs/', guide: '/guide/', decide: '/find/' };

const uniq = <T>(a: T[]) => [...new Set(a)];
const whole = (v: string | null, lo: number, hi: number) => { const n = Number(v?.replace(/[, ]/g, '')); return v && Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : null; };
const yes = (v: string | null) => v != null && !/^(0|no|false|)$/i.test(v);

export function readAsk(search: string, brandIds?: Set<string>): Ask {
  const p = new URLSearchParams(search), list = (k: string) => (p.get(k) ?? '').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean);
  // In old links "suv" meant SUVs and off-roaders together.
  const old = ['rank', 'photos'].includes(p.get('view') ?? '') || p.has('decide');
  const bodies = uniq(list('body').flatMap((t) => (t === 'suv' && old ? ['SUV', 'Off-roader'] : BODY_IN[t] ?? []) as Body[]));
  const sort = (p.get('sort') ?? '').toLowerCase(), cols = uniq(list('cols')).filter((k): k is ColKey => k !== 'name' && COLUMNS.some((c) => c.k === k));
  return {
    bodies, max: whole(p.get('max') ?? p.get('budget'), 20000, 5e6), seats: uniq(list('seats').map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 13)).sort((a, b) => a - b),
    fuel: FUEL_IN[(p.get('fuel') ?? p.get('power') ?? '').toLowerCase()] ?? '', brands: uniq(list('brand')).filter((b) => (brandIds ? brandIds.has(b) : b !== 'all' && b !== 'core')),
    phone: yes(p.get('phone')) || yes(p.get('carplay')), stars: yes(p.get('stars')), warranty: yes(p.get('warranty')), awd: yes(p.get('awd')) || yes(p.get('4wd')), fast: yes(p.get('fast')),
    range: whole(p.get('range'), 1, 1500), now: yes(p.get('now')), saved: yes(p.get('saved')), maybe: yes(p.get('maybe')), q: (p.get('q') ?? '').slice(0, 60),
    sort: SORTS[sort] ? sort : SORT_IN[sort] ?? 'score', view: p.get('view') === 'table' ? 'table' : 'pictures', cols: cols.length ? cols : null,
  };
}
export function writeAsk(a: Ask): string {
  const p = new URLSearchParams(), put = (k: string, v: string | number | null | false) => { if (v) p.set(k, String(v)); };
  put('q', a.q.trim());
  put('body', a.bodies.map((b) => BODY_TOKEN[b]).join());
  put('max', a.max);
  put('seats', a.seats.join());
  put('fuel', a.fuel);
  put('brand', a.brands.join());
  put('range', a.range);
  put('phone', a.phone && 1); put('stars', a.stars && 5); put('warranty', a.warranty && 5); put('awd', a.awd && 1); put('fast', a.fast && 1);
  put('now', a.now && 1); put('saved', a.saved && 1); put('maybe', a.maybe && 1);
  put('sort', a.sort !== 'score' && a.sort);
  put('view', a.view === 'table' && 'table');
  put('cols', a.view === 'table' && !!a.cols && a.cols.join());
  const s = p.toString().replace(/%2C/gi, ',');
  return s ? `?${s}` : '';
}
/** The answers given on "Find my car", as filters. */
export const fromAnswers = (a: Answers): Partial<Ask> => ({
  bodies: a.bodies, max: a.nolimit ? null : a.budget, seats: a.seats, fuel: ({ any: a.ice ? '' : 'anyplug', bev: 'electric', plug: 'plug', petrol: 'petrol' } as const)[a.power],
  phone: a.mustCarplay, stars: a.mustNcap, warranty: a.mustWarranty, awd: a.offroad === 'dunes', now: a.onSale,
});
