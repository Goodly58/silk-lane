/**
 * The scoring engine. Pure functions, no DOM: the same code runs at build time and in the browser.
 * Every rule here is explained in plain words on the "How scores work" page.
 */
import { aedShort, clamp, maxOf, num, plural, ramp, round10, listOf } from './format';
import type {
  Answers, Body, Car, Criterion, Feature, Part, Parts, PriceSpan, Powertrain, RawBrand, RawCar,
  RawTrim, Scored, Status, Tri, Weights,
} from './types';

export const CRITERIA: { k: Criterion; label: string; short: string; w: number; why: string }[] = [
  { k: 'brand', label: 'Brand strength in the UAE', short: 'Brand', w: 18, why: 'If a brand leaves or fails, parts, updates and resale go with it.' },
  { k: 'price', label: 'Price', short: 'Price', w: 14, why: 'The biggest cost. Scored against your budget.' },
  { k: 'safety', label: 'Crash safety', short: 'Safety', w: 13, why: 'Euro NCAP and ANCAP results count more than China-only tests.' },
  { k: 'resale', label: 'Resale value', short: 'Resale', w: 10, why: 'Some Chinese cars lose value much faster than others here.' },
  { k: 'reliability', label: 'Reliability', short: 'Reliability', w: 10, why: 'Quality surveys, recalls and what owners report.' },
  { k: 'warranty', label: 'Warranty', short: 'Warranty', w: 8, why: 'Your cover while a young brand proves itself.' },
  { k: 'range', label: 'Range and charging', short: 'Range', w: 8, why: 'Summer heat cuts electric range by about a fifth.' },
  { k: 'software', label: 'Software and phone', short: 'Software', w: 7, why: 'CarPlay, Android Auto, Arabic and updates differ a lot.' },
  { k: 'space', label: 'Space', short: 'Space', w: 6, why: 'Cabin and boot size. Seats are a filter, not a score.' },
  { k: 'tech', label: 'Comfort and tech', short: 'Comfort', w: 4, why: 'Most are well equipped, so it rarely decides.' },
  { k: 'perf', label: 'Performance', short: 'Power', w: 2, why: 'Nearly all of them are quick enough.' },
  { k: 'offroad', label: 'Off-road ability', short: 'Off-road', w: 0, why: 'Only counts if you drive on sand or in wadis.' },
];
export const criterion = Object.fromEntries(CRITERIA.map((c) => [c.k, c])) as Record<Criterion, (typeof CRITERIA)[number]>;

export const FEATURES: { k: string; label: string; help: string }[] = [
  { k: 'carplay', label: 'Apple CarPlay', help: 'Your iPhone apps and maps on the car screen.' },
  { k: 'aa', label: 'Android Auto', help: 'Your Android apps and maps on the car screen.' },
  { k: 'hud', label: 'Head-up display', help: 'Speed and directions shown on the windscreen.' },
  { k: 'vent_seats', label: 'Cooled seats', help: 'Fans in the seats. Very useful in summer.' },
  { k: 'massage', label: 'Massage seats', help: '' },
  { k: 'cam360', label: '360 degree camera', help: 'A view from above for parking.' },
  { k: 'pano_roof', label: 'Panoramic roof', help: 'Large glass roof. Check that it has a shade.' },
  { k: 'fridge', label: 'Fridge', help: 'A cooled box between the seats.' },
  { k: 'rear_screen', label: 'Rear screen', help: 'A screen for people in the back.' },
  { k: 'air_susp', label: 'Air suspension', help: 'Softer ride and adjustable height. Costly to repair.' },
  { k: 'noa', label: 'Highway assist', help: 'Steers and changes lanes on highways while you watch. UAE cars often have less of it than in China.' },
  { k: 'lidar', label: 'Lidar', help: 'A laser sensor that helps the car see.' },
  { k: 'v2l', label: 'Power outlet from the battery', help: 'Run a kettle or a fan from the car.' },
  { k: 'heat_pump', label: 'Heat pump', help: 'Saves energy in cold weather. It matters little here.' },
  { k: 'diff_lock', label: 'Locking differential', help: 'Helps a stuck car get out of sand.' },
  { k: 'offroad_modes', label: 'Off-road modes', help: 'Sand, mud and rock settings.' },
];

