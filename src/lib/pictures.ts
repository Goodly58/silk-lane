/** Which picture to show where. Works at build time and in the browser. */
import type { Paint } from './paint';
import type { Angle, Photo } from './photos';

export interface Pic { file: string; w: number; h: number; facing?: 'left' | 'right' | null; cut?: boolean; angle?: Angle; paint?: Paint; shows?: Photo['shows'] }
export interface CarPics {
  /** cut-out seen from the front corner, for cards */
  hero?: Pic;
  /** cut-out from the side, drawn to scale in size comparisons */
  side?: Pic;
  rear?: Pic;
  /** plain photo, when there is no clean cut-out */
  photo?: Pic;
}
const cutPic = (p?: Photo): Pic | undefined => (p?.cut ? { file: p.file, w: p.cut[0], h: p.cut[1], facing: p.facing, cut: true, angle: p.angle, paint: p.paint, shows: p.shows } : undefined);
export function carPics(list: Photo[] | undefined): CarPics {
  const l = list || [];
  const first = (a: Angle[]) => a.map((k) => l.find((p) => p.angle === k && p.cut)).find(Boolean);
  const any = l.find((p) => p.angle === 'front34') || l.find((p) => p.angle === 'front') || l.find((p) => p.angle === 'side') || l[0];
  return {
    hero: cutPic(first(['front34', 'front', 'side'])),
    side: cutPic(first(['side'])),
    rear: cutPic(first(['rear34', 'rear'])),
    photo: any ? { file: any.file, w: any.w, h: any.h, facing: any.facing, angle: any.angle, paint: any.paint, shows: any.shows } : undefined,
  };
}
const root = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (path = '/') => `${root}${path.startsWith('/') ? path : `/${path}`}`;
export const photoSrc = (file: string, size: 's' | 'l' = 'l') => `${root}/photos/${file}${size === 's' ? '-s' : ''}.avif`;
export const cutSrc = (file: string, size: 's' | 'l' = 'l') => `${root}/cut/${file}${size === 's' ? '-s' : ''}.avif`;
export const carUrl = (id: string, trim?: number) => `${root}/cars/${id}/${trim != null && trim >= 0 ? `?trim=${trim + 1}` : ''}`;
export const brandUrl = (id: string) => `${root}/brands/${id}/`;
/** Compare with these cars, and the trims that were picked for them. */
export function compareUrl(ids: string[], trims?: (number | undefined)[]) {
  if (!ids.length) return url('/compare/');
  const t = trims?.some((x) => x != null && x >= 0) ? `&trims=${trims.map((x) => (x ?? -1) + 1).join(',')}` : '';
  return `${url('/compare/')}?cars=${ids.join(',')}${t}`;
}
