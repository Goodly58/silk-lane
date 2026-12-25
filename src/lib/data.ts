/** Loads everything in data/ at build time. Never import this from browser code: use the JSON in /data/ instead. */
import { DEFAULT_ANSWERS, evaluate, prepare, scoreOf, weightsFor } from './engine';
import type { Market } from './market';
import type { Photo } from './photos';
import type { Car, RawBrand, RawCar, Scored } from './types';
import marketJson from '../../data/market.json';
import newsJson from '../../data/news.json';
import settingsJson from '../../data/settings.json';
import photosJson from '../../data/photos.json';

const load = <T>(files: Record<string, unknown>) => Object.values(files).map((m) => (m as { default: T }).default);
export const brands = load<RawBrand>(import.meta.glob('../../data/brands/*.json', { eager: true })).sort((a, b) => a.name.localeCompare(b.name));
export const brandById = Object.fromEntries(brands.map((b) => [b.id, b])) as Record<string, RawBrand>;
export const rawCars = load<RawCar>(import.meta.glob('../../data/cars/*.json', { eager: true })).sort((a, b) => a.id.localeCompare(b.id));
export const cars: Car[] = rawCars.map((c) => {
  const b = brandById[c.brand];
  if (!b) throw new Error(`${c.id}: there is no data/brands/${c.brand}.json`);
  return prepare(c, b);
});
export const carById = Object.fromEntries(cars.map((c) => [c.id, c])) as Record<string, Car>;
export const market = marketJson as unknown as Market;
export const news = newsJson;
export const settings = settingsJson;
export const photos = photosJson as unknown as Record<string, Photo[]>;

/** The scores a first-time visitor sees, before they tell us anything. */
export const defaultWeights = weightsFor(DEFAULT_ANSWERS);
export const defaultEvaluation = evaluate(cars, DEFAULT_ANSWERS, defaultWeights);
export const defaultScores: Record<string, Scored> = Object.fromEntries(cars.map((c) => [c.id, scoreOf(c, defaultEvaluation, DEFAULT_ANSWERS, defaultWeights)]));
export const defaultRank: Record<string, number> = Object.fromEntries(defaultEvaluation.fits.map((r, i) => [r.car.base?.id ?? r.car.id, i + 1]));
