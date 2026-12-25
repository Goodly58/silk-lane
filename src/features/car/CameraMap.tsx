import { animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { onPath, type Spot } from './angles';

const place = (s: Spot) => `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.turn.toFixed(1)})`;
/** The short way round: from 170 to -170 is 20 degrees, not 340. */
const near = (from: number, to: number) => from + ((((to - from) % 360) + 540) % 360) - 180;

/** The car from above, nose to the right, with a camera that walks round it to where the picture was taken. Dots mark the other places we have photos from. */
export function CameraMap({ spot, others }: { spot: Spot; others: Spot[] }) {
  const cam = useRef<SVGGElement>(null), now = useRef(spot);
  useEffect(() => {
    const from = now.current, el = cam.current;
    if (!el || (from.x === spot.x && from.y === spot.y && from.turn === spot.turn)) return;
    const set = (s: Spot) => { now.current = s; el.setAttribute('transform', place(s)); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { set(spot); return; }
    const walk = from.round != null && spot.round != null, a = from.round ?? 0, b = walk ? near(a, spot.round!) : 0, turn = near(from.turn, spot.turn);
    const run = animate(0, 1, {
      duration: 0.55, ease: [0.3, 0.75, 0.25, 1],
      onUpdate: (t) => set(t >= 1 ? spot : walk ? onPath(a + (b - a) * t) : { x: from.x + (spot.x - from.x) * t, y: from.y + (spot.y - from.y) * t, turn: from.turn + (turn - from.turn) * t }),
    });
    return () => run.stop();
  }, [spot]);
  return (
    <svg className="walk-map" viewBox="-32 -26 152 108" aria-hidden="true">
      <rect className="body" x="0" y="8" width="88" height="40" rx="13" />
      <path className="glass" d="M60 13c5 8 5 22 0 30l-10-3c3-7 3-17 0-24zM10 14h6v28h-6c-2-9-2-19 0-28zM21 13h24v3H21zM21 40h24v3H21z" />
      {others.map((s, i) => <circle key={i} className="spot" cx={s.x} cy={s.y} r="2.6" />)}
      <g ref={cam} transform={place(spot)}><path className="cone" d="M0 0 30-13.500a33 33 0 0 1 0 27z" /><circle className="eye" r="6.500" /></g>
    </svg>
  );
}
