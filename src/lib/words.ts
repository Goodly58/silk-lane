/** Turns the numbers of a car into sentences people can picture. Pure functions: they run at build time and in the browser. */
import { answer, feature, strictTest, testName, warnings } from './engine';
import { suitcases, CABIN } from '@/features/size/measure';
import { chargeHours, hoursText } from './charge';
import { aed, cap, int, listOf, num, plural, round10 } from './format';
import type { Car, Criterion, Parts, Weights } from './types';

/* ---------- small words ---------- */
export function ordinal(n: number) {
  const t = n % 100, o = n % 10;
  return `${int(n)}${t >= 11 && t <= 13 ? 'th' : o === 1 ? 'st' : o === 2 ? 'nd' : o === 3 ? 'rd' : 'th'}`;
}
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** 3 gives "Three", 12 gives "12". */
export const countWord = (n: number) => COUNT[n] ?? int(n);
const one = (x: number) => x.toFixed(1).replace(/\.0$/, '');
/** 5016 mm gives "5.02". */
export const metres = (mm: number) => (mm / 1000).toFixed(2);
/** Keeps a number and its unit on one line. */
export const glue = (s: string) => s.replace(/AED (?=\d)/g, 'AED\u00a0').replace(/(\d) (?=(?:km|cm|mm|m|L|kW|kWh|hp|kg|litres|litre|seconds|percent|seats|years|hours|min)\b)/g, '$1\u00a0');
const cm = (mm: number) => int(Math.abs(mm) / 10);

/* ---------- what kind of car it is ---------- */
const SIZE: Record<string, string> = { compact: 'compact', mid: 'mid-size', large: 'large', full: 'full-size', 'full-size': 'full-size' };
const FUEL = { BEV: 'electric', EREV: 'range-extender', PHEV: 'plug-in hybrid', HEV: 'hybrid', ICE: 'petrol' } as const;
/** "plug-in hybrid", or "petrol or plug-in hybrid" when the versions differ. */
export const fuelWords = (c: Car) => listOf([...new Set((c.trims ?? [c]).map((t) => (t.pt === 'ICE' && t.diesel ? 'diesel' : FUEL[t.pt])))], 'or');
export function bodyWord(c: Car) {
  const b = String(c.raw.body || '').toLowerCase();
  if (c.body === 'MPV') return 'people carrier';
  if (c.body === 'Hatch or wagon') return /wagon|estate/.test(b) && !/hatch/.test(b) ? 'estate car' : 'hatchback';
  if (c.body === 'Sedan') return /coupe/.test(b) ? 'coupe' : 'sedan';
  return c.body === 'SUV' ? 'SUV' : c.body.toLowerCase();
}
export const seatWords = (c: Car) => (c.seats.length ? listOf([...c.seats].sort((a, b) => a - b).map(String), 'or') : null);

/** One line that says what this is, from the facts alone. Used until a car has a written summary. */
export function describe(c: Car): string {
  const kind = [SIZE[String(c.raw.size || '').toLowerCase()], fuelWords(c), bodyWord(c)].filter(Boolean).join(' ');
  const pts: string[] = [], seats = seatWords(c), stars = num(c.ncap.stars), wy = num(c.brand.uae?.warranty_vehicle?.years);
  if (seats) pts.push(`${seats} seats`);
  if (stars && stars >= 5 && /euro|ancap/i.test(String(c.ncap.body || ''))) pts.push('a five-star crash rating');
  if (c.real && c.pt === 'BEV') pts.push(`about ${round10(c.real)} km of summer range`);
  else if (c.real && c.plug) pts.push(`about ${round10(c.real)} km on battery in summer`);
  if (pts.length < 3 && c.status !== 'grey' && wy && wy >= 7) pts.push(`a ${wy}-year warranty`);
  if (pts.length < 3 && c.awd && (c.body === 'Off-roader' || c.body === 'Pickup')) pts.push('four-wheel drive');
  const end = { sale: '', pre: ' You can order one now, and it arrives later.', ann: ' It has been announced, but it is not on sale here yet.', grey: ' It is only sold here as an import.', disc: ' It is no longer sold new here.' }[c.status];
  return glue(`${/^[aeiou]/i.test(kind) ? 'An' : 'A'} ${kind}${pts.length ? ` with ${listOf(pts.slice(0, 3))}` : ''}.${end}`);
}

