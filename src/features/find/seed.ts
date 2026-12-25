/** What the page gets from the server, so that the first question and the first line-up are there before any script runs. */
import type { CarPics } from '@/lib/pictures';
import type { Body, Car, Scored } from '@/lib/types';
import type { Shape } from '@/components/Pictures';

/** One car in the line-up. */
export interface Stand { id: string; name: string; price: number | null; total: number; pics?: CarPics; shape: Shape }
export interface Seed {
  /** all cars in the list */
  all: number;
  /** cars that fit the default answers, and the first five of them */
  count: number;
  rows: Stand[];
  /** every known price, for the bars above the budget slider */
  prices: number[];
  /** typical figures from our own data, for the plain explanations */
  typical: { kwh: number; hybrid: number; petrol: number; electricKm: number; plugKm: number; kept: number };
  bodies: { body: Body; pics?: CarPics; shape: Shape }[];
  /** tariffs and other cost assumptions from data/settings.json */
  costs: Record<string, number>;
}
export const shapeFor = (c: Car): Shape => ({ L: c.L, H: c.H, WB: c.WB, body: c.body, ground: c.ground });
export function standOf(r: Scored, pics?: CarPics): Stand {
  const main = r.car.base ?? r.car;
  return { id: main.id, name: main.name, price: r.car.priceFrom, total: r.total, pics, shape: shapeFor(main) };
}
