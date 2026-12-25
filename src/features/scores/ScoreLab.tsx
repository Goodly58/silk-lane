import { useStore } from '@nanostores/react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useReady } from '@/components/Actions';
import { CarPic, picPaint, type Shape } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { CRITERIA, partWord, scoreWord } from '@/lib/engine';
import { aed, aedShort } from '@/lib/format';
import { carUrl, url, type CarPics } from '@/lib/pictures';
import type { Criterion, Parts, Scored, Weights } from '@/lib/types';
import { $answered, $answers, $customWeights, $data, $evaluation, $weights, loadCars } from '@/stores';
import { sentence } from '@/features/brands/plain';
import { HOW } from './explain';
import './scores.css';

/** A car as plain data, so the page can be drawn before the full list has arrived. */
export interface Lead { id: string; name: string; price: number | null; total: number; parts: Record<Criterion, { s: number; why: string }>; pics: CarPics; shape: Shape }
const TOP = 40;
const lead = (r: Scored, pics: CarPics): Lead => {
  const m = r.car.base ?? r.car;
  return { id: m.id, name: m.name, price: r.car.priceFrom ?? m.priceFrom, total: r.total, parts: r.parts as Parts, pics, shape: { L: m.L, H: m.H, WB: m.WB, body: m.body, ground: m.ground } };
};

/** Twelve columns. A wide one counts more, a full one did better, so the painted share of the picture is the score. */
export function ScorePicture({ car, w }: { car: Lead; w: Weights }) {
  return (
    <div className="s-picture paint" style={picPaint(car.pics)} role="img" aria-label={`${car.name} fills ${Math.round(car.total)} percent of the picture`}>
      {CRITERIA.filter((c) => w[c.k] > 0).map((c) => <i key={c.k} style={{ '--w': w[c.k], '--v': car.parts[c.k].s * 10 } as React.CSSProperties} title={`${c.label}: ${car.parts[c.k].s.toFixed(1)}`}><b>{c.short}</b></i>)}
    </div>
  );
}