export const STATUS_LABEL: Record<Status, string> = { sale: 'On sale', pre: 'Pre-order', ann: 'Announced', grey: 'Import only', disc: 'No longer sold' };
export const POWER_LABEL: Record<Powertrain, string> = { BEV: 'Electric', EREV: 'Range extender', PHEV: 'Plug-in hybrid', HEV: 'Hybrid', ICE: 'Petrol' };
/** Petrol engines and diesel engines are the same kind to the score, but people want to know which one it is, and diesel costs more. */
export const powerWord = (c: Car) => (c.pt === 'ICE' && c.diesel ? 'Diesel' : POWER_LABEL[c.pt]);
export const POWER_HELP: Record<Powertrain, string> = {
  BEV: 'Runs on a battery only. You charge it at home or at a public charger.',
  EREV: 'Electric motors drive the wheels. A petrol engine makes electricity when the battery is low.',
  PHEV: 'A battery you charge for daily driving, and a petrol engine for long trips.',
  HEV: 'A petrol car with a small battery that charges itself. You never plug it in.',
  ICE: 'A normal petrol engine (a few pickups use diesel).',
};
export const BODIES: Body[] = ['SUV', 'Off-roader', 'Sedan', 'MPV', 'Pickup', 'Hatch or wagon'];

/** How much each official test overstates range, against WLTP. */
export const CYCLE_FACTOR: Record<string, number> = { WLTP: 1, EPA: 1.12, NEDC: 0.86, CLTC: 0.78, 'UAE claim': 0.85, unknown: 0.85 };
export const SUMMER = 0.8;
export const VAT = 1.05;

export function cycleOf(c: unknown) {
  const s = String(c || '').toUpperCase();
  if (s.includes('WLT')) return 'WLTP';
  if (s.includes('CLTC')) return 'CLTC';
  if (s.includes('NEDC')) return 'NEDC';
  if (s.includes('EPA')) return 'EPA';
  if (s.includes('UAE')) return 'UAE claim';
  return 'unknown';
}
export function statusOf(s: unknown): Status {
  const t = String(s || '').toLowerCase();
  if (t.includes('grey')) return 'grey';
  if (t.includes('pre')) return 'pre';
  if (t.includes('announc')) return 'ann';
  if (t.includes('discont')) return 'disc';
  return 'sale';
}
export function bodyOf(b: unknown): Body {
  const t = String(b || '').toLowerCase();
  if (t.includes('off')) return 'Off-roader';
  if (t.includes('pick')) return 'Pickup';
  if (t.includes('mpv') || t.includes('van')) return 'MPV';
  if (/sedan|coupe|saloon/.test(t)) return 'Sedan';
  if (/hatch|wagon|estate|brake/.test(t)) return 'Hatch or wagon';
  return 'SUV';
}
/** Reads a feature value: true, false, null, or words such as "listed", "optional", "wireless". */
export function feature(v: Feature): Tri {
  if (v === true) return 'yes';
  if (v === false) return 'no';
  if (v == null) return 'unknown';
  const s = String(v).toLowerCase().trim();
  if (!s || /^(null|unknown|n\/?a|\?)$/.test(s)) return 'unknown';
  if (/^(no|none|false|not available|not offered)/.test(s)) return 'no';
  if (/some|partial|optional|select|option|depends|trim/.test(s)) return 'some';
  return 'yes';
}
export function answer(v: unknown): Tri {
  const s = String(v || '').toLowerCase();
  return s === 'yes' ? 'yes' : s === 'no' ? 'no' : s === 'some' || s === 'partial' ? 'some' : 'unknown';
}

const TRIM_KEYS = ['powertrain', 'diesel', 'seats', 'battery_kwh', 'range_km', 'ev_range_km', 'ev_cycle', 'total_range_km', 'total_cycle', 'fuel_tank_l', 'fuel_l100', 'dc_kw', 'ac_kw', 'v800', 'power_hp', 'torque_nm', 'accel_0_100', 'drive', 'boot_l', 'boot_l_third', 'ground_mm', 'tow_kg', 'dims', 'ncap', 'body'] as const;

