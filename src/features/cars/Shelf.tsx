import { memo } from 'react';
import { CardActions } from '@/components/Actions';
import { CarCard } from '@/components/CarCard';
import type { Row } from './columns';
import type { Chapter } from './pick';
import { factOf, missingText, trimText, vatText } from './pick';
import { SORTS } from './columns';

interface CardProps { row: Row; fact: string; trim: string; vat: string; missing: string; wide: string; eager?: boolean }
const Card = memo(function Card({ row, fact, trim, vat, missing, wide, eager }: CardProps) {
  return (
    <div className={`spot ${wide}`} data-id={row.id}>
      <CarCard car={row.car} pics={row.pics} total={row.total} month={row.month} eager={eager}>
        {fact && <p className="fact">{fact}</p>}
        {trim && <p className="fact">{trim}</p>}
        {vat && <p className="facts">{vat}</p>}
        {missing && <p className="fact">{missing}</p>}
        <p className="strong">{row.strong}</p>
        <CardActions id={row.id} name={row.car.name} />
      </CarCard>
    </div>
  );
});

/** The first car of a chapter stretches, so every chapter ends on a full row. */
const wideness = (i: number, n: number) => (i ? '' : `${n % 3 === 2 ? 'wide-2' : n % 3 === 1 ? 'wide-3' : ''}${n % 2 ? ' wide-tab' : ''}`);

/** Cars as pictures. Headings and cards sit in one grid, so a card keeps its picture when it moves to another chapter. */
export function Shelf({ list, sort, max, show }: { list: Chapter[]; sort: string; max: number | null; show: number }) {
  let left = show, first = true;
  return (
    <div className="shelf">
      {list.map((c) => {
        if (left <= 0) return null;
        const some = c.fits.slice(0, left);
        left -= some.length;
        const top = first;
        first = false;
        return [
          <header key={`head-${c.k}`} className="chapter-head"><h2>{c.title}</h2><p>{c.n === 1 ? '1 car' : `${c.n} cars`}{c.note && `. ${c.note}`}.</p></header>,
          ...some.map((f, i) => (
            <Card key={f.row.id} row={f.row} fact={factOf(f.row, SORTS[sort])} trim={trimText(f.row)} vat={vatText(f, max)} missing={f.missing ? missingText(f.missing) : ''} wide={wideness(i, c.n)} eager={top && i < 2} />
          )),
        ];
      })}
    </div>
  );
}
