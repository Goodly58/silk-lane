import { ownership, type CostInputs } from '@/lib/cost';
import { isPetrol, KM, type CostCar } from './model';

export type Crossing = { kind: 'always' | 'never'; near: number; far: number } | { kind: 'from' | 'until'; km: number };
export const yearCost = (c: CostCar, a: CostInputs, km: number) => ownership(c, { ...a, km })?.perYear ?? 0;
/** At which distance a year does "a" become cheaper to own than "b"? Looked up step by step, because a plug-in hybrid does not follow a straight line. */
export function crossing(a: CostCar, b: CostCar, i: CostInputs): Crossing {
  const gap = (km: number) => yearCost(a, i, km) - yearCost(b, i, km);
  const near = gap(KM.min), far = gap(KM.max);
  if (near <= 0 === far <= 0) return { kind: near <= 0 ? 'always' : 'never', near, far };
  let km = KM.min;
  while (km < KM.max && gap(km) <= 0 === near <= 0) km += 100;
  return { kind: near > 0 ? 'from' : 'until', km };
}
/** The petrol car closest to these ones, or the plug-in one closest to these petrol cars. */
export function partner(cars: CostCar[], all: CostCar[]): CostCar | null {
  const priced = cars.filter((c) => c.priceFrom), first = priced[0];
  if (!first) return null;
  const petrol = !priced.some(isPetrol), price = first.priceFrom!;
  const far = (c: CostCar) => Math.abs(Math.log(c.priceFrom! / price)) + (c.body === first.body ? 0 : 0.5) + (c.shape.L && first.shape.L ? Math.abs(c.shape.L - first.shape.L) / 1500 : 0.2);
  return all.filter((c) => c.priceFrom && c.status === 'sale' && isPetrol(c) === petrol && !cars.some((x) => x.id === c.id)).sort((x, y) => far(x) - far(y))[0] ?? null;
}