/** What the brand offers for this very car. Some models are sold by another dealer or left out of a promise, and nobody looks after a private import. */
function brandFor(raw: RawCar, brand: RawBrand): RawBrand {
  if (raw.calib) brand = { ...brand, calib: { ...brand.calib, ...raw.calib } };
  const imported = statusOf(raw.uae_status) === 'grey', own = raw.brand_uae;
  if (!imported && !own) return brand;
  const { exit_risk, ...uae } = own ?? {};
  return { ...brand, exit_risk: exit_risk ?? brand.exit_risk, uae: { ...brand.uae, ...(imported ? { service_centres: 0, showrooms: 0, ota_updates: 'unknown', arabic_ui: 'unknown', app: undefined } : {}), ...uae } };
}
export function prepare(raw: RawCar, brand: RawBrand, trim?: { base: Car; index: number; t: RawTrim }): Car {
  if (!trim) brand = brandFor(raw, brand);
  if (raw.warranty || raw.warranty_battery) brand = { ...brand, uae: { ...brand.uae, warranty_vehicle: raw.warranty ? { extra: brand.uae?.warranty_vehicle?.extra, headline: brand.uae?.warranty_vehicle?.headline, ...raw.warranty } : brand.uae?.warranty_vehicle, warranty_battery: raw.warranty_battery ?? brand.uae?.warranty_battery } }; // some models get longer cover than the rest of the brand
  const ptRaw = String(raw.powertrain || 'BEV').toUpperCase();
  const pt = (['BEV', 'EREV', 'PHEV', 'HEV', 'ICE'].includes(ptRaw) ? ptRaw : 'BEV') as Powertrain;
  const plug = pt === 'PHEV' || pt === 'EREV';
  const pa = raw.price_aed || { from: null };
  const vatAdded = pa.vat_incl === false;
  const vf = vatAdded ? VAT : 1;
  let priceFrom = num(pa.from) != null ? Math.round(num(pa.from)! * vf) : null;
  let priceTo = num(pa.to) != null ? Math.round(num(pa.to)! * vf) : null;
  if (priceFrom != null && priceFrom < 20000) priceFrom = null;
  if (priceTo != null && (priceFrom == null || priceTo <= priceFrom)) priceTo = null;

  const seats = (Array.isArray(raw.seats) ? raw.seats : [raw.seats]).map(num).filter((x): x is number => !!x);
  const battery = maxOf(raw.battery_kwh);
  const rangeOfficial = num(raw.range_km?.value);
  const cycle = cycleOf(raw.range_km?.cycle);
  const factor = CYCLE_FACTOR[cycle] ?? 0.85;
  const tank = num(raw.fuel_tank_l);
  const l100 = num(raw.fuel_l100);
  let wltp: number | null = null, real: number | null = null, totalReal: number | null = null;
  let evOfficial: number | null = null, evWltp: number | null = null;
  if (pt === 'BEV') {
    wltp = rangeOfficial ? rangeOfficial * factor : null;
    real = wltp ? wltp * SUMMER : null;
    totalReal = real;
  } else if (plug) {
    evOfficial = num(raw.ev_range_km);
    const fe = CYCLE_FACTOR[cycleOf(raw.ev_cycle || raw.range_km?.cycle)] ?? 0.85;
    evWltp = evOfficial ? evOfficial * fe : null;
    real = evWltp ? evWltp * SUMMER : null;
    const total = num(raw.total_range_km);
    const ft = raw.total_cycle ? (CYCLE_FACTOR[cycleOf(raw.total_cycle)] ?? 0.85) : factor;
    if (total) totalReal = total * ft * 0.9;
    else if (tank && l100) totalReal = (real || 0) + (tank / l100) * 100 * 0.85;
  } else {
    totalReal = tank && l100 ? (tank / l100) * 100 * 0.85 : rangeOfficial || null;
  }
  const dc = num(raw.dc_kw);
  const d = raw.dims || {};
  const f = raw.f || {};
  const car: Car = {
    id: raw.id, raw, brand, name: raw.name, pt, plug, diesel: raw.diesel ?? /diesel/i.test(trim?.t.name ?? ''), vatAdded, vatUnknown: pa.vat_incl == null,
    priceFrom, priceTo, seats, seatsMax: seats.length ? Math.max(...seats) : null,
    battery, rangeOfficial, cycle, tank, l100, wltp, real, totalReal, evOfficial, evWltp,
    dc, dcEstimated: /~/.test(String(raw.dc_kw ?? '')),
    v800: raw.v800 === true ? true : raw.v800 === false ? false : dc != null && dc >= 350 ? true : null,
    hp: num(raw.power_hp), nm: num(raw.torque_nm), acc: num(raw.accel_0_100),
    L: num(d.l), W: num(d.w), H: num(d.h), WB: num(d.wb),
    boot: num(raw.boot_l), bootThird: seats.some((x) => x >= 6) ? num(raw.boot_l_third) : null, ground: num(raw.ground_mm),
    awd: f.awd === true || /awd|4wd|4x4|all.wheel/i.test(String(raw.drive || '')) ? true : f.awd === false ? false : null,
    f, body: bodyOf(raw.body), status: statusOf(raw.uae_status), ncap: raw.ncap || {},
    parts: null as unknown as Parts, trims: null,
    base: trim?.base ?? null, trimIndex: trim?.index ?? -1, trimName: trim ? trim.t.name || `Trim ${trim.index + 1}` : '',
    adds: trim?.t.adds ?? [], trimNote: trim?.t.note ?? '',
  };
  car.parts = fixedParts(car);
  if (!trim && raw.variants?.length) {
    const priced = raw.variants.some((t) => num(t.price) != null);
    car.trims = raw.variants.map((t, index) => prepare(overlay(raw, t, priced), brand, { base: car, index, t }));
    // what the car starts at is what its cheapest trim costs, with the same answer about VAT
    if (priced) {
      const low = cheapest(car.trims), top = Math.max(...car.trims.map((t) => t.priceFrom ?? 0));
      Object.assign(car, { priceFrom: low.priceFrom, priceTo: low.priceFrom != null && top > low.priceFrom ? top : null, vatAdded: low.vatAdded, vatUnknown: low.vatUnknown });
    }
  }
  return car;
}
/** A trim is the car's record with that trim's own price and specs laid over it. */
function overlay(raw: RawCar, t: RawTrim, priced: boolean): RawCar {
  const v = { ...raw } as RawCar & Record<string, unknown>;
  for (const k of t.unknown ?? []) (v as Record<string, unknown>)[k] = null; // the car's figure belongs to another trim
  for (const k of TRIM_KEYS) if (t[k] != null) (v as Record<string, unknown>)[k] = t[k];
  const pa = raw.price_aed || { from: null };
  v.price_aed = priced
    ? { ...pa, from: t.price ?? null, to: null, vat_incl: t.vat_incl === 'unclear' ? null : t.vat_incl ?? pa.vat_incl, source: t.price_source || pa.source }
    : { ...pa };
  v.f = { ...raw.f, ...(t.f || {}) };
  v.variants = null;
  return v;
}

