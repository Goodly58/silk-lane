import type { TourId, TourScene } from '../types';

/** One file per intro. Each is only downloaded when it is about to play. */
export const scenes: Record<TourId, () => Promise<{ default: TourScene }>> = {
  home: () => import('./home'),
  find: () => import('./find'),
  cars: () => import('./cars'),
  car: () => import('./car'),
  compare: () => import('./compare'),
  'price-check': () => import('./price-check'),
  costs: () => import('./costs'),
  brands: () => import('./brands'),
  guide: () => import('./guide'),
  new: () => import('./new'),
  scores: () => import('./scores'),
};
