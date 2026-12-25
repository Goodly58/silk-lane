import { powerWord, STATUS_LABEL } from '@/lib/engine';
import { aed, listOf, nb } from '@/lib/format';
import { carUrl, type CarPics } from '@/lib/pictures';
import type { Car } from '@/lib/types';
import type { ReactNode } from 'react';
import { CarPic, picPaint, pickPic, shapeOf, type View } from './Pictures';
import { Score } from './Score';

export const seatsText = (c: Car) => (c.seats.length ? `${listOf(c.seats.map(String), 'or')} seats` : 'Seats not published');
export const factsText = (c: Car) => `${seatsText(c)}, ${powerWord(c).toLowerCase()}`;
/** "From AED 129,000", or a plain reason why there is no price. A trim gets its own price, and "From" when no other trim costs less. */
export const priceText = (c: Car) => {
  if (c.priceFrom == null) return 'Price not out yet';
  const n = (c.base ?? c).trims?.length ?? 2;
  return n > 1 && (!c.base || c.priceFrom === c.base.priceFrom) ? `From ${aed(c.priceFrom)}` : aed(c.priceFrom);
};

/** Said under a picture that is not quite the car on sale. */
export const SHOWS = { older: 'The photo shows an older model', newer: 'The photo shows a newer model', sister: 'The photo shows a sister model', trim: 'The photo shows another trim' } as const;

/** Pass <CardActions /> as the child to add the save and compare buttons. */
export function CarCard({ car, pics, total, view = 'corner', month, note, level = 3, eager, children }: { car: Car; pics?: CarPics; total?: number; view?: View; month?: number | null; note?: string; level?: 2 | 3; /** load the picture straight away: for cards at the top of a page */ eager?: boolean; children?: ReactNode }) {
  const main = car.base ?? car, H = `h${level}` as 'h3', shown = (pickPic(pics, view) ?? pics?.photo)?.shows;
  return (
    <article className="card paint" style={picPaint(pics, view)}>
      <div className="stand"><span className="ground" /><CarPic pics={pics} name={main.name} shape={shapeOf(main)} view={view} eager={eager} decorative /></div>
      <div className="card-body">
        <div className="card-top"><H className="card-name"><a href={carUrl(main.id)} data-morph={main.id}>{nb(main.name)}</a></H>{total != null && <Score v={total} />}</div>
        <p className="price">{priceText(car)}</p>
        <p className="facts">{factsText(car)}{main.status !== 'sale' && <><br />{STATUS_LABEL[main.status]}</>}{month ? <><br />About {aed(month)} a month to own</> : null}</p>
        {shown && <p className="facts">{SHOWS[shown]}</p>}
        {note && <p className="facts">{note}</p>}
        {children}
      </div>
    </article>
  );
}