const THING: Record<Criterion, string> = { brand: 'a brand that should stay', price: 'the price', safety: 'crash safety', resale: 'resale value', reliability: 'reliability', warranty: 'the warranty', range: 'range', software: 'software', space: 'space', tech: 'comfort', perf: 'speed', offroad: 'off-road ability' };
/** "Its best points are the price and the warranty. Its weakest is crash safety." Only looks at what counts in the score. */
export function strongWeak(parts: Parts, w: Weights): string {
  const list = (Object.keys(THING) as Criterion[]).filter((k) => w[k] >= 4).sort((a, b) => parts[b].s - parts[a].s);
  if (list.length < 3) return '';
  const best = list.slice(0, 2).sort((a, b) => Number(a === 'brand') - Number(b === 'brand')), last = list[list.length - 1];
  return `Its best points are ${THING[best[0]]} and ${THING[best[1]]}. Its weakest is ${last === 'brand' ? 'that the brand may not stay' : THING[last]}.`;
}
/** What to do about the biggest open question. */
export function advice(c: Car): string {
  const has = new Set(warnings(c).map((x) => x.k));
  if (c.status === 'grey') return 'This is an import. Ask who repairs it here, and get the warranty in writing.';
  if (c.status === 'ann') return 'Wait for the UAE price and equipment list before you decide.';
  if (c.status === 'pre') return 'Ask for a delivery date in writing, and if you can get your deposit back.';
  if (c.status === 'disc') return 'Any car left now is old stock, so ask for a good discount.';
  if (has.has('brand') && has.has('service')) return 'Ask who looks after it if the brand leaves, and how long parts take to arrive.';
  if (has.has('safety')) return 'If safety comes first for you, wait for a crash test result before you sign.';
  if (has.has('carplay')) return 'Take your phone to the test drive and check that it connects.';
  if (has.has('resale')) return 'It suits people who plan to keep it, because it is likely to lose value fast.';
  if (has.has('service')) return 'Check how far the service centre is from your home.';
  return 'Drive it on the roads you use every day before you decide.';
}

/* ---------- distances ---------- */
const TRIPS: { km: number; say: string }[] = [
  { km: 860, say: 'Dubai to Muscat and back (860 km)' },
  { km: 720, say: 'Dubai to Liwa and back (720 km)' },
  { km: 430, say: 'Dubai to Muscat (430 km) without a stop' },
  { km: 360, say: 'Dubai to Liwa (360 km) without a stop' },
  { km: 280, say: 'Dubai to Abu Dhabi and back (280 km)' },
  { km: 240, say: 'Dubai to Fujairah and back (240 km)' },
  { km: 140, say: 'Dubai to Abu Dhabi (140 km), then charge before you drive back' },
];
/** The longest familiar trip this distance covers with a tenth left in reserve. */
export function tripWords(km: number): string {
  const t = TRIPS.find((x) => km * 0.9 >= x.km);
  if (!t) return 'Enough for a day around town, not for a trip to another emirate and back.';
  const left = round10(km - t.km)!;
  return glue(t.km === 140 ? `${t.say}.` : `${t.say}, with about ${left} km left.`);
}
export const TEST_WORDS: Record<string, string> = {
  WLTP: 'in the European test (WLTP)', EPA: 'in the American test (EPA)', NEDC: 'in the old European test (NEDC)', CLTC: 'in the gentle Chinese test (CLTC)',
  'UAE claim': 'as the UAE dealer states it', unknown: '(the source does not name the test)',
};
/** The usual parking space in the UAE, in mm. */
const BAY = { l: 5500, w: 2500 };
export const DAY_KM = Math.round(20000 / 365);

/* ---------- the numbers section ---------- */
export interface Rates { homeTariff: number; publicTariff: number; petrol: number; diesel: number }
export interface Averages { acc: number; hp: number; ground: number; boot: Record<string, number> }
export interface NumberRow { k: string; /** small word before the number, such as AED */ pre?: string; big: string; unit: string; title: string; text: string; guide?: { slug: string; label: string } }

/** Hours to fill an empty battery at home, with a tenth lost on the way. */

