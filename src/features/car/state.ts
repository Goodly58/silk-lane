import { useStore } from '@nanostores/react';
import { atom } from 'nanostores';
import { useMemo } from 'react';
import { useReady } from '@/components/Actions';
import { prepare } from '@/lib/engine';
import type { Car, RawBrand, RawCar } from '@/lib/types';
import { $trims } from '@/stores';

/** The trim chosen on a car page, as an index into car.trims. Every panel on the page follows it. null until the page has loaded. */
export const $pageTrim = atom<number | null>(null);

/** The record of one car as plain JSON. Every part of the page builds the same Car from it, on the server and in the browser. */
export interface CarData { raw: RawCar; brand: RawBrand; /** the trim shown first: the one with the best score */ start: number }

/** The car and the trim the visitor is looking at. Gives the starting trim until the page has loaded, so both versions match. */
export function usePageCar(d: CarData) {
  const car = useMemo(() => prepare(d.raw, d.brand), [d]);
  const picked = useStore($pageTrim), ready = useReady(), n = car.trims?.length ?? 0;
  const index = Math.min(ready && picked != null ? picked : d.start, Math.max(0, n - 1));
  return { car, index, trim: (car.trims?.[index] ?? car) as Car, ready };
}
/** Called once by the top of the page: a trim from the address wins, then the one picked earlier, then the best scoring one. */
export function startTrim(id: string, count: number, start: number) {
  if (count < 2) { $pageTrim.set(0); return; }
  const asked = Number(new URLSearchParams(location.search).get('trim')) - 1, kept = $trims.get()[id];
  const ok = (i: number | undefined): i is number => i != null && Number.isInteger(i) && i >= 0 && i < count;
  if (ok(asked) && asked !== kept) $trims.set({ ...$trims.get(), [id]: asked }); // Compare and Running costs start from it too
  $pageTrim.set(ok(asked) ? asked : ok(kept) ? kept : start);
}
/** The visitor picked a trim: the page follows it, the address can be shared, and Compare and Running costs start from it. */
export function pickTrim(id: string, i: number) {
  $pageTrim.set(i);
  $trims.set({ ...$trims.get(), [id]: i });
  const u = new URL(location.href);
  u.searchParams.set('trim', String(i + 1));
  history.replaceState(history.state, '', u);
}