const RISK_SCORE: Record<number, number> = { 1: 10, 2: 8.2, 3: 6, 4: 3.6, 5: 1.5 };
export const riskWord = (r: unknown) => ({ 1: 'Very low', 2: 'Low', 3: 'Medium', 4: 'High', 5: 'Very high' })[Math.round(num(r) ?? 0)] || 'Unknown';
export const strictTest = (c: Car) => /euro|ancap/i.test(String(c.ncap.body || ''));
/** "Euro NCAP", "C-NCAP", "ANCAP": the name of the crash test, spelled the way each body spells it. */
export const testName = (c: Car) => String(c.ncap.body || '').replace(/(Euro|ASEAN|Latin)\s*NCAP/i, '$1 NCAP').trim();
export function safetyText(c: Car) {
  const st = num(c.ncap.stars);
  if (!st) return 'No crash test found';
  const body = testName(c);
  return `${plural(st, 'star')}, ${body}${c.ncap.year ? ` ${c.ncap.year}` : ''}`;
}

const bare = (s?: string | null) => String(s ?? '').trim().replace(/\.$/, '');
/** Parts of the score that do not depend on what the buyer wants. */
export function fixedParts(m: Car): Parts {
  const b = m.brand, u = b.uae || {}, cal = b.calib || {};
  const S = {} as Parts;
  const risk = num(b.exit_risk), centres = num(u.service_centres);
  const rs = RISK_SCORE[Math.round(risk ?? 0)] ?? 5;
  const net = centres == null ? 4.5 : clamp(2 + 1.3 * centres, 0, 10);
  const imported = m.status === 'grey';
  S.brand = {
    s: 0.72 * rs * (imported ? 0.5 : 1) + 0.28 * net,
    why: imported ? 'Import only, so no dealer in the UAE looks after it.' : `${riskWord(risk)} risk of the brand leaving. ${centres == null ? 'Service centres not published.' : centres === 0 ? 'No service centre listed yet.' : `${plural(centres, 'service centre')} in the UAE.`}`,
  };

  const st = num(m.ncap.stars), strict = strictTest(m), year = num(m.ncap.year);
  let ss: number;
  if (!st) ss = 4.5;
  else if (strict) ss = st >= 5 ? (year && year < 2022 ? 9.2 : 10) : st >= 4 ? 7 : 4;
  else ss = st >= 5 ? 7.6 : st >= 4 ? 5.5 : 3;
  // stars earned by an earlier car, another drive or a better-equipped car say a little less about this one
  if (st && m.ncap.other) ss = Math.max(3, ss - 1.5);
  S.safety = { s: ss, why: `${safetyText(m)}${st && !strict ? '. An easier regional test' : ''}.${m.ncap.tested ? ` ${m.ncap.tested}` : st && m.ncap.other ? ' The car tested was not quite this one.' : ''}` };

  S.resale = { s: num(cal.resale) ?? 4.5, why: cal.resale_why || 'An estimate. There are few used cars to go by.' };
  S.reliability = { s: num(cal.reliability) ?? 5, why: cal.reliability_why || 'Little independent data yet.' };

  const wv = u.warranty_vehicle || {}, wb = u.warranty_battery || {};
  const vy = num(wv.years), by = num(wb.years), vk = num(wv.km), bk = num(wb.km);
  const vyS = vy == null ? 2 : vy >= 10 ? 5.5 : vy >= 8 ? 5 : vy >= 7 ? 4.4 : vy >= 6 ? 3.6 : vy >= 5 ? 2.6 : vy >= 4 ? 1.2 : 0;
  const vkS = (wv.unlimited ?? /unlimited/i.test(wv.text || '')) ? 1.5 : vk == null ? 0.6 : vk >= 200000 ? 1.3 : vk >= 150000 ? 1 : vk >= 120000 ? 0.7 : vk >= 100000 ? 0.5 : 0.3;
  const noBattery = m.pt === 'ICE';
  const byS = noBattery ? 1.6 : by == null ? 1 : by >= 10 ? 2.4 : by >= 8 ? 2 : by >= 7 ? 1.6 : by >= 6 ? 1.2 : 0.8;
  const bkS = noBattery ? 0.4 : (wb.unlimited ?? /unlimited|lifetime/i.test(wb.text || '')) ? 0.6 : bk == null ? 0.3 : bk >= 300000 ? 0.6 : bk >= 200000 ? 0.5 : bk >= 150000 ? 0.35 : 0.2;
  S.warranty = {
    s: clamp(vyS + vkS + byS + bkS + (/lifetime/i.test(wb.text || '') ? 0.4 : 0), 0, 10),
    why: `Car: ${bare(wv.text) || (vy ? `${vy} years` : 'not published')}.${noBattery ? '' : ` Battery: ${bare(wb.text) || (by ? `${by} years` : 'not published')}.`}`,
  };

  const cp = feature(m.f.carplay), aa = feature(m.f.aa);
  const cpS = cp === 'yes' ? (/wireless/i.test(String(m.f.carplay)) ? 3 : 2.3) : cp === 'some' ? 1.5 : cp === 'no' ? 0 : u.carplay === 'yes' ? 2 : u.carplay === 'some' ? 1.2 : 0.9;
  const aaS = aa === 'yes' ? (/wireless/i.test(String(m.f.aa)) ? 2 : 1.6) : aa === 'some' ? 1 : aa === 'no' ? 0 : u.android_auto === 'yes' ? 1.4 : u.android_auto === 'some' ? 0.8 : 0.6;
  const otaS = u.ota_updates === 'yes' ? 3 : u.ota_updates === 'partial' ? 1.6 : u.ota_updates === 'no' ? 0 : 1;
  const arS = u.arabic_ui === 'yes' ? 1.2 : u.arabic_ui === 'no' ? 0 : 0.5;
  const appS = u.app && !/^(no|none|null|unknown|not)\b/i.test(String(u.app)) ? 0.8 : 0.3;
  const say = (t: Tri, yes: string, some: string, no: string, unk: string) => ({ yes, some, no, unknown: unk })[t];
  S.software = {
    s: clamp(cpS + aaS + otaS + arS + appS, 0, 10),
    why: [
      say(cp, 'Has CarPlay.', 'CarPlay on some trims.', 'No CarPlay.', 'CarPlay not confirmed.'),
      say(answer(u.ota_updates), 'Updates over the air here.', 'Some updates over the air here.', 'No updates over the air here.', 'Updates here not confirmed.'),
      say(answer(u.arabic_ui), 'Arabic menus.', 'Some Arabic menus.', 'No Arabic menus.', ''),
    ].filter(Boolean).join(' '),
  };

  const wbS = m.WB ? ramp(m.WB, 2600, 3200) * 5 : 2.2;
  const bootS = m.boot == null ? 1.2 : m.boot >= 600 ? 2.5 : m.boot >= 450 ? 1.8 : m.boot >= 350 ? 1 : 0.5;
  const lS = m.L ? ramp(m.L, 4300, 5300) * 1.5 : 0.6;
  const hS = m.H ? ramp(m.H, 1450, 1900) : 0.4;
  S.space = {
    s: clamp(wbS + bootS + lS + hS, 0, 10),
    why: [m.L ? `${(m.L / 1000).toFixed(2)} m long` : '', m.WB ? `${(m.WB / 1000).toFixed(2)} m between the wheels` : '', m.boot != null ? `${m.boot} litre boot` : m.bootThird != null ? `${m.bootThird} litre boot with every seat in use` : 'boot size not published'].filter(Boolean).join(', ') + '.',
  };

  const keys = ['hud', 'massage', 'vent_seats', 'air_susp', 'cam360', 'noa', 'lidar', 'fridge', 'rear_screen', 'pano_roof', 'heat_pump', 'v2l'];
  let c = 0;
  const have: string[] = [];
  for (const k of keys) {
    const s = feature(m.f[k]);
    if (s === 'yes') { c += 1; have.push(FEATURES.find((x) => x.k === k)!.label); }
    else if (s === 'some') c += 0.5;
    else if (s === 'unknown') c += 0.25;
  }
  if (m.f.audio && !/^(no|none|standard|null|unknown)$/i.test(String(m.f.audio))) c += 1;
  S.tech = { s: clamp(c * 0.95, 0, 10), why: have.length ? `${listOf([have[0], ...have.slice(1, 5).map((x) => x.charAt(0).toLowerCase() + x.slice(1))])}.` : 'Few features published.', have };

  let ps = m.acc ? ramp(10 - m.acc, 0, 7) * 8 : m.hp ? ramp(m.hp, 150, 600) * 8 : 4;
  ps += m.hp ? ramp(m.hp, 150, 600) * 2 : 1;
  S.perf = { s: clamp(ps, 0, 10), why: `${m.hp ? `${m.hp} hp` : 'Power not published'}${m.acc ? `, 0 to 100 km/h in ${m.acc} s` : ''}.` };

  let os = 0;
  if (m.awd) os += 3;
  os += m.ground == null ? (m.body === 'Off-roader' ? 2 : 0.5) : m.ground >= 240 ? 3 : m.ground >= 210 ? 2 : m.ground >= 180 ? 1 : 0;
  if (feature(m.f.diff_lock) === 'yes') os += 2;
  if (feature(m.f.offroad_modes) === 'yes') os += 1;
  if (m.body === 'Off-roader' || m.body === 'Pickup') os += 1;
  S.offroad = {
    s: clamp(os, 0, 10),
    why: `${m.awd ? 'Four-wheel drive' : m.awd === false ? 'Two-wheel drive' : 'Drive type not confirmed'}${m.ground ? `, ${m.ground} mm off the ground` : ''}${feature(m.f.diff_lock) === 'yes' ? ', locking differential' : ''}.`,
  };
  return S;
}