function clearanceWords(mm: number, c: Car) {
  if (mm < 140) return 'Low. Take steep ramps and tall speed bumps slowly.';
  if (mm < 175) return 'Fine for roads and speed bumps. Keep away from high kerbs and sand.';
  if (mm < 205) return `High enough for gravel and beach tracks, not for dunes.`;
  if (mm < 235) return c.awd ? 'Good for rough tracks and light sand.' : 'Good for rough tracks. Without four-wheel drive, stay off soft sand.';
  return c.awd ? 'High enough for wadis and dunes.' : 'High enough for wadis, but it needs four-wheel drive for dunes.';
}
function bootWords(l: number, c: Car, avg?: number) {
  const { large } = suitcases(l), cabin = Math.floor(l / CABIN);
  const rows = (c.seatsMax ?? 0) >= 6, full = c.bootThird != null ? ` With every seat in use, ${int(c.bootThird)} litres are left.` : ' Ask how much is left with every seat in use.';
  if (l > 950) return rows ? `${c.bootThird != null ? 'With' : 'Probably with'} the back row folded and filled to the roof.${full}` : 'A figure this large usually means that seats are folded or that it is filled to the roof. Measure the boot yourself.';
  const fits = large ? `About ${large === 1 ? 'one large suitcase' : `${large} large suitcases`}, or ${cabin} cabin bags.` : cabin ? `About ${plural(cabin, 'cabin bag')}, and no large suitcase.` : 'Room for a small bag.';
  const than = avg && Math.abs(l / avg - 1) > 0.12 ? ` That is ${l > avg ? 'more' : 'less'} than most ${c.body === 'MPV' ? 'people carriers' : c.body === 'Hatch or wagon' ? 'cars like it' : `${bodyWord(c)}s`} here.` : '';
  return rows ? `${c.bootThird != null ? 'With' : 'Probably with'} the back row folded. ${fits}${full}` : `${fits}${than}`;
}
function parkWords(c: Car) {
  const left = BAY.l - c.L!, side = c.W ? BAY.w - c.W : null;
  if (left <= 0) return `It is ${cm(left)} cm longer than a usual parking space (5.5 by 2.5 m), so one end sticks out.`;
  return `A usual parking space is 5.5 by 2.5 m. That leaves ${cm(left)} cm in length${side ? ` and ${cm(side)} cm in width to open the doors` : ''}.`;
}
function speedWords(s: number, avg: number) {
  const d = avg - s;
  const word = s < 4 ? 'Faster than most sports cars.' : d > 2.5 ? 'Quick.' : d > 0.6 ? 'Quicker than most.' : d > -0.6 ? 'About average.' : d > -2.5 ? 'On the slow side.' : 'Slow. Plan your overtakes.';
  return `${word} The average car here takes ${one(avg)} seconds.`;
}
function towWords(kg: number) {
  if (kg < 750) return 'A small trailer with luggage or bikes.';
  if (kg < 1300) return 'Two jet skis on a trailer, or a very small boat.';
  if (kg < 2200) return 'A small boat or a light caravan.';
  return 'A boat, a caravan or a trailer with a small car on it.';
}

