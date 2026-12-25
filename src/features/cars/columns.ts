/** Every figure a car can be sorted by. Each one is also a column of the table. */
import { POWER_LABEL, feature, strictTest } from '@/lib/engine';
import { num } from '@/lib/format';
import type { CarPics } from '@/lib/pictures';
import type { Car, Powertrain } from '@/lib/types';

export interface Row {
  id: string;
  /** the trim whose figures are shown, so that every number in a row belongs to one car you can buy. Its "base" is the car itself */
  car: Car;
  /** score for this visitor, out of 100 */
  total: number;
  /** AED a month to own, or null without a price */
  month: number | null;
  pics?: CarPics;
  /** its strongest and weakest points in a sentence */
  strong: string;
  /** what a trim costs to own a month, for when another trim has to be shown */
  monthOf?: (t: Car) => number | null;
}
/** The whole car behind a row. */
export const whole = (r: Row) => r.car.base ?? r.car;
export type ColKey = 'name' | 'score' | 'price' | 'month' | 'fuel' | 'seats' | 'range' | 'total' | 'acc' | 'power' | 'boot' | 'length' | 'ground' | 'drive' | 'stars' | 'warranty' | 'phone' | 'charging' | 'launch';
export interface Column {
  k: ColKey;
  head: string;
  /** second line of the heading */
  unit?: string;
  /** width in px */
  w: number;
  /** words are aligned left, numbers right */
  words?: boolean;
  /** shown until the visitor picks their own columns */
  usual?: boolean;
  value: (r: Row) => number | null;
  /** true: small numbers first */
  low?: boolean;
  /** name in the address bar and label in the menu, best first and then the other way round */
  sorts: [[name: string, label: string], [name: string, label: string]];
  /** the best figure in this column is marked */
  best?: boolean;
  /** headings between the cars: a car belongs to the first one it reaches, high to low */
  bands?: [at: number, title: string, note?: string][];
  /** heading for cars without a figure */
  none?: [title: string, note?: string];
}

export const monthsOf = (iso: string | null | undefined) => { const m = iso?.match(/^(\d{4})(?:-(\d{2}))?/); return m ? Number(m[1]) * 12 + (m[2] ? Number(m[2]) - 1 : 0) : null; };
const FUEL_ORDER: Powertrain[] = ['ICE', 'HEV', 'PHEV', 'EREV', 'BEV'];
/** 2: all versions, 1: some versions, 0: none, null: not published */
export function driveOf(c: Car): 2 | 1 | 0 | null {
  const all = (c.trims ?? [c]).map((t) => (t.awd ? (/[RF]WD/i.test(String(t.raw.drive ?? '')) ? 1 : 2) : t.awd === false ? 0 : String(t.f.awd) === 'some' ? 1 : null));
  if (all.every((x) => x === 2)) return 2;
  return all.some((x) => x) ? 1 : all.includes(0) ? 0 : null;
}
export function phoneOf(c: Car): 2 | 1 | 0 | null {
  const v = [feature(c.f.carplay), feature(c.f.aa)];
  return v.includes('yes') ? 2 : v.includes('some') ? 1 : v.includes('unknown') ? null : 0;
}
export const noPlug = (c: Car) => c.pt === 'ICE' || c.pt === 'HEV';

