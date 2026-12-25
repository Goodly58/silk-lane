import type { Body } from '@/lib/types';
import { BAY } from './measure';

/** One parking bay from above with the car in the middle of it, in millimetres. The nose points up. */
export function TopView({ L, W, body }: { L: number; W: number; body: Body }) {
  const x = (BAY.W - W) / 2, y = Math.max(60, (BAY.L - L) / 2), boxy = body === 'Off-roader' || body === 'MPV' || body === 'Pickup';
  const r = boxy ? 260 : 420, at = (v: number) => y + L * v, van = body === 'MPV';
  const glass = van ? [0.13, 0.27] : boxy ? [0.27, 0.36] : [0.25, 0.4], cabin = body === 'Pickup' ? 0.6 : body === 'Sedan' ? 0.76 : 0.9;
  const inset = 150, ix = x + inset, iw = W - inset * 2;
  return (
    <svg className="top-view" viewBox={`0 0 ${BAY.W} ${BAY.L}`} aria-hidden="true">
      <rect className="tv-ground" width={BAY.W} height={BAY.L} />
      <path className="tv-line" d={`M0 0V${BAY.L}M${BAY.W} 0V${BAY.L}`} />
      <rect className="tv-shadow" x={x + 40} y={y + 60} width={W} height={L} rx={r} />
      <rect className="tv-body" x={x} y={y} width={W} height={L} rx={r} />
      <path className="tv-seam" d={`M${x + W * 0.2} ${at(0.05)}L${x + W * 0.14} ${at(glass[0])}M${x + W * 0.8} ${at(0.05)}L${x + W * 0.86} ${at(glass[0])}`} />
      <path className="tv-glass" d={`M${ix - 40} ${at(glass[0])}Q${x + W / 2} ${at(glass[0]) - 170} ${ix + iw + 40} ${at(glass[0])}L${ix + iw - 70} ${at(glass[1])}Q${x + W / 2} ${at(glass[1]) - 90} ${ix + 70} ${at(glass[1])}Z`} />
      <rect className="tv-roof" x={ix + 60} y={at(glass[1]) + 60} width={iw - 120} height={L * (cabin - glass[1]) - 120} rx={150} />
      {body === 'Pickup'
        ? <rect className="tv-bed" x={ix - 20} y={at(0.64)} width={iw + 40} height={L * 0.32} rx={90} />
        : <path className="tv-glass" d={`M${ix + 40} ${at(cabin)}H${ix + iw - 40}L${ix + iw} ${at(Math.min(0.965, cabin + 0.07))}Q${x + W / 2} ${at(Math.min(0.965, cabin + 0.07)) + 70} ${ix} ${at(Math.min(0.965, cabin + 0.07))}Z`} />}
    </svg>
  );
}
/** Suitcases to the same scale as each other: a large one is 75 cm tall, a cabin case 55 cm. */
export function Suitcases({ large, cabin }: { large: number; cabin: number }) {
  const case_ = (x: number, w: number, h: number, k: string) => (
    <g key={k} transform={`translate(${x} ${82 - h})`}><path className="case-handle" d={`M${w * 0.32} 1V-6H${w * 0.68}V1`} /><rect className="case-body" width={w} height={h - 3} rx={7} /><path className="case-rib" d={`M${w * 0.3} 9V${h - 12}M${w * 0.7} 9V${h - 12}`} /><path className="case-wheel" d={`M${w * 0.18} ${h - 2}h5M${w * 0.7} ${h - 2}h5`} /></g>
  );
  const out = [];
  let x = 1;
  for (let i = 0; i < large; i++) { out.push(case_(x, 51, 75, `l${i}`)); x += 57; }
  for (let i = 0; i < cabin; i++) { out.push(case_(x, 38, 55, `c${i}`)); x += 44; }
  if (!out.length) return null;
  return <svg className="cases" viewBox={`0 -6 ${x} 90`} style={{ width: `${x * 0.62}px` }} aria-hidden="true">{out}</svg>;
}
