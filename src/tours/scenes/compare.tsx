/**
 * Compare: one long shot. Four cars are put on four turntables, turn together, are measured on the floor,
 * two of them are held against each other, and then everybody drives into the head of the table.
 * Everything is placed in units (one unit is a hundredth of the width), so wide and tall are two sets of numbers.
 */
import gsap from 'gsap';
import { Plus, Star } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Outline, shapeOf } from '@/components/Pictures';
import { bestOf, GROUPS, sameCells, type Context } from '@/features/compare/rows';
import type { Column } from '@/features/compare/state';
import { BAY, metres, PERSON, shortNames } from '@/features/size/measure';
import { cutSrc } from '@/lib/pictures';
import { $scores, costInputs, type Loaded } from '@/stores';
import { AngleCar } from '../AngleCar';
import { Cast, count, Cursor, EASE, Film, paintOf, picOf, pointer, Scene, tint } from '../kit';
import type { PlayTools, TourScene } from '../types';
import './compare.css';

const VIEWS = ['corner', 'side', 'rear'] as const;
type V = (typeof VIEWS)[number];
/** The cars we like best for each place, from left to right. */
const PLACES = [['zeekr-x', 'deepal-s05'], ['geely-ex5', 'omoda-c7'], ['geely-m9', 'jaecoo-j8'], ['avatr-06', 'yangwang-u8']];
const FRONT = 1, BACK = 2;
const MIST = { '--h': 227, '--c': 0.024 };

interface Line { k: string; label: string; cells: string[]; best: boolean[]; blank: boolean[]; same: boolean }
/** length and height of the four cars */
let mm: number[] = [], roof: number[] = [];
/** height of each photo for one unit of width, in the order of VIEWS */
let shape: number[][] = [];
let paints: { corner: typeof MIST; side: typeof MIST }[] = [];

const trimOf = (data: Loaded, id: string) => $scores.get()[id]?.car ?? data.byId[id];
/**
 * The four cars. Photos come and go, so every car is checked: it needs a length, a price and all three photos in about the same paint,
 * because a car that changes colour while it turns looks like another car. When our own choices fail, any other good car comes in.
 * The third looks the same way as the second and has another length, so they can be laid over each other.
 */
