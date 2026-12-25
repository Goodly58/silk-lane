/** The rows of the comparison table. A value that is not known is written out, never left empty and never guessed. */
import { keptAfter3, ownership, type CostInputs } from '@/lib/cost';
import { answer, feature, FEATURES, partWord, POWER_HELP, powerWord, riskWord, STATUS_LABEL, strictTest, testName, warnings } from '@/lib/engine';
import { chargeHours, hoursText, roundHours } from '@/lib/charge';
import { aed, clamp, int, listOf, num, pct, plural, round10 } from '@/lib/format';
import { yardstick, type Market } from '@/lib/market';
import { withVat } from '@/lib/ontheroad';
import type { Tri, Warranty } from '@/lib/types';
import { besideInBay, bootDoubt, casesText, fullHouse, metres, mirrorsCounted, suitcases } from '@/features/size/measure';
import type { Column } from './state';

export interface Cell {
  v: string;
  sub?: string;
  /** the figure behind the words, used to find the best one */
  n?: number | null;
  mark?: Tri;
  list?: string[];
  /** false when the value is not known */
  known?: boolean;
}
export interface Context { costs: CostInputs; market: Market | null; quotes: Record<string, number>; /** the trim each quote is for, when known */ quoteTrims: Record<string, number> }
export interface Row {
  k: string;
  label: string;
  help?: string;
  better?: 'high' | 'low';
  /** left out without a word when nobody has a value */
  quiet?: boolean;
  /** always shown, also when only the differences are asked for */
  keep?: boolean;
  cell: (c: Column, x: Context) => Cell;
}
export interface Group { k: string; label: string; rows: Row[] }

const NONE: Cell = { v: 'Not published', known: false };
const long = (mm: number) => `${metres(mm)} m`;
const one = (n: number) => Math.round(n * 10) / 10;
const fact = (v: number | null | undefined, text: (n: number) => string, sub?: string): Cell => (v == null ? NONE : { v: text(v), n: v, sub });
const tri = (t: Tri, yes = 'Yes', some = 'On some trims'): Cell => (t === 'unknown' ? NONE : { v: { yes, some, no: 'No' }[t], mark: t });
const featureRow = (k: string, label?: string): Row => {
  const f = FEATURES.find((x) => x.k === k)!;
  return {
    k, label: label ?? f.label, help: f.help || undefined,
    cell: ({ m }) => {
      const t = feature(m.f[k]), wireless = /wireless/i.test(String(m.f[k]));
      return tri(t, wireless ? 'Yes, without a cable' : 'Yes', m.trimName ? 'Optional' : undefined);
    },
  };
};
function cover(w: Warranty | undefined): Cell {
  const years = num(w?.years), km = num(w?.km), endless = !!w?.unlimited;
  if (/lifetime/i.test(w?.text ?? '') && years == null) return { v: 'For life', n: 99e7, sub: 'Ask for the conditions in writing' };
  if (years == null) return NONE;
  if (years === 0) return { v: 'None from the maker', n: 0, sub: 'Ask the seller what they cover' };
  return { v: plural(years, 'year'), n: years * 1e7 + (endless ? 9e6 : (km ?? 0)), sub: endless ? 'No distance limit' : km ? `or ${int(km)} km` : 'Distance limit not published' };
}
const own = (c: Column, x: Context) => ownership(c.m, x.costs);
/** hours to fill the battery on a 7.4 kW home charger, or slower if the car takes less */
function homeHours({ m }: Column): number | null {
  const ac = num(m.raw.ac_kw);
  return m.battery && ac ? roundHours(chargeHours(m.battery, Math.min(ac, 7.4))) : null;
}
const PLUG_NONE: Cell = { v: 'No plug' };
/** Imports are sold by traders, who may well have a showroom, but it is not the maker's. */
const NO_DEALER: Cell = { v: 'No official one', n: 0, sub: 'Independent traders sell it' };

