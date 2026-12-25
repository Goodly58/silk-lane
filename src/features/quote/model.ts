/** Everything the price check knows about one car, as plain JSON: built at build time for the first car, and in the browser for the rest. */
import { VAT } from '@/lib/engine';
import { aed, date, int, plural } from '@/lib/format';
import { basisText, judge, yardstick, type Ad, type Market, type MarketCar, type Tone, type Yardstick } from '@/lib/market';
import type { CarPics } from '@/lib/pictures';
import type { Car, Status } from '@/lib/types';
import type { Shape } from '@/components/Pictures';

export interface QuoteTrim { i: number; name: string; yard: Yardstick | null; vatUnknown: boolean; vatAdded: boolean }
export interface QuoteCar {
  id: string;
  name: string;
  brand: string;
  brandId: string;
  status: Status;
  /** can be plugged in, so a home charger may be part of the quote */
  plugs: boolean;
  shape: Shape;
  pics?: CarPics;
  trims: QuoteTrim[];
  ads: Ad[];
  /** all ads read, of which "ads" holds the ones closest to new */
  n: number;
  cn?: MarketCar['cn'] & { from?: number };
  /** live search on Dubizzle */
  link: string | null;
  read: string;
}
/** The car a first-time visitor sees: the one with the most ads. */
export const FIRST_CAR = 'jetour-t2';
export const DUBIZZLE = 'https://uae.dubizzle.com/motors/used-cars/';
export const adUrl = (a: Ad) => `https://dubizzle.com/s/${a.u}`;

