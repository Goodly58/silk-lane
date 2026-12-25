import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { CarPic, picPaint } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { aed, int } from '@/lib/format';
import type { Loosen } from './near';
import type { Stand } from './seed';

const MOVE = { type: 'spring', stiffness: 260, damping: 32, mass: 0.9 } as const;

/** A number that counts to its new value instead of jumping. */
export function Count({ n }: { n: number }) {
  const [shown, show] = useState(n), at = useRef(n), still = useReducedMotion();
  useEffect(() => {
    if (at.current === n) return;
    if (still) { at.current = n; show(n); return; }
    const a = animate(at.current, n, { duration: 0.45, ease: [0.3, 0.75, 0.25, 1], onUpdate: (v) => { at.current = v; show(Math.round(v)); } });
    return () => a.stop();
  }, [n, still]);
  return <>{int(shown)}</>;
}

/** The five leading cars, standing on the floor in order: the best one in front, the others further back. */
export function LineUp({ rows, count, all, note, waiting, fixes, onFix }: { rows: Stand[]; count: number; all: number; note?: string; waiting?: boolean; fixes: Loosen[]; onFix: (f: Loosen) => void }) {
  return (
    <div className="lineup" data-waiting={waiting || undefined}>
      <div className="lineup-n">
        <strong><Count n={count} /></strong>
        <span>{count === 1 ? 'car fits' : 'cars fit'}<i> of {int(all)}</i></span>
      </div>
      {count === 0 ? (
        <div className="lineup-none">
          <p><b>No car fits all of that.</b> Your answers are fine, they just don’t meet in one car.</p>
          {fixes[0] && <button type="button" className="btn plain compact" onClick={() => onFix(fixes[0])}>{fixes[0].label}<span className="quiet">{fixes[0].count === 1 ? '1 car' : `${int(fixes[0].count)} cars`}</span></button>}
        </div>
      ) : (
        <motion.ol layoutRoot aria-label="The cars in front, best first">
          <AnimatePresence mode="popLayout" initial={false}>
            {rows.map((r, i) => (
              <motion.li key={r.id} style={{ zIndex: 10 - i }} initial={{ opacity: 0, x: 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={MOVE}>
                <motion.div layout transition={MOVE} className="lineup-car paint" style={picPaint(r.pics)}><CarPic pics={r.pics} name={r.name} shape={r.shape} eager={i < 3} decorative /></motion.div>
                <motion.div layout="position" transition={MOVE} className="lineup-text">
                  <Pot v={r.total} small />
                  <span><b>{r.name}</b><small>{r.price == null ? 'Price not out yet' : aed(r.price)}</small>{i === 0 && note && <small className="lineup-note">{note}</small>}</span>
                </motion.div>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ol>
      )}
    </div>
  );
}
