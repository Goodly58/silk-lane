/** What a car costs to own. Every assumption can be changed on the Running costs page. */
import { clamp, num } from './format';
import type { Car, Num } from './types';

export interface CostInputs {
  years: number;
  /** km driven per year */
  km: number;
  /** share of charging done at home, in percent */
  home: number;
  homeTariff: number;
  publicTariff: number;
  petrol: number;
  diesel: number;
  /** insurance per year as a percentage of the car's value */
  insPct: number;
}
/** The few facts the sums need, so a page can send them to the browser without the whole record. A Car fits too. */
export type CostFacts = Pick<Car, 'priceFrom' | 'pt' | 'plug' | 'body' | 'battery' | 'wltp' | 'evWltp' | 'real' | 'l100' | 'diesel'> & { brand: { calib?: { resale?: Num } } };
/** Share of the price kept after three years, from the brand's resale score. */
export function keptAfter3(m: Pick<CostFacts, 'brand'>) {
  const t = num(m.brand.calib?.resale);
  return t == null ? 0.48 : clamp(0.36 + 0.034 * t, 0.3, 0.75);
}
const typicalKwh = (m: CostFacts) => (m.body === 'MPV' ? 24 : m.body === 'Sedan' ? 17 : m.body === 'Off-roader' ? 26 : 21);
export const SERVICE_PER_YEAR = { electric: 600, plug: 1300, petrol: 1700 };

export function ownership(m: CostFacts, a: CostInputs) {
  const price = m.priceFrom;
  if (!price) return null;
  const years = a.years, km = a.km * years, litre = m.diesel ? a.diesel : a.petrol;
  const kept = Math.pow(keptAfter3(m), years / 3), resale = price * kept;
  const tariff = (a.home / 100) * a.homeTariff + (1 - a.home / 100) * a.publicTariff;
  let electricity = 0, fuel = 0, electricShare = m.pt === 'BEV' ? 1 : 0;
  if (m.pt === 'BEV') {
    const per100 = m.battery && m.wltp ? (m.battery / m.wltp) * 100 * 1.15 : typicalKwh(m);
    electricity = ((km * per100) / 100) * tariff;
  } else if (m.plug) {
    const daily = a.km / 365;
    const share = clamp((a.home / 100) * clamp((m.real || 40) / Math.max(daily, 1), 0, 1) * 0.9 + 0.05, 0, 0.95);
    electricShare = share;
    const per100 = m.battery && m.evWltp ? (m.battery / m.evWltp) * 100 * 1.1 : typicalKwh(m);
    electricity = ((km * share * per100) / 100) * Math.min(tariff, a.homeTariff * 1.2 + 0.05);
    fuel = ((km * (1 - share) * (m.l100 || (m.pt === 'EREV' ? 7.5 : 6.8))) / 100) * litre;
  } else {
    fuel = ((km * (m.l100 || (m.pt === 'HEV' ? 6.5 : 9.5))) / 100) * litre;
  }
  const insurance = (((price + resale) / 2) * a.insPct) / 100 * years;
  const service = (m.pt === 'BEV' ? SERVICE_PER_YEAR.electric : m.plug ? SERVICE_PER_YEAR.plug : SERVICE_PER_YEAR.petrol) * years;
  const loss = price - resale;
  const total = loss + electricity + fuel + insurance + service;
  return {
    price, loss, electricity, fuel, energy: electricity + fuel, insurance, service, total, resale, kept,
    perKm: total / km, perMonth: total / (years * 12), perYear: total / years,
    fuelGuessed: m.pt !== 'BEV' && !m.l100,
    /** share of the distance driven on electricity, and litres of fuel for 100 km of the rest */
    electricShare, litres: m.pt === 'BEV' ? 0 : (fuel / litre / (km * (1 - electricShare))) * 100,
  };
}
export type Ownership = NonNullable<ReturnType<typeof ownership>>;
