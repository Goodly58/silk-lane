/** What is being compared: read from the link first, then remembered in this browser. */
import { useStore } from '@nanostores/react';
import { atom } from 'nanostores';
import { useCallback, useMemo, type CSSProperties } from 'react';
import { useReady } from '@/components/Actions';
import { picPaint } from '@/components/Pictures';
import { DEFAULT_ANSWERS, score, scoreOf } from '@/lib/engine';
import type { Angle } from '@/lib/photos';
import { type CarPics } from '@/lib/pictures';
import type { Car } from '@/lib/types';
import { shortNames } from '@/features/size/measure';
import { $answers, $compare, $data, $evaluation, $trims, $weights, loadCars, MAX_COMPARE } from '@/stores';

/** true once the cars are loaded and the link has been read */
export const $settled = atom(false);
export const $failed = atom(false);
/** cars named in the link that are not on the site */
export const $missing = atom(0);
export const $angle = atom<Angle>('front34');
export const $onlyDiff = atom(false);
/** the window to add a car, or to put another one in the place of "replace" */
export const $picker = atom<{ replace?: string } | null>(null);

let started: Promise<void> | null = null;
export function start(): Promise<void> {
  $failed.set(false);
  started ??= loadCars().then((d) => {
    const q = new URLSearchParams(location.search);
    const asked = [...new Set((q.get('cars') ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
    const known = asked.filter((id) => d.byId[id]);
    if (known.length) {
      const wanted = (q.get('trims') ?? '').split(',').map(Number), trims = { ...$trims.get() };
      asked.forEach((id, i) => { const t = wanted[i]; if (d.byId[id]?.trims?.[t - 1]) trims[id] = t - 1; });
      $trims.set(trims);
      $compare.set(known.slice(0, MAX_COMPARE));
    } else {
      const here = $compare.get().filter((id) => d.byId[id]).slice(0, MAX_COMPARE);
      if (here.length !== $compare.get().length) $compare.set(here);
    }
    $missing.set(asked.length - known.length);
    $settled.set(true);
  }).catch(() => { started = null; $failed.set(true); });
  return started;
}

/** One car in the comparison. "name" is the short name for sentences, "car" is the model, "m" is the trim that is shown. */
export interface Column { id: string; name: string; car: Car; m: Car; total: number; pics: CarPics | undefined; paint: CSSProperties | undefined }
/** null until the cars are loaded, and while the page is still the plain version from the server */
export function useColumns(): Column[] | null {
  const ids = useStore($compare), data = useStore($data), ev = useStore($evaluation), trims = useStore($trims);
  const answers = useStore($answers), weights = useStore($weights), settled = useStore($settled), ready = useReady();
  return useMemo(() => {
    if (!data || !ev || !settled || !ready) return null;
    const q = { ...DEFAULT_ANSWERS, ...answers };
    const cars = ids.map((id) => data.byId[id]).filter(Boolean), names = shortNames(cars);
    return cars.map((car) => {
      const best = scoreOf(car, ev, q, weights), m = car.trims?.[trims[car.id]] ?? best.car;
      return { id: car.id, name: names[car.id], car, m, total: m === best.car ? best.total : score(m, q, weights, ev.span).total, pics: data.pics[car.id], paint: picPaint(data.pics[car.id]) };
    });
  }, [ids, data, ev, trims, answers, weights, settled, ready]);
}

/** The name of a car at the top of the page, which is a link. */
export const nameOf = (id?: string) => (id ? document.querySelector<HTMLElement>(`.cmp-pic[data-hero-car="${id}"] ~ h2 a`) : null);
/** The button somebody pressed often leaves with the old cars. So the keyboard goes on at "next", a car, or else at the button that adds one. */
export function setCars(ids: string[], next?: string) {
  $compare.set([...new Set(ids)].slice(0, MAX_COMPARE)); $missing.set(0);
  setTimeout(() => (nameOf(next) ?? document.querySelector<HTMLElement>('.cmp-add, button.cmp-find'))?.focus({ preventScroll: true }));
}
export const removeCar = (id: string) => setCars($compare.get().filter((x) => x !== id));
export function pickCar(id: string) {
  const now = $compare.get(), out = $picker.get()?.replace;
  $picker.set(null);
  if (now.includes(id)) return;
  setCars(out ? now.map((x) => (x === out ? id : x)) : [...now, id], id);
}

/** On a phone the cars, the top bar and the table are three strips that slide sideways as one. */
const strips = new Set<HTMLElement>();
let leader: HTMLElement | null = null, idle: ReturnType<typeof setTimeout> | undefined;
export function useSideScroll() {
  return useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const first = strips.values().next().value;
    strips.add(el);
    if (first) el.scrollLeft = first.scrollLeft;
    const follow = () => {
      if (leader && leader !== el) return;
      leader = el;
      for (const s of strips) if (s !== el && Math.abs(s.scrollLeft - el.scrollLeft) > 0.5) { s.dataset.follow = ''; s.scrollLeft = el.scrollLeft; }
      clearTimeout(idle);
      idle = setTimeout(() => { leader = null; for (const s of strips) delete s.dataset.follow; }, 160);
    };
    el.addEventListener('scroll', follow, { passive: true });
    return () => { strips.delete(el); el.removeEventListener('scroll', follow); };
  }, []);
}
