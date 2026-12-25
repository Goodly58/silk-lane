import { atom } from 'nanostores';
import { fields, saved, texts } from '@/stores/safe';
import type { TourId } from './types';

/** Which page intros this visitor has seen, and whether they asked us to stop. */
const START = { seen: [] as string[], off: false, sound: true };
export const $tours = saved('tours', START, (v) => { const t = fields(v, START); return t && { ...START, ...t, seen: texts(t.seen) ?? [] }; });
export const $openTour = atom<TourId | null>(null);
export const openTour = (id: TourId) => $openTour.set(id);
