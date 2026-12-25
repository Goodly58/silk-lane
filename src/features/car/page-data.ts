/** Everything the car page hands to its islands, worked out while the site is built. Only .astro files may import this. */
import { cars, defaultEvaluation, defaultScores, defaultWeights, market, photos, settings } from '@/lib/data';
import { CRITERIA, score, DEFAULT_ANSWERS } from '@/lib/engine';
import { plain, sentence } from '@/features/brands/plain';
import { yardstick } from '@/lib/market';
import { withVat } from '@/lib/ontheroad';
import { slimBrand, slimCar } from '@/lib/slim';
import type { Averages } from '@/lib/words';
import type { Car, Criterion, RawCar, RawTrim } from '@/lib/types';
import type { ScoreBoard } from './score';
import type { CarData } from './state';

const onSale = cars.filter((c) => c.status === 'sale');
const mean = (list: (number | null | undefined)[]) => { const v = list.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
const round = (x: number, d = 1) => Number(x.toFixed(d));
/** A figure measured to the roof or with the seats folded would pull the average up, so those are left out. */
const usableBoot = (c: Car) => (c.boot && c.boot < 950 ? c.boot : null);
export const averages: Averages = {
  acc: round(mean(onSale.map((c) => c.acc))), hp: Math.round(mean(onSale.map((c) => c.hp))), ground: Math.round(mean(onSale.map((c) => c.ground))),
  boot: Object.fromEntries([...new Set(onSale.map((c) => c.body))].map((b) => [b, Math.round(mean(onSale.filter((c) => c.body === b).map(usableBoot)))])),
};
const averageParts = Object.fromEntries(CRITERIA.map(({ k }) => [k, round(mean(onSale.map((c) => defaultScores[c.id].parts[k].s)), 2)])) as Record<Criterion, number>;

export function carData(c: Car): CarData {
  const raw = { ...slimCar(c.raw), sources: [] } as RawCar, slim = slimBrand(c.brand), u = slim.uae;
  raw.variants = raw.variants?.map((t, i) => ({ ...t, adds: c.raw.variants![i].adds ?? [] }) as RawTrim);
  return {
    raw, start: Math.max(0, defaultScores[c.id].car.trimIndex),
    brand: {
      ...slim,
      uae: { ...u, service_plan: undefined, warranty_vehicle: { ...u.warranty_vehicle, text: plain(u.warranty_vehicle?.text).replace(/\.$/, '') }, warranty_battery: { ...u.warranty_battery, text: plain(u.warranty_battery?.text).replace(/\.$/, '') } },
      calib: { ...slim.calib, resale_why: sentence(slim.calib?.resale_why) || undefined, reliability_why: sentence(slim.calib?.reliability_why) || undefined },
    },
  };
}
/** What the score needs to know about all the other cars, so nothing has to be downloaded for a first-time visitor. */
export const scoreBoard = (c: Car): ScoreBoard => ({
  id: c.id, onSale: c.status === 'sale', span: defaultEvaluation.span, average: averageParts,
  others: onSale.filter((x) => x.id !== c.id).map((x) => round(defaultScores[x.id].total)).sort((a, b) => b - a),
});
/** Target prices, one for each trim (or one for the car). */
export const marks = (c: Car) => (c.trims ?? [c]).map((t) => {
  const k = yardstick(market, t);
  return k && k.basis ? k : null;
});
export const startScore = (c: Car) => score(c.trims?.[Math.max(0, defaultScores[c.id].car.trimIndex)] ?? c, DEFAULT_ANSWERS, defaultWeights, defaultEvaluation.span);
export const pageRates = { homeTariff: settings.costs.homeTariff, publicTariff: settings.costs.publicTariff, petrol: settings.costs.petrol, diesel: settings.costs.diesel, insPct: settings.costs.insPct };
export const pagePhotos = (id: string) => photos[id] ?? [];
/** Schema.org facts for search engines. Only what we know goes in. */
export function jsonLd(c: Car, page: string, image: string, description: string) {
  const trims = (c.trims ?? [c]).filter((t) => t.priceFrom != null), prices = trims.map((t) => t.priceFrom!);
  const lo = Math.min(...prices), hi = Math.max(...prices, ...trims.map((t) => withVat(t) ?? 0));
  const fuel = [...new Set((c.trims ?? [c]).flatMap((t) => (t.pt === 'BEV' ? ['Electricity'] : t.plug ? ['Petrol', 'Electricity'] : [t.diesel ? 'Diesel' : 'Petrol'])))];
  const size = (mm: number) => ({ '@type': 'QuantitativeValue', value: mm, unitCode: 'MMT' });
  const extra = [c.raw.boot_l ? { '@type': 'PropertyValue', name: 'Boot', value: `${c.boot} L` } : null, c.real ? { '@type': 'PropertyValue', name: 'Estimated electric range in a UAE summer', value: `${Math.round(c.real)} km` } : null].filter(Boolean);
  return {
    '@context': 'https://schema.org', '@type': ['Product', 'Car'], name: c.name, url: page, image: [image], description,
    brand: { '@type': 'Brand', name: c.brand.name }, bodyType: c.body, fuelType: fuel.length === 1 ? fuel[0] : fuel,
    ...(c.seatsMax ? { vehicleSeatingCapacity: c.seatsMax } : {}), ...(c.L ? { depth: size(c.L) } : {}), ...(c.W ? { width: size(c.W) } : {}), ...(c.H ? { height: size(c.H) } : {}), ...(c.WB ? { wheelbase: size(c.WB) } : {}),
    ...(c.awd ? { driveWheelConfiguration: 'https://schema.org/AllWheelDriveConfiguration' } : {}),
    ...(extra.length ? { additionalProperty: extra } : {}),
    ...(prices.length && c.status !== 'disc'
      ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'AED', lowPrice: lo, highPrice: hi, offerCount: trims.length, availability: `https://schema.org/${c.status === 'pre' ? 'PreOrder' : 'InStock'}`, areaServed: 'AE' } }
      : {}),
  };
}
