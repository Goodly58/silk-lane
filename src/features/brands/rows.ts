/** Everything the list of brands shows, worked out once at build time. */
import { brands, cars, defaultScores, photos } from '@/lib/data';
import { partWord, riskWord } from '@/lib/engine';
import { num } from '@/lib/format';
import { carPics, type CarPics } from '@/lib/pictures';
import { shapeOf, type Shape } from '@/components/Pictures';
import type { Car, RawBrand } from '@/lib/types';
import { familyOf, shareNote } from './families';
import { plain } from './plain';

export type Power = 'electric' | 'plug' | 'petrol';
export interface BrandRow {
  id: string; name: string; owner: string; dealer: string; official: boolean; strength: number; word: string; risk: number; riskWord: string;
  centres: number | null; showrooms: number | null; emirates: string[]; warranty: number | null; warrantyKm: string; battery: number | null;
  cars: number; from: number | null; to: number | null; resale: number; resaleWord: string; powers: Power[];
  family: string; share?: string; pics: CarPics; shape: Shape; carName: string;
}
export const EMIRATES = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Ajman', 'Umm Al Quwain', 'Ras Al Khaimah', 'Fujairah'];
export const carsOf = (id: string): Car[] => cars.filter((c) => c.brand.id === id).sort((a, b) => order(a) - order(b) || defaultScores[b.id].total - defaultScores[a.id].total);
const order = (c: Car) => ({ sale: 0, pre: 1, ann: 2, grey: 3, disc: 4 })[c.status];
/** The highest scoring car of a brand that has a clean picture, or simply the highest scoring one. */
export function bestCar(id: string): Car {
  const list = carsOf(id);
  return list.find((c) => carPics(photos[c.id]).hero) ?? list.find((c) => photos[c.id]?.length) ?? list[0];
}
export const isOfficial = (b: RawBrand) => !!b.uae.distributor && !/^none\b/i.test(b.uae.distributor);
/** "Al-Futtaim Electric Mobility" */
export const dealerName = (b: RawBrand) => (b.uae.distributor ? plain(b.calib?.dealer_short || b.uae.distributor).replace(/Autor$/, 'Autorun') : 'No official dealer');
export function kmText(w: { km?: unknown; unlimited?: boolean } | undefined, years: number | null) {
  const km = num(w?.km);
  if (km != null) return `${km.toLocaleString('en-US')} km`;
  return years != null && w?.unlimited ? 'no km limit' : '';
}
export function priceSpan(list: Car[]): [number | null, number | null] {
  const p = list.filter((c) => c.status !== 'disc').flatMap((c) => [c.priceFrom, c.priceTo, ...(c.trims ?? []).map((t) => t.priceFrom)]).filter((x): x is number => x != null);
  return p.length ? [Math.min(...p), Math.max(...p)] : [null, null];
}
export const brandRow = (b: RawBrand): BrandRow => {
  const list = carsOf(b.id), best = bestCar(b.id), u = b.uae, s = list[0].parts.brand.s, resale = list[0].parts.resale.s, [from, to] = priceSpan(list);
  const pics = carPics(photos[best.id]), wy = num(u.warranty_vehicle?.years);
  return {
    id: b.id, name: b.name, owner: plain(b.calib?.group_short || b.group).replace(/\.$/, ''), dealer: dealerName(b), official: isOfficial(b),
    strength: Math.round(s * 10) / 10, word: partWord(s), risk: num(b.exit_risk) ?? 3, riskWord: riskWord(b.exit_risk),
    centres: num(u.service_centres), showrooms: num(u.showrooms), emirates: u.emirates ?? [], warranty: wy, warrantyKm: kmText(u.warranty_vehicle, wy), battery: num(u.warranty_battery?.years),
    cars: list.filter((c) => c.status !== 'disc').length, from, to, resale, resaleWord: partWord(resale),
    powers: [...new Set(list.map((c): Power => (c.pt === 'BEV' ? 'electric' : c.plug ? 'plug' : 'petrol')))],
    family: familyOf(b).id, share: shareNote(b.id), pics: { hero: pics.hero, photo: pics.hero ? undefined : pics.photo }, shape: shapeOf(best), carName: best.name,
  };
};
export const brandRows = (): BrandRow[] => brands.map(brandRow).sort((a, b) => b.strength - a.strength || b.cars - a.cars);
