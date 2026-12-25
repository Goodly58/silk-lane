/** Plain facts about one car in a list, small enough to hand to the browser. */
import type { Shape } from '@/components/Pictures';
import { aed } from '@/lib/format';
import type { CarPics } from '@/lib/pictures';
import type { Car, Scored } from '@/lib/types';

export interface Shown { id: string; name: string; shape: Shape; pics: CarPics; total: number; priceText: string }

/** Keeps "AED 59,453" on one line. */
export const money = (n: number) => aed(n).replace(' ', '\u00a0');
/** "from AED 59,453", or the trim by name when a dearer trim is the one that fits. */
export function priceOf(c: Car) {
  if (c.priceFrom == null) return 'price not out yet';
  const base = c.base ?? c;
  if (c.base && base.priceFrom != null && c.priceFrom > base.priceFrom) return `${c.trimName} at ${money(c.priceFrom)}`;
  return `${(base.trims?.length ?? 1) > 1 ? 'from ' : ''}${money(c.priceFrom)}`;
}
export function shownOf(r: Scored, pics: Record<string, CarPics>): Shown {
  const m = r.car.base ?? r.car;
  return { id: m.id, name: m.name, shape: { L: m.L, H: m.H, WB: m.WB, body: m.body, ground: m.ground }, pics: pics[m.id] ?? {}, total: r.total, priceText: priceOf(r.car) };
}
