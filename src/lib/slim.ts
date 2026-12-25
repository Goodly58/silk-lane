/** The small copy of the data that the browser downloads once: enough to score, filter, sort and draw every car. */
import { carPics, type CarPics } from './pictures';
import type { Photo } from './photos';
import type { RawBrand, RawCar, RawTrim } from './types';

const TRIM_DROP = new Set(['note', 'price_source', 'adds']);
const CAR_KEEP = ['id', 'brand', 'name', 'body', 'size', 'powertrain', 'diesel', 'seats', 'uae_status', 'uae_launch', 'price_aed', 'battery_kwh', 'range_km', 'ev_range_km', 'ev_cycle', 'total_range_km', 'total_cycle', 'fuel_tank_l', 'fuel_l100', 'dc_kw', 'ac_kw', 'v800', 'power_hp', 'torque_nm', 'accel_0_100', 'drive', 'dims', 'boot_l', 'boot_l_third', 'warranty', 'warranty_battery', 'brand_uae', 'calib', 'frunk_l', 'ground_mm', 'tow_kg', 'ncap', 'f', 'variants'] as const;
const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length)));

export function slimCar(c: RawCar) {
  const o = clean(Object.fromEntries(CAR_KEEP.map((k) => [k, c[k]]))) as unknown as RawCar;
  const p = c.price_aed || { from: null };
  // null means "the source does not say", which is different from "missing", so vat_incl is always sent
  o.price_aed = { from: p.from ?? null, to: p.to ?? undefined, vat_incl: p.vat_incl ?? null };
  if (c.ncap) o.ncap = { body: c.ncap.body, stars: c.ncap.stars, year: c.ncap.year, ...(c.ncap.other ? { other: true } : {}) };
  o.f = clean(c.f || {}) as RawCar['f'];
  if (c.variants) o.variants = c.variants.map((t) => clean(Object.fromEntries(Object.entries(t).filter(([k]) => !TRIM_DROP.has(k)))) as unknown as RawTrim);
  return o;
}
export function slimBrand(b: RawBrand): RawBrand {
  const u = b.uae || {};
  return {
    id: b.id, name: b.name, exit_risk: b.exit_risk,
    uae: { service_centres: u.service_centres, showrooms: u.showrooms, warranty_vehicle: u.warranty_vehicle, warranty_battery: u.warranty_battery, ota_updates: u.ota_updates, carplay: u.carplay, android_auto: u.android_auto, arabic_ui: u.arabic_ui, app: u.app ? String(u.app).slice(0, 12) : undefined, service_plan: u.service_plan },
    calib: { resale: b.calib?.resale, resale_why: b.calib?.resale_why, reliability: b.calib?.reliability, reliability_why: b.calib?.reliability_why, dealer_short: b.calib?.dealer_short },
  };
}
export interface GuideLink { slug: string; title: string }
export interface Index { checked: string; cars: RawCar[]; brands: RawBrand[]; pics: Record<string, CarPics>; guides: GuideLink[] }
export const buildIndex = (checked: string, cars: RawCar[], brands: RawBrand[], photos: Record<string, Photo[]>, guides: GuideLink[] = []): Index => ({
  guides,
  checked, cars: cars.map(slimCar), brands: brands.map(slimBrand), pics: Object.fromEntries(cars.map((c) => [c.id, carPics(photos[c.id])])),
});
