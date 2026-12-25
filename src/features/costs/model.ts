/** Plain copies of a car with only what the cost pages need. A full Car is cyclic, so it cannot travel from the server to the browser. */
import type { CostFacts, CostInputs, Ownership } from '@/lib/cost';
import { aed as plainAed, num } from '@/lib/format';
import type { Shape } from '@/components/Pictures';
import type { Car, Num, Status, Warranty } from '@/lib/types';

export interface CostCar extends CostFacts {
  id: string;
  name: string;
  trimIndex: number;
  trimName: string;
  trims: { name: string; price: number | null }[];
  status: Status;
  awd: boolean | null;
  vatAdded: boolean;
  vatUnknown: boolean;
  /** the price as the source gives it, before we add VAT */
  listed: number | null;
  shape: Shape;
  brand: { id: string; name: string; calib?: { resale?: Num }; uae?: { warranty_vehicle?: Warranty; warranty_battery?: Warranty } };
}
/** One version of a car. Falls back to the first version with a price. */
export function costCar(car: Car, trim?: number | null): CostCar {
  const main = car.base ?? car, trims = main.trims;
  const c = trims ? (trims[trim ?? -1] ?? trims.find((t) => t.priceFrom != null) ?? trims[0]) : main;
  const b = main.brand;
  return {
    id: main.id, name: main.name, trimIndex: c.trimIndex, trimName: c.trimName, trims: (trims ?? []).map((t) => ({ name: t.trimName, price: t.priceFrom })),
    pt: c.pt, plug: c.plug, diesel: c.diesel, body: c.body, battery: c.battery, wltp: c.wltp, evWltp: c.evWltp, real: c.real, l100: c.l100, awd: c.awd, status: main.status,
    priceFrom: c.priceFrom, listed: num(c.raw.price_aed?.from), vatAdded: c.vatAdded, vatUnknown: c.vatUnknown,
    shape: { L: c.L, H: c.H, WB: c.WB, body: c.body, ground: c.ground },
    brand: { id: b.id, name: b.name, calib: { resale: b.calib?.resale }, uae: { warranty_vehicle: b.uae?.warranty_vehicle, warranty_battery: b.uae?.warranty_battery } },
  };
}

/** "AED 1,200" that never breaks over two lines. */
export const aed = (x: number | null | undefined) => plainAed(x);
/** "GWM (Haval / Tank / WEY)" reads better as "GWM" inside a sentence. */
export const brandWord = (c: Pick<CostCar, 'brand'>) => c.brand.name.replace(/\s*\(.*\)/, '');

export type PartKey = 'loss' | 'insurance' | 'energy' | 'service';
/** Always in this order, so a part keeps its place and shade in every picture. */
export const PARTS: PartKey[] = ['loss', 'insurance', 'energy', 'service'];
export const energyLabel = (c: Pick<CostCar, 'pt' | 'plug' | 'diesel'>) => (c.pt === 'BEV' ? 'Charging' : c.plug ? 'Charging and petrol' : c.diesel ? 'Diesel' : 'Petrol');
export const partLabel = (k: PartKey, cars: Pick<CostCar, 'pt' | 'plug' | 'diesel'>[]) => {
  if (k !== 'energy') return { loss: 'Lost value', insurance: 'Insurance', service: 'Servicing' }[k];
  const all = new Set(cars.map(energyLabel));
  return all.size === 1 ? [...all][0] : cars.some((c) => c.pt === 'BEV' || c.plug) ? 'Charging and fuel' : 'Fuel';
};
export const biggest = (o: Ownership): PartKey => PARTS.reduce((a, k) => (o[k] > o[a] ? k : a), 'loss' as PartKey);
export const ten = (x: number) => Math.round(x / 10) * 10;
export const isPetrol = (c: Pick<CostCar, 'pt'>) => c.pt === 'ICE' || c.pt === 'HEV';

export const HOME_OPTIONS = [{ value: 80, label: 'Most nights' }, { value: 40, label: 'Sometimes' }, { value: 0, label: 'Never' }];
export const homeOption = (home: number) => HOME_OPTIONS.reduce((a, o) => (Math.abs(o.value - home) < Math.abs(a.value - home) ? o : a)).value;
export const KM = { min: 5000, max: 60000, step: 1000 };
export const ASSUMPTIONS: (keyof CostInputs)[] = ['homeTariff', 'publicTariff', 'petrol', 'diesel', 'insPct'];

/** "3 years and 9 months" */
export function spell(months: number) {
  const y = Math.floor(months / 12), m = Math.round(months % 12);
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [y ? part(y, 'year') : '', m ? part(m, 'month') : ''].filter(Boolean).join(' and ') || 'less than a month';
}
export type Cover =
  | { kind: 'unknown' }
  | { kind: 'nolimit'; years: number }
  | { kind: 'limit'; years: number; limit: number; months: number; early: boolean };
/** When a warranty ends at this distance a year: the years or the km, whichever comes first. */
export function cover(w: Warranty | undefined, km: number): Cover {
  const years = num(w?.years), limit = num(w?.km);
  if (!years) return { kind: 'unknown' };
  if (!limit) return w?.unlimited ? { kind: 'nolimit', years } : { kind: 'unknown' };
  const months = Math.floor((limit / km) * 12 + 1e-6);
  return { kind: 'limit', years, limit, months: Math.min(months, years * 12), early: months < years * 12 };
}
