/** Cars in pictures: a cut-out standing on a tinted ground, a plain photo, or an outline drawn from the measurements. */
import { paintStyle, PAINT } from '@/lib/paint';
import { angleLabel } from '@/lib/photos';
import { cutSrc, photoSrc, type CarPics, type Pic } from '@/lib/pictures';

export type View = 'corner' | 'side' | 'rear';
export interface Shape { L: number | null; H: number | null; WB: number | null; body: string; ground: number | null }
/** 5.45 m is the longest car we list, so every car keeps its size next to the others. */
const LONGEST = 5450;
export const relLength = (mm: number | null) => Math.min(1, (mm ?? 4700) / LONGEST);

export function pickPic(p: CarPics | undefined, view: View = 'corner'): Pic | undefined {
  if (!p) return undefined;
  return (view === 'side' ? p.side : view === 'rear' ? p.rear : undefined) ?? p.hero ?? p.side ?? p.rear;
}
export const picPaint = (p: CarPics | undefined, view: View = 'corner') => paintStyle(pickPic(p, view)?.paint ?? p?.photo?.paint ?? PAINT.mist);

/** A simple outline from length, height and wheelbase, for cars nobody has photographed under a free licence yet. */
export function Outline({ s, title }: { s: Shape; title?: string }) {
  const L = s.L || 4700, H = s.H || 1680, WB = s.WB || L * 0.59, gc = s.ground || (s.body === 'Off-roader' ? 220 : 170);
  const shapes: Record<string, [number, number][]> = {
    SUV: [[0.005, 0.5], [0.03, 0.58], [0.2, 0.64], [0.24, 0.66], [0.38, 0.96], [0.42, 0.995], [0.84, 1], [0.93, 0.95], [0.99, 0.8], [1, 0.6]],
    Sedan: [[0.005, 0.5], [0.04, 0.56], [0.26, 0.62], [0.31, 0.64], [0.45, 0.95], [0.5, 0.99], [0.68, 1], [0.74, 0.97], [0.9, 0.7], [0.995, 0.66], [1, 0.45]],
    MPV: [[0.005, 0.52], [0.04, 0.6], [0.13, 0.66], [0.17, 0.7], [0.31, 0.97], [0.35, 1], [0.95, 1], [0.99, 0.96], [1, 0.6]],
    'Off-roader': [[0, 0.58], [0.02, 0.66], [0.2, 0.7], [0.235, 0.72], [0.3, 0.97], [0.33, 1], [0.96, 1], [0.995, 0.97], [1, 0.62]],
    Pickup: [[0, 0.58], [0.03, 0.65], [0.22, 0.69], [0.255, 0.71], [0.34, 0.97], [0.37, 1], [0.58, 1], [0.6, 0.97], [0.61, 0.7], [1, 0.7]],
    'Hatch or wagon': [[0.005, 0.5], [0.04, 0.57], [0.24, 0.63], [0.28, 0.65], [0.42, 0.96], [0.46, 0.99], [0.88, 0.99], [0.96, 0.92], [0.995, 0.72], [1, 0.45]],
  };
  const pts = shapes[s.body] || shapes.SUV, yb = Math.max(gc / H, 0.08) + 0.03, r = H > 1700 ? 385 : 355, fx = (L - WB) * 0.45;
  const d = [[0, yb + 0.02], ...pts, [1, yb + 0.03]].map((p, i) => `${i ? 'L' : 'M'}${(p[0] * L).toFixed(0)},${(H - p[1] * H).toFixed(0)}`).join(' ') + ` L${L},${(H - yb * H).toFixed(0)} L0,${(H - yb * H).toFixed(0)} Z`;
  return (
    <svg viewBox={`0 0 ${L} ${H}`} width={L} height={H} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={d} fill="currentColor" stroke="currentColor" strokeWidth="70" strokeLinejoin="round" />
      {[fx, fx + WB].map((x) => <g key={x}><circle cx={x} cy={H - r} r={r + 45} fill="var(--ground)" /><circle cx={x} cy={H - r} r={r} fill="var(--ink-2)" /><circle cx={x} cy={H - r} r={r * 0.55} fill="var(--soft)" /></g>)}
    </svg>
  );
}

interface CarPicProps {
  pics?: CarPics;
  name: string;
  shape: Shape;
  view?: View;
  /** load straight away: only for the main picture of a page */
  eager?: boolean;
  /** draw every car the same width instead of keeping their real sizes apart */
  sameSize?: boolean;
  /** small file for cards and lists (default), or the large one */
  large?: boolean;
  /** decorative: the name is already written next to it */
  decorative?: boolean;
  className?: string;
}
/** Goes inside a positioned box together with <span className="ground" />. */
export function CarPic({ pics, name, shape, view = 'corner', eager, sameSize, large, decorative, className = '' }: CarPicProps) {
  const p = pickPic(pics, view);
  const len = sameSize ? 1 : relLength(shape.L);
  const img = { loading: eager ? ('eager' as const) : ('lazy' as const), decoding: 'async' as const, fetchPriority: eager ? ('high' as const) : undefined };
  if (p) {
    return (
      <span className={`car ${className}`} style={{ '--len': len.toFixed(3) } as React.CSSProperties}>
        <img src={cutSrc(p.file, large ? 'l' : 's')} width={p.w} height={p.h} alt={decorative ? '' : `${name}, ${angleLabel(p.angle ?? 'front34').toLowerCase()}`} {...img} />
      </span>
    );
  }
  if (pics?.photo) {
    return <span className="framed"><img src={photoSrc(pics.photo.file, large ? 'l' : 's')} width={pics.photo.w} height={pics.photo.h} alt={decorative ? '' : name} {...img} /></span>;
  }
  return <span className={`car outline ${className}`} style={{ '--len': len.toFixed(3) } as React.CSSProperties}><Outline s={shape} title={decorative ? undefined : `${name}, drawn from its measurements. No photo yet.`} /></span>;
}
/** Everything CarPic needs from a car record. */
export const shapeOf = (c: { L: number | null; H: number | null; WB: number | null; body: string; ground: number | null }): Shape => ({ L: c.L, H: c.H, WB: c.WB, body: c.body, ground: c.ground });