export function rangePart(m: Car, q: Answers): Part {
  const dcB = m.dc == null ? 0.5 : m.dc >= 300 ? 1.5 : m.dc >= 200 ? 1 : m.dc >= 120 ? 0.6 : 0.2;
  const about = (x: number | null) => (x ? `about ${round10(x)} km` : 'unknown');
  let s: number, why: string;
  if (m.pt === 'BEV') {
    s = m.real ? ramp(m.real, 200, 500) * 8 : 3.5;
    s += dcB + (m.v800 ? 0.5 : 0);
    if (q.home === 'no') s -= m.dc != null && m.dc >= 200 ? 0.4 : 1;
    if (q.trips === 'often' && m.real && m.real < 400) s -= 1.2;
    why = `${m.real ? `About ${round10(m.real)} km in summer` : 'Range not published'}${m.dc ? `, fast charging up to ${m.dc} kW` : ''}.`;
  } else if (m.plug) {
    let evS = m.real ? ramp(m.real, 40, 200) * 5 : 2;
    if (q.home === 'no') evS *= 0.5;
    const totS = m.totalReal ? ramp(m.totalReal, 600, 1100) * 3 + 1 : 2;
    s = evS + totS + dcB * 0.6;
    if (q.trips === 'often') s += 1.5;
    why = `Electric range ${about(m.real)}, ${about(m.totalReal)} with a full tank.`;
  } else {
    s = m.totalReal ? ramp(m.totalReal, 500, 900) * 6 + 2 : 5;
    why = m.totalReal ? `About ${round10(m.totalReal)} km on a tank.` : m.l100 ? `Uses ${m.l100} litres per 100 km. Tank size not published.` : 'Fuel use not published.';
  }
  return { s: clamp(s, 0, 10), why };
}
export function pricePart(m: Car, q: Answers, span: PriceSpan): Part {
  const p = m.priceFrom;
  if (p == null) return { s: 4, why: 'Price not published.' };
  if (!q.nolimit) return { s: 3 + 7 * ramp(q.budget - p, 0, 0.6 * q.budget), why: `${aedShort(p)}, against a budget of ${aedShort(q.budget)}.` };
  const s = span.pmax > span.pmin ? (10 * (Math.log(span.pmax) - Math.log(p))) / (Math.log(span.pmax) - Math.log(span.pmin)) : 6;
  return { s: clamp(s, 0, 10), why: `From ${aedShort(p)}.` };
}
export function score(m: Car, q: Answers, w: Weights, span: PriceSpan): Scored {
  const parts = { ...m.parts, price: pricePart(m, q, span), range: rangePart(m, q) } as Parts;
  let tw = 0, acc = 0;
  for (const c of CRITERIA) {
    const wk = w[c.k] || 0;
    if (!wk) continue;
    tw += wk;
    acc += wk * clamp(parts[c.k].s, 0, 10);
  }
  return { car: m, parts, total: tw ? (acc / tw) * 10 : 0 };
}

