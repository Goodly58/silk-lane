/** Things the visitor chose. Kept in their own browser only: nothing is sent anywhere. */
import { atom, computed } from 'nanostores';
import { CRITERIA, DEFAULT_ANSWERS, evaluate, prepare, scoreOf, weightsFor, type Evaluation } from '@/lib/engine';
import type { CostInputs } from '@/lib/cost';
import type { Market } from '@/lib/market';
import { url } from '@/lib/pictures';
import type { Index } from '@/lib/slim';
import type { Answers, Car, Scored, Weights } from '@/lib/types';
import { watchLinks } from './keep-place';
import { fields, flag, numbers, saved, storage, texts } from './safe';

// Choices made on the first version of the site are carried over once. It had another address, but the same place in the browser to keep them.
if (!storage.get('silk:moved')) {
  for (const [from, to] of [['short', 'saved'], ['cmp', 'compare'], ['quotes', 'quotes']] as const) {
    const v = storage.get(`evdec:${from}`);
    if (v && !storage.get(`silk:${to}`)) storage.set(`silk:${to}`, v);
  }
  storage.set('silk:moved', '1');
}

export const $answers = saved<Answers>('answers', DEFAULT_ANSWERS, (v) => {
  const a = fields(v, DEFAULT_ANSWERS);
  return a && { ...DEFAULT_ANSWERS, ...a, ...(a.seats && { seats: a.seats.filter((n) => typeof n === 'number') }), ...(a.prio && { prio: a.prio.filter((k) => CRITERIA.some((c) => c.k === k)) }) };
});
/** null until the visitor answers something, so we can say "for you" only when it is true */
export const $answered = saved<boolean>('answered', false, flag);
export const $customWeights = saved<Weights | null>('weights', null, (v) => {
  const w = numbers(v, (n) => n >= 0);
  return w && CRITERIA.some((c) => c.k in w) ? (Object.fromEntries(CRITERIA.map((c) => [c.k, w[c.k] ?? 0])) as Weights) : undefined;
});
export const $weights = computed([$answers, $customWeights], (a, w) => w ?? weightsFor({ ...DEFAULT_ANSWERS, ...a }));
export const $saved = saved<string[]>('saved', [], texts);
export const $compare = saved<string[]>('compare', [], texts);
/** trim picked for a car on Compare and Running costs, by car id */
export const $trims = saved<Record<string, number>>('trims', {}, (v) => numbers(v, (n) => Number.isInteger(n) && n >= 0));
/** dealer quotes the visitor typed, by car id. They stay in this browser. */
export const $quotes = saved<Record<string, number>>('quotes', {}, (v) => numbers(v, (n) => n > 0));
/** the trim each of those quotes is for, when we know it. A quote is never held against the price of another trim. */
export const $quoteTrims = saved<Record<string, number>>('quote-trims', {}, (v) => numbers(v, (n) => Number.isInteger(n) && n >= 0));
export const $costs = saved<Partial<CostInputs>>('costs', {}, (v) => { const c = numbers(v, (n) => n >= 0); for (const k of ['years', 'km'] as const) if (c && c[k] < 1) delete c[k]; /* nothing can be shared out over no years or no distance */ return c; });
export const MAX_COMPARE = 4;

export const toggleSaved = (id: string) => $saved.set($saved.get().includes(id) ? $saved.get().filter((x) => x !== id) : [...$saved.get(), id]);
/** Goes up each time a fifth car is turned away, so the tray can say why. */
export const $refused = atom(0);
/** Returns false when the list is already full. */
export function toggleCompare(id: string) {
  const c = $compare.get();
  if (c.includes(id)) { $compare.set(c.filter((x) => x !== id)); return true; }
  if (c.length >= MAX_COMPARE) { $refused.set($refused.get() + 1); return false; }
  $compare.set([...c, id]);
  return true;
}

// Every part that grows once the cars are here waits for this file, so this begins in time.
if (typeof window !== 'undefined') watchLinks();

export interface Loaded { checked: string; cars: Car[]; byId: Record<string, Car>; pics: Index['pics']; guides: Index['guides'] }
export const $data = atom<Loaded | null>(null);
let loading: Promise<Loaded> | null = null;
/** Downloads the car index once and shares it between everything on the page. */
export function loadCars(): Promise<Loaded> {
  loading ??= fetch(url('/data/index.json')).then((r) => {
    if (!r.ok) throw new Error(`Could not load the cars (${r.status})`);
    return r.json() as Promise<Index>;
  }).then((ix) => {
    const brands = Object.fromEntries(ix.brands.map((b) => [b.id, b]));
    const cars = ix.cars.map((c) => prepare({ ...c, sources: [] }, brands[c.brand]));
    // no prototype, so that a link to ?car=constructor finds nothing
    const byId: Record<string, Car> = Object.assign(Object.create(null), Object.fromEntries(cars.map((c) => [c.id, c])));
    const d = { checked: ix.checked, cars, byId, pics: ix.pics, guides: ix.guides };
    // A car that has left the site must not stay in the count next to the heart.
    if (cars.length) for (const $list of [$saved, $compare]) { const here = $list.get().filter((id) => byId[id]); if (here.length < $list.get().length) $list.set(here); }
    $data.set(d);
    return d;
  }).catch((e) => { loading = null; throw e; });
  return loading;
}
let marketLoading: Promise<Market> | null = null;
export const loadMarket = () => (marketLoading ??= fetch(url('/data/market.json')).then((r) => r.json() as Promise<Market>).catch((e) => { marketLoading = null; throw e; }));

/** The whole field judged with this visitor's answers and weights. */
export const $evaluation = computed([$data, $answers, $weights], (d, a, w): Evaluation | null => (d ? evaluate(d.cars, { ...DEFAULT_ANSWERS, ...a }, w) : null));
export const $scores = computed([$data, $evaluation, $answers, $weights], (d, ev, a, w): Record<string, Scored> => {
  if (!d || !ev) return {};
  const q = { ...DEFAULT_ANSWERS, ...a };
  return Object.fromEntries(d.cars.map((c) => [c.id, scoreOf(c, ev, q, w)]));
});
export function costInputs(defaults: Record<string, unknown>, own: Partial<CostInputs>): CostInputs {
  const n = (k: string, d: number) => (typeof defaults[k] === 'number' ? (defaults[k] as number) : d);
  return { years: 5, km: 20000, home: 80, homeTariff: n('homeTariff', 0.38), publicTariff: n('publicTariff', 1.26), petrol: n('petrol', 3.16), diesel: n('diesel', 4.24), insPct: n('insPct', 4.25), ...own };
}
