import scripts from './scripts.json';
import timings from './timings.json';
import type { Clock, TourId, TourTiming, Word } from './types';

export const SCRIPTS = scripts as Record<TourId, { title: string; voice: string; lines: { scene: string; text: string }[] }>;
export const TIMINGS = timings as unknown as Record<TourId, TourTiming>;
const plain = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

export function clockFor(id: TourId): Clock {
  const t = TIMINGS[id];
  const line = (scene: string) => {
    const l = t.lines.find((x) => x.scene === scene);
    if (!l) throw new Error(`The ${id} intro has no line called "${scene}"`);
    return l;
  };
  return {
    start: (s) => line(s).start,
    end: (s) => line(s).end,
    word: (s, w, nth = 1) => {
      const hits = line(s).words.filter((x) => plain(x[0]) === plain(w));
      if (hits.length < nth) throw new Error(`"${w}" is not said in "${s}" of the ${id} intro`);
      return hits[nth - 1][1];
    },
    duration: t.duration,
  };
}

export interface Caption { start: number; end: number; words: Word[] }
/** Splits the script into short captions at natural pauses. */
export function captionsFor(id: TourId, max = 38): Caption[] {
  const out: Caption[] = [];
  for (const l of TIMINGS[id].lines) {
    let cur: Word[] = [];
    const push = () => { if (cur.length) out.push({ start: cur[0][1], end: cur[cur.length - 1][2], words: cur }); cur = []; };
    l.words.forEach((w, i) => {
      const len = cur.reduce((n, x) => n + x[0].length + 1, 0) + w[0].length;
      const left = l.words.slice(i).reduce((n, x) => n + x[0].length + 1, 0);
      if (cur.length && len > max && left > 6) push();
      cur.push(w);
      if (/[.?!:,]$/.test(w[0]) && cur.reduce((n, x) => n + x[0].length + 1, 0) > max * 0.5 && left - w[0].length > 9) push();
    });
    push();
  }
  // each caption stays up until the next one begins
  return out.map((c, i) => ({ ...c, end: i + 1 < out.length ? out[i + 1].start - 0.05 : TIMINGS[id].duration }));
}
