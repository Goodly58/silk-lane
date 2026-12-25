/** What is added to the price before you drive away. The fees come from data/fees.json, each with its source. */
import feesJson from '../../data/fees.json';
import { VAT } from './engine';
import { aed as plain, date } from './format';
import type { Car } from './types';

export interface Fee { k: string; label: string; emirate: string; aed?: number; pct?: number; what?: string; source: string; seen?: string }
/** Prices whose source does not mention VAT are shown as listed, with this as the possible top figure. */
export const withVat = (m: Pick<Car, 'vatUnknown' | 'priceFrom'>) => (m.vatUnknown && m.priceFrom ? Math.round(m.priceFrom * VAT) : null);

export const fees = Object.fromEntries((feesJson.items as Fee[]).map((f) => [f.k, f])) as Record<string, Fee | undefined>;
export const feesChecked = feesJson.checked;
const aed = (x: number) => plain(x);
const amount = (k: string) => fees[k]?.aed ?? 0;
const share = (k: string, d: number) => fees[k]?.pct ?? d;

export const EMIRATES = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Fujairah', 'Umm Al Quwain'] as const;
export type Emirate = (typeof EMIRATES)[number];

/** Short names for the places our numbers come from. */
const SITES: [RegExp, string][] = [
  [/rta\.ae/, 'RTA'], [/tamm\.abudhabi/, 'TAMM'], [/admobility/, 'Abu Dhabi Mobility'], [/salik\.ae/, 'Salik'], [/mof\.gov/, 'Ministry of Finance'], [/centralbank/, 'Central Bank'],
  [/shory/, 'Shory'], [/bankfab/, 'FAB'], [/emiratesnbd/, 'Emirates NBD'], [/oneclickdrive/, 'OneClickDrive'], [/yallamotor/, 'YallaMotor'], [/gulfnews/, 'Gulf News'], [/khaleejtimes/, 'Khaleej Times'],
  [/zigwheels/, 'ZigWheels'], [/carprices/, 'CarPrices.ae'], [/dubizzle/, 'Dubizzle'],
];
export interface Source { name: string; url: string }
export function sourceOf(k: string): Source | undefined {
  const f = fees[k];
  return f && { name: SITES.find(([re]) => re.test(f.source))?.[1] ?? new URL(f.source).hostname.replace(/^www\./, ''), url: f.source };
}

/** What we need to know about the car. */
export interface RoadCar { pt: Car['pt']; plug: boolean; body: Car['body']; awd: boolean | null }
export interface Extra { name: string; aed: number | null }
export interface RoadInputs {
  used: boolean;
  emirate: Emirate;
  /** the car alone, as quoted */
  price: number;
  /** in: the price includes VAT. out: VAT comes on top. unknown: the source does not say */
  vat: 'in' | 'out' | 'unknown';
  plates: 'long' | 'short' | 'luxury';
  insPct: number;
  homeCharging: boolean;
  /** lines the visitor switched on or off, by key */
  on: Record<string, boolean>;
  contract: number | null;
  extras: Extra[];
}
export interface RoadLine {
  k: string;
  label: string;
  /** null: nobody publishes this price */
  aed: number | null;
  note: string;
  source?: Source;
  /** can be left out by the visitor */
  optional?: boolean;
  on: boolean;
}
/** The lowest price the law allows for full cover depends on the kind of car. */
export function insuranceYear(price: number, pct: number, car: Pick<RoadCar, 'body' | 'awd'>) {
  const four = car.awd === true && car.body !== 'Sedan' && car.body !== 'Hatch or wagon';
  const floor = amount(four ? 'ins_min_4wd' : 'ins_min_saloon'), plain = (price * pct) / 100;
  return { aed: Math.max(plain, floor) * (1 + share('ins_vat', 5) / 100), atFloor: plain < floor, floor };
}

