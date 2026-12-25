/**
 * The list of all cars, in one long take. The same cards stay on the stage from the first word to the last:
 * the camera steps back until all of them are in view, they fall into order, some drop out at every filter, the rest
 * change places, the first one is opened up to explain its score, four of them go into the compare tray, and in the
 * end they all shrink into the table.
 * Every order, count and figure comes from the functions the page itself uses.
 */
import gsap from 'gsap';
import { ArrowDown, Check, ChevronDown, Heart, Images, Plus, Table2, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { factsText, priceText } from '@/components/CarCard';
import { CarPic, shapeOf } from '@/components/Pictures';
import { bodiesText, EMPTY, FUEL_WORD, seatsText, type Ask } from '@/features/cars/ask';
import { column, SORTS, whole, type Row } from '@/features/cars/columns';
import { factOf, pick as fitting, trimText } from '@/features/cars/pick';
import { cheapest, leadTrims, POWER_LABEL, scoreWord, STATUS_LABEL } from '@/lib/engine';
import { aed, date, int, round10 } from '@/lib/format';
import { $answers, $customWeights, $scores, MAX_COMPARE, type Loaded } from '@/stores';
import { Card, Cursor, EASE, Film, paintOf, tint } from '../kit';
import type { TourScene } from '../types';
import './cars.css';

/* ---------- what is shown ---------- */
const A1: Ask = { ...EMPTY, max: 200000 }, A2: Ask = { ...A1, seats: [5] }, A3: Ask = { ...A2, bodies: ['SUV'] }, A4: Ask = { ...A3, fuel: 'electric' };
const ASKS = [EMPTY, A1, A2, A3, A4];
const ORDERS = ['score', 'newest', 'price', 'range'] as const;
/** Colourful cars that will not pass one of the filters: too dear, too many seats, another shape, another fuel. */
const OTHERS = ['aito-5', 'rox-adamas', 'chery-tiggo-8', 'forthing-v9-phev', 'byd-shark6', 'maxus-t70', 'gac-empow', 'hongqi-h6', 'chery-tiggo-7-csh', 'geely-gx3-pro', 'lepas-l8'];
/** "rows" is every car as the open list shows it. "by" is the filtered list in each order: a car can stand there with another trim, the one that does best at what the list is sorted by. */
interface Plan { data: Loaded; made: unknown[]; rows: Record<string, Row>; by: Record<string, Row>[]; wall: string[]; best: Record<string, string[]>; left: Set<string>[]; counts: number[]; orders: string[][]; hero: string }
let plan: Plan | null = null;
function planFor(data: Loaded): Plan {
  // The scores depend on what this visitor answered, so a change there makes a new plan.
  const made = [data, $answers.get(), $customWeights.get()];
  if (plan && plan.made.every((x, i) => x === made[i])) return plan;
  const scores = $scores.get();
  const all: Row[] = data.cars.map((car) => ({ id: car.id, car: cheapest(leadTrims(car)), total: scores[car.id]?.total ?? 0, month: null, pics: data.pics[car.id], strong: '' }));
  const listed = (a: Ask) => fitting(all, a, []).fits.map((f) => f.row), idsOf = (l: Row[]) => l.map((r) => r.id), byId = (l: Row[]) => Object.fromEntries(l.map((r) => [r.id, r]));
  const left = ASKS.map((a) => idsOf(listed(a))), last = left[4], lists = ORDERS.map((sort) => listed({ ...A4, sort })), orders = lists.map(idsOf);
  const show = new Set([left[0][0], ...OTHERS.filter((id) => data.pics[id]?.hero), ...orders.flatMap((o) => o.slice(0, 5))]);
  for (const id of last) if (last.filter((x) => show.has(x)).length < 15 && data.pics[id]?.hero) show.add(id);
  // The page marks the best figure of a column, unless many cars share it.
  const most = (value: (r: Row) => number | null) => { const v = lists[3].map((r) => [r.id, value(r)] as const), top = Math.max(...v.map((x) => x[1] ?? 0)), who = v.filter((x) => x[1] === top).map((x) => x[0]); return who.length > 3 ? [] : who; };
  plan = {
    data, made, rows: byId(all), by: lists.map(byId), wall: left[0].filter((id) => show.has(id)), left: left.map((l) => new Set(l)), counts: left.map((l) => l.length),
    best: { range: most(column.range.value), boot: most(column.boot.value) }, orders: orders.map((o) => o.filter((id) => show.has(id))), hero: orders[3][0],
  };
  return plan;
}

const points = (p: Plan, id: string) => Math.round(p.rows[id].total);

/* ---------- where things stand, in units ---------- */
interface Box { x: number; y: number; w: number }
interface Area { x: number; y: number; w: number; h: number }
/** A card is a ground with a car that sticks out above it. The box is the ground: its height is this share of its width. */
const G = 0.467, TALL_CAR = 0.62, CARD = 40;
const WIDE = {
  W: 100, H: 56.25, wall: { x: 4, y: 10.4, w: 92, h: 42.4 }, cols: 7, pack: { x: 4, y: 27.6, w: 92, h: 25.4 },
  list: [{ x: 4, y: 15.5, w: 43 }, { x: 54.5, y: 14.4, w: 19.5 }, { x: 54.5, y: 28, w: 19.5 }, { x: 54.5, y: 41.6, w: 19.5 }],
  big: { x: 4.4, y: 36.4, w: 42.2 }, small: [{ x: 76, y: 15.6, w: 20 }, { x: 76, y: 29.2, w: 20 }, { x: 76, y: 42.8, w: 20 }], bigPot: 6.8,
  car: { x: 2, y: 25.4, w: 54 }, pot: { x: 60.4, y: 12.6, w: 24 },
  save: [{ x: 4, y: 14.6, w: 32 }, { x: 38.2, y: 21, w: 18.2 }, { x: 58, y: 21, w: 18.2 }, { x: 77.8, y: 21, w: 18.2 }], saveText: 30.8, savePot: 5.6,
  tray: { y: 44, h: 8.8, pad: 1.4, gap: 1.8 }, place: { y: 45.3, w: 10, step: 11 },
  sheet: { x: 4, y: 10.8, w: 92, h: 42.2 }, row: { y: 17, h: 7.1 }, mini: { x: 6, w: 9.6 },
  bar: { top: 3, mid: 21.2, sort: 3, sortMid: 21.2 }, edge: [8.7, 26.9, 8.7], zoom: 2.2, low: 5, after: 4.4,
};
const TALL: typeof WIDE = {
  W: 48.78, H: 60.98, wall: { x: 2, y: 16, w: 44.8, h: 41.3 }, cols: 5, pack: { x: 2, y: 34.6, w: 44.8, h: 22.6 },
  list: [{ x: 7.4, y: 13.8, w: 34 }, { x: 2.4, y: 44.8, w: 13.4 }, { x: 17.7, y: 44.8, w: 13.4 }, { x: 33, y: 44.8, w: 13.4 }],
  big: { x: 7.8, y: 30.9, w: 33.4 }, small: [{ x: 2.7, y: 51.7, w: 14.6 }, { x: 18, y: 51.7, w: 14.6 }, { x: 33.3, y: 51.7, w: 14.6 }], bigPot: 5.6,
  car: { x: 2.4, y: 32.2, w: 44 }, pot: { x: 10.4, y: 3.4, w: 19.6 },
  save: [{ x: 9.4, y: 7.2, w: 30 }, { x: 2.2, y: 37.6, w: 13.8 }, { x: 17.5, y: 37.6, w: 13.8 }, { x: 32.8, y: 37.6, w: 13.8 }], saveText: 22.3, savePot: 5.6,
  tray: { y: 49.2, h: 7.9, pad: 1.2, gap: 1.2 }, place: { y: 50.4, w: 6.9, step: 7.8 },
  sheet: { x: 1.6, y: 9.4, w: 45.6, h: 47.9 }, row: { y: 16, h: 8.2 }, mini: { x: 2.4, w: 6.8 },
  bar: { top: 2.6, mid: 28.6, sort: 8.8, sortMid: -9 }, edge: [14.9, 34, 8.5], zoom: 2.1, low: 5, after: 8.4,
};
/** Cards in rows, as large as they can be in the space there is, with few empty places at the end. */
function pack(n: number, a: Area): (i: number) => Box {
  let best = { c: 1, w: 0, px: 0, py: 0, good: 0 };
  for (let c = 1; c <= n; c++) { const px = a.w / c, py = a.h / Math.ceil(n / c), w = Math.min(px * 0.93, py / (TALL_CAR + 0.03)), good = (w * n) / (c * Math.ceil(n / c)); if (good >= best.good - 0.01) best = { c, w, px, py, good }; }
  return (i) => ({ x: a.x + (i % best.c) * best.px, y: a.y + Math.floor(i / best.c) * best.py + (best.py + (TALL_CAR - 2 * G) * best.w) / 2, w: best.w });
}
/** The same rows with a large place for the first card, three rows high. */
function podium(n: number, a: Area, cols: number): (i: number) => Box {
  const rows = Math.ceil((n + 8) / cols), px = a.w / cols, py = a.h / rows, w = Math.min(px * 0.93, py / (TALL_CAR + 0.03)), cells: Box[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (r > 2 || c > 2) cells.push({ x: a.x + c * px, y: a.y + r * py + (py + (TALL_CAR - 2 * G) * w) / 2, w });
  const big = Math.min(3 * px - (px - w), (3 * py - 2.6) / TALL_CAR);
  return (i) => (i ? cells[i - 1] : { x: a.x, y: a.y + (TALL_CAR - G) * big + 0.2, w: big });
}
const u = (n: number) => `calc(var(--u) * ${n})`;
const at = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ left: u(x), top: u(y), ...(w != null && { width: u(w) }), ...(h != null && { height: u(h) }) });