export default function ScoreLab({ seed, weights, total }: { seed: Lead[]; weights: Weights; total: number }) {
  const ready = useReady(), data = useStore($data), ev = useStore($evaluation), live = useStore($weights), own = useStore($customWeights), answered = useStore($answered), answers = useStore($answers);
  const [picked, setPicked] = useState<string | null>(null), [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); loadCars().catch(() => setFailed(true)); };
  useEffect(load, []);
  const w = ready ? live : weights, sum = Object.values(w).reduce((a, b) => a + b, 0);
  const five = useMemo(() => (ready && data && ev ? ev.fits.slice(0, 5).map((r) => lead(r, data.pics[r.car.base?.id ?? r.car.id])) : seed), [ready, data, ev, seed]);
  const other = picked && !five.some((c) => c.id === picked) && data && ev ? ev.fits.find((r) => (r.car.base?.id ?? r.car.id) === picked) : undefined;
  const car = five.find((c) => c.id === picked) ?? (other && data ? lead(other, data.pics[picked!]) : five[0]);
  const set = (k: Criterion, v: number) => $customWeights.set({ ...Object.fromEntries(CRITERIA.map((c) => [c.k, Math.round(w[c.k])])), [k]: v } as Weights);
  const count = ready && ev ? ev.fits.length : total, stuck = failed && !data;

  return (
    <MotionConfig reducedMotion="user">
    <div className="s-lab">
      <aside aria-label="The five best cars with these weights">
        {car && (
          <div className="s-one">
            <h3>{sum ? <>Why the {car.name} scores {Math.round(car.total)}</> : 'Nothing counts now'}</h3>
            <ScorePicture car={car} w={w} />
            <p className="small quiet">{sum ? `Wide columns count more. The painted part is its score: ${Math.round(car.total)} out of 100, ${scoreWord(car.total).toLowerCase()}.` : 'Every car scores 0. Give at least one thing some weight.'}</p>
          </div>
        )}
        <div className="s-five">
          <h3>The best of {count} cars</h3>
          <ol aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              {five.map((c) => (
                <motion.li key={c.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }} className="paint" style={picPaint(c.pics)}>
                  <button type="button" aria-pressed={car?.id === c.id} onClick={() => setPicked(c.id)} aria-label={`Explain the score of the ${c.name}, ${Math.round(c.total)}`}>
                    <span className="s-mini"><span className="ground" /><CarPic pics={c.pics} name={c.name} shape={c.shape} sameSize decorative /></span>
                    <span className="s-name"><strong>{c.name}</strong><small>{c.price == null ? 'Price not out yet' : aed(c.price)}</small></span>
                    <Pot v={c.total} small />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          <p className="small quiet s-note">
            {ready && answered ? <>These fit your answers on <a href={url('/find/')}>Find my car</a>.</> : <>Cars on sale for up to {aedShort((ready ? answers : { budget: 350000 }).budget ?? 350000).replace('k', ',000')}. <a href={url('/find/')}>Tell us what you need</a> and the list fits you.</>}
          </p>
          {car && <a className="link" href={carUrl(car.id)}>See the {car.name} <ArrowRight className="icon" aria-hidden /></a>}
        </div>
      </aside>

      <div className="s-parts">
        {stuck && <div className="s-reset" role="alert"><p className="warn">The cars did not load, so the list of best cars does not follow your sliders. Check your connection.</p><button type="button" className="btn compact" onClick={load}><RotateCcw className="icon" aria-hidden />Try again</button></div>}
        <div className="s-reset" aria-live="polite">
          {ready && own ? <><p><strong>These are your own weights.</strong> They change the scores on the whole site, in this browser.</p><button type="button" className="btn compact plain" onClick={() => { $customWeights.set(null); setTimeout(() => document.querySelector<HTMLElement>('.s-parts input[type="range"]')?.focus({ preventScroll: true }), 60); }}><RotateCcw className="icon" aria-hidden />Back to ours</button></> : <p>{ready && answered ? 'These weights come from your answers.' : 'These are our weights.'}{!stuck && ' Move a slider and see which cars come out on top.'}</p>}
        </div>
        <ol>
          {CRITERIA.map((c) => {
            const v = Math.min(TOP, Math.round(w[c.k])), share = sum ? Math.round((w[c.k] / sum) * 100) : 0, id = `weight-${c.k}`, h = HOW[c.k], p = car?.parts[c.k];
            return (
              <li key={c.k} id={c.k}>
                <div className="s-what">
                  <h3><label htmlFor={id}>{c.label}</label></h3>
                  <p>{c.why}</p>
                </div>
                <div className="s-slide">
                  <output htmlFor={id}>{share ? <>Counts <strong>{share}%</strong></> : 'Not counted'}</output>
                  <input id={id} type="range" min={0} max={TOP} value={v} aria-valuetext={share ? `Counts ${share}%` : 'Not counted'} style={{ '--p': `${(v / TOP) * 100}%` } as React.CSSProperties} onChange={(e) => set(c.k, Number(e.target.value))} />
                </div>
                <details>
                  <summary>How we measure it</summary>
                  <div className="s-how">
                    {h.text.map((t) => <p key={t}>{t}</p>)}
                    {h.scale && <dl>{h.scale.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
                    <p><strong>When we do not know:</strong> {h.unknown.charAt(0).toLowerCase() + h.unknown.slice(1)}</p>
                  </div>
                </details>
                {p && car && <p className="s-got small"><span className="pot small" style={{ '--v': p.s * 10 } as React.CSSProperties}>{p.s >= 9.95 || p.s < 0.05 ? Math.round(p.s) : p.s.toFixed(1)}</span><span>{car.name}: {partWord(p.s).toLowerCase()}. <span className="quiet">{sentence(p.why)}</span></span></p>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
    </MotionConfig>
  );
}
