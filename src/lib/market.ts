/** Dealer price check: judges a quote against nearly new cars advertised on Dubizzle. */
import { aed, plural } from './format';
import type { Car } from './types';

export type Basis = 't' | 'm' | 'x' | 's' | 'b';
export interface Ad { y: number; km: number; p: number; u: string; l: string; t?: string; w?: string; x?: number | boolean }
export interface MarketCar { n: number; est: Record<string, { lo: [number, number, Basis] }>; ads: Ad[]; u: string; cn?: { n: number; p: number; as?: string } }
export interface Market { read: string; models: Record<string, MarketCar> }

export interface Yardstick {
  /** what nearly new ones ask on Dubizzle, or null when we have no ads for this car */
  nearlyNew: number | null;
  ads: number;
  basis: Basis | null;
  list: number;
  /** a price worth accepting, or null when there is nothing but the list price to go by */
  good: number | null;
  /** true when nearly new ones cost as much as new ones, so there is little to bargain with */
  scarce: boolean;
}

export function yardstick(market: Market, m: Car): Yardstick | null {
  if (!m.priceFrom) return null;
  const e = market.models[m.base?.id ?? m.id]?.est[m.trimName || ''];
  if (!e) return { nearlyNew: null, ads: 0, basis: null, list: m.priceFrom, good: null, scarce: false };
  const [nearlyNew, ads, basis] = e.lo, list = m.priceFrom, scarce = nearlyNew >= list * 0.985;
  return { nearlyNew, ads, basis, list, scarce, good: scarce ? list : Math.round((nearlyNew + list) / 2 / 500) * 500 };
}
export function basisText(k: Yardstick, brand: string) {
  if (!k.basis) return 'We have no second-hand prices for this car yet, so we can only hold your quote against the list price.';
  const ads = plural(k.ads, 'ad');
  return {
    t: `Based on ${ads} for this trim.`,
    m: `Based on ${ads} across all trims.`,
    x: `Based on ${ads} that do not name the trim.`,
    s: `A rough figure: there ${k.ads === 1 ? 'is' : 'are'} only ${ads}.`,
    b: `A rough figure from other ${brand === 'jetour' ? 'Jetours' : 'BYD group cars'}: no ads for this one yet.`,
  }[k.basis];
}
export type Tone = 'great' | 'good' | 'fair' | 'high' | 'odd';
export function judge(quote: number, k: Yardstick): { tone: Tone; title: string; text: string } {
  const diff = k.list - quote;
  const off = Math.abs(diff) < 250
    ? 'That is the list price'
    : `${aed(Math.abs(diff))} (${((Math.abs(diff) / k.list) * 100).toFixed(1).replace(/\.0$/, '')}%) ${diff > 0 ? 'under' : 'over'} the list price`;
  if (quote < Math.min(k.nearlyNew ?? k.list, k.list) * 0.8)
    return { tone: 'odd', title: 'Suspiciously low', text: `${off}. Check that it is this trim, UAE spec, a cash total, and not a demo car or an old model year.` };
  if (k.nearlyNew == null || k.good == null) {
    if (quote > k.list * 1.01) return { tone: 'high', title: 'Too high', text: `${off}. Ask what the extra money pays for.` };
    if (diff < k.list * 0.01) return { tone: 'fair', title: 'No real discount', text: `${off}. Ask for money off, or for free extras such as insurance or a service contract.` };
    return diff > k.list * 0.07
      ? { tone: 'good', title: 'Good discount', text: `${off}. Get a second quote to be sure.` }
      : { tone: 'fair', title: 'Some discount', text: `${off}. Ask for more, and get a second quote.` };
  }
  if (quote > k.list * 1.01) {
    return k.scarce && quote <= k.nearlyNew
      ? { tone: 'fair', title: 'Over the list price', text: `${off}, although ${k.basis === 'b' ? 'going by other cars of the brand, a nearly new one costs' : 'Dubizzle sellers ask'} about ${aed(k.nearlyNew)}. Try another branch, or wait for the list price.` }
      : { tone: 'high', title: 'Too high', text: `${off}. Ask what the extra money pays for.` };
  }
  if (k.scarce) return { tone: 'good', title: 'Good price', text: `${off}. ${k.basis === 'b' ? 'Going by other cars of the brand, a nearly new one costs' : 'Similar cars on Dubizzle ask'} about ${aed(k.nearlyNew)}, so do not expect much of a discount.` };
  if (quote <= k.nearlyNew) return { tone: 'great', title: 'Great price', text: k.basis === 'b' ? `${off}, and no more than we expect a nearly new one to cost.` : `${off}, and no more than nearly new ones on Dubizzle.` };
  if (quote <= k.good) return { tone: 'good', title: 'Good price', text: `${off}.` };
  return { tone: 'fair', title: diff < k.list * 0.01 ? 'No real discount' : 'Push for more', text: `${off}. Aim for ${aed(k.good)} or less.` };
}
