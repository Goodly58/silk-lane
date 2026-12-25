/** The photos of every car by angle, for the "Same angle" switch. The browser downloads them only when somebody uses it. */
import { ANGLES, type Angle, type Photo } from '@/lib/photos';
import { url } from '@/lib/pictures';

export type Shot = Pick<Photo, 'file' | 'w' | 'h' | 'cut' | 'note' | 'paint'>;
export type Shots = Partial<Record<Angle, Shot>>;
export type AngleIndex = Record<string, Shots>;

/** One photo for each angle: the car that is sold here before an older or a sister model, then a clean cut-out before a plain photo. */
export function angleIndex(photos: Record<string, Photo[]>): AngleIndex {
  const out: AngleIndex = {};
  for (const [id, list] of Object.entries(photos)) {
    const shots: Shots = {};
    for (const { k } of ANGLES) {
      const all = list.filter((x) => x.angle === k), right = all.filter((x) => !x.shows), from = right.length ? right : all;
      const p = from.find((x) => x.cut) ?? from[0];
      if (p) shots[k] = { file: p.file, w: p.w, h: p.h, cut: p.cut, note: p.note, paint: p.paint };
    }
    if (Object.keys(shots).length) out[id] = shots;
  }
  return out;
}
let loading: Promise<AngleIndex> | null = null;
export const loadAngles = () => (loading ??= fetch(url('/data/angles.json')).then((r) => {
  if (!r.ok) throw new Error(`Could not load the photos (${r.status})`);
  return r.json() as Promise<AngleIndex>;
}).catch((e) => { loading = null; throw e; }));
