import { ExternalLink } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Seg } from '@/components/Inputs';
import { aed, int } from '@/lib/format';
import type { Ad } from '@/lib/market';
import { adUrl, againstNew, kmText, markKind, trimOfAd, warrantyText, type QuoteCar, type QuoteTrim } from './model';

/** how many to show before "Show the rest" */
const FIRST = 10;
type Sort = 'match' | 'p' | 'km';
const ORDER = { own: 0, near: 1, rest: 2 };
/** The same ads as on the scale, in words. The roles keep it a table for screen readers when a phone stacks the cells. */
export function AdsTable({ car, trim }: { car: QuoteCar; trim: QuoteTrim }) {
  const [sort, setSort] = useState<Sort>('match'), [all, setAll] = useState(false);
  const rows = useMemo(() => [...car.ads].sort((a, b) => (sort === 'match' ? ORDER[markKind(a, trim, car.read)] - ORDER[markKind(b, trim, car.read)] || a.p - b.p : a[sort] - b[sort] || a.p - b.p)), [car, trim, sort]);
  const isOwn = (a: Ad) => car.trims.length > 1 && markKind(a, trim, car.read) === 'own', several = rows.some(isOwn);
  return (
    <div className="qc-table">
      {rows.length > 3 && <div className="qc-sort"><span className="label small">Sort by</span><Seg<Sort> label="Sort the ads by" value={sort} onChange={setSort} options={[{ value: 'match', label: 'Closest to yours' }, { value: 'p', label: 'Price' }, { value: 'km', label: 'Distance' }]} /></div>}
      <div className="table-wrap">
        <table role="table">
          <caption className="sr">Second-hand {car.name} ads on Dubizzle</caption>
          <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Ad</th><th role="columnheader" scope="col" className="n">Driven</th><th role="columnheader" scope="col" className="n">Asking price</th><th role="columnheader" scope="col">Against new</th><th role="columnheader" scope="col">Warranty</th></tr></thead>
          <tbody role="rowgroup">
            {(all ? rows : rows.slice(0, FIRST)).map((a) => {
              const d = againstNew(a, car);
              return (
                <tr key={a.u} role="row" className={isOwn(a) ? 'own' : undefined}>
                  <td role="cell"><a href={adUrl(a)} target="_blank" rel="noopener"><span>{a.y} {trimOfAd(a)}</span><ExternalLink className="icon" aria-hidden /><span className="sr"> (opens Dubizzle)</span></a></td>
                  <td role="cell" className="n">{kmText(a.km)}</td>
                  <td role="cell" className="n"><strong>AED {int(a.p)}</strong></td>
                  <td role="cell">{d ? d.text : a.t ? `No list price for ${a.t}` : 'Trim not clear'}</td>
                  <td role="cell">{warrantyText(a)}{a.x ? <span className="qc-tag warn">Export only</span> : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!all && rows.length > FIRST && <button type="button" className="btn compact plain qc-all" onClick={() => setAll(true)}>Show the other {rows.length - FIRST}</button>}
      <p className="small">{car.n > car.ads.length ? `We read ${int(car.n)} ads for this car and list the ${car.ads.length} closest to new. ` : ''}{several ? `Coloured rows are nearly new cars of the trim you chose, ${trim.name}${trim.yard ? `, ${aed(trim.yard.list)} new` : ''}. ` : ''}Ads disappear when a car is sold, so some links may be gone.</p>
    </div>
  );
}