export const DEFAULT_ANSWERS: Answers = {
  budget: 350000, nolimit: false, seats: [], bodies: [], power: 'any', home: 'yes', trips: 'some', keep: 'mid', offroad: 'none',
  prio: [], mustCarplay: false, mustNcap: false, mustWarranty: false, onSale: true, ice: true,
};
export function weightsFor(q: Answers): Weights {
  const w = Object.fromEntries(CRITERIA.map((c) => [c.k, c.w])) as Weights;
  if (q.keep === 'short') { w.resale *= 1.5; w.warranty *= 0.8; w.reliability *= 0.85; }
  if (q.keep === 'long') { w.reliability *= 1.4; w.warranty *= 1.3; w.brand *= 1.25; w.resale *= 0.7; }
  if (q.home === 'no') w.range *= 1.5;
  if (q.trips === 'often') w.range *= 1.4;
  else if (q.trips === 'rare') w.range *= 0.85;
  if (q.seats.some((s) => s >= 6)) w.space *= 1.3;
  if (q.offroad === 'light') w.offroad = 6;
  if (q.offroad === 'dunes') w.offroad = 14;
  for (const p of q.prio) w[p] = (w[p] || 2) * 1.7 + 3;
  const rest = Math.max(...CRITERIA.filter((c) => !q.prio.includes(c.k)).map((c) => w[c.k]));
  for (const p of q.prio) w[p] = Math.max(w[p], rest * 1.15); // what you picked counts for more than anything you did not pick
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(w) as Criterion[]) w[k] = Math.round((w[k] / total) * 1000) / 10;
  return w;
}