/* ---------- pieces ---------- */
/** A drop-down whose text can be changed: all its texts lie on top of each other. */
const Pick = ({ texts, className = '' }: { texts: string[]; className?: string }) => <b className={`f-slot ${className}`}><em className="k-on" /><Roll texts={texts} /><ChevronDown className="i" /></b>;
const Roll = ({ texts }: { texts: string[] }) => <span className="k-roll">{texts.map((t, i) => <i key={i}>{t}</i>)}</span>;
const PotOf = ({ v, s, className = '' }: { v: number; s: number; className?: string }) => <span className={`pot ${className}`} style={{ '--v': v, '--s': s } as CSSProperties}>{v}</span>;
function Picture({ data, id, large }: { data: Loaded; id: string; large?: boolean }) {
  const c = data.byId[id], p = data.pics[id]?.hero, tall = p ? p.h / p.w : 0.45;
  return <><span className="ground" /><span className="k-fit" style={{ '--fit': `${Math.min(92, 53 / tall).toFixed(1)}%` } as CSSProperties}><CarPic pics={data.pics[id]} name={c.name} shape={shapeOf(c)} eager sameSize large={large} decorative /></span></>;
}
/** The figure a list is sorted by, the way the page writes it. */
const figure = (r: Row, by: string, short: boolean) => (by === 'newest' ? date(r.car.raw.uae_launch) : by === 'range' ? `${short ? '' : 'About '}${int(round10(r.car.real) ?? 0)} km` : aed(r.car.priceFrom));
const Acts = ({ words, only }: { words: boolean; only?: boolean }) => (
  <span className="k-acts">
    {!only && <span className="k-act k-save"><span className="k-ic"><Heart className="i" /><Heart className="i k-full" fill="currentColor" /></span>{words && <Roll texts={['Save', 'Saved']} />}</span>}
    <span className="k-act k-comp"><span className="k-ic"><Plus className="i" /><Check className="i k-full" /></span>{(words || only) && <Roll texts={['Compare', 'Comparing']} />}</span>
  </span>
);

