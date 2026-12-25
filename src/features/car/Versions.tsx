/** All versions next to each other: what they cost, and what each one adds over the one below it. */
import { Check } from 'lucide-react';
import { FEATURES, feature, powerWord } from '@/lib/engine';
import { aed, int, round10 } from '@/lib/format';
import { withVat } from '@/lib/ontheroad';
import type { Car } from '@/lib/types';
import { countWord, lower, seatWords } from '@/lib/words';
import { pickTrim, usePageCar, type CarData } from './state';
import './versions.css';

/** "of" is the figure as part of a sentence, "cell" the same under a column heading. */
const SPECS: { head: string; of: (t: Car) => string | null; cell?: (t: Car) => string | null }[] = [
  { head: 'Seats', of: (t) => (seatWords(t) ? `${seatWords(t)} seats` : null), cell: seatWords },
  { head: 'Runs on', of: powerWord },
  { head: 'Power', of: (t) => (t.hp ? `${int(t.hp)} hp` : null) },
  { head: 'Drive', of: (t) => (t.awd == null ? null : t.awd ? 'Four-wheel drive' : 'Two-wheel drive'), cell: (t) => (t.awd == null ? null : t.awd ? 'Four wheels' : 'Two wheels') },
  { head: 'Summer range', of: (t) => (t.real ? `${t.pt === 'BEV' ? int(round10(t.real)!) : int(t.real)} km${t.plug ? ' on battery' : ' in summer'}` : null), cell: (t) => (t.real ? `${int(t.pt === 'BEV' ? round10(t.real)! : t.real)} km` : null) },
  { head: 'Boot', of: (t) => (t.boot ? `${int(t.boot)} L boot` : null), cell: (t) => (t.boot ? `${int(t.boot)} L` : null) },
  { head: '0 to 100', of: (t) => (t.acc ? `0 to 100 in ${t.acc} s` : null), cell: (t) => (t.acc ? `${t.acc} s` : null) },
];
/** The figures that are not the same in every version. */
const differing = (trims: Car[], max: number) => SPECS.filter((s) => new Set(trims.map(s.of).filter(Boolean)).size > 1).slice(0, max);
const kit = (t: Car, max: number) => FEATURES.filter((f) => feature(t.f[f.k]) === 'yes' && f.k !== 'aa').slice(0, max).map((f) => (f.k === 'carplay' && feature(t.f.aa) === 'yes' ? 'CarPlay and Android Auto' : f.label));

/** What this version adds to the one before it. Some makers repeat the whole list each time, others do not give one. */
const added = (t: Car, before: Car | undefined) => (!before ? t.adds : t.adds.length ? t.adds.filter((x) => !before.adds.includes(x)) : gains(t, before));
const gains = (t: Car, before: Car) => FEATURES.filter((f) => feature(t.f[f.k]) === 'yes' && feature(before.f[f.k]) !== 'yes').map((f) => f.label);
/** "204 hp, front-wheel drive": only the first word keeps its capital. */
const line = (list: (string | null)[]) => list.filter((x): x is string => !!x).map((x, i) => (i ? lower(x) : x)).join(', ');

function Price({ t }: { t: Car }) {
  const top = withVat(t);
  return <p className="price">{t.priceFrom == null ? 'No price yet' : aed(t.priceFrom)}{top && <small>or {aed(top)} if VAT is extra</small>}</p>;
}
/** "AED 13,000 more, and it adds" */
function stepWords(t: Car, before: Car | undefined, adds: boolean) {
  if (!before) return adds ? 'It comes with' : 'The base trim';
  const d = t.priceFrom != null && before.priceFrom != null ? t.priceFrom - before.priceFrom : null, tail = adds ? ', and it adds' : '';
  if (d == null) return adds ? 'It adds' : `No list of what it adds to the ${before.trimName} yet`;
  return d === 0 ? `The same price${tail}` : `${aed(Math.abs(d))} ${d > 0 ? 'more' : 'less'}${tail}`;
}
/** The chosen one is only marked as disabled. A button that is really disabled lets go of the keyboard the moment you press it. */
function Pick({ on, name, go, short }: { on: boolean; name: string; go: () => void; short?: boolean }) {
  return <button type="button" className="btn compact pick" aria-disabled={on || undefined} aria-pressed={on} onClick={on ? undefined : go}>{on ? <><Check className="icon" aria-hidden />{short ? 'Shown' : 'Shown on this page'}</> : <>Show this one<span className="sr">: {name}</span></>}</button>;
}