export const COLUMNS: Column[] = [
  { k: 'name', head: 'Car', w: 268, words: true, value: () => 0, sorts: [['name', 'A to Z'], ['name-z', 'Z to A']] },
  {
    k: 'score', head: 'Score', w: 136, usual: true, value: (r) => Math.round(r.total * 10) / 10, sorts: [['score', 'Best score'], ['score-low', 'Lowest score']],
    bands: [[74.5, 'Very good'], [64.5, 'Good', 'Solid choices with one or two weak points'], [54.5, 'Fair', 'Fine if it does the one thing you need'], [-Infinity, 'Weak', 'Look at others first']],
  },
  {
    k: 'price', head: 'Price from', unit: 'AED', w: 114, usual: true, low: true, best: true, value: (r) => r.car.priceFrom, sorts: [['price', 'Lowest price'], ['price-high', 'Highest price']],
    bands: [[300001, 'Over AED 300,000'], [200001, 'AED 200,000 to 300,000'], [150001, 'AED 150,000 to 200,000'], [100001, 'AED 100,000 to 150,000'], [75001, 'AED 75,000 to 100,000'], [-Infinity, 'Up to AED 75,000']], none: ['Price not out yet'],
  },
  {
    k: 'month', head: 'To own', unit: 'AED a month', w: 110, usual: true, low: true, best: true, value: (r) => r.month, sorts: [['month', 'Cheapest to own'], ['month-high', 'Dearest to own']],
    bands: [[5000, 'Over AED 5,000 a month'], [3500, 'AED 3,500 to 5,000 a month'], [2500, 'AED 2,500 to 3,500 a month'], [1500, 'AED 1,500 to 2,500 a month'], [-Infinity, 'Under AED 1,500 a month']], none: ['Cost not known', 'We need a price to work it out'],
  },
  { k: 'fuel', head: 'Runs on', w: 134, words: true, usual: true, value: (r) => FUEL_ORDER.indexOf(r.car.pt), sorts: [['fuel', 'Electric cars first'], ['fuel-petrol', 'Petrol cars first']], bands: [...FUEL_ORDER].reverse().map((p, i) => [4 - i, POWER_LABEL[p]]) },
  { k: 'seats', head: 'Seats', w: 78, usual: true, value: (r) => r.car.seatsMax, sorts: [['seats', 'Most seats'], ['seats-few', 'Fewest seats']], bands: [[8, '8 seats'], [7, '7 seats'], [6, '6 seats'], [5, '5 seats'], [-Infinity, '2 or 4 seats']], none: ['Seats not published'] },
  {
    k: 'range', head: 'On battery', unit: 'km in summer', w: 116, usual: true, best: true, value: (r) => (noPlug(r.car) ? null : r.car.real), sorts: [['range', 'Longest electric range'], ['range-low', 'Shortest electric range']],
    bands: [[500, 'Over 500 km on battery'], [400, '400 to 500 km on battery'], [300, '300 to 400 km on battery'], [150, '150 to 300 km on battery'], [75, '75 to 150 km on battery', 'Plug-in hybrids: petrol takes over after that'], [-Infinity, 'Under 75 km on battery', 'Plug-in hybrids: petrol takes over after that']],
    none: ['No electric range to show', 'Petrol cars, and cars whose range is not published'],
  },
  { k: 'total', head: 'Full range', unit: 'km, all energy', w: 122, best: true, value: (r) => r.car.totalReal, sorts: [['full-range', 'Longest full range'], ['full-range-low', 'Shortest full range']], bands: [[1000, 'Over 1,000 km'], [700, '700 to 1,000 km'], [400, '400 to 700 km'], [-Infinity, 'Under 400 km']], none: ['Full range not published'] },
  { k: 'charging', head: 'Fast charging', unit: 'up to kW', w: 116, best: true, value: (r) => (noPlug(r.car) ? null : r.car.dc), sorts: [['charging', 'Fastest charging'], ['charging-slow', 'Slowest charging']], bands: [[200, '200 kW or more'], [100, '100 to 200 kW'], [1, 'Under 100 kW'], [-Infinity, 'No fast charging']], none: ['No charging speed to show', 'Petrol cars, and cars whose speed is not published'] },
  { k: 'acc', head: '0 to 100', unit: 'seconds', w: 112, low: true, best: true, value: (r) => r.car.acc, sorts: [['fastest', 'Fastest car'], ['slowest', 'Slowest car']], bands: [[10, '10 seconds or more'], [8, '8 to 10 seconds'], [6, '6 to 8 seconds'], [4, '4 to 6 seconds'], [-Infinity, 'Under 4 seconds', 'From 0 to 100 km/h']], none: ['Time not published'] },
  { k: 'power', head: 'Power', unit: 'hp', w: 112, best: true, value: (r) => r.car.hp, sorts: [['power', 'Most powerful'], ['power-low', 'Least powerful']], bands: [[500, '500 hp or more'], [300, '300 to 500 hp'], [200, '200 to 300 hp'], [-Infinity, 'Under 200 hp']], none: ['Power not published'] },
  { k: 'boot', head: 'Boot', unit: 'litres', w: 112, usual: true, best: true, value: (r) => r.car.boot, sorts: [['boot', 'Biggest boot'], ['boot-low', 'Smallest boot']], bands: [[700, '700 litres or more'], [550, '550 to 700 litres'], [450, '450 to 550 litres'], [350, '350 to 450 litres'], [-Infinity, 'Under 350 litres']], none: ['Boot size not published'] },
  { k: 'length', head: 'Length', unit: 'metres', w: 112, value: (r) => r.car.L, sorts: [['longest', 'Longest car'], ['shortest', 'Shortest car']], bands: [[5100, 'Longer than 5.1 m', 'Tight in older mall parking'], [4800, '4.8 to 5.1 m'], [4500, '4.5 to 4.8 m'], [-Infinity, 'Shorter than 4.5 m', 'Easy to park']], none: ['Length not published'] },
  { k: 'ground', head: 'Ground gap', unit: 'mm', w: 116, best: true, value: (r) => r.car.ground, sorts: [['ground', 'Highest off the ground'], ['ground-low', 'Lowest to the ground']], bands: [[220, '220 mm or more off the ground'], [180, '180 to 220 mm off the ground'], [-Infinity, 'Under 180 mm off the ground']], none: ['Height off the ground not published'] },
  { k: 'drive', head: 'Wheels driven', w: 132, words: true, value: (r) => driveOf(r.car), sorts: [['4wd', 'Four-wheel drive first'], ['2wd', 'Two-wheel drive first']], bands: [[2, 'Four-wheel drive'], [1, 'Four-wheel drive on some trims'], [-Infinity, 'Two-wheel drive']], none: ['Drive not published'] },
  { k: 'stars', head: 'Crash test', w: 118, words: true, usual: true, value: (r) => { const s = num(r.car.ncap.stars); return s ? s + (strictTest(r.car) ? 0.5 : 0) : null; }, sorts: [['safety', 'Best crash test'], ['safety-low', 'Lowest crash test']], bands: [[5.5, '5 stars from Euro NCAP or ANCAP', 'The strictest tests'], [5, '5 stars from another test'], [-Infinity, 'Fewer than 5 stars']], none: ['No crash test found'] },
  { k: 'warranty', head: 'Warranty', unit: 'years', w: 112, value: (r) => num(r.car.brand.uae?.warranty_vehicle?.years), sorts: [['warranty', 'Longest warranty'], ['warranty-short', 'Shortest warranty']], bands: [[10, '10 years or more'], [7, '7 to 9 years'], [5, '5 or 6 years'], [-Infinity, 'Under 5 years']], none: ['Warranty not published'] },
  { k: 'phone', head: 'CarPlay or Android Auto', w: 138, words: true, value: (r) => phoneOf(r.car), sorts: [['carplay', 'With CarPlay first'], ['carplay-no', 'Without CarPlay first']], bands: [[2, 'With CarPlay or Android Auto'], [1, 'On some trims'], [-Infinity, 'Without CarPlay or Android Auto']], none: ['CarPlay not confirmed'] },
  { k: 'launch', head: 'UAE launch', w: 128, words: true, value: (r) => monthsOf(r.car.raw.uae_launch), sorts: [['newest', 'Newest in the UAE'], ['oldest', 'Longest in the UAE']], none: ['Launch date not known'] },
];
export const column = Object.fromEntries(COLUMNS.map((c) => [c.k, c])) as Record<ColKey, Column>;
export const USUAL = COLUMNS.filter((c) => c.usual).map((c) => c.k);

export interface Sort { col: Column; up: boolean; label: string; name: string; other: string }
/** By the name used in the address bar. */
export const SORTS: Record<string, Sort> = Object.fromEntries(
  COLUMNS.flatMap((col) => col.sorts.map(([name, label], i) => [name, { col, name, label, up: i === 0 ? !!col.low || col.k === 'name' : !(col.low || col.k === 'name'), other: col.sorts[1 - i][0] }])),
);
/** The ones in the menu, in this order. */
export const SORT_MENU = ['score', 'newest', 'price', 'month', 'range', 'boot', 'fastest', 'longest', 'shortest'];
