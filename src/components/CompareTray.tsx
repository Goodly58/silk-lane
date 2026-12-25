import { useStore } from '@nanostores/react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { compareUrl } from '@/lib/pictures';
import { $compare, $data, $refused, $trims, loadCars, MAX_COMPARE } from '@/stores';
import { useReady } from './Actions';
import { CarPic, picPaint, shapeOf } from './Pictures';
import './CompareTray.css';

/** The bar at the bottom that holds the cars picked for comparison. */
export default function CompareTray() {
  const ids = useStore($compare), data = useStore($data), ready = useReady(), on = ready && ids.length > 0;
  useEffect(() => { if (on && !data) loadCars().catch(() => { /* no tray without the cars. The Compare page says what is wrong */ }); }, [on, data]);
  const trims = useStore($trims), refused = useStore($refused), [full, setFull] = useState(false);
  useEffect(() => { if (!refused) return; setFull(true); const t = setTimeout(() => setFull(false), 5000); return () => clearTimeout(t); }, [refused]);
  useEffect(() => setFull(false), [ids]);
  const cars = data ? ids.map((id) => data.byId[id]).filter(Boolean) : [];
  // the button goes away with its car, so the keyboard moves on to the next car, or back to the page
  const takeOut = (id: string) => {
    const at = ids.indexOf(id), next = ids[at + 1] ?? ids[at - 1];
    $compare.set(ids.filter((x) => x !== id));
    setTimeout(() => document.querySelector<HTMLElement>(next ? `.tray [data-car="${next}"]` : '#main')?.focus({ preventScroll: true }));
  };
  return (
    <MotionConfig reducedMotion="user">
    <AnimatePresence>
      {on && cars.length > 0 && (
        <motion.aside className="tray" data-say={full ? 'full' : cars.length === 1 ? 'one' : undefined} aria-label="Cars to compare" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
          <ul>
            <AnimatePresence initial={false}>
              {cars.map((c) => (
                <motion.li key={c.id} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="paint" style={picPaint(data!.pics[c.id])}>
                  <span className="ground" /><CarPic pics={data!.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative />
                  <button type="button" data-car={c.id} onClick={() => takeOut(c.id)} aria-label={`Take ${c.name} out`} title={c.name}><X size={14} /></button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <p aria-live="polite">{full ? 'Four is the most. Take one out first.' : cars.length === 1 ? 'Pick one more' : `${cars.length} of ${MAX_COMPARE}`}</p>
          {cars.length > 1 ? <a className="btn compact" href={compareUrl(cars.map((c) => c.id), cars.map((c) => trims[c.id]))}>Compare</a> : <button type="button" className="btn compact" onClick={() => $compare.set([])}>Clear</button>}
        </motion.aside>
      )}
    </AnimatePresence>
    </MotionConfig>
  );
}