export default function Versions({ data, priceNote, read }: { data: CarData; /** why there is no price */ priceNote: string; /** when the prices were read, such as "December 2026" */ read: string }) {
  const { car, index } = usePageCar(data), trims = car.trims ?? [car], n = trims.length, priced = trims.filter((t) => t.priceFrom != null);
  const vat = !priced.length ? '' : priced.every((t) => !t.vatUnknown) ? (priced.some((t) => t.vatAdded) ? 'Prices include 5% VAT, which we added to the seller\u2019s price.' : 'Prices include VAT.') : priced.every((t) => t.vatUnknown) ? 'The source does not say if VAT is included, so we show both figures. Ask the dealer.' : 'Some sources do not say if VAT is included. Those have a second figure.';
  const head = (
    <div className="section-head">
      <h2 id="versions-h">{n === 1 ? (car.trims || priced.length ? 'One trim' : 'No trims announced yet') : `${countWord(n)} trims`}</h2>
      <p>{priced.length ? `${vat}${read ? ` Read in ${read}.` : ''}` : priceNote || 'The seller has not published prices yet.'}{priced.length > 0 && priced.length < n ? ' The seller has not priced every trim yet.' : ''}</p>
    </div>
  );
  if (n === 1) {
    const t = trims[0], list = [...SPECS.map((s) => s.of(t)).filter((x): x is string => !!x).slice(0, 5), ...kit(t, 5), ...t.adds].slice(0, 10);
    return <>{head}<div className="trims single"><div className="trim on"><h3>{t.trimName || car.name}</h3><Price t={t} /></div>{list.length > 0 && <ul>{list.map((x) => <li key={x}>{x}</li>)}</ul>}</div></>;
  }
  const specs = differing(trims, 3);
  if (n <= 3) {
    return (
      <>
        {head}
        <ul className="trims" style={{ '--n': n } as React.CSSProperties}>
          {trims.map((t, i) => {
            const base = i === 0 && !t.adds.length, list = base ? kit(t, 5) : added(t, trims[i - 1]);
            return (
              <li key={t.trimName + i} className={`trim${i === index ? ' on' : ''}`}>
                <h3>{t.trimName}</h3>
                <Price t={t} />
                {specs.length > 0 && <p className="trim-specs">{line(specs.map((s) => s.of(t)))}</p>}
                <div><p className="quiet small">{base && list.length ? 'The base trim. It has' : stepWords(t, trims[i - 1], list.length > 0)}</p><ul>{list.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <Pick on={i === index} name={t.trimName} go={() => pickTrim(car.id, i)} />
              </li>
            );
          })}
        </ul>
      </>
    );
  }
  return (
    <>
      {head}
      <div className="table-wrap trim-table">
        <table>
          <caption className="sr">Trims of the {car.name}</caption>
          <thead><tr><th scope="col">Trim</th><th scope="col">Price</th>{specs.map((s) => <th key={s.head} scope="col">{s.head}</th>)}<th scope="col">What it adds</th><th scope="col"><span className="sr">Choose</span></th></tr></thead>
          <tbody>
            {trims.map((t, i) => { const plus = added(t, trims[i - 1]); return (
              <tr key={t.trimName + i} className={i === index ? 'on' : undefined}>
                <th scope="row">{t.trimName}</th>
                <td><Price t={t} /></td>
                {specs.map((s) => <td key={s.head} data-head={s.head}>{(s.cell ?? s.of)(t) ?? <span className="quiet">Not published</span>}</td>)}
                <td className="adds"><span className="quiet small">{i === 0 && !plus.length ? 'The base trim. It has' : stepWords(t, trims[i - 1], plus.length > 0)}</span>{line(plus.length ? plus : i === 0 ? kit(t, 4) : [])}</td>
                <td><Pick short on={i === index} name={t.trimName} go={() => pickTrim(car.id, i)} /></td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
    </>
  );
}
