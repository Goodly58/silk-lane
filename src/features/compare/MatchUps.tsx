import type { CSSProperties } from 'react';
import { CarPic, picPaint, type Shape } from '@/components/Pictures';
import { aed, listOf } from '@/lib/format';
import type { CarPics } from '@/lib/pictures';
import { compareUrl } from '@/lib/pictures';
import { setCars } from './state';

export interface MatchCar { id: string; name: string; price: number | null; shape: Shape; pics: CarPics }
export interface MatchUp { title: string; cars: MatchCar[] }

const spread = (cars: MatchCar[]) => {
  const p = cars.map((c) => c.price).filter((x): x is number => x != null);
  return p.length ? `From ${aed(Math.min(...p))}` : 'Prices not out yet';
};
/** Popular comparisons. They are plain links, so they also work before the page has loaded its code. */
export function MatchUps({ list }: { list: MatchUp[] }) {
  return (
    <ul className="match-ups">
      {list.map((m) => (
        <li key={m.title}>
          <a className="match" href={compareUrl(m.cars.map((c) => c.id))} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setCars(m.cars.map((c) => c.id), m.cars[0].id); scrollTo({ top: 0 }); }}>
            <span className="match-strip" style={{ '--n': m.cars.length } as CSSProperties}>
              {m.cars.map((c) => <span key={c.id} className="paint" style={picPaint(c.pics)}><span className="ground" /><CarPic pics={c.pics} name={c.name} shape={c.shape} decorative /></span>)}
            </span>
            <strong>{m.title}</strong>
            <span>{listOf(m.cars.map((c) => c.name), 'or')}</span>
            <span className="quiet">{spread(m.cars)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