export function toQuoteCar(car: Car, market: Market, pics?: CarPics): QuoteCar {
  const m = market.models[car.id];
  return {
    id: car.id, name: car.name, brand: car.brand.name, brandId: car.brand.id, status: car.status, plugs: car.pt === 'BEV' || car.plug,
    shape: { L: car.L, H: car.H, WB: car.WB, body: car.body, ground: car.ground }, pics,
    trims: (car.trims ?? [car]).map((t, i) => ({ i, name: t.trimName, yard: yardstick(market, t), vatUnknown: t.vatUnknown, vatAdded: t.vatAdded })),
    ads: m?.ads ?? [], n: m?.n ?? 0, cn: m?.cn, link: m ? `${DUBIZZLE}${m.u}/` : null, read: market.read,
  };
}
/** The trim most people ask about: the one with the most ads of its own, or the first with a price. */
export function usualTrim(c: QuoteCar): number {
  const own = [...c.trims].filter((t) => t.yard?.basis === 't').sort((a, b) => b.yard!.ads - a.yard!.ads)[0];
  return (own ?? c.trims.find((t) => t.yard) ?? c.trims[0]).i;
}
export const readDate = (read: string) => date(read, { day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- model years and ads ---------- */
/** The newest model year on sale: next year's cars arrive in the second half of the year. */
export const newestYear = (read: string) => Number(read.slice(0, 4)) + (Number(read.slice(5, 7)) >= 7 ? 1 : 0);
export const NEAR_KM = 20000;
export const isNearlyNew = (a: Ad, read: string) => !a.x && a.km <= NEAR_KM && a.y >= newestYear(read) - 1;
export type MarkKind = 'own' | 'near' | 'rest';
export const markKind = (a: Ad, trim: QuoteTrim, read: string): MarkKind => (!isNearlyNew(a, read) ? 'rest' : !trim.name || a.t === trim.name ? 'own' : 'near');
export const countKinds = (c: QuoteCar, t: QuoteTrim) => c.ads.reduce((n, a) => { n[markKind(a, t, c.read)]++; return n; }, { own: 0, near: 0, rest: 0 });
export const trimOfAd = (a: Ad) => a.t ?? (a.l === 'Trim not stated' ? 'Trim not stated' : `\u201c${a.l}\u201d in the ad`);
export const warrantyText = (a: Ad) => (a.w === 'dealer' ? 'Dealer warranty' : a.w ? 'Third-party warranty' : 'No warranty stated');
/** How the ad compares with the new price of the same trim. null when the ad does not say which trim it is. */
export function againstNew(a: Ad, c: QuoteCar): { share: number; text: string } | null {
  const list = a.t ? c.trims.find((t) => t.name === a.t)?.yard?.list : c.trims.length === 1 ? c.trims[0].yard?.list : null;
  if (!list) return null;
  const share = a.p / list - 1, p = Math.round(Math.abs(share) * 100);
  return { share, text: p === 0 ? 'Same as new' : `${p}% ${share < 0 ? 'less' : 'more'}` };
}

/* ---------- what the visitor typed ---------- */
export interface Draft {
  trim: number | null;
  /** the number as typed */
  typed: number | null;
  /** VAT comes on top of the typed price */
  plusVat: boolean;
  /** model year, or 0 when not said. The oldest choice means "that year or older" */
  year: number;
  /** what else the price covers, and what each part is worth. null: covered, amount unknown */
  parts: Record<string, number | null>;
  /** second-hand price the visitor found, for cars we have no ads for */
  near: number | null;
}
export const EMPTY: Draft = { trim: null, typed: null, plusVat: false, year: 0, parts: {}, near: null };
export const totalOf = (d: Pick<Draft, 'typed' | 'plusVat'>) => (d.typed == null ? null : d.plusVat ? Math.round(d.typed * VAT) : d.typed);
export const partsSum = (d: Pick<Draft, 'parts'>) => Object.values(d.parts).reduce<number>((s, v) => s + (v ?? 0), 0);
/** The car by itself, with VAT: the only figure that can be held against the list price. */
export const aloneOf = (d: Pick<Draft, 'typed' | 'plusVat' | 'parts'>) => { const t = totalOf(d); return t == null ? null : Math.max(0, t - partsSum(d)); };
/** False while a price is still being typed: 17,000 on the way to 170,000. */
export const isWhole = (price: number | null, k: Yardstick | null): price is number => price != null && k != null && price >= k.list * 0.2;

/* ---------- yardstick, price to aim for, verdict ---------- */
/** Uses the second-hand price the visitor found, when we have none ourselves. */
export function withOwn(k: Yardstick, near: number | null): Yardstick {
  if (k.nearlyNew != null || !near || near < k.list * 0.3) return k;
  const scarce = near >= k.list * 0.985;
  return { ...k, nearlyNew: near, scarce, good: scarce ? k.list : Math.round((near + k.list) / 2 / 500) * 500 };
}
export interface Aim { price: number; why: string; label: string; ruleOfThumb: boolean }
export function aimFor(k: Yardstick): Aim {
  if (k.good == null) return { price: Math.floor((k.list * 0.93 - 1) / 500) * 500, label: 'Good discount', why: 'That is 7% off the list price, our rule of thumb when there are no second-hand prices to go by.', ruleOfThumb: true };
  if (k.scarce) return { price: k.list, label: 'List price, a fair target', why: 'That is the list price. Nearly new ones ask about as much as new ones, so there is little to bargain with.', ruleOfThumb: false };
  return { price: k.good, label: 'Good price, up to', why: 'Halfway between the list price and what nearly new ones ask.', ruleOfThumb: false };
}
export type Cls = 'good' | 'warn' | 'bad';
export interface Verdict { tone: Tone; cls: Cls; title: string; text: string }
const CLS: Record<Tone, Cls> = { great: 'good', good: 'good', fair: 'warn', odd: 'warn', high: 'bad' };
/** list prices without a word about VAT may be 5% higher in the showroom */
const VAT_ROOM = VAT * 1.01;
export function assess(price: number, k: Yardstick, t: QuoteTrim, year: number, read: string): Verdict {
  const v = judge(price, k), newest = newestYear(read);
  const off = v.text.split('. ')[0].replace(/\.$/, '').replace(/(, although|, and no more).*$/, '');
  if (year && year < newest - 1) return { tone: 'fair', cls: 'warn', title: 'Hard to judge', text: `${off}, but that is for a new ${newest} car. We have no list price for older model years, so hold it against second-hand ads from the same year.` };
  if (v.tone === 'high' && t.vatUnknown && price <= k.list * VAT_ROOM)
    return { tone: 'fair', cls: 'warn', title: 'Ask about VAT', text: `${off}. Our source does not say if that price includes VAT. If it does not, the list price comes to ${aed(k.list * VAT)}. Ask the dealer which one it is.` };
  // the price to aim for has its own line on the page
  return { ...v, cls: CLS[v.tone], text: v.text.replace(/ Aim for [^.]*\.$/, '') };
}
/** Where the yardstick comes from, in one sentence. */
export function basisFor(c: QuoteCar, t: QuoteTrim, k: Yardstick): string {
  if (k.basis) return `Nearly new ones ask about ${aed(k.nearlyNew)}. ${basisText(k, c.brandId)}`;
  if (k.nearlyNew) return `Nearly new ones ask about ${aed(k.nearlyNew)}, the price you found.`;
  if (c.ads.length) return `The ${plural(c.ads.length, 'ad')} we found ${c.ads.length === 1 ? 'is an older car' : 'are all older cars'}, so we can only hold your quote against the list price${t.name ? ' of this trim' : ''}.`;
  return 'We have no second-hand prices for this car yet, so we can only hold your quote against the list price.';
}

/* ---------- the price scale ---------- */
export const MID = 'Ask for more off';
export const ODD = 'Too low to be true?';
export interface Zone { from: number; to: number; cls: Cls | 'odd'; text: string }
export function zones(k: Yardstick, vatUnknown: boolean, lo: number, hi: number): Zone[] {
  const odd = Math.min(k.nearlyNew ?? k.list, k.list) * 0.8;
  const good = k.good == null ? aimFor(k).price : k.scarce ? k.list * 1.01 : k.good;
  const high = Math.max(k.list * 1.01, vatUnknown ? k.list * VAT_ROOM : 0, k.scarce ? k.nearlyNew! : 0);
  return [
    { from: lo, to: odd, cls: 'odd' as const, text: ODD },
    { from: Math.max(lo, odd), to: good, cls: 'good' as const, text: 'Good price' },
    { from: good, to: high, cls: 'warn' as const, text: MID },
    { from: high, to: hi, cls: 'bad' as const, text: 'Too high' },
  ].filter((z) => z.to > z.from);
}
export const stepFor = (list: number) => (list >= 400000 ? 1000 : 500);
/** The prices at both ends of the scale. "room" is the share of the width that the labels beside the marks need. */
export function domain(k: Yardstick, aim: number, prices: number[], quote: number | null, room: number): [number, number] {
  const L = k.list, seen = quote && quote > L * 0.6 && quote < L * 1.5 ? [quote] : [];
  let lo = Math.min(aim, L * 0.88, ...prices, ...seen), hi = Math.max(L * 1.08, ...prices, ...seen);
  const pad = (hi - lo) * 0.03;
  lo -= pad; hi += pad;
  for (let i = 0; i < 12; i++) { const s = hi - lo; lo = Math.min(lo, aim - room * s); hi = Math.max(hi, L + room * s); }
  const st = stepFor(L);
  return [Math.max(0, Math.floor(lo / st) * st), Math.ceil(hi / st) * st];
}
export function ticks(lo: number, hi: number, width: number): number[] {
  const most = Math.max(4, Math.floor(width / 96)), step = [5000, 10000, 20000, 50000, 100000, 200000].find((s) => (hi - lo) / s <= most) ?? 500000;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
  return out;
}
/** Stacks marks that would touch, lowest place first. x is in pixels. */
export function dodge(xs: number[], size: number): number[] {
  const last: number[] = [];
  return xs.map((x) => {
    let l = last.findIndex((e) => x - e >= size);
    if (l < 0) l = last.length;
    last[l] = x;
    return l;
  });
}

/* ---------- a message for the dealer ---------- */
export function dealerMessage(c: QuoteCar, t: QuoteTrim, k: Yardstick, d: Draft, v: Verdict | null): string {
  const car = `${d.year >= newestYear(c.read) - 1 ? `${d.year} ` : ''}${c.name}${t.name ? `, ${t.name}` : ''}`;
  const lines = 'one written total that shows VAT, registration, insurance and every fee on its own line';
  const alone = aloneOf(d), extras = partsSum(d), aim = aimFor(k).price;
  const ask = `Could you do ${aed(extras ? Math.floor((aim + extras) / 100) * 100 : aim)} with VAT${extras ? ' and the same extras' : ''}?`;
  if (!isWhole(alone, k) || !v) return `Hello, I am interested in the ${car}. What is your best cash price? Please send me ${lines}. Thank you.`;
  const quote = `Hello, thank you for your quote of ${aed(d.typed)}${d.plusVat ? ' before VAT' : ''} for the ${car}.`;
  if (v.tone === 'odd') return `${quote} Before I decide, can you confirm that it is the cash total with VAT, for a new UAE-spec car, and tell me the model year? Please send me ${lines}. Thank you.`;
  if (v.title === 'Ask about VAT') return `${quote} Does your list price of ${aed(k.list)} include VAT${d.plusVat ? '' : ', and does this quote'}? ${ask} Please send me ${lines}. Thank you.`;
  if (alone <= aim) return `${quote} Before I decide, please send me ${lines}, together with the model year and the warranty start date. Thank you.`;
  const seen = k.nearlyNew && !k.scarce && k.basis !== 'b' ? ` Nearly new ones are advertised at about ${aed(k.nearlyNew)}.` : '';
  return `${quote}${seen} ${ask} If so, please send me ${lines}. Thank you.`;
}
export const kmText = (km: number) => (km === 0 ? '0 km' : `${int(km)} km`);