function cast(data: Loaded): string[] {
  const out: string[] = [], long = (id: string) => trimOf(data, id).L ?? 0;
  const steady = (id: string) => {
    const at = VIEWS.map((v) => { const p = paintOf(data, id, v), a = (p['--h'] * Math.PI) / 180; return [p['--c'] * Math.cos(a), p['--c'] * Math.sin(a)]; });
    return at.every((a) => at.every((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02));
  };
  const good = (id: string) => { const p = data.pics[id], c = data.byId[id]; return !!(c?.L && c.priceFrom && p?.hero && p.side && p.rear) && steady(id); };
  PLACES.forEach((ids, i) => {
    const fits = (id: string) => !out.includes(id) && good(id) && (i !== BACK || (data.pics[id].side!.facing === data.pics[out[FRONT]]?.side?.facing && Math.abs(long(id) - long(out[FRONT])) > 150));
    out.push(ids.find(fits) ?? data.cars.find((c) => !PLACES.flat().includes(c.id) && fits(c.id))?.id ?? ids[0]);
  });
  return out;
}
/** Real rows, worked out by the table of the page itself: some with one best number and no small print, some that are the same for every car. */
function lines(data: Loaded, ids: string[], want: string[], rows: number): Line[] {
  const cols = ids.map((id) => ({ id, name: data.byId[id].name, car: data.byId[id], m: trimOf(data, id), total: 0, pics: data.pics[id], paint: undefined })) as Column[];
  const x: Context = { costs: costInputs({}, {}), market: null, quotes: {}, quoteTrims: {} };
  const all = GROUPS.flatMap((g) => g.rows).map((r) => { const cells = cols.map((c) => r.cell(c, x)); return { k: r.k, label: r.label, cells: cells.map((c) => c.v), blank: cells.map((c) => c.known === false), best: bestOf(cells, r.better), same: sameCells(cells), plain: cells.every((c) => c.known === false || c.n != null), known: cells.every((c) => c.known !== false) }; });
  const first = (ok: (l: (typeof all)[number]) => boolean, n: number, keys: string[]) => [...keys.map((k) => all.find((l) => l.k === k)!), ...all].filter((l, i, a) => l && ok(l) && a.indexOf(l) === i).slice(0, n);
  const equal = first((l) => l.same && l.known, 2, ['vent_seats', 'cam360', 'diff_lock']);
  const keep = new Set([...equal, ...first((l) => !l.same && l.plain && l.best.filter(Boolean).length === 1, rows - equal.length, want)]);
  return all.filter((l) => keep.has(l));
}

const Seg = ({ options, className, label }: { options: string[]; className: string; label?: string }) => <div className={`seg2 ${className}`}><i className="pill" />{label && <em>{label}</em>}{options.map((o) => <span key={o}>{o}</span>)}</div>;
/** The outside angles as the page lists them. A phone only has room for the three we use. */
const ANGLES = ['Front corner', 'Front', 'Side', 'Rear corner', 'Rear'], USED = ['Front corner', 'Side', 'Rear corner'];
/** A round plate the car stands on. Its notches turn with the car. */
const Plate = ({ i, style }: { i: number; style?: CSSProperties }) => (
  <svg className={`plate p${i} paint`} viewBox="0 0 200 52" style={style} aria-hidden="true">
    <ellipse className="ring" cx="100" cy="24" rx="97" ry="21" />
    <path className="rim" d="M3 24v7c0 11.600 43.400 21 97 21s97-9.400 97-21v-7z" />
    <ellipse className="top" cx="100" cy="24" rx="97" ry="21" />
    <ellipse className="notch" cx="100" cy="24" rx="84" ry="16.500" pathLength="240" />
  </svg>
);

const scene: TourScene = {
  view: ({ tall, data }) => {
    const ids = cast(data), names = shortNames(ids.map((id) => data.byId[id])), shown = tall ? [FRONT, BACK] : [0, 1, 2, 3];
    mm = ids.map((id) => trimOf(data, id).L ?? data.byId[id].L ?? 4700);
    paints = ids.map((id) => ({ corner: { ...MIST, ...paintOf(data, id) }, side: { ...MIST, ...paintOf(data, id, 'side') } }));
    roof = ids.map((id) => trimOf(data, id).H ?? data.byId[id].H ?? 1650);
    shape = ids.map((id) => VIEWS.map((v) => { const x = picOf(data, id, v); return x ? x.h / x.w : 0.55; }));
    const table = lines(data, shown.map((i) => ids[i]), tall ? ['price', 'boot', 'hp'] : ['price', 'month', 'total', 'dc', 'hp'], tall ? 5 : 6);
    const over = picOf(data, ids[BACK], 'side'), cloth = over && `url(${cutSrc(over.file, tall ? 's' : 'l')})`; // the same file as the car itself, so it is fetched once
    return (
      <Film tall={tall} className="t-compare" style={MIST as CSSProperties}>
        <div className="cam">
          <div className="f-floor" />
          <Scene name="table">
            <div className="sheet" style={{ '--n': shown.length } as CSSProperties}>
              <div className="sheet-top"><strong className="f-h small">Everything side by side</strong><span className="only"><i className="box"><b /><svg viewBox="0 0 24 24"><path d="M5.500 12.500l4.300 4.300 8.700-9.300" /></svg></i>Show only differences</span></div>
              <div className="row heads"><span />{shown.map((i) => <span key={i} className="head"><i className={`chip chip${i}`} /><b className="f-t">{names[ids[i]]}</b></span>)}</div>
              {table.map((l) => (
                <div key={l.k} className={`row line ${l.same ? 'same' : 'differs'}`} data-row={l.k}>
                  {l.same && <i className="wash" />}<i className="rule" />
                  <span className="label">{l.label}</span>
                  {l.cells.map((v, j) => <span key={j} className={`cell paint${l.best[j] ? ' best' : ''}${l.blank[j] ? ' blank' : ''}`} style={paints[shown[j]].corner as CSSProperties}><em>{l.best[j] && <><i className="bg" /><Star className="star" /></>}<b>{v}</b></em></span>)}
                </div>
              ))}
            </div>
          </Scene>
          <div className="layer">{ids.map((id, i) => <div key={id} className={`panel panel${i} paint`} style={paints[i].side as CSSProperties}><i className="band" /></div>)}</div>
          <Scene name="line-up"><h2 className="f-h title">Compare cars</h2></Scene>
          {ids.map((id, i) => <Plate key={id} i={i} style={paints[i].corner as CSSProperties} />)}
          {ids.map((id, i) => <div key={id} className={`ghost g${i}`}><Outline s={shapeOf(data.byId[id])} /><i><Plus /></i></div>)}
          {ids.map((id, i) => <b key={id} className={`f-t name n${i}`}>{names[id]}</b>)}
          <Scene name="scale">
            <h2 className="f-h small ask">How big are they, really?</h2>
            {[2, 1].map((m) => <i key={m} className={`wall w${m}`}><b>{m} m</b></i>)}
            {ids.map((id, i) => <div key={id} className={`bay bay${i} paint`} style={paints[i].side as CSSProperties}><i className="ln" />{[0, 1, 2, 3, 4, 5, 5.5].map((m) => <i key={m} className="tk" style={{ left: `${(m * 1e5) / BAY.L}%` }}>{m % 1 === 0 && m > 0 && <b>{m}</b>}</i>)}</div>)}
            {ids.map((id, i) => <div key={id} className={`tag tag${i} paint`} style={paints[i].side as CSSProperties}><span className="f-t"><i />{names[id]}</span><strong className="f-h">{metres(mm[i])} m</strong></div>)}
            <svg className="person" viewBox="0 0 60 175" aria-hidden="true"><circle cx="30" cy="14" r="13" /><path d="M14 32h32a12 12 0 0 1 12 12v44a6 6 0 0 1-12 0V56h-1v112a7 7 0 0 1-14 0v-60h-2v60a7 7 0 0 1-14 0V56h-1v32a6 6 0 0 1-12 0V44a12 12 0 0 1 12-12z" /></svg>
            {!tall && <span className="person-is">{metres(PERSON)} m</span>}
          </Scene>
          <div className="gap"><i /></div>
          <div className="layer">{ids.map((id, i) => (
            <div key={id} className={`actor a${i}`}><div className="hop">
              {i === BACK && over && <span className="flat paint" style={{ ...paints[i].side, aspectRatio: `${over.w} / ${over.h}`, maskImage: cloth, WebkitMaskImage: cloth } as CSSProperties} />}
              {VIEWS.map((v) => <Cast key={v} data={data} id={id} view={v} className={`v v-${v}`} />)}
            </div></div>
          ))}</div>
          <div className="gap-says"><i /><b className="f-h">0 cm</b></div>
          <Scene name="angle">
            <AngleCar className="walk" />
            <Seg className="turns" label="Outside" options={tall ? USED : ANGLES} />
            <p className="f-s fair">Same angle for every car.</p>
            <Seg className="sizes" options={['Side by side', 'On top of each other']} />
          </Scene>
          <Cursor />
        </div>
      </Film>
    );
  },

  play: (p: PlayTools) => {
    const { tl, q, clock: c, tall } = p, one = <T extends Element = HTMLElement>(s: string) => q<T>(s)[0];
    const cam = one('.cam'), u = cam.offsetWidth / (tall ? 48.78 : 100), base = cam.getBoundingClientRect(), zoom = base.width / cam.offsetWidth;
    // the window is still growing a little when this is measured, so that is taken out again
    const box = (el: Element) => { const r = el.getBoundingClientRect(); return { x: (r.left - base.left) / zoom, y: (r.top - base.top) / zoom, w: r.width / zoom, h: r.height / zoom }; };
    // the hidden photos are made ready now, so no plate stands empty for a moment when its car turns
    q<HTMLImageElement>('.v img').forEach((img) => { img.decoding = 'sync'; img.decode?.().catch(() => {}); });
    const four = [0, 1, 2, 3], dL = Math.abs(mm[BACK] - mm[FRONT]), short = mm[FRONT] <= mm[BACK] ? FRONT : BACK, long = short === FRONT ? BACK : FRONT;

    /* ---------- where everything stands, in units ---------- */
    const at = tall
      ? { x: [12.7, 36.1, 12.7, 36.1], line: [27, 27, 47.5, 47.5], turn: [15.6, 15.6, 34.6, 34.6], plate: 22, px: 3.95, bay: [1.4, 25.8, 1.4, 25.8], floor: [25.8, 25.8, 45.4, 45.4], tag: 4, panel: [[0, 0, 24.39, 37.6], [24.39, 0, 24.39, 37.6], [0, 37.6, 24.39, 23.4], [24.39, 37.6, 24.39, 23.4]], big: 7.9, bigX: 2.6, bigY: 38.5 }
      : { x: [14, 38, 62, 86], line: [39, 39, 39, 39], turn: [33, 33, 33, 33], plate: 22.5, px: 3.9, bay: [2.6, 27, 51.6, 76], floor: [34, 34, 34, 34], tag: 4.6, panel: [[0, 0, 25, 56.25], [25, 0, 25, 56.25], [50, 0, 25, 56.25], [75, 0, 25, 56.25]], big: 11.4, bigX: 25, bigY: 40 };
    at.big = Math.min(at.big, (tall ? 39400 : 62000) / Math.max(mm[FRONT], mm[BACK]));
    const B = 40, m = (v: number) => v / 1000, put = (x: number, y: number, w: number) => ({ x: (x - B / 2) * u, y: y * u, scale: w / B });
    // how wide a photo is drawn on its plate: halfway between the right length and the right height, because some were taken from close by
    const fit = (i: number, v: number) => Math.min(tall ? 20.5 : 21.8, (tall ? 4.8 : 5.1) * Math.sqrt((m(mm[i]) * m(roof[i])) / shape[i][v])), size = four.map((i) => fit(i, 0));
    const actor = four.map((i) => one(`.a${i}`)), hop = four.map((i) => one(`.a${i} .hop`)), plate = four.map((i) => one<SVGElement>(`.p${i}`)), name = four.map((i) => one(`.n${i}`)), bay = four.map((i) => one(`.bay${i}`)), tag = four.map((i) => one(`.tag${i}`)), panel = four.map((i) => one(`.panel${i}`));
    const view = (i: number, v: V) => one(`.a${i} .v-${v}`);
    const chips = four.map((i) => { const el = one(`.chip${i}`); return el ? box(el) : null; });

    // when the film is built again (a phone is turned round), the last build takes these colours away with it, so they are always written again
    const dye = (el: HTMLElement, c: typeof MIST) => { el.style.setProperty('--h', String(c['--h'])); el.style.setProperty('--c', String(c['--c'])); };
    dye(p.root.querySelector<HTMLElement>('.film')!, MIST); four.forEach((i) => dye(panel[i], paints[i].side));

    /* ---------- the beats ---------- */
    const put1 = c.word('line-up', 'Put'), land = [c.word('line-up', 'to') + 0.05, c.word('line-up', 'four') + 0.12, c.word('line-up', 'cars') + 0.1, c.word('line-up', 'next') + 0.08];
    const rear = c.word('angle', 'all'), front = c.word('angle', 'so'), side = c.word('scale', 'side');
    const drawn = c.word('scale', 'drawn'), toScale = c.word('scale', 'scale'), tell = c.word('scale', 'tell'), really = c.word('scale', 'really'), longer = c.word('scale', 'longer');
    const t0 = c.start('table'), hide = c.word('table', 'Hide'), match = c.word('table', 'match'), only = c.word('table', 'only');

    /* ---------- the pointer: measured first, before anything has moved ---------- */
    const cur = pointer(p), hand = one('.f-cursor'), turns = one('.turns'), sizes = one('.sizes'), FC = 0, SD = tall ? 1 : 2, RC = tall ? 2 : 3, opt = (seg: Element, k: number) => seg.querySelectorAll('span')[k];
    const reach = (el: Element, t: number, duration: number, dx = 0.5, dy = 0.6) => { const b = box(el); tl.to(hand, { autoAlpha: 1, x: b.x + b.w * dx, y: b.y + b.h * dy, duration, ease: 'power2.inOut' }, t); return cur; };
    const plus0 = { x: at.x[0] * u, y: (at.line[0] - (tall ? 3.6 : 3.8)) * u };
    gsap.set(hand, { x: plus0.x + 17 * u, y: plus0.y + 13 * u });
    tl.to(hand, { autoAlpha: 1, x: plus0.x, y: plus0.y, duration: put1 + 0.02, ease: 'power2.out' }, 0);
    cur.tap(put1 + 0.05);
    tl.to(hand, { x: plus0.x + 9 * u, y: plus0.y + 15 * u, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, put1 + 0.4);
    reach(opt(turns, RC), rear - 0.68, 0.62).tap(rear, opt(turns, RC));
    reach(opt(turns, FC), front - 0.62, 0.56).tap(front, opt(turns, FC));
    reach(opt(turns, SD), side - 0.62, 0.56).tap(side, opt(turns, SD)).hide(side + 0.45);
    reach(opt(sizes, 1), tell - 0.6, 0.54, 0.6).tap(tell, opt(sizes, 1)).hide(tell + 0.5);
    reach(one('.box'), hide - 0.66, 0.6, 0.6, 0.7).tap(hide, one('.box')).hide(hide + 0.55);

    /* ---------- the camera never quite stops ---------- */
    const drift: [number, number, number, number][] = [[0, 2.5, 1.025, 0], [2.5, side, 1, 0], [side, tell, 1.012, 0], [tell, t0 - 0.4, 1.022, 0], [t0 - 0.4, t0 + 0.6, 1, 0], [t0 + 0.6, c.duration, 1.018, 0]];
    drift.forEach(([a, b, scale, x]) => tl.to(cam, { scale, x: x * u, duration: b - a, ease: 'sine.inOut' }, a));

    /* ---------- one: four empty places, four cars ---------- */
    q('.f-scene').forEach((s) => tl.set(s, { autoAlpha: 1 }, 0));
    four.forEach((i) => {
      gsap.set(actor[i], put(at.x[i], at.line[i], size[i]));
      gsap.set(plate[i], { width: at.plate * u, x: (at.x[i] - at.plate / 2) * u, y: (at.line[i] - 3.4) * u });
      gsap.set(name[i], { x: at.x[i] * u, xPercent: -50, y: (at.line[i] + 3.2) * u });
      gsap.set(one(`.g${i}`), { x: (at.x[i] - 9) * u, y: at.line[i] * u });
      const inset = `${(50 * (1 - fit(i, 2) / size[i])).toFixed(2)}%`;
      gsap.set(view(i, 'rear'), { left: inset, right: inset });
      gsap.set(VIEWS.map((v) => view(i, v)), { transformOrigin: '50% 100%', scaleX: 1, skewY: 0, autoAlpha: (k: number) => (k ? 0 : 1) });
      tl.set(actor[i], { autoAlpha: 0 }, 0);
      const t = land[i], g = one(`.g${i} > svg`), plus = one(`.g${i} > i`);
      // the empty places breathe until their car comes
      tl.fromTo(plus, { scale: 0.9 }, { scale: 1.06, duration: Math.max(0.2, t - 0.42), ease: 'sine.inOut' }, 0);
      tl.to(plus, { scale: 0, rotate: 90, duration: 0.2, ease: 'back.in(2)' }, t - 0.34);
      tl.to(g, { scaleX: 1.1, scaleY: 0.1, autoAlpha: 0, transformOrigin: '50% 100%', duration: 0.14, ease: 'power2.in' }, t - 0.1);
      // it falls, the plate gives way, the springs answer. On a phone every car is set down from just above its plate, so nobody falls through the headline or the cars above
      const fall = tall ? 0.24 : 0.32;
      tl.to(actor[i], { autoAlpha: 1, duration: tall ? 0.1 : 0.01, ease: 'none' }, t - fall);
      tl.fromTo(hop[i], { y: -(tall ? (i > 1 ? 8.5 : 6) : at.line[i] + 14) * u * (B / size[i]), rotate: i % 2 ? 5 : -5 }, { y: 0, rotate: 0, duration: fall, ease: 'power2.in' }, t - fall);
      tl.to(hop[i], { scaleY: 0.88, scaleX: 1.04, duration: 0.07, ease: 'power2.out' }, t).to(hop[i], { scaleY: 1, scaleX: 1, duration: 0.6, ease: 'elastic.out(1.1, 0.42)' }, t + 0.07);
      tl.to(plate[i], { y: `+=${0.9 * u}`, duration: 0.07, ease: 'power2.out' }, t).to(plate[i], { y: `-=${0.9 * u}`, duration: 0.55, ease: 'elastic.out(1, 0.45)' }, t + 0.07);
      tl.to(actor[i], { y: `+=${0.9 * u}`, duration: 0.07, ease: 'power2.out' }, t).to(actor[i], { y: `-=${0.9 * u}`, duration: 0.55, ease: 'elastic.out(1, 0.45)' }, t + 0.07);
      tl.fromTo(one(`.p${i} .ring`), { scale: 1, opacity: 0.9, svgOrigin: '100 24' }, { scale: 1.32, opacity: 0, duration: 0.6, ease: 'power2.out' }, t);
      tl.fromTo(name[i], { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(2.2)' }, Math.max(t + 0.18, c.word('line-up', 'next') + i * 0.12));
    });
    // "next to each other": one small nod from left to right
    four.forEach((i) => tl.to(hop[i], { y: -1.5 * u * (B / size[i]), duration: 0.13, ease: 'power2.out' }, c.word('line-up', 'other') - 0.05 + i * 0.07).to(hop[i], { y: 0, duration: 0.3, ease: 'bounce.out' }, c.word('line-up', 'other') + 0.08 + i * 0.07));

    /* ---------- two: one switch turns them all ---------- */
    const pan = c.end('line-up') + 0.12, up = { duration: 0.75, ease: 'power3.inOut' };
    tl.to(one('.title'), { y: -16 * u, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, pan);
    four.forEach((i) => { const dy = `-=${(at.line[i] - at.turn[i]) * u}`; tl.to([actor[i], plate[i], name[i]], { y: dy, ...up }, pan); });
    tl.to(one('.f-floor'), { y: -9 * u, ...up }, pan);
    const pill = (seg: HTMLElement, k: number) => { const s = opt(seg, k) as HTMLElement; return { left: s.offsetLeft, width: s.offsetWidth }; };
    const choose = (seg: HTMLElement, from: number, to: number, t: number) => {
      tl.to(seg.querySelector('.pill'), { ...pill(seg, to), duration: 0.42, ease: Math.abs(to - from) > 1 ? 'back.out(0.6)' : 'back.out(1.4)' }, t + 0.04); // a long way needs less swing, or it cuts into the word
      tl.to(opt(seg, from), { color: 'var(--ink)', duration: 0.08 }, t + 0.06).to(opt(seg, to), { color: 'var(--on-accent)', duration: 0.1 }, t + 0.12);
    };
    for (const seg of [turns, sizes]) { gsap.set(seg.querySelector('.pill'), pill(seg, 0)); gsap.set(opt(seg, 0), { color: 'var(--on-accent)' }); }
    tl.fromTo(turns, { y: 16 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.3)' }, pan + (tall ? 0.36 : 0.16));
    tl.fromTo(one('.fair'), { autoAlpha: 0, ...(tall ? { x: 5 * u } : { y: 2 * u }) }, { autoAlpha: 1, x: 0, y: 0, duration: 0.4, ease: EASE }, c.word('angle', 'same') - 0.05);
    /** Turns a car on its plate: it gets narrow, the next photo takes over, and it opens again. Both ends are written out, so it is also right when the film is built again halfway, as when a phone is turned round. */
    const spin = [0, 0, 0, 0];
    const swap = (from: Element, to: Element, t: number, duration = 0.05) => { tl.fromTo(to, { autoAlpha: 0 }, { autoAlpha: 1, duration, ease: 'none', immediateRender: false }, t).fromTo(from, { autoAlpha: 1 }, { autoAlpha: 0, duration, ease: 'none', immediateRender: false }, t + duration * 0.6); };
    const turn = (i: number, a: V, b: V, t: number, dir: number) => {
      const from = view(i, a), to = view(i, b);
      spin[i] += dir * 60;
      tl.to(one(`.p${i} .notch`), { strokeDashoffset: spin[i], duration: 0.78, ease: 'power2.inOut' }, t);
      tl.fromTo(from, { scaleX: 1, skewY: 0 }, { scaleX: 0.5, skewY: -3 * dir, duration: 0.24, ease: 'power2.in', immediateRender: false }, t);
      tl.fromTo(to, { scaleX: 0.5, skewY: 3 * dir }, { scaleX: 1, skewY: 0, duration: 0.59, ease: 'back.out(1.8)', immediateRender: false }, t + 0.21);
      swap(from, to, t + 0.22);
    };
    // the plan: above the cars on wide. On a phone it stands below the switch, and steps aside for the line it explains
    const walk = one<SVGElement>('.walk'), eye = one('.walk g'), look = (rotation: number) => ({ rotation, svgOrigin: '0 0' }), away = tall ? { scale: 0 } : { y: -16 * u };
    gsap.set(walk, { transformOrigin: '50% 50%', x: tall ? 13.2 * u : 0 });
    if (tall) tl.to(walk, { x: 0, duration: 0.5, ease: 'back.out(1.5)' }, c.word('angle', 'same') - 0.12);
    tl.set(eye, look(-40), 0);
    tl.fromTo(walk, { autoAlpha: 0, ...away }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: tall ? 'back.out(1.8)' : 'back.out(1.3)' }, pan + (tall ? 0.6 : 0.42));
    tl.to(eye, { ...look(-140), duration: 0.9, ease: 'power2.inOut' }, rear + 0.08).to(eye, { ...look(-40), duration: 0.9, ease: 'power2.inOut' }, front + 0.08).to(eye, { ...look(-90), duration: 0.65, ease: 'power2.inOut' }, side + 0.05);
    tl.to(walk, { autoAlpha: 0, ...away, duration: tall ? 0.22 : 0.4, ease: tall ? 'back.in(1.6)' : 'power2.in' }, drawn - (tall ? 0.34 : 0.12)); // on a phone it is gone before the switch drops through its place
    choose(turns, FC, RC, rear); four.forEach((i) => turn(i, 'corner', 'rear', rear + 0.1 + i * 0.1, 1));
    choose(turns, RC, FC, front); four.forEach((i) => turn(i, 'rear', 'corner', front + 0.1 + (3 - i) * 0.1, -1));
    choose(turns, FC, SD, side); four.forEach((i) => turn(i, 'corner', 'side', side + 0.06 + i * 0.06, 1));

    /* ---------- three: the plates flood their part of the floor, and everybody is measured ---------- */
    const flood = drawn - 0.02;
    tl.to(turns, { y: 18 * u, duration: 0.45, ease: 'power2.in' }, flood - 0.2).to(turns, { autoAlpha: 0, duration: 0.12 }, flood + 0.13).to(one('.fair'), { autoAlpha: 0, duration: 0.2 }, flood - 0.2);
    const bleed = 12, wave = (i: number) => (tall ? (i + 2) % 4 : i) * 0.07; // on a phone the lower row leaves first, so the upper row has room to come down
    four.forEach((i) => {
      const [x, y, w, h] = at.panel[i], right = x + w > (tall ? 48 : 99), bottom = y + h > (tall ? 60 : 56), t = flood + wave(i);
      const l = x === 0 ? -bleed : x, top = y === 0 ? -bleed : y, ww = (right ? x + w + bleed : x + w) - l, hh = (bottom ? y + h + bleed : y + h) - top;
      gsap.set(panel[i], { left: l * u, top: top * u, width: ww * u, height: hh * u, autoAlpha: 0 });
      gsap.set(one(`.panel${i} .band`), { top: (at.floor[i] - top + 0.8) * u });
      const cx = (at.x[i] - l) * u, cy = (at.turn[i] - top) * u, ellipse = (rx: number, ry: number, y: number) => `ellipse(${rx * u}px ${ry * u}px at ${cx}px ${y}px)`;
      tl.set(panel[i], { autoAlpha: 1 }, t).fromTo(panel[i], { clipPath: ellipse(at.plate / 2, 2.3, cy) }, { clipPath: ellipse(60, 80, (at.floor[i] - top) * u), duration: 0.8, ease: 'power1.in', immediateRender: false }, t).set(panel[i], { clipPath: 'none' }, t + 0.81);
      tl.to(plate[i], { autoAlpha: 0, duration: 0.15 }, t + 0.05);
      tl.to(name[i], { autoAlpha: 0, duration: 0.2 }, t - 0.12);
      // the car rolls to the start of its bay and takes its true length
      const len = m(mm[i]) * at.px, go = flood + 0.22 + wave(i);
      tl.to(actor[i], { ...put(at.bay[i] + len / 2, at.floor[i], len), duration: 0.62, ease: 'back.out(1.5)' }, go);
      gsap.set(bay[i], { left: at.bay[i] * u, top: at.floor[i] * u, width: m(BAY.L) * at.px * u });
      tl.fromTo(one(`.bay${i} .ln`), { scaleX: 0 }, { scaleX: 1, transformOrigin: '0 50%', duration: 0.5, ease: 'power2.inOut' }, go + 0.02);
      tl.fromTo(q(`.bay${i} .tk`), { scaleY: 0, autoAlpha: 0 }, { scaleY: 1, autoAlpha: 1, transformOrigin: '50% 0', duration: 0.22, stagger: 0.05, ease: 'back.out(2)' }, go + 0.14);
      gsap.set(tag[i], { x: at.bay[i] * u, y: (at.floor[i] + at.tag) * u });
      tl.fromTo(tag[i], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, go + 0.2);
      count(p, one(`.tag${i} strong`), 0, mm[i], go + 0.2, 0.7, (n) => `${metres(n)} m`);
    });
    tl.fromTo(one('.ask'), { autoAlpha: 0, y: -8 * u }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'back.out(1.4)' }, flood + 0.42);
    const wall = [1, 2].map((k) => one(`.w${k}`)), high = (k: number, big: boolean) => (big ? at.bigY - k * at.big : at.floor[0] - k * at.px) * u;
    gsap.set(wall, { autoAlpha: 0 });
    wall.forEach((w, k) => {
      gsap.set(w, { y: high(k + 1, tall) });
      tl.fromTo(w, { clipPath: `inset(${-u}px 100% ${-4 * u}px 0%)`, autoAlpha: 1 }, { clipPath: `inset(${-u}px 0% ${-4 * u}px 0%)`, autoAlpha: 1, duration: 0.7, ease: 'power2.inOut', immediateRender: false }, tall ? tell + 0.75 + k * 0.1 : toScale - 0.05 + k * 0.12);
      tl.fromTo(w.querySelector('b'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, tell + 0.85);
      if (!tall) tl.to(w, { y: high(k + 1, true), duration: 0.8, ease: 'power3.inOut' }, tell + 0.12);
    });
    tl.fromTo(sizes, { autoAlpha: 0, ...(tall ? { scale: 0.7, y: 0 } : { scale: 1, y: -10 * u }) }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.4)' }, tell - (tall ? 0.85 : 0.95));

    /* the two others make room, and the last two are laid over each other */
    choose(sizes, 0, 1, tell);
    const go = tell + 0.1, big = (i: number) => m(mm[i]) * at.big, W = m(BAY.L) * at.big;
    tl.set(panel[FRONT], { zIndex: 1 }, go).to(panel[FRONT], { left: -bleed * u, top: -bleed * u, width: ((tall ? 48.78 : 100) + 2 * bleed) * u, height: ((tall ? 60.98 : 56.25) + 2 * bleed) * u, duration: 0.8, ease: 'power3.inOut' }, go);
    tl.to(one(`.panel${FRONT} .band`), { top: (at.bigY + bleed + 0.8) * u, duration: 0.8, ease: 'power3.inOut' }, go);
    tint(p, paints[FRONT].side, go + 0.1, 0.6);
    for (const [i, x] of [[0, -40], [3, 40]] as const) {
      // both pull away, with their noses up
      tl.to(hop[i], { rotate: i ? -1.6 : 1.6, duration: 0.16, ease: 'power1.out' }, go - 0.05).to(hop[i], { rotate: 0, duration: 0.3 }, go + 0.12);
      tl.to(actor[i], { x: `+=${x * u}`, duration: 0.62, ease: 'power2.in' }, go).set(actor[i], { autoAlpha: 0 }, go + 0.63);
      tl.to([bay[i], tag[i]], { autoAlpha: 0, duration: 0.2 }, go);
    }
    tl.to(bay[BACK], { autoAlpha: 0, duration: 0.2 }, go);
    for (const i of [FRONT, BACK]) tl.to(actor[i], { ...put(at.bigX + big(i) / 2, at.bigY, big(i)), duration: 0.85, ease: 'back.inOut(1.1)' }, go);
    tl.to(bay[FRONT], { left: at.bigX * u, top: at.bigY * u, width: W * u, duration: 0.85, ease: 'back.inOut(1.1)' }, go);
    const tagX = tall ? [at.bigX, at.bigX + 23] : [at.bigX, at.bigX + 24], tagY = at.bigY + (tall ? 10.4 : 5);
    [FRONT, BACK].forEach((i, k) => {
      if (!tall || i === BACK) tl.to(tag[i], { x: tagX[k] * u, y: tagY * u, duration: 0.85, ease: 'power3.inOut' }, go);
      // on a phone these two would cross, so this one steps out and comes back in its new place
      else tl.to(tag[i], { autoAlpha: 0, duration: 0.14 }, go).set(tag[i], { x: tagX[k] * u, y: (tagY - 1.6) * u }, go + 0.3).to(tag[i], { autoAlpha: 1, y: tagY * u, duration: 0.42, ease: 'back.out(1.8)' }, go + 0.5);
    });
    // the one behind becomes a plain shape, as on the page
    const back = one('.flat'), flatAt = go + 0.62;
    gsap.set(back, { autoAlpha: 0 });
    gsap.set(actor[FRONT], { zIndex: 3 }); gsap.set(actor[BACK], { zIndex: 2 });
    tl.fromTo(back, { autoAlpha: 0 }, { autoAlpha: 0.82, duration: 0.3, immediateRender: false }, flatAt).fromTo(view(BACK, 'side'), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, immediateRender: false }, flatAt + 0.1);
    tl.fromTo(q('.tag .f-t i'), { width: 0, marginRight: 0 }, { width: 1.5 * u, marginRight: 0.8 * u, duration: 0.3, ease: 'back.out(2)' }, flatAt);
    tl.to(hop[FRONT], { scaleY: 0.965, scaleX: 1.01, duration: 0.12, ease: 'power2.out' }, go + 0.78).to(hop[FRONT], { scaleY: 1, scaleX: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' }, go + 0.9);
    const person = one<SVGElement>('.person');
    const stands = (at.bigY - m(PERSON) * at.big) * u;
    gsap.set(person, { height: m(PERSON) * at.big * u, x: (at.bigX - 11.6) * u, y: stands, transformOrigin: '50% 100%', autoAlpha: 0 });
    if (!tall) tl.set(person, { autoAlpha: 1 }, go + 0.5).fromTo(person, { scaleY: 0, scaleX: 1.2 }, { scaleY: 1, scaleX: 1, duration: 0.55, ease: 'back.out(1.8)', immediateRender: false }, go + 0.5);
    const tallIs = q('.person-is');
    gsap.set(tallIs, { x: (at.bigX - 12.6) * u, y: (at.bigY + 1.3) * u, autoAlpha: 0 });
    tl.to(tallIs, { autoAlpha: 1, duration: 0.25 }, go + 0.8);
    // "really longer": the difference stands up between the two ends
    const gap = one('.gap'), says = one('.gap-says'), x0 = at.bigX + big(short), gw = m(dL) * at.big, tallest = (tall ? 1.75 : 1.78) * at.big;
    gsap.set(gap, { transformOrigin: '50% 100%', left: x0 * u, width: gw * u, top: (at.bigY - tallest) * u, height: tallest * u });
    gsap.set(says, { left: (x0 + gw / 2) * u, top: at.bigY * u, '--w': `${gw * u}px` });
    tl.fromTo(gap, { scaleY: 0, autoAlpha: 1 }, { scaleY: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.3)' }, really - 0.08);
    tl.fromTo(one('.gap-says > i'), { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: 'back.out(2)' }, really + 0.05);
    tl.fromTo(one('.gap-says b'), { scale: 0, xPercent: -50, y: -2 * u }, { scale: 1, xPercent: -50, y: 0, duration: 0.45, ease: 'back.out(2)' }, longer - 0.34);
    count(p, one('.gap-says b'), 0, Math.round(dL / 10), longer - 0.32, 0.45, (n) => `${Math.round(n)} cm`);
    tl.to(q(tall ? `.bay${FRONT} .tk:nth-child(n + 6) b` : `.bay${FRONT} .tk:nth-child(7) b`), { autoAlpha: 0, duration: 0.15 }, longer - 0.36);
    tl.to(one(`.tag${long} strong`), { scale: 1.16, transformOrigin: '0 60%', duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, longer - 0.05);
    if (!tall) tl.fromTo(person, { y: stands }, { y: stands - 1.8 * u, duration: 0.16, ease: 'power2.out', immediateRender: false }, longer).fromTo(person, { y: stands - 1.8 * u }, { y: stands, duration: 0.34, ease: 'bounce.out', immediateRender: false }, longer + 0.16);
    tl.to(actor[long], { x: `+=${0.5 * u}`, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, longer + 0.05);

    /* ---------- four: the whole picture folds into the head of the table ---------- */
    const fold = t0 - 0.42, folding = { duration: 0.8, ease: 'power2.inOut' }, shown = four.filter((i) => chips[i]), edge = 2.4 * u + Math.max(0, (p.root.clientWidth - cam.offsetWidth) / 2, (p.root.clientHeight - cam.offsetHeight) / 2);
    tl.to([gap, says, person, ...tallIs], { autoAlpha: 0, duration: 0.22 }, fold - 0.1);
    tl.to([bay[FRONT], tag[FRONT], tag[BACK], ...wall, one('.ask'), sizes], { autoAlpha: 0, duration: 0.25 }, fold - 0.05);
    tl.fromTo(back, { autoAlpha: 0.82 }, { autoAlpha: 0, duration: 0.25, immediateRender: false }, fold + 0.05).fromTo(view(BACK, 'side'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, immediateRender: false }, fold);
    tint(p, MIST, fold + 0.1, 0.6);
    tl.to(one('.f-floor'), { y: 30 * u, duration: 0.6, ease: 'power2.in' }, fold - 0.6);
    // its tile takes the colour of the front corner photo, like the others. Hue goes round the short way
    const a = paints[FRONT].side['--h'], z = paints[FRONT].corner['--h'], chipHue = { '--h': a + ((((z - a) % 360) + 540) % 360) - 180, '--c': paints[FRONT].corner['--c'] };
    shown.forEach((i) => {
      const r = chips[i]!, chipAt = { left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 1.9 * u }, w = Math.min((r.w / u) * 0.84, ((r.h / u) * 0.86) / shape[i][0]), here = put((r.x + r.w / 2) / u, (r.y + r.h) / u - (tall ? 0.8 : 0.9), w);
      const t = i === FRONT || i === BACK ? fold : t0 + (i ? 0.12 : 0.04), done = i === FRONT || i === BACK ? t + 0.8 : t + 0.62;
      if (i === FRONT) tl.set(panel[i], { left: -edge, top: -edge, width: cam.offsetWidth + 2 * edge, height: cam.offsetHeight + 2 * edge, borderRadius: 4 * u }, t).set(one(`.panel${i} .band`), { top: edge + (at.bigY + 0.8) * u }, t).to(panel[i], { ...chipAt, ...chipHue, ...folding }, t).to(one(`.panel${i} .band`), { top: r.h * 1.5, duration: 0.6, ease: 'power2.in' }, t);
      else tl.set(panel[i], { ...chipAt, zIndex: 1, clipPath: 'none', scale: 0, '--h': paints[i].corner['--h'], '--c': paints[i].corner['--c'] }, go + 0.85).set(one(`.panel${i} .band`), { top: r.h * 1.5 }, go + 0.85).to(panel[i], { scale: 1, duration: 0.42, ease: 'back.out(1.9)' }, done - 0.24);
      if (i === FRONT || i === BACK) tl.to(actor[i], { ...here, ...folding }, t);
      else {
        tl.set(actor[i], { ...here, x: here.x + (i ? 46 : -46) * u, autoAlpha: 1 }, t).fromTo(view(i, 'corner'), { scaleX: 0.5 }, { scaleX: 1, duration: 0.001, immediateRender: false }, t);
        swap(view(i, 'side'), view(i, 'corner'), t - 0.01, 0.001);
        tl.to(actor[i], { x: here.x, duration: 0.62, ease: 'power3.out' }, t).fromTo(hop[i], { rotate: 0 }, { rotate: i ? -2 : 2, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut', immediateRender: false }, done - 0.16);
      }
      if (i === FRONT || i === BACK) turn(i, 'side', 'corner', t + 0.3, -1);
      tl.to(hop[i], { y: -1.5 * u * (B / w), duration: 0.13, ease: 'power2.out' }, done).to(hop[i], { y: 0, duration: 0.34, ease: 'bounce.out' }, done + 0.13);
    });
    if (tall) for (const i of [0, 3]) tl.set(panel[i], { autoAlpha: 0 }, go + 0.85);
    const row = q('.line'), marks = q('.line.differs'), same = q('.line.same'), sheet = one('.sheet');
    tl.fromTo(sheet, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, fold - 0.1);
    tl.fromTo(q('.head b'), { autoAlpha: 0, y: -1.2 * u }, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.07, ease: EASE }, t0 + 0.2);
    row.forEach((r, k) => {
      const t = c.word('table', 'table') - 0.2 + k * 0.08;
      tl.fromTo(r.querySelector('.rule'), { scaleX: 0 }, { scaleX: 1, transformOrigin: '0 50%', duration: 0.5, ease: 'power2.out' }, t);
      tl.fromTo(r.querySelectorAll('.label, .cell'), { autoAlpha: 0, y: 1.4 * u }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.035, ease: 'back.out(1.6)' }, t + 0.04);
    });
    // a stamp on the best number of each row, in time with the words
    const stamp = [c.word('table', 'best'), c.word('table', 'number'), c.word('table', 'each'), c.word('table', 'row')];
    marks.forEach((r, k) => r.querySelectorAll('.best em').forEach((cell) => {
      const t = (tall ? [stamp[0], stamp[1], stamp[2] + 0.15] : stamp)[k] ?? stamp[3] + 0.3, bg = cell.querySelector('.bg'), star = cell.querySelector('.star'), text = cell.querySelector('b');
      tl.fromTo(text, { x: 0 }, { x: 1.7 * u, duration: 0.3, ease: 'back.out(1.6)' }, t);
      tl.fromTo(bg, { scaleX: 0.2, scaleY: 0.4, autoAlpha: 0 }, { scaleX: 1, scaleY: 1, autoAlpha: 1, transformOrigin: '10% 50%', duration: 0.36, ease: 'back.out(1.8)' }, t);
      tl.fromTo(star, { scale: 0, rotate: -140 }, { scale: 1, rotate: 0, duration: 0.5, ease: 'back.out(2.4)' }, t + 0.04);
      tl.to(cell, { scale: 1.07, transformOrigin: '30% 50%', duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, c.word('table', 'marked') + k * 0.07);
      tl.to(star, { rotate: 72, duration: 0.7, ease: 'back.inOut(1.6)' }, c.word('table', 'differences') + k * 0.1);
    }));
    // tick the box, the equal rows step forward, fold away, and the others take their room
    tl.fromTo(one('.box b'), { scale: 0 }, { scale: 1, duration: 0.28, ease: 'back.out(2.2)' }, hide + 0.03);
    const tick = one<SVGPathElement>('.box path'), len = tick.getTotalLength();
    tl.fromTo(tick, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.25, ease: 'power2.out' }, hide + 0.12).set(tick, { autoAlpha: 0 }, 0).set(tick, { autoAlpha: 1 }, hide + 0.12);
    const total = row.reduce((a, r) => a + r.offsetHeight, 0), each = total / marks.length;
    same.forEach((r, k) => {
      const t = c.word('table', 'rows') - 0.02 + k * 0.1, away = match + 0.02 + k * 0.05;
      tl.fromTo(r.querySelector('.wash'), { scaleX: 0 }, { scaleX: 1, transformOrigin: '0 50%', duration: 0.42, ease: 'power3.out' }, t);
      tl.to(r.querySelectorAll('.cell'), { y: -0.5 * u, duration: 0.12, stagger: 0.05, yoyo: true, repeat: 1, ease: 'sine.inOut' }, t + 0.12);
      gsap.set(r, { height: r.offsetHeight });
      tl.to(r.querySelectorAll('.label, .cell, .wash'), { autoAlpha: 0, scaleY: 0.3, duration: 0.2, ease: 'power2.in' }, away).to(r, { height: 0, duration: 0.5, ease: 'power3.inOut' }, away + 0.06).to(r.querySelector('.rule'), { autoAlpha: 0, duration: 0.2 }, away + 0.1);
    });
    marks.forEach((r, k) => {
      gsap.set(r, { height: r.offsetHeight });
      tl.to(r, { height: each, duration: 0.5, ease: 'power3.inOut' }, match + 0.1).to(r.querySelectorAll('.label, .cell'), { y: -0.7 * u, duration: 0.14, ease: 'power2.out' }, only - 0.02 + k * 0.08).to(r.querySelectorAll('.label, .cell'), { y: 0, duration: 0.4, ease: 'bounce.out' }, only + 0.12 + k * 0.08);
      tl.to(r.querySelectorAll('.cell'), { scale: tall ? 1.08 : 1.03, transformOrigin: '0 50%', duration: 0.6, ease: 'back.out(1.6)' }, only - 0.02 + k * 0.08);
    });
  },
};
export default scene;
