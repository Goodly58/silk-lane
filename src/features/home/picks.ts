/** Everything the home page works out while the site is built: the best cars for a few common needs, new arrivals and counts. */
import { ownership, type CostInputs } from '@/lib/cost';
import { brands, cars, defaultScores, news, photos, settings } from '@/lib/data';
import { DEFAULT_ANSWERS, leadTrims, scoreWord, weightsFor } from '@/lib/engine';
import { round10 } from '@/lib/format';
import { carPics, type CarPics } from '@/lib/pictures';
import type { Answers, Car, Scored } from '@/lib/types';
import type { View } from '@/components/Pictures';
import { costInputs } from '@/stores';
import { answersOf, carsUrl, fitting, START } from './sentence';
import { money, shownOf, type Shown } from './shown';

const pics: Record<string, CarPics> = Object.fromEntries(cars.map((c) => [c.id, carPics(photos[c.id])]));
const idOf = (c: Car) => c.base?.id ?? c.id;
const judge = (a: Partial<Answers>) => { const q = { ...DEFAULT_ANSWERS, ...a }; return fitting(cars, q, weightsFor(q)); };

/* ---------- the sentence, before anybody has touched it ---------- */
const start = judge(answersOf(START));
export const hero = { count: start.length, top: start.slice(0, 5).map((r) => shownOf(r, pics)) };

/* ---------- start from what you need ---------- */
export interface Need {
  title: string;
  view: View;
  win: Shown;
  /** the two cars behind it, with the figure this need is about, if it has one */
  next: { id: string; name: string; value?: string }[];
  /** the list of all cars that fit, and how many there are */
  all?: { count: number; href: string };
  /** the number this need is about, for the needs that have one */
  figure?: { value: string; unit: string; note: string; link: string; path: string };
}
/** "Tank 300" and "Tank 300 Hybrid" are one car with two engines, so only the better one gets a place in a top three. */
const family = (c: Car) => c.name.replace(/ \(.*\)$/, '').replace(/ (Super Hybrid|Plug-in Hybrid|Hybrid\+?|PHEV|REEV|EV|EM-i|DM-i|DM|SHS)$/, '');
/** The three highest scores among the cars that fit. These are the scores shown everywhere else, so the list behind the link starts with the same cars. */
function byScore(title: string, view: View, answers: Partial<Answers>, only: (r: Scored) => boolean = () => true): Need {
  const q = { ...DEFAULT_ANSWERS, nolimit: answers.budget == null, ...answers }, all = judge(q), seen = new Set<string>();
  const top = all.map((r) => ({ ...r, total: defaultScores[idOf(r.car)].total })).filter((r) => r.car.priceFrom != null && only(r)).sort((a, b) => b.total - a.total)
    .filter((r) => !seen.has(family(r.car)) && seen.add(family(r.car))).slice(0, 3);
  return { title, view, all: { count: all.length, href: carsUrl(q) }, win: shownOf(top[0], pics), next: top.slice(1).map((r) => ({ id: idOf(r.car), name: r.car.name })) };
}
/** Best trim of every car on sale for one figure. "up" is true when more is better. */
function byFigure(value: (c: Car) => number | null, up: boolean) {
  const rows = cars.filter((c) => c.status === 'sale').flatMap((c) => {
    const t = leadTrims(c).filter((v) => v.priceFrom != null).map((v) => ({ v, n: value(v) })).filter((x): x is { v: Car; n: number } => x.n != null).sort((a, b) => (up ? b.n - a.n : a.n - b.n) || a.v.priceFrom! - b.v.priceFrom!)[0];
    return t ? [{ ...t, total: defaultScores[c.id].total }] : [];
  });
  return rows.sort((a, b) => (up ? b.n - a.n : a.n - b.n)).slice(0, 3).map((r) => ({ n: r.n, scored: { car: r.v, parts: r.v.parts, total: r.total } as Scored }));
}
const driving: CostInputs = costInputs(settings.costs, {});
const spend = byFigure((c) => { const o = ownership(c, driving); return o && !o.fuelGuessed ? (o.energy + o.insurance + o.service) / (driving.years * 12) : null; }, false);
const range = byFigure((c) => (c.pt === 'BEV' ? c.real : null), true);
const behind = (l: typeof spend, say: (n: number) => string) => l.slice(1).map((r) => ({ id: idOf(r.scored.car), name: r.scored.car.name, value: say(r.n) }));
const month = (n: number) => money(round10(n)!), km = (n: number) => `${round10(n)}\u00a0km`;