function draw(p: Plan, data: Loaded, tall: boolean) {
  const L = tall ? TALL : WIDE, four = p.orders[3].slice(0, MAX_COMPARE), five = p.orders[3].slice(0, 5), heads = new Set([p.wall[0], ...p.orders.map((o) => o[0])]);
  const car = (id: string) => p.rows[id].car, first = p.wall[0];
  // The first card of a list is drawn large. On a phone only the one that is opened up later is large enough to need the large file.
  const sharp = (id: string) => (tall ? id === p.hero : heads.has(id));
  /** The small print under a name in the table: which trim the figures belong to, and what is special about buying it. */
  const under = (r: Row) => [(whole(r).trims?.length ?? 0) > 1 ? r.car.trimName : '', r.car.status !== 'sale' && STATUS_LABEL[r.car.status]].filter(Boolean).join('. ');
  const mark = (r: Row, k: string, text: string) => (p.best[k].includes(r.id) ? <mark>{text}</mark> : text);
  const cols: [head: string, unit: string, k: string, cell: (r: Row) => ReactNode][] = [
    [column.score.head, '', 'score', (r) => <>{!tall && <small>{scoreWord(r.total)}</small>}<PotOf v={Math.round(r.total)} s={4.6} /></>],
    [column.price.head, tall ? '' : 'AED', 'price', (r) => int(r.car.priceFrom ?? 0)],
    ...(tall ? [] : [[column.fuel.head, '', 'fuel', (r: Row) => POWER_LABEL[r.car.pt]] as [string, string, string, (r: Row) => ReactNode]]),
    [column.range.head, tall ? '' : column.range.unit!, 'range', (r) => mark(r, 'range', int(round10(r.car.real) ?? 0))],
    ...(tall ? [] : [[column.boot.head, column.boot.unit!, 'boot', (r: Row) => (r.car.boot ? mark(r, 'boot', int(r.car.boot)) : <small>not published</small>)] as [string, string, string, (r: Row) => ReactNode]]),
  ];
  return (
    <Film tall={tall} className="t-cars" style={paintOf(data, first)}>
      <div className="k-cam">
        <div className="k-set">
        {/* the table lies under the cards, because the cards become its pictures */}
        <div className="k-sheet" style={at(L.sheet.x, L.sheet.y, L.sheet.w, L.sheet.h)} />
        <div className="k-t-row k-t-top" style={at(L.sheet.x, L.sheet.y, L.sheet.w, L.row.y - L.sheet.y)}><span className="k-name">Car</span>{cols.map(([h, unit, k]) => <span key={k} className={`k-c-${k}`}><em>{h}{unit && <small>{unit}</small>}</em>{k === 'range' && <ArrowDown className="i" strokeWidth={2.8} />}</span>)}</div>
        {five.map((id, i) => (
          <div key={id} className="k-t-row k-t-car" style={at(L.sheet.x, L.row.y + i * L.row.h, L.sheet.w, L.row.h)}>
            <span className="k-name"><b>{car(id).name.replace(/\(.*\)/, (x) => x.replace(/ /g, '\u00a0'))}</b>{!tall && under(p.by[3][id]) && <small>{under(p.by[3][id])}</small>}</span>
            {cols.map(([, , k, cell]) => <span key={k} className={`k-c-${k}`}>{cell(p.by[3][id])}</span>)}
          </div>
        ))}

        {p.wall.map((id) => (
          <div key={id} className="k-tile paint" data-car={id} style={paintOf(data, id)}>
            <div className="k-tilt"><Picture data={data} id={id} large={sharp(id)} />{!tall && <PotOf v={points(p, id)} s={12} className="k-wp" />}</div>
          </div>
        ))}

        {ORDERS.map((by, n) => (
          <div key={by} className="k-state" data-by={by}>
            {p.orders[n].slice(0, 4).map((id, i) => {
              const r = p.by[n][id], v = Math.round(r.total), fact = factOf(r, SORTS[by]), trim = trimText(r).split('. ')[0]; // there is room for its first sentence
              return i ? (
                <div key={id} className="k-info k-small" style={at(L.small[i - 1].x, L.small[i - 1].y, L.small[i - 1].w)}><strong>{r.car.name}</strong><span className={n ? 'k-key' : ''}>{figure(r, by, tall)}</span><PotOf v={v} s={tall ? 4.8 : 5} /></div>
              ) : (
                <div key={id} className="k-info k-big" style={at(L.big.x, L.big.y, L.big.w)}>
                  <span className="k-top"><strong>{r.car.name}</strong><span className="k-word">{scoreWord(v)}</span><PotOf v={v} s={L.bigPot} /></span>
                  <span className={`k-price ${by === 'price' ? 'k-key' : ''}`}>{priceText(r.car)}{tall && trim && <small>, {r.car.trimName}</small>}</span>
                  {(!tall || !fact) && (tall || !trim) && <span className="k-quiet">{factsText(r.car)}</span>}
                  {fact && <span className="k-key">{fact}</span>}
                  {!tall && trim && <span className="k-quiet">{trim}.</span>}
                </div>
              );
            })}
          </div>
        ))}

        <div className="k-state" data-by="save">
          {four.map((id, i) => {
            const r = p.by[3][id], b = L.save[i];
            return tall && i ? <div key={id} className="k-info k-pal" style={at(b.x, b.y + G * b.w + 0.7, b.w)}><Acts words={false} only /></div> : (
              <div key={id} className={`k-info ${i ? 'k-pal' : 'k-mine'}`} style={at(b.x + 0.3, L.saveText, b.w - 0.6)}>
                <span className="k-top"><strong>{r.car.name}</strong><PotOf v={Math.round(r.total)} s={i ? 4.4 : L.savePot} /></span>
                <span className="k-price">{i ? aed(r.car.priceFrom) : priceText(r.car)}</span>
                <Acts words={!i} />
              </div>
            );
          })}
        </div>

        <div className="k-world paint" style={paintOf(data, p.hero)}><span className="ground" /></div>
        </div>

        <Card className="k-chip"><PotOf v={points(p, first)} s={6.6} /><span><strong>{car(first).name}</strong><small>{scoreWord(points(p, first))}</small></span></Card>

        {/* the bar has a ground of its own, like the one on the page that stays in view: cars pass under it */}
        <div className="k-strip" />
        <div className="k-panel">
          <div className="k-line"><span>Show me</span><Pick className="k-s-shape" texts={[bodiesText([]), bodiesText(A4.bodies)]} />{!tall && <><span>up to</span><Pick className="k-s-price" texts={['any price', aed(A4.max)]} /><span>with</span></>}</div>
          {tall && <div className="k-line"><span>up to</span><Pick className="k-s-price" texts={['any price', aed(A4.max)]} /><span>with</span></div>}
          <div className="k-line"><Pick className="k-s-seats" texts={[seatsText([]), seatsText(A4.seats)]} /><span>seats,</span>{!tall && <><span>running on</span><Pick className="k-s-fuel" texts={[FUEL_WORD[''], FUEL_WORD[A4.fuel]]} /></>}</div>
          {tall && <div className="k-line"><span>running on</span><Pick className="k-s-fuel" texts={[FUEL_WORD[''], FUEL_WORD[A4.fuel]]} /></div>}
        </div>
        <div className="k-count f-h"><span className="k-n">{int(p.counts[0])}</span> <Roll texts={['cars', 'cars fit']} /></div>
        <Pick className="k-sort" texts={ORDERS.map((s) => SORTS[s].label)} />
        <div className="k-view"><i className="k-thumb" /><span>{!tall && <Images className="i" />}Pictures</span><span>{!tall && <Table2 className="i" />}Table</span></div>

        <strong className="k-who f-h">{car(p.hero).name}</strong>
        <div className="k-meter paint" style={{ ...paintOf(data, p.hero), ...at(L.pot.x, L.pot.y) }}><PotOf v={points(p, p.hero)} s={L.pot.w} /></div>
        <div className="k-scale" style={at(L.pot.x + L.pot.w + 1.4, L.pot.y, undefined, L.pot.w)}>
          {[100, 75, 50, 25, 0].map((n) => <i key={n} style={{ bottom: `${n}%` }} data-n={n} />)}
          <b className="k-hundred">100</b><b className="k-none">0</b><span className="k-level" />
        </div>
        <strong className="k-verdict">{scoreWord(points(p, p.hero))}</strong>

        {/* the tray is as wide as what is in it, and grows with every car */}
        <div className="k-tray" style={at(0, L.tray.y, 20, L.tray.h)}>
          {!tall && <p><Roll texts={['Pick one more', '2 of 4', '3 of 4', '4 of 4']} /></p>}
          <span className="k-go"><Roll texts={['Clear', 'Compare']} /></span>
        </div>
        <div className="k-cargo">{four.map((id, i) => <div key={id} className="k-fly paint" style={{ ...paintOf(data, id), ...at(i * L.place.step, L.place.y, L.place.w) }}><Picture data={data} id={id} large={sharp(id)} /><span className="k-x"><X className="i" /></span></div>)}</div>
        <Cursor />
      </div>
    </Film>
  );
}

