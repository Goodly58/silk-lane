/** The most useful figures of the chosen version, each with what it means day to day. */
import { url } from '@/lib/pictures';
import { cap } from '@/lib/format';
import { numberRows, type Averages, type Rates } from '@/lib/words';
import { listOf } from '@/lib/format';
import { usePageCar, type CarData } from './state';

export default function Numbers({ data, rates, averages }: { data: CarData; rates: Rates; averages: Averages }) {
  const { car, trim } = usePageCar(data), { rows, missing } = numberRows(trim, rates, averages);
  return (
    <>
      <div className="section-head"><h2 id="numbers-h">The numbers, in plain words</h2>{(car.trims?.length ?? 0) > 1 && <p>For the {trim.trimName}. Pick another trim at the top and they change.</p>}</div>
      {rows.length > 0 && (
        <dl className="numbers">
          {rows.map((r) => (
            <div key={r.k}>
              <dt>{r.pre && <span className="pre">{r.pre}</span>}{r.big}{r.unit && <span>{r.unit}</span>}</dt>
              <dd><strong>{r.title}</strong>{r.text}{r.guide && <a href={url(`/guide/${r.guide.slug}/`)}>{r.guide.label}</a>}</dd>
            </div>
          ))}
        </dl>
      )}
      {missing.length > 0 && <p className="unpublished"><strong>Not published:</strong> {listOf(missing)}. Ask the dealer.</p>}
      <p className="sr" aria-live="polite">{(car.trims?.length ?? 0) > 1 ? cap(`the numbers are for the ${trim.trimName}`) : ''}</p>
    </>
  );
}