/** Why a car does not fit the answers. An empty list means it fits. "loose" keeps only seats and body type. */
export function misfits(m: Car, q: Answers, loose = false): string[] {
  const r: string[] = [];
  if ((!q.ice || q.power === 'bev' || q.power === 'plug') && (m.pt === 'ICE' || m.pt === 'HEV')) r.push('Petrol or plain hybrid');
  if (m.status === 'grey') r.push('Import only');
  if (m.status === 'disc') r.push('No longer sold');
  if (q.seats.length && !m.seats.some((s) => q.seats.includes(s)))
    r.push(!m.seats.length ? 'Seats not published' : q.seats.length === 1 ? `No ${q.seats[0]}-seat trim` : `Not ${listOf(q.seats.map(String), 'or')} seats`);
  if (q.bodies.length && !q.bodies.includes(m.body)) r.push('Different body type');
  if (loose) return r;
  if (q.onSale && (m.status === 'pre' || m.status === 'ann')) r.push('Not in showrooms yet');
  if (!q.nolimit && m.priceFrom != null && m.priceFrom > q.budget) r.push('Over budget');
  if (q.power === 'bev' && m.pt !== 'BEV') r.push('Not fully electric');
  if (q.power === 'plug' && !m.plug) r.push('Not a plug-in hybrid');
  if (q.power === 'petrol' && m.pt !== 'ICE' && m.pt !== 'HEV') r.push('Not a petrol car');
  if (q.mustCarplay && feature(m.f.carplay) !== 'yes' && feature(m.f.aa) !== 'yes') r.push('CarPlay or Android Auto not confirmed');
  if (q.mustNcap && !((num(m.ncap.stars) ?? 0) >= 5)) r.push('No 5-star crash rating');
  if (q.mustWarranty && !((num(m.brand.uae?.warranty_vehicle?.years) ?? 0) >= 5)) r.push('Warranty under 5 years');
  if (q.offroad === 'dunes' && !m.awd) r.push('No four-wheel drive');
  return r;
}
/** The trim with the lowest price. Trims without a price come last. */
export const cheapest = (l: Car[]) => l.reduce((a, b) => ((b.priceFrom ?? Infinity) < (a.priceFrom ?? Infinity) ? b : a));
/** Trims that can lead: priced ones, or all of them if none has a price. */
export function leadTrims(m: Car): Car[] {
  if (!m.trims) return [m];
  const priced = m.trims.filter((v) => v.priceFrom != null);
  return priced.length ? priced : m.trims;
}
export interface Evaluation { fits: Scored[]; out: { car: Car; why: string[] }[]; span: PriceSpan }
export function evaluate(cars: Car[], q: Answers, w: Weights, loose = false): Evaluation {
  const rows = cars.map((m) => {
    // An unpriced trim is held to the car's cheapest published trim price for the budget check.
    const pMin = m.trims ? Math.min(...m.trims.map((v) => v.priceFrom).filter((x): x is number => x != null)) : Infinity;
    const checks = (m.trims || [m]).map((v) => {
      const out = misfits(v, q, loose);
      if (v.priceFrom == null && Number.isFinite(pMin) && !q.nolimit && pMin > q.budget) out.push('Over budget');
      return { v, out };
    });
    const fit = checks.filter((c) => !c.out.length).map((c) => c.v);
    const priced = fit.filter((v) => v.priceFrom != null);
    const ok = priced.length ? priced : fit;
    return { m, ok, out: ok.length ? [] : checks.reduce((a, c) => (c.out.length < a.length ? c.out : a), checks[0].out) };
  });
  const cand = rows.filter((r) => r.ok.length);
  const prices = cand.flatMap((r) => r.ok.map((v) => v.priceFrom)).filter((x): x is number => !!x);
  const span = { pmin: prices.length ? Math.min(...prices) : 1, pmax: prices.length ? Math.max(...prices) : 1 };
  const fits = cand.map((r) => bestOf(r.ok, q, w, span)).sort((a, b) => b.total - a.total);
  return { fits, out: rows.filter((r) => !r.ok.length).map((r) => ({ car: r.m, why: r.out })), span };
}
const bestOf = (list: Car[], q: Answers, w: Weights, span: PriceSpan) => list.map((v) => score(v, q, w, span)).sort((a, b) => b.total - a.total)[0];