/** The most useful numbers of a car with what they mean day to day, and the ones nobody has published. */
export function numberRows(c: Car, r: Rates, avg: Averages): { rows: NumberRow[]; missing: string[] } {
  const rows: NumberRow[] = [], missing: string[] = [], { diesel } = c, litre = diesel ? r.diesel : r.petrol;
  const add = (k: string, big: string | number, unit: string, title: string, text: string, guide?: NumberRow['guide'], pre?: string) => rows.push({ k, big: String(big), unit, title: glue(title), text: glue(text), guide, pre });
  const ac = num(c.raw.ac_kw), tow = num(c.raw.tow_kg), money = (x: number) => aed(x < 100 ? Math.round(x) : round10(x));
  const electric = c.pt === 'BEV' || c.plug;
  const power = () => add('power', int(c.hp!), 'hp', 'Power', `The average car here has ${int(round10(avg.hp)!)} hp.${c.hp! < avg.hp * 0.7 ? ' Try it on a highway slip road with a full car.' : ''}`);

  if (c.pt === 'BEV') {
    if (c.real) add('range', int(round10(c.real)!), 'km', 'On a full battery in a UAE summer', `${tripWords(c.real)} Officially it is ${int(c.rangeOfficial!)} km ${TEST_WORDS[c.cycle]}.`, { slug: 'real-range', label: 'Why we show less than the poster' });
    else missing.push('range');
  } else if (c.plug) {
    if (c.real) {
      const days = c.real >= DAY_KM ? 'so most days need no petrol' : c.real >= DAY_KM * 0.6 ? 'so many days need a little petrol' : 'so you will use petrol most days';
      add('ev', int(c.real), 'km', 'On battery in a UAE summer', `At 20,000 km a year you drive about ${DAY_KM} km a day, ${days}. The official figure is ${int(c.evOfficial!)} km.`, { slug: 'real-range', label: 'Why we show less than the poster' });
    } else missing.push('electric range');
  }
  if (c.pt !== 'BEV') {
    if (c.totalReal) add('total', int(round10(c.totalReal)!), 'km', c.plug ? 'Battery and full tank together' : 'On a full tank', `${tripWords(c.totalReal)} This is our estimate for real driving.`);
    if (c.l100) {
      add('fuel', one(c.l100), 'litres', c.plug ? 'For 100 km once the battery is empty' : 'For 100 km', `That is about ${money(c.l100 * litre)} of ${diesel ? 'diesel' : 'petrol'}.${c.tank ? ` A full ${int(c.tank)} L tank costs about ${money(c.tank * litre)}.` : ''}`);
    } else {
      if (c.tank) add('tank', int(round10(c.tank * litre)!), '', 'To fill the tank', `It holds ${int(c.tank)} litres${diesel ? ' of diesel' : ''}, at AED ${litre.toFixed(2)} a litre.${c.totalReal ? '' : ' How far that takes you is not published.'}`, undefined, 'AED');
      missing.push('fuel use');
    }
  }
  if (electric) {
    if (c.battery) {
      const kw = Math.min(ac ?? 7, 7.4), [h, u] = hoursText(chargeHours(c.battery, kw));
      const fast = ac && ac >= 10.5 ? ` With an 11 kW charger it takes about ${hoursText(chargeHours(c.battery, 11)).join(' ')}.` : '';
      const guess = ac == null ? ' The maker does not say how fast the car can charge at home.' : kw < 5 ? ` The car takes only ${one(ac)} kW, so a stronger charger does not help.` : '';
      add('home', h, u, 'To fill the battery at home', `From empty on ${kw >= 6 ? 'a 7 kW wall charger' : 'a wall charger'}, for about ${money(c.battery * 1.1 * r.homeTariff)} of electricity.${fast}${guess}`, { slug: 'charging', label: 'Charging at home and outside' });
    } else missing.push('battery size');
    if (c.dc) {
      const min = c.battery ? Math.max(8, Math.round(((c.battery * 0.6) / (c.dc * (c.pt === 'BEV' ? 0.55 : 0.6))) * 12) * 5) : null;
      if (min) add('fast', min, 'min', 'At a public fast charger', `From 20 to 80 percent, if the charger is strong enough. Our estimate from its ${int(c.dc)} kW limit. It costs about ${money(c.battery! * 0.6 * 1.05 * r.publicTariff)}.`);
      else add('fast', int(c.dc), 'kW', 'Top speed at a fast charger', c.dc >= 150 ? 'Fast. A coffee stop is usually enough.' : c.dc >= 70 ? 'Average. Plan about half an hour or more.' : 'Slow. Best charged at home.');
    } else if (c.dc === 0) add('fast', 'None', '', 'Fast charging', 'It charges at home or on a slow public post only. On long trips it runs on petrol.');
    else missing.push('fast charging speed');
  }
  if (c.boot) add('boot', int(c.boot), 'litres', 'In the boot', bootWords(c.boot, c, avg.boot[c.body]), { slug: 'space', label: 'Boot litres, explained' });
  else if (c.bootThird) add('boot', int(c.bootThird), 'litres', 'In the boot', 'With every seat in use. Nobody has published the size with the back row folded, which is much larger.', { slug: 'space', label: 'Boot litres, explained' });
  else if (c.body !== 'Pickup') missing.push('boot size');
  if (c.L) add('length', metres(c.L), 'm', c.W ? `Long, and ${metres(c.W)} m wide` : 'Long', parkWords(c));
  else missing.push('length and width');
  if (c.ground) add('ground', one(c.ground / 10), 'cm', 'Under the car', clearanceWords(c.ground, c));
  else missing.push('ground clearance');
  if (c.acc) add('speed', one(c.acc), 'sec', 'From 0 to 100 km/h', speedWords(c.acc, avg.acc));
  else missing.push('time from 0 to 100 km/h');
  if (c.hp && !c.acc) power();
  if (tow) add('tow', int(tow), 'kg', 'It can pull', towWords(tow));
  else if (c.body === 'Pickup' || c.body === 'Off-roader') missing.push('towing limit');
  // these fill up short lists, and keep the two columns even
  const more: (() => void)[] = [];
  if (c.H) more.push(() => add('height', metres(c.H!), 'm', 'Tall', c.H! > 1950 ? 'Some basement car parks stop at 2 m. Check yours, and mind roof boxes.' : c.H! > 1800 ? 'It fits a basement car park with a 2 m limit, but not with a roof box.' : 'No trouble in basement car parks.'));
  if (c.WB) more.push(() => add('wheels', metres(c.WB!), 'm', 'Between the front and rear wheels', c.WB! >= 3000 ? 'Long. That usually means a lot of legroom in the back.' : c.WB! >= 2750 ? 'Enough for adults in the back.' : 'Short. Sit in the back before you decide.'));
  if (c.hp && c.acc) more.push(power);
  for (const f of more) if (rows.length < 6 || rows.length % 2) f();
  return { rows: rows.slice(0, 10), missing };
}