export const GROUPS: Group[] = [
  {
    k: 'price', label: 'Price and cost', rows: [
      {
        k: 'price', label: 'Price', better: 'low', keep: true, help: 'The list price of the trim you picked, before any discount.',
        cell: ({ m }) => {
          if (m.priceFrom == null) return { v: 'Price not out yet', known: false };
          const v = withVat(m);
          return { v: aed(m.priceFrom), n: m.priceFrom, sub: v ? `The source does not say if VAT is included. With VAT: ${aed(v)}` : m.vatAdded ? 'We added 5% VAT to the listed price' : 'VAT included' };
        },
      },
      { k: 'quote', label: 'The price you were quoted', quiet: true, cell: (c, x) => (x.quotes[c.id] ? x.quoteTrims[c.id] != null && x.quoteTrims[c.id] !== c.m.trimIndex ? { v: 'Typed for another trim', sub: `${aed(x.quotes[c.id])} for the ${c.car.trims?.[x.quoteTrims[c.id]]?.trimName ?? 'other one'}`, known: false } : { v: aed(x.quotes[c.id]), n: x.quotes[c.id], sub: c.m.priceFrom ? (x.quotes[c.id] === c.m.priceFrom ? 'Same as the list price' : `${aed(Math.abs(c.m.priceFrom - x.quotes[c.id]))} ${x.quotes[c.id] < c.m.priceFrom ? 'under' : 'over'} the list price`) : undefined } : { v: 'No quote typed yet', known: false }) },
      {
        k: 'aim', label: 'A good price to pay', quiet: true, help: 'Halfway between the list price and what nearly new ones ask on Dubizzle. We have this for some brands only.',
        cell: (c, x) => {
          const y = x.market ? yardstick(x.market, c.m) : null;
          if (!y || y.good == null || y.nearlyNew == null) return { v: 'No second-hand prices yet', known: false };
          return { v: y.scarce ? 'About the list price' : `${aed(y.good)} or less`, sub: y.basis === 'b' ? `A guess from other cars of the brand: nearly new ones may ask about ${aed(y.nearlyNew)}` : `Nearly new ones ask about ${aed(y.nearlyNew)}, from ${plural(y.ads, 'ad')}` };
        },
      },
      { k: 'month', label: 'Cost to own, a month', better: 'low', help: 'Our estimate of everything together: the value the car loses, insurance, charging or fuel, and servicing. Registration and Salik are not counted.', cell: (c, x) => { const o = own(c, x); return o ? { v: aed(Math.round(o.perMonth / 10) * 10), n: Math.round(o.perMonth / 10) * 10, sub: 'Estimate' } : { v: 'Needs a price first', known: false }; } },
      { k: 'loss', label: 'Value it loses', better: 'low', help: 'An estimate from how the brand holds its value in the UAE. There are few used cars to go by, so treat it as a rough guide.', cell: (c, x) => { const o = own(c, x); return o ? { v: aed(Math.round(o.loss / 500) * 500), n: Math.round(o.loss / 500) * 500, sub: `Estimate, over ${plural(x.costs.years, 'year')}` } : { v: 'Needs a price first', known: false }; } },
      { k: 'energy', label: 'Charging and fuel, a month', better: 'low', cell: (c, x) => { const o = own(c, x); if (!o) return { v: 'Needs a price first', known: false }; const v = Math.round(o.energy / (x.costs.years * 12) / 10) * 10; return { v: aed(v), n: v, sub: o.fuelGuessed ? 'Rough estimate: fuel use is not published' : 'Estimate' }; } },
      { k: 'insurance', label: 'Insurance, a year', better: 'low', help: 'An estimate: a share of what the car is worth each year. Ask for a quote before you sign.', cell: (c, x) => { const o = own(c, x); if (!o) return { v: 'Needs a price first', known: false }; const v = Math.round(o.insurance / x.costs.years / 100) * 100; return { v: aed(v), n: v, sub: 'Estimate' }; } },
    ],
  },
  {
    k: 'size', label: 'Size and space', rows: [
      { k: 'seats', label: 'Seats', cell: ({ m }) => (m.seats.length ? { v: listOf([...m.seats].sort((a, b) => a - b).map(String), 'or'), n: m.seatsMax } : NONE) },
      {
        k: 'boot', label: 'Boot', better: 'high', help: 'Makers do not all measure in the same way. In a car with three rows, this is the space with the back row folded.',
        cell: ({ m }) => {
          const full = fullHouse(m);
          if (m.boot == null) return full ? { v: `${int(m.bootThird!)} litres`, sub: 'With every seat in use' } : NONE;
          const v = `${int(m.boot)} litres`, doubt = bootDoubt(m);
          return doubt ? { v, sub: `${doubt}${full ? `. ${full}` : ''}` } : { v, n: m.boot, sub: casesText(suitcases(m.boot)) };
        },
      },
      { k: 'frunk', label: 'Storage under the bonnet', better: 'high', cell: ({ m }) => { const n = num(m.raw.frunk_l); return n == null ? NONE : n === 0 ? { v: 'None', n: 0 } : { v: `${int(n)} litres`, n }; } },
      { k: 'wb', label: 'Between the front and back wheels', better: 'high', help: 'A longer distance here usually means more legroom inside.', cell: ({ m }) => fact(m.WB, long) },
      { k: 'L', label: 'Length', cell: ({ m }) => fact(m.L, long) },
      { k: 'W', label: 'Width without mirrors', cell: ({ m }) => fact(m.W, long, mirrorsCounted(m) ? 'This seems to include the mirrors' : undefined) },
      { k: 'H', label: 'Height', cell: ({ m }) => fact(m.H, long) },
      { k: 'bay', label: 'Free space in a parking bay', better: 'high', help: 'On each side of the car, in a normal bay that is 2.5 m wide.', cell: ({ m }) => fact(besideInBay(m), (n) => `${n} cm each side`) },
    ],
  },
  {
    k: 'range', label: 'Range, charging and fuel', rows: [
      { k: 'pt', label: 'Runs on', help: 'Electric cars run on a battery only. Plug-in hybrids and range extenders have a battery you charge, and a petrol engine for long trips.', cell: ({ m }) => ({ v: powerWord(m), sub: m.pt === 'ICE' && m.diesel ? 'Diesel only. No plug.' : POWER_HELP[m.pt] }) },
      {
        k: 'real', label: 'On battery alone, in summer', better: 'high', help: 'Our estimate with the air conditioning on. Heat takes about a fifth of the range.',
        cell: ({ m }) => {
          if (m.pt === 'ICE' || m.pt === 'HEV') return PLUG_NONE;
          if (m.real == null) return NONE;
          const official = m.pt === 'BEV' ? m.rangeOfficial : m.evOfficial;
          return { v: `About ${int(round10(m.real)!)} km`, n: round10(m.real), sub: official ? `The official figure is ${int(official)} km` : undefined };
        },
      },
      { k: 'total', label: 'Before you have to stop', better: 'high', help: 'With a full battery, a full tank, or both.', cell: ({ m }) => (m.totalReal == null ? NONE : { v: `About ${int(round10(m.totalReal)!)} km`, n: round10(m.totalReal), sub: m.pt === 'BEV' ? 'Full battery' : m.plug ? 'Full battery and full tank' : 'Full tank' }) },
      { k: 'l100', label: 'Fuel for 100 km', better: 'low', help: 'For plug-in cars: once the battery is empty.', cell: ({ m }) => (m.pt === 'BEV' ? { v: 'No petrol' } : fact(m.l100, (n) => `${one(n)} litres${m.diesel ? ' of diesel' : ''}`)) },
      { k: 'kwh', label: 'Battery size', cell: ({ m }) => (m.pt === 'ICE' ? { v: 'No drive battery' } : fact(m.battery, (n) => `${one(n)} kWh`)) },
      { k: 'dc', label: 'Fastest public charging', better: 'high', help: 'The highest speed the car can take. The charger has to be that strong too.', cell: ({ m }) => (m.pt === 'ICE' || m.pt === 'HEV' ? PLUG_NONE : m.dc === 0 ? { v: 'No fast charging', n: 0 } : fact(m.dc, (n) => `${m.dcEstimated ? 'About ' : ''}${int(n)} kW`)) },
      { k: 'home', label: 'Full charge at home', better: 'low', help: 'From empty, on a normal 7.4 kW wall charger. It takes longer if the car itself charges slower than that.', cell: (c) => (c.m.pt === 'ICE' || c.m.pt === 'HEV' ? PLUG_NONE : fact(homeHours(c), (n) => `About ${hoursText(n).join(' ')}`)) },
    ],
  },
  {
    k: 'power', label: 'Performance and rough roads', rows: [
      { k: 'acc', label: '0 to 100 km/h', better: 'low', cell: ({ m }) => fact(m.acc, (n) => `${one(n)} seconds`) },
      { k: 'hp', label: 'Power', better: 'high', cell: ({ m }) => fact(m.hp, (n) => `${int(n)} hp`) },
      { k: 'nm', label: 'Pulling force', better: 'high', help: 'Torque. More of it helps when you overtake, tow or climb a dune.', cell: ({ m }) => fact(m.nm, (n) => `${int(n)} Nm`) },
      { k: 'awd', label: 'Four-wheel drive', cell: ({ m }) => (m.awd == null ? NONE : tri(m.awd ? 'yes' : 'no')) },
      { k: 'ground', label: 'Space under the car', better: 'high', help: 'Ground clearance. More helps on sand, speed bumps and steep ramps.', cell: ({ m }) => fact(m.ground, (n) => `${(n / 10).toFixed(1).replace(/\.0$/, '')} cm`) },
      { ...featureRow('diff_lock') },
      { ...featureRow('offroad_modes') },
      { k: 'tow', label: 'Towing weight', better: 'high', cell: ({ m }) => fact(num(m.raw.tow_kg), (n) => (n ? `${int(n)} kg` : 'No towing')) },
    ],
  },
  {
    k: 'comfort', label: 'Comfort and tech', rows: [
      { ...featureRow('carplay') },
      { ...featureRow('aa') },
      { k: 'arabic', label: 'Arabic menus', cell: ({ car }) => tri(answer(car.brand.uae?.arabic_ui), 'Yes', 'Partly') },
      { k: 'ota', label: 'Updates over the air', help: 'New software arrives through the internet, without a visit to the dealer.', cell: ({ car }) => tri(answer(car.brand.uae?.ota_updates), 'Yes', 'Some') },
      ...['vent_seats', 'massage', 'pano_roof', 'fridge', 'rear_screen', 'hud', 'air_susp', 'v2l', 'heat_pump'].map((k) => featureRow(k)),
      { k: 'audio', label: 'Sound system', cell: ({ m }) => { const a = m.f.audio == null ? '' : String(m.f.audio).trim(); return !a || /^(null|unknown|true|false|no|none)$/i.test(a) ? NONE : { v: a }; } },
    ],
  },
  {
    k: 'safety', label: 'Safety', rows: [
      {
        k: 'ncap', label: 'Crash test', better: 'high', keep: true, help: 'Euro NCAP and ANCAP are the hardest tests. ASEAN, Latin and Chinese tests are easier, so their stars count for less.',
        cell: ({ m }) => {
          const st = num(m.ncap.stars);
          if (!st) return { v: 'No test found', known: false };
          return { v: plural(st, 'star'), n: m.parts.safety.s, sub: `${testName(m)}${m.ncap.year ? ` ${m.ncap.year}` : ''}${strictTest(m) ? '' : ', an easier test'}${m.ncap.other ? ', done on a different car' : ''}` };
        },
      },
      { ...featureRow('cam360') },
      { ...featureRow('noa') },
      { ...featureRow('lidar') },
    ],
  },
  {
    k: 'cover', label: 'Warranty and service', rows: [
      { k: 'wv', label: 'Cover on the car', better: 'high', help: 'It ends when the years or the distance run out, whichever comes first.', cell: ({ car }) => cover(car.brand.uae?.warranty_vehicle) },
      { k: 'wb', label: 'Cover on the battery', better: 'high', cell: ({ car, m }) => (m.pt === 'ICE' ? { v: 'No drive battery' } : cover(car.brand.uae?.warranty_battery)) },
      { k: 'centres', label: 'Service centres in the UAE', better: 'high', cell: ({ car, m }) => { if (m.status === 'grey') return NO_DEALER; const n = num(car.brand.uae?.service_centres); return n == null ? NONE : { v: n ? int(n) : 'None listed yet', n }; } },
      { k: 'rooms', label: 'Showrooms in the UAE', better: 'high', cell: ({ car, m }) => { if (m.status === 'grey') return NO_DEALER; const n = num(car.brand.uae?.showrooms); return n == null ? NONE : { v: n ? int(n) : 'None listed yet', n }; } },
      { k: 'dealer', label: 'Dealer', cell: ({ car }) => (car.brand.calib?.dealer_short ? { v: car.brand.calib.dealer_short } : NONE) },
    ],
  },
  {
    k: 'brand', label: 'Brand', rows: [
      { k: 'risk', label: 'Risk of the brand leaving', better: 'low', help: 'Our judgement, from sales, money and how the dealer network is doing. If a brand leaves, parts and resale suffer.', cell: ({ car }) => { const r = num(car.brand.exit_risk); return r == null ? NONE : { v: riskWord(r), n: r }; } },
      { k: 'kept', label: 'Value left after three years', better: 'high', help: 'An estimate. A Toyota keeps about 70 to 80 percent.', cell: ({ m }) => { const k = Math.round(keptAfter3(m) * 100); return { v: pct(k / 100), n: k, sub: 'Estimate' }; } },
      { k: 'reliable', label: 'Reliability', better: 'high', help: 'From quality surveys, recalls and what owners say. Many of these cars are too new for a long record.', cell: ({ m }) => { const s = clamp(m.parts.reliability.s, 0, 10); return { v: partWord(s), n: s, sub: `${s.toFixed(1)} out of 10` }; } },
      { k: 'status', label: 'Can you buy it now?', cell: ({ m }) => ({ v: m.status === 'sale' ? 'Yes, on sale' : STATUS_LABEL[m.status] }) },
      { k: 'check', label: 'Check before you sign', keep: true, cell: ({ m }) => { const w = warnings(m).slice(0, 4).map((x) => x.text); return w.length ? { v: '', list: w } : { v: 'Nothing serious found' }; } },
    ],
  },
];

/** Which columns hold the best value of a row: none when they are all equal, or when there is only one figure to go by. */
export function bestOf(cells: Cell[], better: Row['better']): boolean[] {
  const known = cells.filter((c) => c.n != null && c.known !== false).map((c) => c.n!);
  if (!better || known.length < 2 || known.every((n) => n === known[0])) return cells.map(() => false);
  const top = better === 'high' ? Math.max(...known) : Math.min(...known);
  return cells.map((c) => c.known !== false && c.n === top);
}
export const sameCells = (cells: Cell[]) => cells.every((c) => c.v === cells[0].v && (c.sub ?? '') === (cells[0].sub ?? '') && (c.list ?? []).join() === (cells[0].list ?? []).join());