/** Every line between the price and the road, in the order you meet them. */
export function roadLines(car: RoadCar, i: RoadInputs): { lines: RoadLine[]; price: number; vat: number; total: number; vatMaybe: number } {
  const dubai = i.emirate === 'Dubai', abuDhabi = i.emirate === 'Abu Dhabi', sharjah = i.emirate === 'Sharjah';
  const ki = amount('knowledge_innovation_dubai');
  const vat = i.vat === 'out' ? i.price * (VAT - 1) : 0;
  const price = i.price + vat;
  const lines: RoadLine[] = [];
  const add = (k: string, label: string, value: number | null, note: string, from?: string, optional?: { start: boolean }) =>
    lines.push({ k, label, aed: value, note, source: from ? sourceOf(from) : undefined, optional: !!optional, on: optional ? (i.on[k] ?? optional.start) : true });
  const federal = `The federal fee. We found no page for ${i.emirate}, so check it in the MOI app.`;

  if (i.used) {
    if (dubai) add('owner', 'Change of owner', amount('transfer_dubai') + amount('sale_agreement_dubai') + ki, `${aed(amount('transfer_dubai'))}, plus ${aed(amount('sale_agreement_dubai'))} for the sale agreement and RTA\u2019s ${aed(ki)} fee.`, 'transfer_dubai');
    else add('owner', 'Change of owner', amount('transfer_sharjah'), sharjah ? 'The federal fee. Local service charges can be added.' : federal, 'transfer_sharjah');
    if (dubai) add('test', 'Technical inspection', amount('inspection_dubai'), 'Needed for every change of owner. The certificate lasts 30 days.', 'inspection_dubai');
    else if (sharjah) add('test', 'Technical inspection', amount('inspection_sharjah'), 'Needed when the car is three years old or more.', 'inspection_sharjah', { start: true });
    else add('test', 'Technical inspection', null, `We found no official price for ${i.emirate}. Dubai charges ${aed(amount('inspection_dubai'))}.`);
  } else {
    if (dubai) add('reg', 'First registration', amount('reg_new_dubai') + ki, `${aed(amount('reg_new_dubai'))} for one year, plus RTA\u2019s ${aed(ki)} fee.`, 'reg_new_dubai');
    else if (abuDhabi) add('reg', 'First registration', amount('reg_new_abudhabi'), 'For one year.', 'reg_new_abudhabi');
    else add('reg', 'First registration', amount('reg_new_sharjah'), sharjah ? 'The federal fee. Service charges can be added.' : federal, 'reg_new_sharjah');
    if (dubai) add('selling', 'Selling fee on a dealer sale', amount('dealer_sale_dubai') + ki, `RTA charges it when you buy from an official dealer. Ask who pays it.`, 'dealer_sale_dubai', { start: true });
  }
  if (dubai) {
    const each = amount({ long: 'plate_long_dubai', short: 'plate_short_dubai', luxury: 'plate_luxury_dubai' }[i.plates]);
    add('plates', 'Two number plates', each * 2, `${aed(each)} each.${i.used ? ' Leave this out if you already have plates.' : ''}`, 'plate_long_dubai', { start: true });
  } else add('plates', 'Two number plates', null, `We found no official price for ${i.emirate}. In Dubai a pair costs ${aed(amount('plate_short_dubai') * 2)} to ${aed(amount('plate_long_dubai') * 2)}.`);
  if (dubai) add('file', 'Traffic file', amount('traffic_file_dubai'), 'Only if you have never had a car or licence file here. You pay it once.', 'traffic_file_dubai', { start: false });
  if (abuDhabi) add('darb', 'Darb toll account', amount('darb_signup'), 'Abu Dhabi\u2019s road toll. Half of it comes back as credit.', 'darb_signup', { start: true });
  add('salik', 'Salik tag', amount('salik_tag'), `Dubai\u2019s road toll. ${aed(50)} of it is credit for your first trips.`, 'salik_tag', { start: ['Dubai', 'Sharjah', 'Ajman'].includes(i.emirate) });
  const ins = insuranceYear(price, i.insPct, car);
  add('insurance', 'Insurance for the first year', ins.aed, ins.atFloor ? `The lowest price the law allows for this kind of car, ${aed(ins.floor)}, plus VAT.` : `${i.insPct}% of the price, plus VAT. An estimate.`, ins.atFloor ? 'ins_min_saloon' : 'ins_rate_chinese_low', { start: true });
  const cLow = fees.home_charger_low?.aed, cHigh = fees.home_charger_high?.aed;
  if ((car.pt === 'BEV' || car.plug) && i.homeCharging && cLow && cHigh)
    add('charger', 'Home charger, fitted', (cLow + cHigh) / 2, `Usually ${aed(cLow)} to ${aed(cHigh)} in a villa. Some dealers include one, so ask first.${car.plug ? ' A normal socket also works, only slower.' : ''}`, 'home_charger_low', { start: car.pt === 'BEV' });
  if (i.contract) add('contract', 'Service contract', i.contract, 'The price you typed.');
  i.extras.forEach((x, n) => { if (x.aed) add(`extra-${n}`, x.name.trim() || 'Extra', x.aed, 'The price you typed.'); });

  const total = price + lines.reduce((s, l) => s + (l.on ? (l.aed ?? 0) : 0), 0);
  // when nobody says whether VAT is in the price, it would raise the price and the insurance that follows from it
  const maybe = i.vat === 'unknown' ? i.price * (VAT - 1) : 0;
  const insMore = maybe && lines.find((l) => l.k === 'insurance')?.on ? insuranceYear(price + maybe, i.insPct, car).aed - ins.aed : 0;
  return { lines, price, vat, total, vatMaybe: maybe + insMore };
}