/* ---------- lists ---------- */
const PROPER = /^(Android|Apple|Arabic|English|Chinese|German|Xiaomi|Euro|Gulf|Bose|Sony|Harman|Infinity|Meridian|Pioneer|Dynaudio|Yamaha|Arkamys|Nappa|Alcantara|Brembo|Michelin|Pirelli|Continental|Recaro|Napa|Flyme|Google|Huawei|Bluetooth|Wi-Fi|Dubai|China|Eaton|Haldex|Aisin|Bosch|Fox|Boss|Tesla|Brabus)\b/;
/** Small first letter, for the middle of a sentence. Names keep theirs. */
export const lower = (s: string) => (PROPER.test(s) || !/^[A-Z][a-z]+(?![A-Za-z])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** Good points made from facts, for a car nobody has written about yet. */
export function goodList(c: Car): string[] {
  const out: string[] = [], u = c.brand.uae ?? {}, wy = num(u.warranty_vehicle?.years), st = num(c.ncap.stars), here = c.status !== 'grey';
  if (st && st >= 5 && strictTest(c)) out.push(`Five stars from ${testName(c)}`);
  if (feature(c.f.carplay) === 'yes' && feature(c.f.aa) === 'yes') out.push('Apple CarPlay and Android Auto');
  if (here && wy && wy >= 6) out.push(`${wy}-year warranty on the car`);
  if (here && answer(u.ota_updates) === 'yes') out.push('Gets software updates over the air here');
  return out;
}
/** What to be careful about, for a car nobody has written about yet. */
export const badList = (c: Car) => warnings(c).slice(0, 5).map((x) => x.text);

/* ---------- names of web pages ---------- */
const SITES: [RegExp, string][] = [
  [/drivearabia/, 'DriveArabia'], [/zigwheels/, 'ZigWheels'], [/dubicars/, 'DubiCars'], [/carswitch/, 'CarSwitch'], [/yallamotor/, 'YallaMotor'], [/arabwheels/, 'ArabWheels'], [/dubizzle/, 'Dubizzle'], [/motorclash/, 'MotorClash'], [/carprices\.ae/, 'CarPrices.ae'], [/autolevel/, 'AutoLevel'], [/cars24/, 'Cars24'], [/icartea/, 'iCartea'], [/suparide/, 'SupaRide'], [/carsofarabia/, 'Cars of Arabia'], [/oneclickdrive/, 'OneClickDrive'], [/dubaicarindex/, 'Dubai Car Index'], [/drive-ev/, 'Drive EV'], [/driveninja/, 'Drive Ninja'], [/tbreak/, 'tbreak'], [/arion\.ae/, 'Arion'], [/madena/, 'Madena'],
  [/c-ncap/, 'C-NCAP'], [/euroncap/, 'Euro NCAP'], [/ancap/, 'ANCAP'], [/aseancap/, 'ASEAN NCAP'], [/ciasi/, 'C-IASI'],
  [/wikipedia/, 'Wikipedia'], [/carnewschina/, 'CarNewsChina'], [/cnevpost/, 'CnEVPost'], [/bitauto/, 'BitAuto'], [/autohome/, 'Autohome'], [/gasgoo/, 'Gasgoo'], [/marklines/, 'MarkLines'], [/carexpert/, 'CarExpert'], [/carsguide/, 'CarsGuide'], [/ev-database/, 'EV Database'], [/evlife/, 'EV Life'], [/electrive/, 'electrive'], [/cleantechnica/, 'CleanTechnica'], [/globalchinaev/, 'Global China EV'], [/autocatalogarchive/, 'Auto Catalog Archive'], [/paultan/, 'Paul Tan'], [/arnoldclark/, 'Arnold Clark'], [/jdpower/, 'J.D. Power China'],
  [/gulfnews/, 'Gulf News'], [/khaleejtimes/, 'Khaleej Times'], [/thenationalnews/, 'The National'], [/zawya/, 'Zawya'], [/arabianbusiness/, 'Arabian Business'], [/gulfbusiness/, 'Gulf Business'], [/globenewswire/, 'GlobeNewswire'], [/prnewswire/, 'PR Newswire'], [/dubaiweek/, 'Dubai Week'], [/godubai/, 'GoDubai'], [/youtube/, 'YouTube'], [/reddit/, 'Reddit'],
  [/byduae|dam\.alfuttaim/, 'BYD UAE'], [/denza-uae/, 'Denza UAE'], [/yangwanguae/, 'Yangwang UAE'], [/mg-uae|mgmotor\.me/, 'MG Middle East'], [/gwmuae/, 'GWM UAE'], [/alnaboodah/, 'Al Naboodah'], [/wey-uae/, 'WEY UAE'], [/gargashgacmotor/, 'GAC Gargash'], [/gacgroup/, 'GAC'], [/hongqi-ae/, 'Hongqi UAE'], [/bestuneae/, 'Bestune UAE'], [/jacuae/, 'JAC UAE'], [/forthing-uae/, 'Forthing UAE'], [/forthingmotor/, 'Forthing'], [/cheryuae|hotwheels-chery/, 'Chery UAE'], [/cherycommercialuae/, 'Chery Commercial UAE'], [/omodajaecoo/, 'Omoda and Jaecoo UAE'], [/exeed-uae/, 'Exeed UAE'], [/al-ghurair/, 'Al Ghurair Mobility'], [/changan\.ae/, 'Changan UAE'], [/dongfeng-uae/, 'Dongfeng UAE'], [/avatruae/, 'Avatr UAE'], [/geely\.ae/, 'Geely UAE'], [/lynkco\.ae/, 'Lynk & Co UAE'], [/press\.lynkco/, 'Lynk & Co press'], [/icaur/, 'iCAUR UAE'], [/altayermotors/, 'Al Tayer Motors'], [/jetouruae/, 'Jetour UAE'], [/uae\.smart/, 'smart UAE'], [/xpeng\.com/, 'Xpeng'], [/soueastuae/, 'Soueast UAE'], [/maxus\.ae/, 'Maxus UAE'], [/baicuae|baicserver/, 'BAIC UAE'], [/baicglobal/, 'BAIC'], [/212uae/, '212 UAE'], [/dfskuae/, 'DFSK UAE'], [/zeekr/, 'Zeekr UAE'], [/gargashprime/, 'Gargash Prime'], [/kaiyi\.ae/, 'Kaiyi UAE'], [/mysinotruk/, 'Sinotruk UAE'], [/voyahuae|voyahweb/, 'Voyah UAE'], [/nio\.ae/, 'NIO UAE'], [/immotorsuae/, 'IM Motors UAE'], [/vgvuae/, 'VGV UAE'], [/roewe\.ae/, 'Roewe UAE'], [/mhero/, 'MHERO UAE'], [/rox-uae|roxmotor/, 'ROX UAE'], [/skywell-uae/, 'Skywell UAE'], [/aito/, 'AITO UAE'], [/arcfoxuae|ngmuae/, 'Next Generation Mobility'], [/lepasuae/, 'Lepas UAE'], [/riddara/, 'Riddara UAE'], [/livanuae/, 'Livan UAE'], [/liauto/, 'Li Auto'], [/deepal/, 'Deepal'],
];
/** Files kept on a storage service say nothing about who wrote them, so they are called what they are. */
const STORE = /cdn\.sanity|datocms|cloudfront|amazonaws|cld\.bz|blob\.core|imagecdn|pakwheels/;
const SMALL = new Set(['and', 'or', 'of', 'in', 'the', 'to', 'for', 'with', 'from', 'on', 'at', 'as', 'by', 'a', 'an', 'its', 'is']);
const NAMES = Object.fromEntries('BYD UAE EV EVs PHEV SUV SUVs GCC GWM MG JAC GAC BAIC IM NIO NCAP ANCAP AITO DFSK VGV ROX MHERO iCAUR WEY XPeng CATL EREV REEV AWD Jetour Geely Chery Exeed Omoda Jaecoo Haval Tank Hongqi Bestune Forthing Dongfeng Voyah Zeekr Lynk Deepal Changan Avatr Denza Yangwang Xiaomi Leapmotor Maxus Kaiyi Soueast Skywell Livan Riddara Roewe Rely Smart Lepas Arcfox Hyptec Aion Gargash Fang Cheng Bao Tai Leopard Dubai Abu Dhabi Sharjah Ajman Fujairah Middle East Saudi Arabia China Chinese Europe Euro Uzbekistan Gulf Al Habtoor Tayer Galadari Ghurair Futtaim Naboodah Emirates Abu Tesla Huawei Shark Seal Sealion Atto Song Han Qin Ramadan Tiggo Arrizo Malaysia Starray Toyota Hilux Ousado Guoya AlTawkilat Motors Coolray Monjaro Okavango Emgrand Riyadh Kuwait Qatar Bahrain Oman Nissan Patrol DriveArabia Dashing Traveller Gargash EREVs PHEVs WLTP CLTC Euro GT RX VX TX LX ET ES MG'.split(' ').map((w) => [w.toLowerCase(), w]));
const NEWSY = /news|blog|\/20\d\d\/\d\d\/|kt-network|corporate|press|article|post|review|launch|debut/i;
/** "byd-launches-tai-7-uae" gives "BYD launches Tai 7 UAE". */
function headline(slug: string) {
  const words = slug.replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_+]+/g, ' ').replace(/\b\d{5,}\b/g, '').split(' ').filter(Boolean);
  const out = words.slice(0, 13).map((w) => NAMES[w.toLowerCase()] ?? (/^[a-z]{1,3}\d{1,3}[a-z]?$/i.test(w) ? w.toUpperCase() : w.toLowerCase()));
  while (out.length > 4 && SMALL.has(out[out.length - 1])) out.pop();
  return cap(out.join(' '));
}
export interface SourceName { site: string; page: string; /** false for sites we do not send people to */ link: boolean }
/** A readable name for a source: what the page is, and whose site it is on. */
export function sourceName(address: string): SourceName {
  const u = new URL(address), host = u.host.replace(/^www\d?\./, ''), path = decodeURIComponent(u.pathname);
  const site = SITES.find(([re]) => re.test(host))?.[1] ?? (STORE.test(host) ? 'from the maker' : host);
  const parts = path.split('/').filter(Boolean), slug = [...parts].reverse().find((p) => p.replace(/\.\w+$/, '').split(/[-_+]/).filter((w) => /^[a-z]{2,}$/i.test(w)).length >= 4);
  let page: string;
  if (/\.pdf($|\/)/i.test(path)) page = 'Brochure (PDF)';
  else if (/\.(jpe?g|png|webp)$/i.test(path)) page = 'Brochure (picture)';
  else if (/wikipedia/.test(host)) page = (parts[parts.length - 1] || '').replace(/_/g, ' ');
  else if (/ncap|ciasi/.test(host)) page = 'Crash test result';
  else if (slug && (NEWSY.test(path) || slug.split('-').length > 5)) page = headline(slug);
  else if (/brochure|catalog/i.test(path)) page = 'Brochure';
  else if (/compare|-vs-|comparison/i.test(path)) page = 'Comparison';
  else if (/spec|param|config(?!ure)/i.test(path)) page = 'Specifications';
  else if (/configure|finance|calculator|price|offer/i.test(path)) page = /offer/i.test(path) ? 'Offers' : 'Prices';
  else if (/warranty|service|after/i.test(path)) page = 'Warranty and service';
  else if (/used|stock|inventory|classified/i.test(path)) page = 'Cars in stock';
  else if (NEWSY.test(path)) page = 'News';
  else page = parts.some((p) => /[a-z]{2}|\d/i.test(p) && !/^(en|ar|uae|ae|home)$/i.test(p)) ? 'Model page' : 'Home page';
  return { site, page, link: !/(^|\.)changan\.ae$/.test(host) };
}
