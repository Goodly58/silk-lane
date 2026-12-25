/** Sorts the photos of a car into the ten angles, and knows where the camera stood for each of them. */
import { ANGLES, angleLabel, type Angle, type Photo } from '@/lib/photos';

export type Group = 'outside' | 'inside' | 'details';
export interface Shot { photo: Photo; group: Group; /** place in its own angle: 0, 1, 2 */ n: number; of: number; key: Angle | 'details' }
export interface Place { key: Angle | 'details'; label: string; group: Group; shots: number[] }

const DETAILS: Angle[] = ['screen', 'wheel', 'light', 'charge-port', 'engine', 'detail'];
/** The same places for every car, in the same order. A third row is only listed for cars that can have one. */
export function sortShots(photos: Photo[], thirdRow: boolean): { shots: Shot[]; places: Place[] } {
  const shots: Shot[] = [], places: Place[] = [];
  const add = (key: Place['key'], label: string, group: Group, list: Photo[]) => {
    places.push({ key, label, group, shots: list.map((_, i) => shots.length + i) });
    list.forEach((photo, n) => shots.push({ photo, group, n, of: list.length, key }));
  };
  // photos with a clean cut-out come first in each outside angle
  const best = (a: Angle) => photos.filter((p) => p.angle === a).sort((x, y) => Number(!!y.cut) - Number(!!x.cut));
  for (const a of ANGLES) {
    const list = best(a.k);
    if (a.k === 'third-row' && !thirdRow && !list.length) continue;
    add(a.k, a.label, a.group, list);
  }
  const extra = photos.filter((p) => DETAILS.includes(p.angle));
  if (extra.length) add('details', 'Details', 'details', extra);
  return { shots, places };
}
export const shotLabel = (s: Shot) => angleLabel(s.photo.angle);

/**
 * Where the camera stands in the drawing from above. The car points to the right.
 * "round" is an angle on the path round the car: 0 is in front, 90 is on its right side, 180 is behind.
 */
export interface Spot { round?: number; x: number; y: number; turn: number }
const MID = { x: 44, y: 28 }, PATH = { x: 68, y: 46 };
export function onPath(round: number): Spot {
  const r = (round * Math.PI) / 180, x = MID.x + PATH.x * Math.cos(r), y = MID.y + PATH.y * Math.sin(r);
  return { round, x, y, turn: (Math.atan2(MID.y - y, MID.x - x) * 180) / Math.PI };
}
const INSIDE: Partial<Record<Angle, Spot>> = {
  dash: { x: 38, y: 28, turn: 0 }, 'front-seats': { x: 68, y: 28, turn: 180 }, 'rear-seats': { x: 47, y: 28, turn: 180 }, 'third-row': { x: 34, y: 28, turn: 180 }, boot: { round: 180, x: -20, y: 28, turn: 0 },
  screen: { x: 44, y: 28, turn: 0 }, engine: { round: 0, x: 108, y: 28, turn: 180 },
};
/** The nose points the way the car faces in the picture, so a nose on the right means we stand on the right side of the car. */
export function spotOf(p: Photo): Spot {
  const side = p.facing === 'left' ? -1 : 1;
  const round: Partial<Record<Angle, number>> = { front: 0, front34: 40 * side, side: 90 * side, rear34: 140 * side, rear: 180, wheel: 52 * side, light: 18 * side, 'charge-port': 122 * side, detail: 62 * side };
  const r = round[p.angle];
  return r != null ? onPath(r) : (INSIDE[p.angle] ?? onPath(40));
}
export function standWords(p: Photo): string {
  const side = p.facing === 'left' ? 'left' : p.facing === 'right' ? 'right' : null;
  switch (p.angle) {
    case 'front34': return side ? `Standing at its front ${side} corner` : 'Standing at a front corner';
    case 'front': return 'Standing in front of it';
    case 'side': return side ? `Standing on its ${side}` : 'Standing beside it';
    case 'rear34': return side ? `Standing at its rear ${side} corner` : 'Standing at a rear corner';
    case 'rear': return 'Standing behind it';
    case 'dash': return 'Looking forward from the seats';
    case 'front-seats': return 'The driver\u2019s row';
    case 'rear-seats': return 'The second row';
    case 'third-row': return 'The last row';
    case 'boot': return 'Looking in from the back';
    default: return 'Up close';
  }
}
