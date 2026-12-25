import { scoreOf, type Evaluation } from './engine';
import type { Answers, Car, Scored, Weights } from './types';

const family = (c: Car) => (c.pt === 'BEV' ? 'electric' : c.plug ? 'plug' : 'petrol');
/** Cars a buyer of this one would also look at: same kind of body, similar price and size, seats that match. Best first. */
export function rivals(car: Car, cars: Car[], ev: Evaluation, q: Answers, w: Weights, n = 3): Scored[] {
  const price = car.priceFrom;
  const near = cars
    .filter((c) => c.id !== car.id && c.body === car.body && c.status !== 'grey' && c.status !== 'disc' && c.priceFrom != null)
    .map((c) => {
      const s = scoreOf(c, ev, q, w);
      let gap = price ? Math.abs(Math.log(c.priceFrom! / price)) * 4 : 0;
      if (family(c) !== family(car)) gap += 0.6;
      if (car.L && c.L) gap += Math.abs(c.L - car.L) / 500;
      if ((car.seatsMax ?? 5) >= 6 !== (c.seatsMax ?? 5) >= 6) gap += 0.7;
      // the same car with another engine is worth one place at most, so it starts behind
      if (c.brand.id === car.brand.id) gap += 0.4;
      return { s, gap };
    })
    .filter((x) => x.gap < 2.2)
    .sort((a, b) => a.gap - a.s.total / 60 - (b.gap - b.s.total / 60));
  const out: Scored[] = [], perBrand = new Map<string, number>();
  for (const { s } of near) {
    const b = s.car.brand.id, k = perBrand.get(b) ?? 0;
    if (k >= (b === car.brand.id ? 1 : 2)) continue;
    perBrand.set(b, k + 1);
    out.push(s);
    if (out.length === n) break;
  }
  return out;
}
