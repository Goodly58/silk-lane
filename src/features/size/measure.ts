/** Sizes in words: the difference between two cars, room in a parking bay, and boots as suitcases. */
import { listOf, plural } from '@/lib/format';

/** A normal parking bay in the UAE, in mm. */
export const BAY = { L: 5500, W: 2500 };
export const PERSON = 1750;
/** "4.79" metres from 4785 mm. */
export const metres = (mm: number) => (Math.round(mm / 10) / 100).toFixed(2);
/** Names without the engine in brackets, unless two cars would then have the same name. */
export function shortNames(cars: { id: string; name: string }[]): Record<string, string> {
  const cut = cars.map((c) => c.name.replace(/\s*\([^)]*\)\s*$/, ''));
  return Object.fromEntries(cars.map((c, i) => [c.id, cut.filter((x) => x === cut[i]).length > 1 ? c.name : cut[i]]));
}
export interface Dims { L: number | null; W: number | null; H: number | null }

const cm = (mm: number) => Math.round(Math.abs(mm) / 10);
const step = (a: number | null, b: number | null, more: string, less: string) => (a == null || b == null || !cm(a - b) ? '' : `${cm(a - b)} cm ${a > b ? more : less}`);
/** "23 cm longer, 1 cm narrower" as a list, longest side first. */
export const sizeSteps = (a: Dims, b: Dims) => [step(a.L, b.L, 'longer', 'shorter'), step(bodyWidth(a), bodyWidth(b), 'wider', 'narrower'), step(a.H, b.H, 'taller', 'lower')].filter(Boolean);
/** A photo taken a little from the front or the back makes a car look too tall for its length. Only a true side view may stand on the scale. */
export const trueSide = (pic: { w: number; h: number }, d: Dims) => d.L == null || d.H == null || Math.abs((d.L * pic.h) / pic.w / d.H - 1) <= 0.1;
export function sizeSentence(aName: string, a: Dims, bName: string, b: Dims) {
  const parts = sizeSteps(a, b);
  return parts.length ? `The ${aName} is ${listOf(parts)} than the ${bName}.` : `The ${aName} is the same size as the ${bName}.`;
}
/** Some makers publish the width with the mirrors folded out. No car here is really this wide for its length. */
export const mirrorsCounted = (d: Dims) => d.W != null && (d.W > 2150 || (d.L != null && d.W / d.L > 0.45));
/** Width of the car itself, or null when only a figure with mirrors is published. */
export const bodyWidth = (d: Dims) => (mirrorsCounted(d) ? null : d.W);
/** Free space on each side of a car that stands in the middle of a bay, in cm. */
export function besideInBay(d: Dims) { const w = bodyWidth(d); return w == null ? null : Math.max(0, Math.round((BAY.W - w) / 20)); }

/** Litres a case needs in a real boot, gaps included. Explained in the guide article about space. */
export const LARGE = 160, CABIN = 70;
export interface Cases { large: number; cabin: number }
export function suitcases(litres: number): Cases {
  const large = Math.floor(litres / LARGE);
  return { large, cabin: Math.floor((litres - large * LARGE) / CABIN) };
}
/** Why a boot figure cannot be held against the others, or an empty string when it can. No closed car has 1,000 litres under the luggage cover. */
export function bootDoubt(c: { body: string; boot: number | null; seatsMax: number | null; bootThird: number | null }) {
  if (c.boot == null) return '';
  if (c.body === 'Pickup') return 'Open load bed';
  const rows = (c.seatsMax ?? 5) >= 6, sure = c.bootThird != null;
  if (c.boot >= 1000) return rows ? `${sure ? 'With' : 'Probably with'} the back row folded, and measured to the roof` : 'Probably measured to the roof, or with seats folded';
  return rows ? `${sure ? 'With' : 'Probably with'} the back row folded` : '';
}
/** What is left in a car with three rows when every seat is taken. */
export const fullHouse = (c: { bootThird: number | null }) => (c.bootThird == null ? '' : `${c.bootThird.toLocaleString('en-US')} litres with every seat in use`);
export function casesText({ large, cabin }: Cases) {
  if (!large && !cabin) return 'Room for a small bag';
  const parts = [large ? plural(large, 'large case') : '', cabin ? plural(cabin, 'cabin case') : ''].filter(Boolean);
  return `About ${listOf(parts)}`;
}
