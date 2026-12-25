/** The three choices in the sentence at the top of the home page, and how they turn into answers and a link. */
import { DEFAULT_ANSWERS, evaluate, misfits, score } from '@/lib/engine';
import { aed, listOf } from '@/lib/format';
import { url } from '@/lib/pictures';
import type { Answers, Car, Scored, Weights } from '@/lib/types';
import type { Option } from '@/components/Inputs';
import { EMPTY, fromAnswers, writeAsk } from '@/features/cars/ask';

export interface Choice {
  /** AED, or 0 for "any amount" */
  budget: number;
  /** seat counts that are fine, joined with a comma, or "" for any */
  seats: string;
  power: Answers['power'];
}
export const START: Choice = { budget: 150000, seats: '5', power: 'petrol' };

export const BUDGETS = [60000, 80000, 100000, 125000, 150000, 200000, 250000, 300000, 400000, 600000];
const SEATS: Option[] = [{ value: '', label: 'any number of' }, { value: '5', label: '5' }, { value: '6,7,8', label: '6 or more' }, { value: '7', label: '7' }];
export const POWERS: Option<Answers['power']>[] = [
  { value: 'any', label: 'anything' },
  { value: 'petrol', label: 'petrol' },
  { value: 'plug', label: 'petrol and a plug' },
  { value: 'bev', label: 'electricity only' },
];
/** The usual amounts, plus the visitor's own one when it came from another page. */
export function budgetOptions(own: number): Option<number>[] {
  const all = own && !BUDGETS.includes(own) ? [...BUDGETS, own].sort((a, b) => a - b) : BUDGETS;
  return [...all.map((b) => ({ value: b, label: aed(b) })), { value: 0, label: 'any amount' }];
}
export const seatOptions = (own: string): Option[] => (SEATS.some((s) => s.value === own) ? SEATS : [...SEATS, { value: own, label: listOf(own.split(','), 'or') }]);

export const choiceOf = (a: Answers): Choice => ({ budget: a.nolimit ? 0 : a.budget, seats: [...a.seats].sort((x, y) => x - y).join(','), power: a.power });
/** Lays the sentence over the answers we already have. */
export const answersOf = (c: Choice, base: Answers = DEFAULT_ANSWERS): Answers => ({
  ...base,
  nolimit: c.budget === 0,
  budget: c.budget || base.budget,
  seats: c.seats ? c.seats.split(',').map(Number) : [],
  power: c.power,
  ice: c.power === 'petrol' ? true : base.ice,
});
/** Answers given on "Find my car" that the sentence does not show, but that still count. */
export const hasOtherAnswers = (a: Answers) =>
  (['bodies', 'home', 'trips', 'keep', 'offroad', 'prio', 'mustCarplay', 'mustNcap', 'mustWarranty', 'onSale'] as const).some((k) => JSON.stringify(a[k]) !== JSON.stringify(DEFAULT_ANSWERS[k]));

/**
 * The cars that fit, best first, counted the way the list of cars does it: with a budget, a car needs a price that is really inside it.
 * The score is that of the best version that fits, the price that of the cheapest one.
 */
export function fitting(cars: Car[], q: Answers, w: Weights): Scored[] {
  const { fits, span } = evaluate(cars, q, w);
  return fits.flatMap((r) => {
    const m = r.car.base ?? r.car, inside = (t: Car) => q.nolimit || (t.priceFrom != null && t.priceFrom <= q.budget);
    const ok = (m.trims ?? [m]).filter((t) => inside(t) && !misfits(t, q).length);
    if (!ok.length) return [];
    const best = ok.includes(r.car) ? r : ok.map((t) => score(t, q, w, span)).sort((a, b) => b.total - a.total)[0];
    return [{ ...best, car: ok.reduce((a, b) => ((b.priceFrom ?? Infinity) < (a.priceFrom ?? Infinity) ? b : a)) }];
  }).sort((a, b) => b.total - a.total);
}
/** The list of cars with these answers as its filters. */
export const carsUrl = (a: Answers) => url(`/cars/${writeAsk({ ...EMPTY, ...fromAnswers(a) })}`);
