/** Why the score is what it is. Length of a bar is the mark, thickness is how much it counts. */
import { ArrowRight } from 'lucide-react';
import { CRITERIA } from '@/lib/engine';
import { aed } from '@/lib/format';
import { url } from '@/lib/pictures';
import type { Criterion } from '@/lib/types';
import { glue } from '@/lib/words';
import { warrantyWords } from './cover';
import { usePageScore, type ScoreBoard } from './score';
import { usePageCar, type CarData } from './state';

export default function Why({ data, board }: { data: CarData; board: ScoreBoard }) {
  const { car, trim, ready } = usePageCar(data), s = usePageScore(trim, board, ready);
  const rows = CRITERIA.map((c) => ({ ...c, w: s.weights[c.k], part: s.scored.parts[c.k] })).sort((a, b) => b.w - a.w);
  const words = (k: Criterion, why: string) => {
    if (k === 'warranty') return warrantyWords(car.brand, trim.pt === 'ICE');
    if (k !== 'price' || trim.priceFrom == null || s.budget == null) return why;
    return s.mine ? `${aed(trim.priceFrom)}, against your budget of ${aed(s.budget)}.` : `${aed(trim.priceFrom)}. We hold it against ${aed(s.budget)} until you tell us your budget.`;
  };
  return (
    <>
      <div className="why-top">
        <div className="section-head">
          <h2 id="score-h">Why it scores {Math.round(s.total)}</h2>
          <p>The longer the bar, the better it does. The thicker the bar, the more it counts. The mark on each bar is the average car on sale.{s.mine ? ' This uses your own answers.' : ''}{(car.trims?.length ?? 0) > 1 ? ` For the ${trim.trimName}.` : ''}</p>
        </div>
        <a className="link" href={url('/scores/')}>Change what matters to you<ArrowRight className="icon" aria-hidden /></a>
      </div>
      <ul className="break">
        {rows.map((r) => {
          const v = Math.max(0, Math.min(10, r.part.s)), avg = s.average[r.k], n = v.toFixed(1).replace(/^10\.0$/, '10');
          return (
            <li key={r.k} className={r.w ? undefined : 'off'}>
              <strong>{r.label}<span className="weight">{r.w ? `Counts for ${r.w < 1 ? r.w.toFixed(1) : Math.round(r.w)} percent` : 'Not counted unless you ask'}</span></strong>
              <div className="track" style={{ '--w': r.w, '--v': v * 10 } as React.CSSProperties}><i /><u style={{ left: `${(avg * 10).toFixed(1)}%` }} title={`Average car: ${avg.toFixed(1)}`} /></div>
              <span className="n"><span className="sr">Score out of 10: </span>{n}<span className="sr">. The average car gets {avg.toFixed(1)}.</span></span>
              <p>{glue(words(r.k, r.part.why))}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}