/** The dialog asks for the picture again at every spoken word. It never changes, so it is drawn once for each shape. */
let drawn: { plan: Plan; tall: boolean; node: ReactNode } | null = null;
const scene: TourScene = {
  view: ({ data, tall }) => {
    const p = planFor(data);
    if (drawn?.plan !== p || drawn.tall !== tall) drawn = { plan: p, tall, node: draw(p, data, tall) };
    return drawn.node;
  },

  play: ({ tl, q, root, clock: c, tall }) => {
    const p = plan!, L = tall ? TALL : WIDE, tools = { tl, q, root, clock: c, tall };
    const one = (s: string, el?: Element) => (el ? el.querySelector<HTMLElement>(s) : q(s)[0])!;
    const U = tall ? Math.min(root.clientWidth * 0.0205, root.clientHeight * 0.0164) : root.clientWidth / 100;
    const init = (el: gsap.TweenTarget, v: gsap.TweenVars) => gsap.set(el, v);
    const paint = (id: string) => paintOf(p.data, id);
    const cam = one('.k-cam');

    /* ---------- tools ---------- */
    const tile = Object.fromEntries(q('.k-tile').map((el) => [el.dataset.car!, el])) as Record<string, HTMLElement>;
    const now: Record<string, Box> = {};
    /** Drives a card to another place. It leans while it moves and rocks when it stops. */
    const move = (id: string, b: Box, t: number, d = 0.5, rock = true) => {
      const el = tile[id], a = now[id], img = one('img, svg', el), dir = Math.sign(b.x - a.x) || (b.y > a.y ? 1 : -1);
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) < 0.02) return;
      tl.to(el, { x: b.x * U, duration: d, ease: 'power3.inOut' }, t).to(el, { y: b.y * U, duration: d, ease: 'power2.inOut' }, t).to(el, { scale: b.w / CARD, duration: d, ease: 'power2.inOut' }, t);
      if (rock && b.y < L.H) tl.to(img, { rotation: dir * -2.6, duration: d * 0.4, ease: 'power2.out' }, t).to(img, { rotation: 0, duration: Math.min(0.42, 0.78 - d * 0.7), ease: 'back.out(4)' }, t + d * 0.7);
      now[id] = b;
    };
    const put = (id: string, b: Box) => { init(tile[id], { x: b.x * U, y: b.y * U, scale: b.w / CARD, transformOrigin: '0 0' }); now[id] = b; };
    const order = (el: gsap.TweenTarget, zIndex: number, t: number) => tl.set(el, { zIndex }, t);
    /** The distance from the edge of the stage, measured without any movement in it. */
    const spot = (el: HTMLElement, dx = 0.5, dy = 0.5) => {
      let x = el.offsetWidth * dx, y = el.offsetHeight * dy;
      for (let e: HTMLElement | null = el; e && e !== cam; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
      return [x / U, y / U] as const;
    };
    const cur = one('.f-cursor'), ring = one('.f-cursor i');
    init(cur, { autoAlpha: 0, x: L.W * 0.62 * U, y: (L.H + 4) * U });
    const go = ([x, y]: readonly [number, number], t: number, d = 0.5) => { tl.to(cur, { x: x * U, duration: d, ease: 'power2.inOut' }, t).to(cur, { y: y * U, duration: d, ease: 'power3.inOut' }, t).to(cur, { autoAlpha: 1, duration: 0.2 }, t); };
    const tap = (t: number, el?: Element, ripple = 0.5) => {
      tl.to(cur, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 }, t - 0.06).fromTo(ring, { scale: 0, opacity: 0.5 }, { scale: 1.1, opacity: 0, duration: ripple, ease: 'power2.out' }, t);
      if (el) tl.to(el, { scale: 0.94, duration: 0.08, ease: 'power2.out' }, t - 0.04).to(el, { scale: 1, duration: 0.4, ease: 'back.out(3.5)' }, t + 0.05);
    };
    const away = (t: number) => { tl.to(cur, { autoAlpha: 0, duration: 0.22 }, t); };
    // Texts that roll from one to the next, while the box takes the width of the new one.
    const widths = new Map<Element, number[]>();
    q('.t-cars .k-roll').forEach((r) => {
      const items = Array.from(r.children) as HTMLElement[], w = items.map((i) => Math.ceil(i.offsetWidth + 1));
      widths.set(r, w); init(r, { width: w[0] }); init(items.slice(1), { yPercent: 115 });
    });
    const roll = (box: Element, to: number, t: number, k = 1) => {
      const r = box.classList.contains('k-roll') ? box : one('.k-roll', box), w = widths.get(r)!;
      tl.to(r.children[to - 1], { yPercent: -115, duration: 0.22 * k, ease: 'power2.in' }, t).to(r.children[to], { yPercent: 0, duration: 0.36 * k, ease: 'back.out(1.8)' }, t + 0.1 * k).to(r, { width: w[to], duration: 0.34 * k, ease: 'power2.inOut' }, t);
    };
    const number = one('.k-count .k-n'), counter = { n: 0 }, write = () => { number.textContent = int(counter.n); };
    const countTo = (n: number, t: number, d: number) => tl.to(counter, { n, duration: d, ease: 'power2.out', onUpdate: write }, t);
    /** A car that is enjoying itself. */
    const hop = (el: Element | Element[], t: number, high = 0.8, stagger = 0) => tl.to(el, { y: -high * U, duration: 0.13, ease: 'power2.out', stagger }, t).to(el, { y: 0, duration: 0.42, ease: 'bounce.out', stagger }, t + 0.13);
    const state = (by: string) => Array.from(one(`.k-state[data-by=${by}]`).children) as HTMLElement[];
    const bar = { count: one('.k-count'), sort: one('.k-sort'), view: one('.k-view') }, strip = one('.k-strip');
    const say = { filter: c.start('filter'), score: c.start('score'), save: c.start('save'), table: c.start('table') };

    /* ---------- how everything starts ---------- */
    init(cam, { transformOrigin: '50% 45%' });
    init(bar.count, { y: L.bar.top * U }); init(bar.sort, { y: L.bar.sort * U }); init(bar.view, { y: L.bar.top * U, autoAlpha: 1 });
    init([...q('.k-state > *'), one('.k-chip'), one('.k-who'), one('.k-meter'), one('.k-scale'), one('.k-verdict'), one('.k-world'), ...q('.k-fly'), one('.k-sheet'), ...q('.k-t-row')], { autoAlpha: 0 });
    init(one('.k-panel'), { yPercent: -106 }); init(one('.k-tray'), { y: 14 * U }); init(q('.k-full, .k-x'), { scale: 0 }); init(strip, { y: L.edge[0] * U });
    init(q('.k-wp'), { scale: 0 });
    // The timeline is built again when the window changes size, so nothing may start from where it was left.
    init(q('.k-tilt'), { rotation: 0 }); init(q('.k-tile .k-fit'), { y: 0, scale: 1 }); init(q('.k-tile img, .k-tile .k-fit svg'), { rotation: 0 });

    /* ---------- 1. every car, with the best match first ---------- */
    // They are mixed up at first. Steps of 11 visit every place once, unless their number can be divided by 11.
    const n = p.wall.length, start = pack(n, L.wall), sorted = podium(n, L.wall, L.cols), step = n % 11 ? 11 : 7;
    // It opens close to a few of them, and then the camera steps back until every car is in the picture.
    const across = tall ? 4 : 7, a0 = start(0), below = start(across).y - a0.y, wide = start(across - 1).x + a0.w - a0.x, seen = c.word('list', 'car') + 0.2;
    // The point that stays where it is: the middle of the wall, and the height that puts whole rows right under the bar.
    const mid = { x: a0.x + wide / 2, y: (L.wall.y - (L.wall.y + (tall ? 2 : 1) * below) * L.zoom) / (1 - L.zoom) };
    counter.n = tall ? 8 : 6; write();
    // Until then some cars lie under the bar and stick out above the stage. They are cut a little below its edge, or they shine through there.
    const set = one('.k-set');
    init(set, { clipPath: `inset(${0.6 * U}px ${-70 * U}px ${-20 * U}px)` }); tl.set(set, { clipPath: 'none' }, seen);
    p.wall.forEach((id, k) => {
      const i = (k * step + 5) % n, b = start(i), near = (v: number, m: number) => (m + (v - m) * L.zoom) * U;
      put(id, b);
      tl.fromTo(tile[id], { x: near(b.x, mid.x), y: near(b.y, mid.y), scale: (b.w * L.zoom) / CARD }, { x: b.x * U, y: b.y * U, scale: b.w / CARD, duration: seen, ease: 'power2.inOut' }, 0);
      // when the camera stops, a small wave runs out from the middle
      const far = Math.hypot(b.x + b.w / 2 - mid.x, (b.y - mid.y) * 1.4) / L.wall.w;
      hop(one('.k-fit', tile[id]), seen - 0.2 + far * 0.55, 3.2);
    });
    tl.to(counter, { n: p.counts[0], duration: seen - 0.12, ease: 'power2.inOut', onUpdate: write }, 0.12);
    tl.fromTo(cam, { scale: 1 }, { scale: 1.022, duration: say.filter - 0.6, ease: 'sine.inOut' }, 0);
    const best = c.word('list', 'best'), firstAt = c.word('list', 'first');
    // The list is already sorted by best score, so its button only says so.
    tl.to(bar.sort, { scale: 1.09, duration: 0.18, ease: 'power2.out' }, best - 0.3).to(bar.sort, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, best - 0.1);
    p.wall.forEach((id, i) => {
      const t = best - 0.12 + Math.min(i, 18) * 0.014;
      if (!i) order(tile[id], 3, best - 0.13);
      move(id, sorted(i), t, i ? 0.6 : 0.72);
      const pot = one('.k-wp', tile[id]);
      if (pot && i) tl.to(pot, { scale: 1, duration: 0.4, ease: 'back.out(2.2)' }, t + 0.52);
    });
    const lead = p.wall[0], leadBox = sorted(0), chip = one('.k-chip');
    init(chip, { x: (leadBox.x + (tall ? 0.8 : 1.6)) * U, y: (leadBox.y + G * leadBox.w - (tall ? 3.8 : 5.2)) * U, transformOrigin: '10% 100%' });
    tl.fromTo(chip, { autoAlpha: 0, scale: 0.5, rotation: -7 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2)' }, firstAt - 0.1);
    tl.fromTo(one('.pot', chip), { '--v': 0 }, { '--v': points(p, lead), duration: 0.6, ease: 'power2.out' }, firstAt - 0.05);
    hop(one('.k-fit', tile[lead]), firstAt + 0.02, 0.5 * (CARD / leadBox.w));

    /* ---------- 2. the filters: what does not fit drops out ---------- */
    const f = say.filter - 0.55;
    tl.to(chip, { autoAlpha: 0, scale: 0.7, y: '+=20', duration: 0.22, ease: 'power2.in' }, f - 0.05).to(q('.k-wp'), { scale: 0, duration: 0.2, ease: 'power2.in' }, f - 0.05);
    tl.to(cam, { scale: 1, duration: 0.6, ease: 'power2.inOut' }, f);
    tl.to(one('.k-panel'), { yPercent: 0, duration: 0.68, ease: 'back.out(1.15)' }, f);
    tl.to([bar.count, bar.view], { y: L.bar.mid * U, duration: 0.68, ease: 'back.out(1.15)' }, f).to(bar.sort, { y: L.bar.sortMid * U, duration: 0.68, ease: 'back.out(1.15)' }, f).to(strip, { y: L.edge[1] * U, duration: 0.68, ease: 'back.out(1.15)' }, f);
    if (tall) tl.to(bar.view, { autoAlpha: 0, duration: 0.2 }, f);
    let here = p.wall;
    const settle = (ids: string[], t: number, d: number, rock = true) => { const place = pack(ids.length, L.pack); ids.forEach((id, i) => move(id, place(i), t + i * 0.004, d, rock)); };
    settle(here, f, 0.6);
    tl.from(q('.k-panel .k-line > *'), { autoAlpha: 0, y: 1.6 * U, duration: 0.4, ease: 'back.out(1.6)', stagger: 0.03 }, f + 0.18);
    const slots = ['price', 'seats', 'shape', 'fuel'].map((k) => one(`.k-s-${k}`)), taps = slots.map((_, i) => c.word('filter', ['price', 'seats', 'shape', 'fuel'][i]));
    slots.forEach((slot, i) => {
      const t = taps[i] + 0.02;
      go(spot(slot, 0.8, 0.66), t - (i ? 0.42 : 0.5), i ? 0.36 : 0.46);
      tap(t, slot);
      // the colour spreads from where the button is pressed
      tl.fromTo(one('.k-on', slot), { clipPath: 'circle(0% at 80% 66%)' }, { clipPath: 'circle(115% at 80% 66%)', duration: 0.3, ease: 'power2.out' }, t).set(slot, { color: 'var(--on-accent)' }, t + 0.07);
      roll(slot, 1, t + 0.03);
      // the next button is measured with this one already changed, because it may have moved
      init(one('.k-roll', slot), { width: widths.get(one('.k-roll', slot))![1] });
      if (!i) roll(bar.count, 1, t + 0.1);
      countTo(p.counts[i + 1], t + 0.08, 0.42);
      const out = here.filter((id) => !p.left[i + 1].has(id));
      here = here.filter((id) => p.left[i + 1].has(id));
      out.forEach((id, k) => {
        const el = tile[id], b = now[id], s = t + 0.07 + k * 0.035, side = b.x + b.w / 2 > L.W / 2 ? 1 : -1;
        order(el, 2, s);
        tl.to(el, { y: (b.y - 1.6) * U, duration: 0.14, ease: 'power2.out' }, s).to(el, { y: (L.H + 9) * U, duration: 0.5, ease: 'power2.in' }, s + 0.14).to(el, { x: (b.x + side * 4) * U, duration: 0.64, ease: 'none' }, s);
        tl.to(one('.k-tilt', el), { rotation: side * 34, duration: 0.64, ease: 'power1.in' }, s);
      });
      settle(here, t + 0.24, i > 1 ? 0.32 : 0.42, i < 3);
    });
    // back to the first text: from here on only the timeline changes the widths
    slots.forEach((slot) => init(one('.k-roll', slot), { width: widths.get(one('.k-roll', slot))![0] }));

    /* ---------- 3. the order: the first place goes to another car each time ---------- */
    const s0 = c.word('filter', 'Then') - 0.26;
    tl.to(one('.k-panel'), { yPercent: -106, duration: 0.55, ease: 'power3.inOut' }, s0);
    tl.to([bar.count, bar.view], { y: (tall ? -9 : L.bar.top) * U, duration: 0.55, ease: 'power3.inOut' }, s0).to(bar.sort, { y: (tall ? 2.6 : L.bar.sort) * U, duration: 0.55, ease: 'power3.inOut' }, s0).to(strip, { y: L.edge[2] * U, duration: 0.55, ease: 'power3.inOut' }, s0);
    const seat = (i: number): Box => (i < 4 ? L.list[i] : { x: L.list[1].x * (tall ? 1 : 0.1) + ((i - 4) % 3) * (tall ? 15.4 : 31), y: L.H + 7 + Math.floor((i - 4) / 3) * 13, w: L.list[1].w });
    const line = (k: number, t: number, d: number) => {
      const ids = p.orders[k], before = ids.map((id) => now[id]);
      order(ids.slice(4).map((id) => tile[id]), 1, t); order(ids.slice(1, 4).map((id) => tile[id]), 2, t); order(tile[ids[0]], 3, t);
      ids.forEach((id, i) => {
        if (i < 4) move(id, seat(i), t + i * 0.03, d);
        else if (before[i].y >= L.H) { tl.set(tile[id], { x: seat(i).x * U, y: seat(i).y * U, scale: seat(i).w / CARD }, t); now[id] = seat(i); }
        else if (!k) move(id, seat(i), t, d);
        else {
          // A car that loses its place holds it until the new one is nearly there, and then slides out from under it, so no place is ever empty.
          // The large one goes out to the left. The small ones go right, or down on a phone.
          const b = before[i], first = b.w > L.list[1].w + 1, out = first ? { x: -(b.w + 4) * U } : tall ? { y: (L.H + 5) * U } : { x: (L.W + 4) * U };
          const o = t + (first ? 0.13 : 0.02), e = first ? 0.36 : 0.32;
          tl.to(tile[id], { ...out, duration: e, ease: 'power2.in' }, o).to(one('.k-tilt', tile[id]), { rotation: first ? -7 : 6, duration: e, ease: 'power1.in' }, o);
          tl.set(tile[id], { x: seat(i).x * U, y: seat(i).y * U, scale: seat(i).w / CARD }, t + 0.5).set(one('.k-tilt', tile[id]), { rotation: 0 }, t + 0.5); now[id] = seat(i);
        }
      });
      const info = state(ORDERS[k]);
      tl.fromTo(info, { autoAlpha: 0, x: 1.6 * U }, { autoAlpha: 1, x: 0, duration: 0.32, ease: 'back.out(1.7)', stagger: 0.045 }, t + d - 0.14);
      tint(tools, paint(ids[0]), t + 0.1, 0.5);
    };
    const leave = (k: number, t: number) => tl.to(state(ORDERS[k]), { autoAlpha: 0, x: -1.2 * U, duration: 0.14, ease: 'power1.in' }, t);
    line(0, s0 + 0.02, 0.58);
    const sort = bar.sort, chosen = [c.word('filter', 'newest'), c.word('filter', 'cheapest'), c.word('filter', 'longest')];
    const sortAt = spot(sort, 0, 0), sortY = (tall ? 2.6 : L.bar.sort) + sort.offsetHeight / U * 0.62;
    // The button grows to the left on a wide screen and to the right on a phone, so the pointer aims for the side that stays.
    const aim = [tall ? sortAt[0] + 7 : sortAt[0] + sort.offsetWidth / U - 4, sortY] as const;
    go(aim, s0 + 0.02, 0.62);
    tl.to(sort, { boxShadow: `0 0 0 ${0.35 * U}px var(--accent)`, duration: 0.2 }, c.word('filter', 'sort') + 0.02);
    chosen.forEach((t, i) => {
      tap(t - 0.03, sort); roll(sort, i + 1, t);
      leave(i, t - 0.03); line(i + 1, t - 0.02, 0.46);
    });
    const sortedAt = chosen[2] + 0.66, hero = p.hero, inner = one('.k-fit', tile[hero]);
    tl.to(sort, { boxShadow: `0 0 0 ${0 * U}px var(--accent)`, duration: 0.3 }, sortedAt + 0.1);
    away(sortedAt);
    hop(inner, sortedAt - 0.04, 0.6 * (CARD / L.list[0].w));
    tl.fromTo(cam, { scale: 1 }, { scale: 1.02, duration: c.word('score', 'car') - sortedAt, ease: 'sine.inOut', immediateRender: false }, sortedAt);

    /* ---------- 4. the score: the first card opens up until its colour fills the stage ---------- */
    const info = state('range'), pots = info.map((el) => el.querySelector('.pot')).filter((x): x is HTMLElement => !!x);
    const said = c.word('score', 'number');
    tl.to(pots, { scale: 1.28, duration: 0.16, ease: 'power2.out', stagger: 0.17 }, said).to(pots, { scale: 1, duration: 0.45, ease: 'back.out(3)', stagger: 0.17 }, said + 0.17);
    const z = c.word('score', 'car') + 0.02, home = L.list[0], world = one('.k-world'), meter = one('.k-meter'), pot = one('.k-meter .pot'), total = points(p, hero);
    const rect = (b: Box) => ({ left: b.x * U, top: b.y * U, width: b.w * U, height: b.w * G * U, borderRadius: b.w * 0.1 * U });
    const whole = { left: -60 * U, top: -6 * U, width: (L.W + 120) * U, height: (L.H + 12) * U, borderRadius: 0 };
    init(world, { ...rect(home), zIndex: 4 });
    tl.set(world, { autoAlpha: 1 }, z).set(one('.ground', tile[hero]), { autoAlpha: 0 }, z).set(tile[hero], { zIndex: 5 }, z).set(info[0].querySelector('.pot'), { autoAlpha: 0 }, z);
    tl.to(world, { ...whole, duration: 0.62, ease: 'power3.inOut' }, z);
    tl.to(info, { autoAlpha: 0, duration: 0.18 }, z + 0.02);
    p.orders[3].slice(1, 4).forEach((id, i) => move(id, { x: now[id].x + (tall ? 0 : 60), y: now[id].y + (tall ? 26 : 0), w: now[id].w }, z + i * 0.03, 0.5, false));
    tl.to([bar.count, bar.view, bar.sort], { y: -12 * U, duration: 0.45, ease: 'power2.in' }, z).to(strip, { y: -6 * U, duration: 0.45, ease: 'power2.in' }, z);
    tl.to(cam, { scale: 1, duration: 0.5, ease: 'power2.inOut' }, z);
    move(hero, L.car, z, 0.64);
    const small = L.bigPot / L.pot.w, from = { x: (L.big.x + L.big.w - L.bigPot - L.pot.x) * U, y: (L.big.y - L.pot.y) * U, scale: small };
    init(meter, { ...from, transformOrigin: '0 0' });
    tl.set(meter, { autoAlpha: 1 }, z).to(meter, { x: 0, duration: 0.6, ease: 'power3.inOut' }, z).to(meter, { y: 0, duration: 0.6, ease: 'back.out(1.1)' }, z).to(meter, { scale: 1, duration: 0.6, ease: 'power3.inOut' }, z);
    // On its way the pot tips over and empties, then it is filled up to its score like a measuring jug.
    const liquid = { n: total }, pour = () => { const v = Math.max(0, liquid.n); pot.style.setProperty('--v', String(v)); pot.textContent = String(Math.min(total, Math.round(v))); };
    pour();
    const fill = c.word('score', 'score') - 0.06, hundred = c.word('score', 'hundred');
    // What is in it stays level while the pot leans, and sways a little once it is full.
    init(pot, { '--tip': '0deg' });
    tl.to(pot, { rotation: 24, '--tip': '24deg', duration: 0.42, ease: 'power2.inOut' }, z + 0.04).to(pot, { rotation: 0, '--tip': '0deg', duration: 0.5, ease: 'back.out(2.4)' }, z + 0.52);
    [8, -6, 4, -2, 0].forEach((deg, i) => tl.to(pot, { '--tip': `${deg}deg`, duration: 0.17, ease: 'sine.inOut' }, fill + 0.22 + i * 0.17));
    tl.to(liquid, { n: 0, duration: fill - z - 0.22, ease: 'power2.inOut', onUpdate: pour }, z + 0.16).to(liquid, { n: total, duration: 0.86, ease: 'back.out(1.5)', onUpdate: pour }, fill);
    const scale = one('.k-scale'), level = one('.k-scale .k-level');
    tl.to(scale, { autoAlpha: 1, duration: 0.2 }, fill - 0.15).from(q('.k-scale > i'), { scaleX: 0, duration: 0.3, ease: 'back.out(2)', stagger: { each: 0.06, from: 'end' } }, fill - 0.1).from(one('.k-scale .k-none'), { autoAlpha: 0, duration: 0.2 }, fill);
    init(level, { bottom: '0%' }); init([...q('.k-scale > i'), one('.k-scale .k-hundred')], { transformOrigin: '0 50%' });
    tl.to(level, { bottom: `${total}%`, duration: 0.86, ease: 'back.out(1.5)' }, fill);
    tl.fromTo(one('.k-scale .k-hundred'), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'back.out(2.6)' }, hundred - 0.06);
    tl.fromTo(one('.k-who'), { autoAlpha: 0, y: 2 * U }, { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE }, z + 0.4);
    tl.fromTo(one('.k-verdict'), { autoAlpha: 0, y: 1.6 * U }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'back.out(2)' }, fill + 0.45);
    tl.to(inner, { scale: 1.035, transformOrigin: '50% 100%', duration: 1.2, ease: 'sine.inOut' }, z + 0.6);

    /* ---------- 5. save one, compare four ---------- */
    // The cards sit low at first. The tray pushes them up when it needs the room, and they sink back when it is gone.
    const low = (b: Box, by = L.low): Box => ({ ...b, y: b.y + by });
    const back = say.save - 0.62, four = p.orders[3].slice(0, MAX_COMPARE);
    tl.to([one('.k-who'), one('.k-verdict'), scale], { autoAlpha: 0, duration: 0.16 }, back - 0.04).to(inner, { scale: 1, duration: 0.4, ease: 'power2.inOut' }, back);
    tl.to(world, { ...rect(low(L.save[0])), duration: 0.56, ease: 'power3.inOut' }, back).set(world, { autoAlpha: 0 }, back + 0.56).set(one('.ground', tile[hero]), { autoAlpha: 1 }, back + 0.56);
    move(hero, low(L.save[0]), back, 0.56);
    four.slice(1).forEach((id, i) => {
      const b = low(L.save[i + 1]), a = { x: b.x + (tall ? 0 : 50), y: b.y + (tall ? 24 : 0), w: b.w };
      tl.set(tile[id], { x: a.x * U, y: a.y * U, scale: a.w / CARD }, back); now[id] = a;
      move(id, b, back + 0.1 + i * 0.05, 0.5);
    });
    const sp = L.savePot / L.pot.w, spot0 = { x: (L.save[0].x + 0.3 + L.save[0].w - 0.6 - L.savePot - L.pot.x) * U, y: (L.saveText + L.low - L.pot.y) * U };
    tl.to(meter, { ...spot0, scale: sp, duration: 0.56, ease: 'power3.inOut' }, back);
    const cards = state('save'), mine = cards[0];
    init(one('.pot', mine), { autoAlpha: 0 });
    tl.set(meter, { autoAlpha: 0 }, back + 0.62).set(one('.pot', mine), { autoAlpha: 1 }, back + 0.62);
    if (!tall) tl.to([bar.count, bar.view, bar.sort], { y: L.bar.top * U, duration: 0.5, ease: 'back.out(1.2)' }, back + 0.14).to(strip, { y: L.edge[2] * U, duration: 0.5, ease: 'back.out(1.2)' }, back + 0.14);
    tl.fromTo(cards, { autoAlpha: 0, y: (L.low + 1.5) * U }, { autoAlpha: 1, y: L.low * U, duration: 0.34, ease: 'back.out(1.6)', stagger: 0.05 }, back + 0.38);
    tl.fromTo(cam, { scale: 1 }, { scale: 1.015, duration: 3.2, ease: 'sine.inOut', immediateRender: false }, say.save);

    const heartAt = c.word('save', 'heart') + 0.02, heart = one('.k-save .k-ic', mine), full = one('.k-save .k-full', mine);
    const lowered = ([x, y]: readonly [number, number]) => [x, y + L.low] as const;
    tl.set(cur, { x: L.W * 0.5 * U, y: (L.H + 4) * U }, back);
    go(lowered(spot(one('.k-save .k-ic', mine), 0.6, 0.62)), say.save - 0.12, heartAt - say.save + 0.08);
    tap(heartAt, one('.k-act.k-save', mine));
    tl.to(full, { scale: 1, duration: 0.42, ease: 'back.out(3.6)' }, heartAt + 0.03).to(one('.k-act.k-save .k-roll', mine), { fontWeight: 650, duration: 0.01 }, heartAt);
    roll(one('.k-act.k-save', mine), 1, heartAt + 0.05);
    const saveWord = c.word('save', 'save');
    tl.to(heart, { scale: 1.36, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 3 }, saveWord);
    hop(inner, saveWord + 0.02, 0.7 * (CARD / L.save[0].w));

    const plusAt = c.word('save', 'plus') + 0.02, tray = one('.k-tray'), cargo = one('.k-cargo'), flies = q('.k-fly');
    // With k cars in it the tray is this wide, and it always stands in the middle.
    const says = tall ? null : widths.get(one('.k-tray p .k-roll'))!, goes = widths.get(one('.k-go .k-roll'))!, goPad = one('.k-go').offsetWidth - goes[0];
    const wideFor = (k: number) => L.tray.pad * 2 + k * L.place.step - (L.place.step - L.place.w) + L.tray.gap * (says ? 2 : 1) + ((says ? says[k - 1] : 0) + goes[k > 1 ? 1 : 0] + goPad) / U;
    const leftFor = (k: number) => (L.W - wideFor(k)) / 2;
    init(tray, { left: 0, x: leftFor(1) * U, width: wideFor(1) * U }); init(cargo, { x: (leftFor(1) + L.tray.pad) * U });
    if (says) init(one('.k-tray p'), { x: (L.tray.pad + L.place.w + L.tray.gap) * U });
    const compare = (i: number, t: number) => {
      const card = cards[i], el = flies[i], act = one('.k-act.k-comp', card), b = i ? L.save[i] : low(L.save[i]), big = (b.w * 0.6) / L.place.w, high = el.offsetHeight / U * big;
      tap(t, act, i === 1 || i === 2 ? 0.18 : 0.5);
      tl.to(one('.k-comp .k-ic > :first-child', card), { scale: 0, rotation: 90, duration: 0.18, ease: 'power2.in' }, t + 0.02).to(one('.k-comp .k-full', card), { scale: 1, duration: 0.36, ease: 'back.out(3)' }, t + 0.12);
      if (!i || tall) roll(act, 1, t + 0.05, i ? 0.6 : 1);
      const d = i ? 0.38 : 0.5, from = leftFor(Math.max(1, i)) + L.tray.pad + i * L.place.step;
      init(el, { x: (b.x + b.w * 0.2 - from) * U, y: (b.y + (G * b.w - high) * 0.6 - L.place.y) * U, scale: big, transformOrigin: '0 0' });
      tl.to(el, { autoAlpha: 1, duration: 0.07 }, t + 0.05).to(el, { x: 0, duration: d, ease: 'power1.inOut' }, t + 0.05).to(el, { y: 0, duration: d, ease: 'back.in(1.5)' }, t + 0.05).to(el, { scale: 1, duration: d, ease: 'power2.inOut' }, t + 0.05);
      const land = t + 0.05 + d;
      tl.to(el, { scaleY: 0.9, scaleX: 1.04, transformOrigin: '50% 100%', duration: 0.07 }, land).to(el, { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'back.out(3)' }, land + 0.07);
      tl.to(one('.k-x', el), { scale: 1, duration: 0.3, ease: 'back.out(2.6)' }, land + 0.03);
      if (i) {
        // the tray makes room while the car is in the air
        const grow = { duration: 0.19, ease: 'power2.inOut' }, s = land - 0.2;
        tl.to(tray, { x: leftFor(i + 1) * U, width: wideFor(i + 1) * U, ...grow }, s).to(cargo, { x: (leftFor(i + 1) + L.tray.pad) * U, ...grow }, s);
        if (says) { tl.to(one('.k-tray p'), { x: (L.tray.pad + i * L.place.step + L.place.w + L.tray.gap) * U, ...grow }, s); roll(one('.k-tray p'), i, s, 0.45); }
        if (i === 1) roll(one('.k-tray .k-go'), 1, s, 0.5);
      }
      return land;
    };
    const plus = one('.k-comp .k-ic', mine);
    // "Compare" stands after a word that has grown by now, so it is measured with that word in place
    const word = one('.k-act.k-save .k-roll', mine), ww = widths.get(word)!;
    init(word, { width: ww[1] });
    const plusSpot = lowered(spot(plus, 0.6, 0.62));
    init(word, { width: ww[0] });
    go([plusSpot[0], plusSpot[1] + 1.4], heartAt + 0.62, 0.5); go(plusSpot, plusAt - 0.34, 0.3);
    tl.to(tray, { y: 0, duration: 0.46, ease: 'back.out(1.4)' }, plusAt + 0.14);
    four.forEach((id, i) => move(id, L.save[i], plusAt + 0.03 + i * 0.015, 0.36, false));
    tl.to(cards, { y: 0, duration: 0.36, ease: 'power2.inOut' }, plusAt + 0.03);
    go([plusSpot[0], plusSpot[1] - L.low], plusAt + 0.06, 0.34);
    compare(0, plusAt);
    const quick = c.word('save', 'compare');
    let landed = 0;
    [1, 2, 3].forEach((i) => { const t = quick - 0.1 + (i - 1) * 0.19; go(spot(one('.k-comp .k-ic', cards[i]), 0.6, 0.62), t - 0.19 - (i === 1 ? 0.12 : 0), i === 1 ? 0.3 : 0.18); landed = compare(i, t); });
    tl.to(one('.k-tray .k-go'), { scale: 1.1, duration: 0.12, ease: 'power2.out' }, landed + 0.02).to(one('.k-tray .k-go'), { scale: 1, duration: 0.4, ease: 'back.out(3)' }, landed + 0.14);

    /* ---------- 6. the same cars as a table ---------- */
    const down = say.table - 0.42, numbers = c.word('table', 'numbers'), flip = c.word('table', 'Switch') - 0.04, five = p.orders[3].slice(0, 5);
    tl.to([tray, ...flies], { y: 14 * U, duration: 0.42, ease: 'back.in(1.3)' }, down);
    // the cards use the room the tray leaves, and on a phone that makes place for the button that comes next
    four.forEach((id, i) => { move(id, low(L.save[i], L.after), down + 0.16, 0.5, false); });
    tl.to(cards, { y: L.after * U, duration: 0.5, ease: 'power2.inOut' }, down + 0.16);
    if (tall) tl.set(bar.view, { autoAlpha: 1 }, down).to([bar.count, bar.view], { y: L.bar.top * U, duration: 0.5, ease: 'back.out(1.2)' }, down + 0.2);
    const figures = cards.flatMap((el) => Array.from(el.querySelectorAll<HTMLElement>('.k-price, .pot')));
    tl.to(figures, { scale: 1.2, transformOrigin: '0% 60%', duration: 0.16, ease: 'power2.out', stagger: 0.075 }, numbers - 0.12).to(figures, { scale: 1, duration: 0.4, ease: 'back.out(3)', stagger: 0.075 }, numbers + 0.05);
    const names = q('.k-view span'), thumb = one('.k-thumb'), over = (el: HTMLElement) => ({ x: el.offsetLeft, width: el.offsetWidth });
    init(thumb, over(names[0])); init(names[0], { color: 'var(--on-accent)' }); init(names[1], { color: 'var(--ink)' });
    const button = spot(names[1], 0.6, 0.66);
    go([L.W * 0.66, L.H * 0.9], down + 0.02, 0.6);
    go([button[0], button[1] + L.bar.top], flip - 0.62, 0.54);
    tap(flip, names[1]);
    tl.to(thumb, { ...over(names[1]), duration: 0.34, ease: 'back.out(1.5)' }, flip + 0.03).set(names[0], { color: 'var(--ink)' }, flip + 0.09).set(names[1], { color: 'var(--on-accent)' }, flip + 0.13);
    tl.to(cards, { autoAlpha: 0, duration: 0.14 }, flip + 0.06);
    tl.to(cam, { scale: 1, duration: 0.5, ease: 'power2.inOut' }, flip + 0.04);
    five.forEach((id, i) => { order(tile[id], 6 - i, flip + 0.05); move(id, { x: L.mini.x, y: L.row.y + i * L.row.h + (L.row.h - G * L.mini.w) / 2 + 0.07 * L.mini.w, w: L.mini.w }, flip + 0.05 + i * 0.03, 0.46); });
    // what a movement only sets at its start is lost when the film is dragged back and forth, so this is a step of its own
    tl.set(one('.k-sheet'), { autoAlpha: 1 }, flip + 0.02).fromTo(one('.k-sheet'), { y: L.H * U }, { y: 0, duration: 0.48, ease: 'back.out(0.7)', immediateRender: false }, flip + 0.02);
    q('.k-t-row').forEach((row, i) => {
      const t = flip + (i ? 0.32 : 0.24) + i * 0.03;
      tl.set(row, { autoAlpha: 1 }, t);
      Array.from(row.children).forEach((cell, j) => tl.fromTo(cell, { autoAlpha: 0, y: 1.8 * U }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'back.out(2)' }, t + j * 0.035));
    });
    tl.fromTo(q('.k-t-car mark'), { backgroundSize: '0% 100%' }, { backgroundSize: '100% 100%', duration: 0.24, ease: 'power2.out', stagger: 0.06 }, flip + 0.8);
    go([L.W * 0.97, L.H * 0.9], flip + 0.3, 0.6); away(flip + 0.55);
  },
};
export default scene;
