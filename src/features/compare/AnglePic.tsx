import type { CSSProperties } from 'react';
import { CarPic, pickPic, relLength, shapeOf } from '@/components/Pictures';
import { ANGLES, angleLabel, type Angle } from '@/lib/photos';
import { cutSrc, photoSrc } from '@/lib/pictures';
import type { Shot } from './angles';
import type { Column } from './state';

const outside = (a: Angle) => ANGLES.find((x) => x.k === a)?.group === 'outside';
/** Widest car we list, 2.2 m. Cars seen from straight ahead keep their real size next to each other as well. */
const relWidth = (mm: number | null) => (0.62 * (mm ?? 1900)) / 2200;

/** One car seen from the chosen angle, or a plain sentence when nobody has photographed that yet. */
export function AnglePic({ c, angle, shot, known }: { c: Column; angle: Angle; shot?: Shot; known: boolean }) {
  const label = angleLabel(angle).toLowerCase();
  if (!shot && angle === 'front34') {
    const p = pickPic(c.pics) ?? c.pics?.photo, other = known && p?.angle && p.angle !== 'front34' ? angleLabel(p.angle).toLowerCase() : '';
    return <><CarPic pics={c.pics} name={c.car.name} shape={shapeOf(c.m)} eager large />{other && <p className="cmp-other">No front corner photo yet. This is the {other}.</p>}</>;
  }
  if (!shot) return <p className="cmp-none">{known ? <>No photo of the {label} yet</> : 'One moment'}</p>;
  if (shot.cut && outside(angle)) {
    const head = angle === 'front' || angle === 'rear', len = head ? relWidth(c.m.W) : relLength(c.m.L);
    return (
      <span className="car" style={{ '--len': len.toFixed(3) } as CSSProperties}>
        <img src={cutSrc(shot.file)} srcSet={`${cutSrc(shot.file, 's')} 560w, ${cutSrc(shot.file)} ${Math.max(561, shot.cut[0])}w`} sizes="(max-width: 899px) 45vw, 440px" width={shot.cut[0]} height={shot.cut[1]} alt={`${c.car.name}, ${label}`} decoding="async" />
      </span>
    );
  }
  return <span className="framed"><img src={photoSrc(shot.file)} srcSet={`${photoSrc(shot.file, 's')} 560w, ${photoSrc(shot.file)} ${Math.max(561, shot.w)}w`} sizes="(max-width: 899px) 45vw, 440px" width={shot.w} height={shot.h} alt={`${c.car.name}, ${label}`} decoding="async" /></span>;
}
