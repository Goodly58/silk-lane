/** Props and movements shared by the page intros. */
import gsap from 'gsap';
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { CarPic, picPaint, pickPic, shapeOf, type View } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import type { CarPics, Pic } from '@/lib/pictures';
import { $scores, type Loaded } from '@/stores';
import type { PlayTools } from './types';

/** On a phone the picture is about 355 px wide and most cars in it are small, so they come from the small files (560 px). */
const Phone = createContext(false);
/** The whole picture. Sizes inside are written as calc(var(--u) * n): one unit is about a hundredth of the width. "tall" is the shape the scene was asked to draw. */
export const Film = ({ children, className = '', style, tall }: { children: ReactNode; className?: string; style?: CSSProperties; tall: boolean }) => <Phone value={tall}><div className={`film paint ${className}`} style={style}>{children}</div></Phone>;
/** One scene. Scenes lie on top of each other; use showScene() to change from one to the next. */
export const Scene = ({ name, children, className = '' }: { name: string; children: ReactNode; className?: string }) => <section className={`f-scene ${className}`} data-scene={name}>{children}</section>;
/**
 * Photos from the side, but taken a little from the front. That makes a car look too tall for its length, so the pages do not measure with them
 * and list them as front corners. In a film the car simply drives past. Never use these in a drawing to scale.
 */
const passing = (file: string, w: number, h: number, facing: 'left' | 'right', paint: [number, number]): Pic => ({ file, w, h, facing, cut: true, angle: 'side', paint });
const PASSING: Record<string, Pic> = {
  'byd-seal': passing('byd-seal-side', 923, 331, 'left', [287, 0.0275]), 'zeekr-7x': passing('zeekr-7x-side', 1100, 441, 'right', [271, 0.033]),
  'jetour-t1': passing('jetour-t1-side', 1091, 522, 'left', [250, 0.0278]), 'jetour-t1-idm': passing('jetour-t1-side', 1091, 522, 'left', [250, 0.0278]),
};
export const sideOf = (data: Loaded, id: string): Pic | undefined => data.pics[id]?.side ?? PASSING[id];
const picsFor = (data: Loaded, id: string, view: View): CarPics | undefined => (view === 'side' ? { ...data.pics[id], side: sideOf(data, id) } : data.pics[id]);
/** A car standing somewhere on the stage. Position it with style: left, bottom and width. "large" is for a car that fills a phone's stage, wider than about 300 px: up to there the small file looks the same, even on a sharp screen. The wide stage always gets the large file. */
export function Cast({ data, id, view = 'corner', className = '', style, sameSize = true, large }: { data: Loaded; id: string; view?: View; className?: string; style?: CSSProperties; sameSize?: boolean; large?: boolean }) {
  const c = data.byId[id], phone = useContext(Phone);
  if (!c) return null;
  return <span className={`f-car ${className}`} data-car={id} style={style}><CarPic pics={picsFor(data, id, view)} name={c.name} shape={shapeOf(c)} view={view} eager sameSize={sameSize} large={large ?? !phone} decorative /></span>;
}
/** The first of these cars that has the picture we need, so an intro never shows an empty place. */
export const pick = (data: Loaded, view: View, ...ids: string[]) => ids.find((id) => { const p = data.pics[id]; return view === 'side' ? sideOf(data, id) : view === 'rear' ? p?.rear : p?.hero; }) ?? ids[0];
export const paintOf = (data: Loaded, id: string, view: View = 'corner') => picPaint(picsFor(data, id, view), view) as CSSProperties & { '--h': number; '--c': number };
export const picOf = (data: Loaded, id: string, view: View = 'corner') => pickPic(picsFor(data, id, view), view);
/** The score this visitor sees on the site for a car, as a whole number. */
export const scoreNow = (id: string) => Math.round($scores.get()[id]?.total ?? 70);
export const FPot = ({ v, className = '' }: { v: number; className?: string }) => <span className={`f-pot ${className}`}><Pot v={v} /></span>;
export const Card = ({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) => <div className={`f-card ${className}`} style={style}>{children}</div>;
export const Cursor = () => (
  <span className="f-cursor"><i /><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 3.2 19 11.3l-6 1.4-3 5.6z" fill="var(--ink)" stroke="var(--surface)" strokeWidth="1.8" strokeLinejoin="round" /></svg></span>
);

export const EASE = 'power3.out';
/** GSAP can only blend plain rgb colours. This turns any CSS colour, such as var(--accent), into one, as it looks on this element. */
export function rgb(el: Element | undefined, colour: string): string {
  if (!el) return colour;
  const probe = document.createElement('i');
  probe.style.color = colour; probe.style.display = 'none';
  el.append(probe);
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!c) { probe.remove(); return colour; }
  c.canvas.width = c.canvas.height = 1;
  c.fillStyle = getComputedStyle(probe).color; c.fillRect(0, 0, 1, 1);
  probe.remove();
  const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}
