/** Which cars fit, in what order, under which headings. Plain functions: they run at build time, in the browser and in the tests. */
import { ownership, type CostInputs } from '@/lib/cost';
import { cheapest, feature, leadTrims, testName } from '@/lib/engine';
import { aed, date, listOf, num, round10 } from '@/lib/format';
import { withVat } from '@/lib/ontheroad';
import type { CarPics } from '@/lib/pictures';
import { nameFit } from '@/lib/search';
import type { Car, Criterion, Parts, Scored } from '@/lib/types';
import { active, without, type Ask, type FilterKey } from './ask';
import { monthsOf, noPlug, SORTS, whole, type Row, type Sort } from './columns';

/* ---------- rows ---------- */
const THING: Partial<Record<Criterion, string>> = { brand: 'brand strength', price: 'price', safety: 'crash safety', resale: 'resale value', reliability: 'reliability', warranty: 'warranty', range: 'range', software: 'software', space: 'space', tech: 'comfort', perf: 'power' };
export function strongText(p: Parts) {
  const e = (Object.keys(THING) as Criterion[]).map((k) => [THING[k]!, p[k].s] as const).sort((a, b) => b[1] - a[1]);
  return `Strongest on ${e[0][0]} and ${e[1][0]}. Weakest on ${e[e.length - 1][0]}.`;
}
export const rowOf = (car: Car, s: Scored, pics: CarPics | undefined, costs: CostInputs): Row => {
  const monthOf = (t: Car) => round10(ownership(t, costs)?.perMonth ?? null), lead = cheapest(leadTrims(car));
  return { id: car.id, car: lead, total: s.total, month: monthOf(lead), pics, strong: strongText(s.parts), monthOf };
};
const showing = (r: Row, t: Car): Row => (t === r.car ? r : { ...r, car: t, month: r.monthOf ? r.monthOf(t) : r.month });
/** Which of the trims that fit is shown: the cheapest one, or the one that does best at what the list is sorted by. */
function lead(r: Row, ok: Car[], s: Sort): Car {
  const first = cheapest(ok);
  if (s.name !== s.col.sorts[0][0] || first.priceFrom == null) return first;
  const at = (t: Car) => { const v = s.col.value(showing(r, t)); return v == null ? Infinity : s.up ? v : -v; };
  return ok.filter((t) => t.priceFrom != null).reduce((a, b) => (at(b) < at(a) || (at(b) === at(a) && b.priceFrom! < a.priceFrom!) ? b : a), first);
}

/* ---------- filters ---------- */
type Check = boolean | null; // null: not published
/** How well a name fits what was typed: 3 in the name, 2 with the brand, 1 all the words somewhere, 0 not at all. */
export const named = (c: Car, q: string) => nameFit(c.name, c.brand.name, q);
/** Only the best kind of match counts: "tank" should not list every car of the company that makes Tank. */
const bestMatch = (rows: Row[], q: string) => (q.trim() ? Math.max(1, ...rows.map((r) => named(r.car, q))) : 0);
const FUEL: Record<Ask['fuel'], (c: Car) => boolean> = { '': () => true, petrol: noPlug, plug: (c) => c.plug, electric: (c) => c.pt === 'BEV', anyplug: (c) => !noPlug(c), hybrid: (c) => c.pt === 'HEV' };
const TEST: Record<FilterKey, (t: Car, a: Ask, saved: string[], match: number) => Check> = {
  bodies: (t, a) => a.bodies.includes(t.body),
  max: (t, a) => {
    if (t.priceFrom != null) return t.priceFrom <= a.max!;
    // a version without a price costs at least as much as the cheapest one that has a price
    const from = t.base?.trims?.map((x) => x.priceFrom).filter((x): x is number => x != null) ?? [];
    return from.length && Math.min(...from) > a.max! ? false : null;
  },
  seats: (t, a) => (t.seats.length ? t.seats.some((s) => a.seats.includes(s)) : null),
  fuel: (t, a) => FUEL[a.fuel](t),
  brands: (t, a) => a.brands.includes(t.brand.id),
  range: (t, a) => (noPlug(t) ? false : t.real == null ? null : t.real >= a.range!),
  phone: (t) => { const v = [feature(t.f.carplay), feature(t.f.aa)]; return v.includes('yes') || v.includes('some') ? true : v.includes('unknown') ? null : false; },
  stars: (t) => (num(t.ncap.stars) ?? 0) >= 5,
  warranty: (t) => { const y = num(t.brand.uae?.warranty_vehicle?.years); return y == null ? null : y >= 5; },
  awd: (t) => t.awd,
  fast: (t) => (noPlug(t) ? false : t.dc == null ? null : t.dc > 0),
  now: (t) => t.status === 'sale',
  saved: (t, _, saved) => saved.includes(t.base?.id ?? t.id),
  q: (t, a, _, match) => named(t.base ?? t, a.q) >= match,
};
const MISSING: Partial<Record<FilterKey, string>> = { max: 'the price', seats: 'the number of seats', range: 'the electric range', phone: 'CarPlay', warranty: 'the warranty', awd: 'four-wheel drive', fast: 'fast charging' };