/** What you pay every year after the first. */
export function renewal(emirate: Emirate) {
  if (emirate === 'Dubai') return { aed: amount('renew_dubai') + amount('knowledge_innovation_dubai'), test: amount('inspection_dubai'), source: sourceOf('renew_dubai') };
  if (emirate === 'Abu Dhabi') return { aed: amount('renew_abudhabi'), test: null, source: sourceOf('renew_abudhabi') };
  return { aed: amount('renew_sharjah'), test: emirate === 'Sharjah' ? amount('inspection_sharjah') : null, source: sourceOf('renew_sharjah') };
}

export type RateKind = 'flat' | 'reducing';
export const LOAN = {
  downMin: share('loan_down_min', 20),
  monthsMax: 60,
  feePct: share('loan_fee', 1),
  bank: { flat: [share('loan_flat_low', 1.99), share('loan_flat_high', 3.49)], reducing: [share('loan_reducing_low', 3.79), share('loan_reducing_high', 6.51)] },
  market: { new: [share('loan_flat_low', 1.99), share('loan_flat_market_high', 4.5)], used: [share('loan_flat_used_low', 3), share('loan_flat_used_high', 7)] },
};
const instalment = (sum: number, months: number, i: number) => (i ? (sum * i) / (1 - (1 + i) ** -months) : sum / months);
/** Two ways banks quote the same loan. A flat rate is charged on the whole sum every year, a reducing rate only on what you still owe. */
export function loan(sum: number, months: number, rate: number, kind: RateKind) {
  if (kind === 'reducing') {
    const monthly = instalment(sum, months, rate / 1200), interest = monthly * months - sum;
    return { monthly, interest, flat: sum ? (interest / sum / (months / 12)) * 100 : rate, reducing: rate };
  }
  const interest = (sum * rate * months) / 1200, monthly = (sum + interest) / months;
  // the reducing rate that gives the same instalment, found by halving the gap
  let lo = 0, hi = 0.05;
  for (let n = 0; n < 40 && sum; n++) { const mid = (lo + hi) / 2; if (instalment(sum, months, mid) < monthly) lo = mid; else hi = mid; }
  return { monthly, interest, flat: rate, reducing: lo * 1200 };
}

/** The list as plain text, to send to the dealer. */
export function roadText(name: string, r: ReturnType<typeof roadLines>, i: RoadInputs) {
  const rows = r.lines.filter((l) => l.on).map((l) => `${l.label}: ${l.aed == null ? 'please tell me' : `about ${aed(l.aed)}`}`);
  const vat = i.used ? '' : i.vat === 'out' ? ' without VAT' : i.vat === 'in' ? ' with VAT' : ' (please confirm that VAT is included)';
  return [`${name}, ${i.used ? 'used' : 'new'}, registered in ${i.emirate}`, `Car: ${aed(i.price)}${vat}`, ...(r.vat ? [`VAT: ${aed(r.vat)}`] : []), ...rows, `Total: about ${aed(r.total)}`, 'Please confirm each amount in writing, and tell me what else you would add.'].join('\n');
}
export const feesDate = date(feesJson.checked, { day: 'numeric', month: 'long', year: 'numeric' }).replaceAll(' ', '\u00a0');