/** Score one car whether or not it fits: a fitting car keeps its place in the evaluation. */
export function scoreOf(m: Car, ev: Evaluation, q: Answers, w: Weights): Scored {
  const hit = ev.fits.find((r) => r.car === m || (m.trims && r.car.base === m));
  if (hit) return hit;
  return bestOf(leadTrims(m), q, w, ev.span);
}
export const scoreWord = (t: number) => (Math.round(t) >= 75 ? 'Very good' : Math.round(t) >= 65 ? 'Good' : Math.round(t) >= 55 ? 'Fair' : 'Weak');
export const partWord = (s: number) => (s >= 8 ? 'Strong' : s >= 6.5 ? 'Good' : s >= 5 ? 'Average' : s >= 3.5 ? 'Below average' : 'Weak');
export const carId = (c: Car) => c.base?.id ?? c.id;
export const fullName = (c: Car) => (c.trimName ? `${c.name} ${c.trimName}` : c.name);

/** Things to know before buying, worst first. */
export function warnings(m: Car): { level: 'bad' | 'warn'; k: string; text: string }[] {
  const u = m.brand.uae || {}, out: { level: 'bad' | 'warn'; k: string; text: string }[] = [];
  const add = (level: 'bad' | 'warn', k: string, text: string) => out.push({ level, k, text });
  const risk = num(m.brand.exit_risk), centres = num(u.service_centres), vy = num(u.warranty_vehicle?.years);
  if (risk != null && risk >= 4) add('bad', 'brand', 'The brand may not last here');
  else if (risk != null && risk >= 3) add('warn', 'brand', 'The brand is still proving itself');
  if (m.status === 'grey') add('warn', 'service', 'No dealer here looks after imports');
  else if (centres != null && centres <= 1) add('warn', 'service', centres === 1 ? 'Only one service centre in the UAE' : 'No service centre listed');
  if (feature(m.f.carplay) === 'no') add('bad', 'carplay', 'No CarPlay');
  else if (feature(m.f.carplay) === 'unknown' && answer(u.carplay) !== 'yes') add('warn', 'carplay', 'CarPlay not confirmed');
  if (!num(m.ncap.stars)) add('warn', 'safety', 'No crash test found');
  else if (m.ncap.other) add('warn', 'tested', 'The crash test was done on a different car');
  if (m.cycle === 'CLTC' && m.pt !== 'ICE') add('warn', 'range', 'Range is from the generous China test');
  if (m.status === 'pre' || m.status === 'ann') add('warn', 'status', m.status === 'pre' ? 'Pre-order only' : 'Announced, not on sale');
  if (m.plug && m.dc === 0) add('warn', 'dc', 'No fast charging');
  else if (m.plug && m.dc == null) add('warn', 'dc', 'Fast charging not confirmed');
  if (u.ota_updates === 'no') add('bad', 'ota', 'No software updates over the air here');
  if (u.arabic_ui === 'no') add('warn', 'arabic', 'No Arabic menus');
  if (vy === 0) add('bad', 'warranty', 'No warranty from the maker here');
  else if (vy != null && vy < 5) add('warn', 'warranty', `${vy}-year warranty`);
  if (m.parts.resale.s < 4) add('warn', 'resale', 'Likely to lose value fast');
  if (m.priceFrom == null) add('warn', 'price', 'Price not published');
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'bad' ? -1 : 1));
}