export interface Fit {
  row: Row;
  /** what is not published, when the car only might fit */
  missing?: FilterKey[];
}
export function fitOf(row: Row, a: Ask, keys: FilterKey[], saved: string[], match: number): Fit | null {
  const car = whole(row), all = car.trims ?? [car], ok: Car[] = [], may: [Car, FilterKey[]][] = [];
  for (const t of all) {
    const missing: FilterKey[] = [];
    let out = false;
    for (const k of keys) { const c = TEST[k](t, a, saved, match); if (c === false) { out = true; break; } if (c === null) missing.push(k); }
    if (out) continue;
    if (missing.length) may.push([t, missing]); else ok.push(t);
  }
  if (ok.length) return { row: showing(row, lead(row, ok, SORTS[a.sort])) };
  if (!may.length) return null;
  const [t, missing] = may.reduce((x, y) => (y[1].length < x[1].length ? y : x));
  return { row: showing(row, t), missing };
}
export interface Picked { fits: Fit[]; maybe: Fit[]; missing: string }
export function pick(rows: Row[], a: Ask, saved: string[]): Picked {
  const keys = active(a), match = bestMatch(rows, a.q), fits: Fit[] = [], maybe: Fit[] = [];
  for (const r of rows) { const f = fitOf(r, a, keys, saved, match); if (f) (f.missing ? maybe : fits).push(f); }
  const by = sorter(SORTS[a.sort]);
  fits.sort((x, y) => by(x.row, y.row));
  maybe.sort((x, y) => by(x.row, y.row));
  return { fits, maybe, missing: listOf([...new Set(maybe.flatMap((f) => f.missing!))].map((k) => MISSING[k]!), 'or') };
}
export const missingText = (m: FilterKey[]) => { const s = listOf(m.map((k) => MISSING[k]!.replace(/^the /, '')), 'and'); return `Not published: ${s}`; };

