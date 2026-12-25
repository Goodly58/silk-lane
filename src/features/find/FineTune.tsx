import { useStore } from '@nanostores/react';
import { RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId } from 'react';
import { Help } from '@/components/Help';
import { CarPic, picPaint } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { CRITERIA } from '@/lib/engine';
import { aed, nb } from '@/lib/format';
import type { Criterion, Weights } from '@/lib/types';
import { $customWeights, $weights } from '@/stores';
import type { Stand } from './seed';

const TOP = 40;
/** Twelve sliders that say how much each thing counts, next to the three cars they move. */
export function FineTune({ three }: { three: Stand[] }) {
  const w = useStore($weights), own = useStore($customWeights), sum = Object.values(w).reduce((a, b) => a + b, 0), base = useId();
  const set = (k: Criterion, v: number) => $customWeights.set({ ...Object.fromEntries(CRITERIA.map((c) => [c.k, Math.round(w[c.k])])), [k]: v } as Weights);
  return (
    <section className="section tune" aria-labelledby="tune-title">
      <div className="section-head">
        <h2 id="tune-title">Fine tune it</h2>
        <p>Your answers set how much each thing counts. Move a slider and the three cars change with it.</p>
      </div>
      <div className="tune-in">
        <div className="tune-sliders">
          {CRITERIA.map((c) => {
            const v = Math.min(TOP, Math.round(w[c.k])), share = sum ? Math.round((w[c.k] / sum) * 100) : 0, id = `${base}${c.k}`;
            return (
              <div className="range" key={c.k}>
                <div><span><label htmlFor={id}>{c.label}</label><Help about={c.label.toLowerCase()}>{c.why}</Help></span><output htmlFor={id}>{share ? `${share}%` : 'Not counted'}</output></div>
                <input id={id} type="range" min={0} max={TOP} value={v} aria-valuetext={share ? `${share}% of the score` : 'Not counted'} style={{ '--p': `${(v / TOP) * 100}%` } as React.CSSProperties} onChange={(e) => set(c.k, Number(e.target.value))} />
              </div>
            );
          })}
        </div>
        <aside className="tune-three" aria-label="Your best three with these weights">
          <motion.ol layoutRoot>
            <AnimatePresence mode="popLayout" initial={false}>
              {three.map((r) => (
                <motion.li key={r.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }} className="paint" style={picPaint(r.pics)}>
                  <span className="ground" /><CarPic pics={r.pics} name={r.name} shape={r.shape} sameSize decorative />
                  <span className="tune-name"><b>{nb(r.name)}</b><small>{r.price == null ? 'Price not out yet' : aed(r.price)}</small></span>
                  <Pot v={r.total} small />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ol>
          {sum === 0 ? <p className="small">Nothing counts now, so every car scores 0. Give at least one thing some weight.</p>
            : own ? <button type="button" className="text-btn" onClick={() => $customWeights.set(null)}><RotateCcw className="icon" aria-hidden />Back to the weights from my answers</button>
            : <p className="small quiet">These weights come from your answers.</p>}
        </aside>
      </div>
    </section>
  );
}
