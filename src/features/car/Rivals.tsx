/** The three cars a buyer of this one should also look at, each with the best reason to pick it. */
import { useStore } from '@nanostores/react';
import { useMemo } from 'react';
import { CardActions, useReady } from '@/components/Actions';
import { CarCard } from '@/components/CarCard';
import { prepare } from '@/lib/engine';
import { type CarPics, compareUrl } from '@/lib/pictures';
import type { RawBrand, RawCar } from '@/lib/types';
import { countWord } from '@/lib/words';
import { $compare, $scores, $trims } from '@/stores';

export interface Rival { raw: RawCar; brand: RawBrand; pics: CarPics; total: number; month: number | null; head: string; text: string }
export default function Rivals({ id, name, list }: { id: string; name: string; list: Rival[] }) {
  const cars = useMemo(() => list.map((r) => prepare(r.raw, r.brand)), [list]), scores = useStore($scores), trims = useStore($trims), ready = useReady(), ids = [id, ...list.map((r) => r.raw.id)];
  return (
    <>
      <div className="why-top">
        <div className="section-head"><h2 id="rivals-h">Closest rivals</h2><p>Cars of the same kind, size and price, and the best reason to pick each one instead of the {name}.</p></div>
        <a className="btn compact" href={compareUrl(ids, ready ? ids.map((x) => trims[x]) : undefined)} onClick={() => $compare.set(ids)}>Compare {list.length === 1 ? 'both' : `all ${countWord(list.length + 1).toLowerCase()}`}</a>
      </div>
      <ul className="cards rivals">
        {list.map((r, i) => (
          <li key={r.raw.id}>
            <p className="why-this">{r.head}</p>
            <CarCard car={cars[i]} pics={r.pics} total={(ready ? scores[r.raw.id]?.total : undefined) ?? r.total} month={r.month} note={r.text}><CardActions id={r.raw.id} name={cars[i].name} /></CarCard>
          </li>
        ))}
      </ul>
    </>
  );
}