const COLOURS = ['color', 'backgroundColor', 'borderColor', 'fill', 'stroke'] as const;
/** Lets scenes blend to colours such as var(--accent). Both ends become rgb for the blend, and the real colour comes back when it is done, so it keeps following the tint. */
export function blendColours(tl: gsap.core.Timeline) {
  const last = new Map<Element, Record<string, string>>();
  for (const tw of (tl.getChildren(false, true, false) as gsap.core.Tween[]).sort((a, b) => a.startTime() - b.startTime())) {
    for (const k of COLOURS) {
      const to = tw.vars[k] as unknown, els = tw.targets<Element>(), at = tw.startTime(), long = tw.duration();
      if (typeof to !== 'string' || !(els[0] instanceof Element)) continue;
      if (long > 0 && /var\(|okl|color-mix/.test(to) && !tw.vars.startAt && !tw.vars.yoyo) {
        for (const el of els) tl.set(el, { [k]: rgb(el, last.get(el)?.[k] ?? getComputedStyle(el)[k]) }, Math.max(0, at - 0.001));
        tw.vars[k] = rgb(els[0], to);
        tl.set(els, { [k]: to }, at + long);
      }
      for (const el of els) last.set(el, { ...last.get(el), [k]: to });
    }
  }
}
/** Fades one scene out and the next one in at time t. The first scene is simply there. */
export function showScene({ tl, q }: PlayTools, name: string, t: number, how: 'fade' | 'up' | 'side' = 'up') {
  const all = q('.f-scene'), next = all.find((s) => s.dataset.scene === name)!, before = all[all.indexOf(next) - 1];
  if (!before) { tl.set(next, { autoAlpha: 1 }, 0); return; }
  tl.to(before, { autoAlpha: 0, duration: 0.3, ease: 'power1.in', ...(how === 'up' ? { yPercent: -4 } : how === 'side' ? { xPercent: -5 } : {}) }, t - 0.3);
  tl.fromTo(next, { autoAlpha: 0, ...(how === 'up' ? { yPercent: 5 } : how === 'side' ? { xPercent: 6 } : {}) }, { autoAlpha: 1, yPercent: 0, xPercent: 0, duration: 0.45, ease: EASE }, t - 0.05);
}
/** Turns the whole picture to the colour of another car. */
export const tint = ({ tl, root }: PlayTools, p: { '--h': number; '--c': number }, t: number, duration = 0.7) => {
  const film = root.querySelector('.film')!;
  // hue goes round the short way
  const last = Number(film.getAttribute('data-h') ?? getComputedStyle(film).getPropertyValue('--h')) || 227, to = last + ((((p['--h'] - last) % 360) + 540) % 360) - 180;
  film.setAttribute('data-h', String(to));
  tl.to(film, { '--h': to, '--c': p['--c'], duration, ease: 'power2.inOut' }, t);
};
/** A pointer that glides to things and taps them. Positions are measured before anything has moved. */
export function pointer({ tl, q, root }: PlayTools) {
  const el = q('.f-cursor'), ring = q('.f-cursor i'), base = root.getBoundingClientRect(), W = root.clientWidth || base.width, H = root.clientHeight || base.height;
  // the dialog may still be growing while we measure, so everything is brought back to its full size
  const k = W / (base.width || W);
  const spot = (target: Element, dx = 0.5, dy = 0.6) => { const r = target.getBoundingClientRect(); return { x: (r.left - base.left + r.width * dx) * k, y: (r.top - base.top + r.height * dy) * k }; };
  gsap.set(el, { autoAlpha: 0, x: W * 0.7, y: H * 1.05 });
  const api = {
    to(target: Element | undefined, t: number, duration = 0.6, dx?: number, dy?: number) { if (target) tl.to(el, { autoAlpha: 1, duration: 0.2, ease: 'none' }, t).to(el, { ...spot(target, dx, dy), duration, ease: 'power2.inOut' }, t); return api; },
    tap(t: number, target?: Element) {
      tl.to(el, { scale: 0.82, duration: 0.1, yoyo: true, repeat: 1 }, t).fromTo(ring, { scale: 0, opacity: 0.55 }, { scale: 1, opacity: 0, duration: 0.55, ease: 'power2.out' }, t);
      if (target) tl.to(target, { scale: 0.95, duration: 0.09, yoyo: true, repeat: 1 }, t);
      return api;
    },
    hide(t: number) { tl.to(el, { autoAlpha: 0, duration: 0.25 }, t); return api; },
  };
  return api;
}
/** Counts a number up inside an element. */
export function count({ tl }: PlayTools, el: Element | undefined, from: number, to: number, t: number, duration = 0.9, write: (n: number) => string = (n) => Math.round(n).toLocaleString('en-US')) {
  if (!el) return;
  const o = { n: from };
  el.textContent = write(from);
  tl.to(o, { n: to, duration, ease: 'power2.out', onUpdate: () => { el.textContent = write(o.n); } }, t);
}
/** Fills a score pot from empty while its number counts up. */
export function fillPot(p: PlayTools, el: Element | undefined, v: number, t: number, duration = 0.9) {
  const pot = el?.querySelector('.pot') ?? el;
  if (!pot) return;
  p.tl.fromTo(pot, { '--v': 0 }, { '--v': v, duration, ease: 'power2.out' }, t);
  count(p, pot, 0, v, t, duration);
}
/** Types text into an element, one letter at a time. */
export function type({ tl }: PlayTools, el: Element | undefined, text: string, t: number, perLetter = 0.07) {
  if (!el) return;
  const o = { n: 0 };
  el.textContent = '';
  tl.to(o, { n: text.length, duration: text.length * perLetter, ease: 'none', onUpdate: () => { el.textContent = text.slice(0, Math.round(o.n)); } }, t);
}
/** Things arriving one after the other. */
export const arrive = ({ tl }: PlayTools, els: Element[], t: number, stagger = 0.08, from: gsap.TweenVars = { y: 26 }) => tl.fromTo(els, { autoAlpha: 0, ...from }, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(1.5)', stagger }, t);
