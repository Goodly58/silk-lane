import type { TourId } from '@/tours/types';

export type PageId = 'home' | 'find' | 'cars' | 'compare' | 'price-check' | 'costs' | 'brands' | 'guide' | 'new' | 'scores' | 'credits';
export interface NavItem { id: PageId; label: string; path: string; help: string; main?: boolean }
/** Every page, in the order it appears in the menu. "main" ones are also in the top bar. */
export const NAV: NavItem[] = [
  { id: 'cars', label: 'Cars', path: '/cars/', help: 'Every car, with filters and scores', main: true },
  { id: 'find', label: 'Find my car', path: '/find/', help: 'A few questions, then your best three', main: true },
  { id: 'compare', label: 'Compare', path: '/compare/', help: 'Up to four cars side by side', main: true },
  { id: 'price-check', label: 'Price check', path: '/price-check/', help: 'Is the dealer\u2019s price fair?', main: true },
  { id: 'guide', label: 'Guide', path: '/guide/', help: 'Warranty, charging, insurance and more', main: true },
  { id: 'costs', label: 'Running costs', path: '/costs/', help: 'What a car costs each month' },
  { id: 'brands', label: 'Brands', path: '/brands/', help: 'Who makes them, and who looks after them here' },
  { id: 'new', label: 'What\u2019s new', path: '/new/', help: 'New arrivals and price changes' },
  { id: 'scores', label: 'How scores work', path: '/scores/', help: 'What counts, and how much' },
];
export const TOUR_OF: Partial<Record<PageId, TourId>> = { home: 'home', find: 'find', cars: 'cars', compare: 'compare', 'price-check': 'price-check', costs: 'costs', brands: 'brands', guide: 'guide', new: 'new', scores: 'scores' };
