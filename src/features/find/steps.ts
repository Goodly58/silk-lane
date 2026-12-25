/** The questions: their order, their words, and the short version of each answer. */
import { criterion, DEFAULT_ANSWERS } from '@/lib/engine';
import { aed, int, listOf } from '@/lib/format';
import type { Answers } from '@/lib/types';

export type StepId = 'budget' | 'shape' | 'fuel' | 'driving' | 'sand' | 'years' | 'must' | 'first';
export interface Step { id: StepId; label: string; ask: string; help: string; /** what "Skip" sets: no preference */ skip: Partial<Answers>; said: (q: Answers, km: number) => string }
const D = DEFAULT_ANSWERS;

export const STEPS: Step[] = [
  {
    id: 'budget', label: 'Budget', ask: 'How much can you spend?', help: 'The price of the car itself. A taller bar means more cars at that price.',
    skip: { nolimit: true }, said: (q) => (q.nolimit ? 'No limit' : aed(q.budget)),
  },
  {
    id: 'shape', label: 'Seats and shape', ask: 'How many seats, and what shape?', help: 'Pick as many as you like. Leave them empty if you don’t mind.',
    skip: { seats: [], bodies: [] },
    said: (q) => [q.seats.length ? `${listOf(q.seats.map(String), 'or')} seats` : '', q.bodies.length ? listOf(q.bodies, 'or') : ''].filter(Boolean).join(', ') || 'Any',
  },
  {
    id: 'fuel', label: 'Fuel', ask: 'What should it run on?', help: 'What suits you depends mostly on one thing: can you charge at home?',
    skip: { power: 'any', ice: true }, said: (q) => ({ any: q.ice ? 'Anything' : 'Anything with a plug', bev: 'Electric', plug: 'Plug-in hybrid', petrol: 'Petrol or hybrid' })[q.power],
  },
  {
    id: 'driving', label: 'Driving', ask: 'How do you drive?', help: 'This decides how much range and charging should count, and what the car costs you each month.',
    skip: { home: D.home, trips: D.trips }, said: (q, km) => `${int(km)} km${q.home === 'no' ? ', no plug' : ''}`,
  },
  {
    id: 'sand', label: 'Sand', ask: 'Will it go on sand?', help: 'Most of these cars are made for roads. A few are made for the desert.',
    skip: { offroad: 'none' }, said: (q) => ({ none: 'No', light: 'Now and then', dunes: 'Yes, dunes' })[q.offroad],
  },
  {
    id: 'years', label: 'Years', ask: 'How long will you keep it?', help: 'If you sell early, resale value matters. If you keep it, warranty and reliability do.',
    skip: { keep: D.keep }, said: (q) => ({ short: 'Under 3 years', mid: '3 to 6 years', long: '7 or more' })[q.keep],
  },
  {
    id: 'must', label: 'Must-haves', ask: 'What must it have?', help: 'A car without it drops out, however good it is. So tick only what you would walk away over.',
    skip: { mustCarplay: false, mustNcap: false, mustWarranty: false, onSale: true },
    said: (q) => { const l = [q.mustCarplay && 'CarPlay', q.mustNcap && '5 stars', q.mustWarranty && '5-year warranty'].filter(Boolean) as string[]; return l.length ? listOf(l) : 'Nothing'; },
  },
  {
    id: 'first', label: 'What matters', ask: 'What matters most to you?', help: 'Pick up to three. They will count for much more in the score.',
    skip: { prio: [] }, said: (q) => (q.prio.length ? listOf(q.prio.map((k, i) => (i ? criterion[k].short.toLowerCase() : criterion[k].short))) : 'All of it'),
  },
];
export const RESULT = STEPS.length;
export const hashOf = (n: number) => (n === RESULT ? '#result' : `#${STEPS[n].id}`);
export const stepOf = (hash: string) => (hash === '#result' ? RESULT : Math.max(0, STEPS.findIndex((s) => `#${s.id}` === hash)));
/** A change to one of these changes how much things count, so it replaces weights set by hand. */
export const WEIGHTY: (keyof Answers)[] = ['keep', 'home', 'trips', 'seats', 'offroad', 'prio'];
export const YEARS: Record<Answers['keep'], number> = { short: 2, mid: 5, long: 8 };

/** Budget slider: fine steps where most cars are, wider ones above. */
const span = (a: number, b: number, by: number) => Array.from({ length: Math.round((b - a) / by) + 1 }, (_, i) => a + i * by);
export const STOPS = [...span(40000, 150000, 5000), ...span(160000, 300000, 10000), ...span(325000, 500000, 25000), ...span(550000, 700000, 50000), ...span(800000, 1100000, 100000)];