/** For an empty or short list: which single filter keeps the most cars out. */
export function loosen(rows: Row[], a: Ask, saved: string[]) {
  const match = bestMatch(rows, a.q);
  const n = (x: Ask) => { const keys = active(x); return rows.reduce((s, r) => { const f = fitOf(r, x, keys, saved, match); return s + (f && !f.missing ? 1 : 0); }, 0); };
  return active(a).map((k) => ({ k, n: n(without(a, k)) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n);
}

/* ---------- order and headings ---------- */
export function sorter(s: Sort) {
  const byName = (a: Row, b: Row) => a.car.name.localeCompare(b.car.name, 'en');
  if (s.col.k === 'name') return (a: Row, b: Row) => byName(a, b) * (s.up ? 1 : -1);
  return (a: Row, b: Row) => {
    const x = s.col.value(a), y = s.col.value(b);
    if (x !== y) { if (x == null) return 1; if (y == null) return -1; return s.up ? x - y : y - x; }
    return b.total - a.total || byName(a, b);
  };
}
export interface Head { k: string; title: string; note?: string }
/** The heading a car goes under. "checked" is the day the data was last read. */
export function headOf(r: Row, s: Sort, checked: string): Head {
  const { col } = s, v = col.value(r);
  if (col.k === 'name') { const l = r.car.name[0].toUpperCase(), az = /[A-Z]/.test(l); return { k: az ? l : '0', title: az ? l : 'Numbers' }; }
  if (v == null) return { k: 'none', title: col.none?.[0] ?? 'Not published', note: col.none?.[1] };
  if (col.k === 'launch') {
    const from = monthsOf(checked)! - 2, y = Math.floor(v / 12), recent = Math.floor(from / 12);
    if (v >= from) return { k: 'new', title: `Since ${date(`${recent}-${String((from % 12) + 1).padStart(2, '0')}`)}`, note: 'The newest, some of them still on pre-order' };
    if (y <= recent - 3) return { k: 'old', title: `${recent - 3} and before` };
    return { k: String(y), title: y === recent ? `Earlier in ${y}` : String(y) };
  }
  const b = col.bands!.find(([at]) => v >= at)!;
  return { k: String(b[0]), title: b[1], note: b[2] };
}
export interface Chapter extends Head { n: number; fits: Fit[] }
export function chapters(p: Picked, a: Ask, checked: string): Chapter[] {
  const s = SORTS[a.sort], out: Chapter[] = [];
  for (const f of p.fits) {
    const h = headOf(f.row, s, checked);
    if (out[out.length - 1]?.k !== h.k) out.push({ ...h, n: 0, fits: [] });
    const c = out[out.length - 1];
    c.n++; c.fits.push(f);
  }
  if (a.sort === 'score' && p.fits.length > 1) out[0].note = `The highest score${active(a).length ? ' here' : ''} is ${Math.round(p.fits[0].row.total)}`;
  if (a.maybe && p.maybe.length) out.push({ k: 'maybe', title: 'Might fit', note: 'Something you asked for is not published. Ask the dealer', n: p.maybe.length, fits: p.maybe });
  return out;
}

/* ---------- what a card says besides the usual ---------- */
/** The figure the list is sorted by, in words. */
export function factOf(r: Row, s: Sort): string {
  const c = r.car, km = (x: number) => `${x.toLocaleString('en-US')} km`;
  switch (s.col.k) {
    case 'launch': return c.raw.uae_launch ? `UAE launch: ${date(c.raw.uae_launch)}` : '';
    case 'range': return noPlug(c) ? '' : c.real ? `About ${km(round10(c.real)!)} on battery in summer` : 'Electric range not published';
    case 'total': return c.totalReal ? `About ${km(round10(c.totalReal)!)} on a full ${c.pt === 'BEV' ? 'battery' : noPlug(c) ? 'tank' : 'battery and tank'}` : '';
    case 'charging': return noPlug(c) ? '' : c.dc ? `Charges at up to ${c.dc} kW` : c.dc === 0 ? 'No fast charging' : '';
    case 'boot': return c.boot ? `${c.boot.toLocaleString('en-US')} litre boot` : '';
    case 'acc': return c.acc ? `0 to 100 km/h in ${c.acc} seconds` : '';
    case 'power': return c.hp ? `${c.hp} hp` : '';
    case 'length': return c.L ? `${(c.L / 1000).toFixed(2)} m long` : '';
    case 'ground': return c.ground ? `${c.ground} mm off the ground` : '';
    case 'stars': return c.ncap.stars ? `${c.ncap.stars} stars, ${testName(c)} ${c.ncap.year ?? ''}`.trim() : '';
    case 'warranty': return c.brand.uae?.warranty_vehicle?.text ? `Warranty: ${c.brand.uae.warranty_vehicle.text}` : '';
    default: return '';
  }
}
/** Says which trim the figures are for, unless it is simply the cheapest one. */
export function trimText(r: Row) {
  const t = r.car, low = t.base?.priceFrom;
  if (!t.base || (t.base.trims?.length ?? 0) < 2 || (low == null ? t.trimIndex === 0 : t.priceFrom === low)) return '';
  return `This is the ${t.trimName}.${low != null ? ` The cheapest trim is ${aed(low)}.` : ''}`;
}
/** A price that passes the limit, but might not if VAT comes on top. */
export function vatText(f: Fit, max: number | null) {
  const v = max && withVat(f.row.car);
  return v && v > max ? `Could be ${aed(v)}: the source does not say if VAT is included` : '';
}