export const needs: Need[] = [
  byScore('Seven seats', 'corner', { seats: [7] }),
  byScore(`Under ${money(100000)}`, 'corner', { budget: 100000 }),
  byScore('Fully electric', 'side', { power: 'bev' }),
  byScore('Sand and rough tracks', 'side', { offroad: 'dunes', bodies: ['Off-roader'] }, (r) => r.car.parts.offroad.s >= 8),
  {
    title: 'Cheapest to run', view: 'side', win: shownOf(spend[0].scored, pics), next: behind(spend, month),
    figure: { value: month(spend[0].n), unit: 'a month', note: `For charging, insurance and servicing, if you drive ${driving.km.toLocaleString('en-US')} km a year and mostly charge at home.`, link: 'Work out yours', path: '/costs/' },
  },
  {
    title: 'Longest range', view: 'side', win: shownOf(range[0].scored, pics), next: behind(range, km),
    figure: { value: km(range[0].n), unit: 'in summer', note: 'On one charge, with the air conditioning on. This is our estimate, not the figure in the brochure.', link: 'Why it is lower', path: '/guide/real-range/' },
  },
];

/* ---------- new in the UAE ---------- */
export interface Arrival { car: Car; pics: CarPics; date: string }
const arrivedOn: Record<string, string> = {};
for (const n of news.items) if (n.kind === 'arrival' && 'car' in n && n.car && !(arrivedOn[n.car] > n.date)) arrivedOn[n.car] = n.date;
const today = settings.checked;
/** Only cars you can buy now, newest first. Cars from the same month: those with a photo first, then the better ones, one for each brand before a second. */
export const arrivals: Arrival[] = (() => {
  const all = cars.filter((c) => c.status === 'sale').flatMap((c) => {
    const date = arrivedOn[c.id] ?? c.raw.uae_launch;
    return date && /^\d{4}-\d{2}/.test(date) && date.slice(0, 10) <= today ? [{ car: c, pics: pics[c.id], date }] : [];
  });
  const has = (a: Arrival) => (a.pics.hero ? 2 : a.pics.photo ? 1 : 0);
  all.sort((a, b) => b.date.slice(0, 7).localeCompare(a.date.slice(0, 7)) || has(b) - has(a) || defaultScores[b.car.id].total - defaultScores[a.car.id].total);
  const recent = all.slice(0, 12), seen = new Set<string>();
  const one = recent.filter((a) => !seen.has(a.car.brand.id) && seen.add(a.car.brand.id));
  return [...one, ...recent.filter((a) => !one.includes(a))].slice(0, 4).sort((a, b) => b.date.localeCompare(a.date));
})();

/* ---------- brands and scores ---------- */
export const brandList = brands
  .map((b) => { const [name, rest] = b.name.split(' ('); return { id: b.id, name, also: rest?.replace(')', '').replace(/ \/ /g, ', '), n: cars.filter((c) => c.brand.id === b.id && c.status !== 'disc').length }; })
  .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
/** How many cars on sale land in each band of the score. */
export const bands = ([[75, '75 and up'], [65, '65 to 74'], [55, '55 to 64'], [40, 'Under 55']] as const).map(([v, from]) => ({ v, from, word: scoreWord(v), n: cars.filter((c) => c.status === 'sale' && scoreWord(defaultScores[c.id].total) === scoreWord(v)).length }));
