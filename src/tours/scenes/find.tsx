import { ArrowRight, Check, Pencil } from 'lucide-react';
import gsap from 'gsap';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { ICON } from '@/features/find/questions';
import { lifts, whyThese } from '@/features/find/reasons';
import { STEPS, STOPS } from '@/features/find/steps';
import { CRITERIA, DEFAULT_ANSWERS, evaluate, weightsFor } from '@/lib/engine';
import { aed, aedShort, int, plural } from '@/lib/format';
import type { Answers, Criterion, Scored, Weights } from '@/lib/types';
import type { Loaded } from '@/stores';
import { Card, Cast, Cursor, EASE, Film, FPot, paintOf, Scene } from '../kit';
import type { PlayTools, TourScene } from '../types';
import './find.css';

/*
 * The film answers the real questions with the site's own engine, so the cars, their order, their scores
 * and the reasons are exactly what the page shows somebody who gives these answers.
 */
const HIGH = DEFAULT_ANSWERS.budget, KM = 20000;
const SEATS: { label: string; seats: number[] }[] = [{ label: 'Up to 4', seats: [2, 4] }, { label: '5', seats: [5] }, { label: '6', seats: [6] }, { label: '7', seats: [7] }, { label: '8+', seats: [8, 9] }];
const AXIS = [50000, 100000, 150000, 200000, 300000, 500000, 1000000];
const PLACE = ['Best match', 'Second', 'Third'], LEAD = ['It won because', 'It came second because', 'It came third because'];
/**
 * The answers we like best come first in each list. The others are there for the day new facts, prices or pictures spoil that story:
 * every tick has to put another car in front, and the cars on the stands need a photo.
 */
const LOWS = [240000, 260000, 220000], MANY = [2, 3, 1], TICK1: Criterion[] = ['safety', 'range', 'space'], TICK2: Criterion[] = ['warranty', 'resale', 'brand', 'offroad', 'price', 'reliability', 'software'];
const main = (r: Scored) => r.car.base ?? r.car;
/** Where the nose of the car points in its picture: 1 is right, -1 is left. That is the way it drives. */
const nose = (data: Loaded, id: string) => (data.pics[id]?.hero?.facing === 'right' ? 1 : -1);

/** A place in the car park. "who" is a car that stays when the seats are chosen: 0 is the one in front. "like" is who we would like to see there. */
interface Place { who?: number; like?: string; cx: number; w: number; base: number; z: number }
interface Bay extends Place { id: string }
const back = (likes: (string | number)[], cx: (i: number) => number, w: number, base: number): Place[] => likes.map((x, i) => ({ ...(typeof x === 'number' ? { who: x } : { like: x }), cx: cx(i), w, base, z: 1 }));
const PARK: Record<'wide' | 'tall', Place[]> = {
  wide: [
    ...back(['hongqi-h6', 'jac-t8', 3, 'aito-5', 'lynk-03-plus', 'smart-3', 'rox-adamas'], (i) => [20.6, 37, 47.6, 59, 70.2, 81.4, 92.2][i], 10.6, 42.2),
    { like: 'zeekr-001', cx: 40.8, w: 13.2, base: 46, z: 4 }, { who: 1, cx: 62, w: 14, base: 46, z: 5 }, { like: 'jetour-dashing', cx: 81.5, w: 13.4, base: 46.4, z: 4 },
    { who: 0, cx: 29, w: 20.5, base: 51.6, z: 9 }, { who: 2, cx: 51.6, w: 17.6, base: 51.2, z: 8 }, { like: 'mg-cyberster', cx: 71.4, w: 17, base: 51.6, z: 9 }, { like: 'byd-atto8', cx: 90, w: 15, base: 51.2, z: 8 },
  ],
  tall: [
    ...back(['hongqi-h6', 'jac-t8', 'aito-5', 'lynk-03-plus', 'rox-adamas'], (i) => 6 + i * 9.4, 8.4, 48.1),
    { like: 'zeekr-001', cx: 19.4, w: 10.6, base: 52.6, z: 4 }, { who: 1, cx: 31, w: 11, base: 52.4, z: 5 }, { like: 'mg-cyberster', cx: 42.6, w: 11, base: 52.6, z: 4 },
    { who: 0, cx: 21, w: 15.4, base: 57.8, z: 9 }, { who: 2, cx: 38, w: 14, base: 57.6, z: 8 },
  ],
};
/** These already drive through the film of the home page. */
const SEEN = ['byd-seal', 'jetour-t2', 'jetour-t2-idm', 'byd-ti7', 'denza-b5', 'zeekr-7x'];

interface Round { q: Answers; w: Weights; fits: Scored[]; n: number; ids: string[]; pts: Record<string, number>; price: Record<string, number | null> }
interface Plan { low: number; many: number; tick1: Criterion; tick2: Criterion; seats: Round; once: Round; both: Round; again: Round }
interface Story extends Plan { data: Loaded; park: { wide: Bay[]; tall: Bay[] }; first: Round; money: Round; cast: string[]; seatCounts: number[]; bars: number[]; why: string[][] }
let story: Story | null = null;

function tell(data: Loaded): Story {
  if (story?.data === data) return story;
  const ask = (patch: Partial<Answers>): Round => {
    const q = { ...DEFAULT_ANSWERS, ...patch }, w = weightsFor(q), fits = evaluate(data.cars, q, w).fits;
    return { q, w, fits, n: fits.length, ids: fits.map((r) => main(r).id), pts: Object.fromEntries(fits.map((r) => [main(r).id, Math.round(r.total)])), price: Object.fromEntries(fits.map((r) => [main(r).id, r.car.priceFrom])) };
  };
  const plan = choose(data, ask), first = ask({}), money = ask({ budget: plan.low });
  const prices = data.cars.filter((c) => c.status === 'sale').map((c) => c.priceFrom).filter((p): p is number => p != null);
  // One reason at a time, in the words of the result page. A reason used for a better car is not used again.
  const { q, w, fits } = plan.both, used = new Set<Criterion>(), tells: Criterion[] = [plan.tick2, plan.tick1, 'price', 'resale'], rank = (k: Criterion) => (tells.includes(k) ? tells.indexOf(k) : tells.length);
  const why = fits.slice(0, 3).map((r, i) => {
    const said = lifts(r, fits, w).map((k) => {
      const only = Object.fromEntries(CRITERIA.map((c) => [c.k, c.k === k ? w[k] : 0])) as Weights, t = whyThese([r], fits, q, only)[0];
      return { k, t: t.includes('no big weak spot') ? '' : t.replace(`${LEAD[0]} `, '').replace(/\.$/, '') };
    }).filter((x) => x.t);
    const fresh = said.filter((x) => !used.has(x.k)), three = (fresh.length ? fresh : said).slice(0, 3);
    three.forEach((x) => used.add(x.k));
    // the stand has room for three or four lines, so a long reason stands alone and gives way to a shorter one
    const best = three.map((x) => ({ ...x, long: x.t.length > (i ? 56 : 80) ? 9 : 0 })).sort((a, b) => a.long + rank(a.k) - b.long - rank(b.k)).map((x) => x.t);
    return best.slice(0, i || (best[0]?.length ?? 0) + (best[1]?.length ?? 0) > 92 ? 1 : 2);
  });
  const seats = plan.seats.ids;
  story = {
    data, ...plan, first, money, why, park: { wide: parked(data, PARK.wide, first, seats, plan.low, 3), tall: parked(data, PARK.tall, first, seats, plan.low, 2) },
    cast: [...new Set([plan.seats, plan.once, plan.both, plan.again].flatMap((r) => r.ids.slice(0, 4)))],
    seatCounts: SEATS.map((x) => ask({ budget: plan.low, seats: x.seats }).n),
    bars: STOPS.map((v, i) => prices.filter((p) => p <= v && (i === 0 || p > STOPS[i - 1])).length),
  };
  return story;
}
/** The first set of answers that tells the whole story, or the one that comes closest. */
function choose(data: Loaded, ask: (patch: Partial<Answers>) => Round): Plan {
  let best: Plan | null = null, least = Infinity;
  for (const many of MANY) for (const low of LOWS) {
    const pre = { budget: low, seats: SEATS[many].seats }, seats = ask(pre);
    if (seats.n < 4) continue;
    for (const tick1 of TICK1) {
      const once = ask({ ...pre, prio: [tick1] }), still = once.ids[0] === seats.ids[0] ? 20 : 0;
      for (const tick2 of TICK2) {
        const prio = [tick1, tick2], both = ask({ ...pre, prio }), again = ask({ ...pre, prio, budget: HIGH });
        const bare = (ids: string[], cost: number) => ids.filter((id) => !data.pics[id]?.hero).length * cost;
        const cost = MANY.indexOf(many) * 6 + LOWS.indexOf(low) * 2 + TICK1.indexOf(tick1) * 3 + TICK2.indexOf(tick2) + still + (both.ids[0] === once.ids[0] ? 20 : 0) + (again.ids[0] === both.ids[0] ? 4 : 0)
          + bare(both.ids.slice(0, 3), 8) + bare([...new Set([...seats.ids.slice(0, 3), ...once.ids.slice(0, 3)])], 4) + bare([...new Set([seats, once, both, again].flatMap((r) => r.ids.slice(0, 4)))], 2);
        if (cost < least) { least = cost; best = { low, many, tick1, tick2, seats, once, both, again }; }
        if (cost === 0) return best!;
      }
    }
  }
  return best!;
}
/** Fills the car park with cars that fit the starting answers and have a photo. Some of them cost more than the lower budget, so they drive off when it is chosen. */
function parked(data: Loaded, places: Place[], first: Round, seats: string[], low: number, dear: number): Bay[] {
  const brand = (id: string) => data.byId[id].brand.id, free = first.ids.filter((id) => data.pics[id]?.hero && !seats.includes(id) && !SEEN.includes(id)).sort((a, b) => (data.pics[b].hero!.paint?.[1] ?? 0) - (data.pics[a].hero!.paint?.[1] ?? 0));
  const taken = new Set<string>(), brands = new Set<string>(), costly = (id: string) => (first.price[id] ?? 0) > low, likes = places.map((p) => p.like).filter((id) => id && free.includes(id));
  let need = dear - likes.filter((id) => costly(id!)).length;
  const take = (id: string) => { taken.add(id); brands.add(brand(id)); return id; };
  likes.forEach((id) => take(id!));
  // a car we have no photo of stands further back
  const stay = [seats[0], ...[seats[1], seats[2]].sort((a, b) => Number(!!data.pics[a]?.hero) - Number(!!data.pics[b]?.hero)), seats[3]];
  return places.flatMap((p) => {
    let id = p.who != null ? stay[p.who] : p.like && free.includes(p.like) ? p.like : undefined;
    if (!id) {
      const left = free.filter((x) => !taken.has(x)), rich = need > 0 ? left.filter(costly) : [], from = rich.length ? rich : left.filter((x) => !costly(x));
      id = from.find((x) => !brands.has(brand(x))) ?? from[0] ?? left[0];
      if (id && costly(id)) need--;
    }
    if (!id) return [];
    const h = data.pics[take(id)]?.hero;
    return [{ ...p, id, w: p.z > 1 || !h ? p.w : Math.min(p.w, (p.w * 0.6 * h.w) / h.h) }];
  });
}

/* ---------- the stage, in units: wide is 100 by 56.25, tall is 48.8 by 61, in the middle when a phone is short ---------- */
interface Spot { cx: number; w: number; base: number }
const GEO = {
  wide: {
    W: 100, H: 56.25, car: 34, show: 4, hop: 4.4,
    slot: { x: 5, y: 4.2, w: 90, gap: 0.9, h: 0.9 },
    deck: { w: 21, h: 10.8, at: (i: number) => [14.6 + (i % 4) * 23.6, 9 + Math.floor(i / 4) * 13.4] as const },
    ride: { cx: 50, w: 31, base: 50.5, from: 32 },
    row: [{ cx: 34, w: 27, base: 49.6 }, { cx: 57.4, w: 18, base: 48.6 }, { cx: 74, w: 15, base: 48 }, { cx: 88.6, w: 12.4, base: 47.6 }],
    line: [{ cx: 32, w: 24, base: 46.8 }, { cx: 56, w: 18, base: 45.8 }, { cx: 73.4, w: 15, base: 45.2 }, { cx: 88.6, w: 12.4, base: 44.8 }],
    last: [{ cx: 31, w: 22.6, base: 46.8 }, { cx: 55.4, w: 16.6, base: 46 }, { cx: 73.2, w: 14.6, base: 45.4 }, { cx: 88.6, w: 12.4, base: 44.8 }],
    who: [{ x: 20.2, y: 47.8 }, { x: 47.4, y: 47.8 }, { x: 65, y: 47.8 }, { x: 81.8, y: 47.8 }],
    podium: [{ cx: 21.6, w: 27, top: 28.6 }, { cx: 54.2, w: 20.5, top: 32 }, { cx: 82, w: 19, top: 35.2 }],
    floor: 48.6,
  },
  tall: {
    W: 48.78, H: 60.98, car: 28, show: 3, hop: 2.4,
    slot: { x: 2.6, y: 7.1, w: 43.6, gap: 0.8, h: 0.95 },
    deck: { w: 21.2, h: 8.6, at: (i: number) => [13.2 + (i % 2) * 22.4, 6.7 + Math.floor(i / 2) * 9.4] as const },
    ride: { cx: 24.4, w: 25, base: 58, from: 10.9 },
    row: [{ cx: 22.8, w: 17.6, base: 57 }, { cx: 35.6, w: 12.2, base: 56.5 }, { cx: 43.6, w: 9, base: 56.1 }],
    small: [{ cx: 21.8, w: 12.8, base: 57.6 }, { cx: 33.4, w: 11.2, base: 57.2 }, { cx: 42.8, w: 9, base: 56.8 }],
    line: [{ cx: 15, w: 23, base: 42.6 }, { cx: 12, w: 15.2, base: 53.2 }, { cx: 35.4, w: 15.2, base: 53.2 }],
    who: [{ x: 29.6, y: 29 }, { x: 4.2, y: 54 }, { x: 27.4, y: 54 }],
    podium: [{ cx: 35, w: 21, top: 22.4 }, { cx: 11, w: 12.6, top: 48.8 }, { cx: 33.2, w: 12.6, top: 48.8 }],
    floor: 57,
  },
} satisfies Record<string, unknown>;

/** A name that only breaks between words. */
const whole = (name: string) => name.split(' ').map((x, i) => <Fragment key={i}>{i > 0 && ' '}<span className="nb">{x}</span></Fragment>);
const Ask = ({ step, children }: { step: number; children: ReactNode }) => (
  <div className={`quiz a-${STEPS[step].id}`}><h2>{STEPS[step].ask}</h2><div className="ctl">{children}</div></div>
);
const Tap = ({ k, title, note, icon }: { k: string; title: string; note?: string; icon?: ReactNode }) => (
  <span className="pk" data-k={k} data-on="0"><i className="wash" />{icon}<span><b>{title}</b>{note && <small>{note}</small>}</span><em><Check className="i" strokeWidth={3.4} /></em></span>
);

const scene: TourScene = {
  view: ({ data, tall }) => {
    const s = tell(data), extra = s.park[tall ? 'tall' : 'wide'].filter((b) => !s.cast.includes(b.id)), three = s.both.fits.slice(0, 3), name = (id: string) => data.byId[id].name, close = three[1] && three[0].total - three[1].total < 1;
    return (
      <Film tall={tall} className="t-find" style={paintOf(data, s.seats.ids[0]) as CSSProperties}>
        <div className="f-floor" />
        <Scene name="page" className="page">
          <div className="fits"><strong>{int(s.first.n)}</strong><b>cars fit</b><small>of {int(data.cars.length)}</small></div>
          {three.map((r, i) => (
            <div key={i} className={`stand paint st${i}`} style={picPaint(data.pics[main(r).id]) as CSSProperties}>
              <div className="st-top"><div><small>{PLACE[i]}</small><strong>{whole(main(r).name)}</strong><b>{aed(r.car.priceFrom)}</b></div><FPot v={r.total} /></div>
              {(!tall || i === 0) && <p>{LEAD[i]} {s.why[i].map((t, j) => <span key={j}>{j > 0 && ' and '}<mark>{t.split(' ').map((x, n) => <Fragment key={n}>{n > 0 && ' '}<span className="ink"><i />{x}</span></Fragment>)}</mark></span>)}.</p>}
            </div>
          ))}
          {extra.map(({ id }) => <span key={id} className="f-car run-car" data-car={id}><CarPic pics={data.pics[id]} name={name(id)} shape={shapeOf(data.byId[id])} eager sameSize decorative /></span>)}
          {s.cast.map((id) => <Cast key={id} data={data} id={id} className="run-car" />)}
          {s.cast.map((id) => <div key={id} className="who" data-who={id} data-place="0"><FPot v={70} /><span><b>{whole(name(id))}</b><small>{aed(s.again.price[id] ?? s.seats.price[id])}</small></span></div>)}
          <h2 className="won">{`The ${main(three[0]).name} fits you best${close ? ', just' : ''}`.split(' ').map((x, i) => <span key={i}><i>{x}</i> </span>)}</h2>

          <Ask step={0}>
            <Card className="sum"><small>AED</small><b>{int(HIGH)}</b></Card>
            <div className="bars" style={{ '--n': STOPS.length } as CSSProperties}>{s.bars.map((n, i) => <i key={STOPS[i]} data-on="1" style={{ height: n ? `${8 + (n / Math.max(...s.bars)) * 92}%` : '4%' }} />)}</div>
            <div className="slide"><i /><span className="thumb" /></div>
            <div className="axis">{AXIS.filter((_, i) => !tall || i % 2 === 0).map((v) => <span key={v} style={{ left: `${(STOPS.indexOf(v) / (STOPS.length - 1)) * 100}%` }}>{aedShort(v).replace(/^AED\s/, '')}</span>)}</div>
          </Ask>
          <Ask step={1}><b className="lab">Seats</b><div className="five">{SEATS.map((x, i) => <Tap key={x.label} k={x.label} title={x.label} note={plural(s.seatCounts[i], 'car')} />)}</div></Ask>
          <Ask step={3}><b className="lab">Can you charge at home?</b><div className="yn"><i className="on" /><span className="yes">Yes</span><span>No</span></div></Ask>
          <svg className="cable" viewBox={tall ? '0 0 48.78 60.98' : '0 0 100 56.25'}><path className="wire" /><path className="flow" /><circle className="plug" r="1.15" /><circle className="spark" r="3.4" /></svg>
          <Ask step={7}><div className="twelve">{CRITERIA.map((c) => { const I = ICON[c.k]; return <Tap key={c.k} k={c.k} title={c.k === 'brand' ? 'A brand that stays' : c.label} icon={<I className="i" />} />; })}</div></Ask>
          <span className="f-btn best">See my best three<ArrowRight className="i" /></span>

          <Card className="list"><h3>Change an answer</h3>{STEPS.map((x) => <div key={x.id} className="li"><b>{x.label}</b><span>{x.said(s.both.q, KM)}</span><Pencil className="i" /></div>)}</Card>
          <div className="head"><b>Find my car</b><span>{`1 of ${STEPS.length}`}</span></div>
          {STEPS.map((x) => <div key={x.id} className="q"><i className="soft" /><i className="done" /><i className="hot" /><span>{x.ask}</span><p><b>{x.label}</b><small>{x.said(s.both.q, KM)}</small></p></div>)}
          <i className="now" />
          {STEPS.map((x) => <div key={x.id} className="step"><b>{x.label}</b><small>{x.said(s.both.q, KM)}</small></div>)}
        </Scene>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, root, clock: c, tall } = p, s = story!, G = GEO[tall ? 'tall' : 'wide'], U = tall ? Math.min(root.clientWidth * 0.0205, root.clientHeight * 0.0164) : root.clientWidth / 100;
    const one = <T extends Element = HTMLElement>(x: string) => q<T>(x)[0], pad = Math.max(0, (root.clientWidth / U - G.W) / 2), W = G.W + pad * 2;
    const w = (l: string, x: string, n?: number) => c.word(l, x, n);
    const hand = handOf(p), starts: (() => void)[] = [];
    /** Counts from one number to the next. What stands there at the very start is written last, in "starts". */
    const tally = (el: HTMLElement, from: number, to: number, t: number, d = 0.5) => { const o = { n: from }; tl.to(o, { n: to, duration: d, ease: 'power2.out', onUpdate: () => { el.textContent = int(o.n); } }, t); };
    gsap.set(one('.page'), { autoAlpha: 1 });
    // unpack the pictures of the cars that wait outside now, so that nothing stutters when they drive in
    q<HTMLImageElement>('.run-car img').forEach((x) => { x.decode().catch(() => {}); });

    /* ---------- the cars ---------- */
    const show = G.show, car = (id: string) => one(`.run-car[data-car="${id}"]`), body = (id: string) => one(`.run-car[data-car="${id}"] .car`), who = (id: string) => one(`[data-who="${id}"]`);
    const at = (x: Spot) => ({ x: (x.cx - G.car / 2) * U, y: (x.base - G.H) * U, scale: x.w / G.car });
    /** The page takes the colour of the car in front. Like the page, it fades through a quiet tone and not through the rainbow. */
    const film = one('.film'), mix = (r: Round) => { const x = paintOf(s.data, r.ids[0]), a = (x['--h'] * Math.PI) / 180; return [x['--c'] * Math.cos(a), x['--c'] * Math.sin(a)]; };
    const repaint = (from: Round, to: Round, t: number, d: number) => {
      const [a0, b0] = mix(from), [a1, b1] = mix(to), o = { k: 0 };
      tl.to(o, { k: 1, duration: d, ease: 'power1.inOut', onUpdate: () => {
        const a = a0 + (a1 - a0) * o.k, b = b0 + (b1 - b0) * o.k;
        film.style.setProperty('--h', String((Math.atan2(b, a) * 180) / Math.PI)); film.style.setProperty('--c', String(Math.hypot(a, b)));
      } }, t);
    };
    { const x = paintOf(s.data, s.seats.ids[0]); film.style.setProperty('--h', String(x['--h'])); film.style.setProperty('--c', String(x['--c'])); }
    const top = (r: Round) => r.ids.slice(0, show), hero = s.seats.ids[0];
    const off = (x: Spot, right: boolean): Spot => ({ ...x, cx: right ? G.W + pad + x.w * 0.7 : -pad - x.w * 0.7 });
    const park = s.park[tall ? 'tall' : 'wide'], bay = (id: string) => park.find((b) => b.id === id);
    [...s.cast, ...park.map((b) => b.id)].forEach((id) => gsap.set(car(id), { ...at({ cx: W * 2, w: 10, base: G.floor }), transformOrigin: '50% 100%' }));
    gsap.set(q('.run-car .car'), { transformOrigin: '50% 100%' });
    gsap.set(q('.who'), { autoAlpha: 0 });
    /** A car stops: it leans into the brakes, then sits back. */
    const rock = (id: string, t: number, dir = 1, by = 1.6) => tl.to(body(id), { rotation: dir * by, duration: 0.13, ease: 'power2.out' }, t).to(body(id), { rotation: -dir * by * 0.45, duration: 0.17, ease: 'sine.inOut' }, t + 0.13).to(body(id), { rotation: 0, duration: 0.24, ease: 'sine.out' }, t + 0.3);
    const enter = (id: string, spot: Spot, t: number, z: number, d = 0.75, right = nose(s.data, id) < 0) => {
      const from = at(off(spot, right));
      tl.set(car(id), { zIndex: z }, t).fromTo(car(id), from, { ...at(spot), duration: d, ease: 'power3.out', immediateRender: false }, t);
      rock(id, t + d * 0.52, right ? -1 : 1);
    };
    const leave = (id: string, spot: Spot, t: number, d = 0.5) => tl.to(car(id), { x: at(off(spot, true)).x, duration: d, ease: 'power2.in' }, t);
    /** A car pulls away nose first. Everyone drives the same distance, so a row leaves like a convoy. */
    const drive = (id: string, spot: Spot, t: number, d = 0.8) => {
      tl.to(car(id), { x: at(spot).x + nose(s.data, id) * (W + spot.w) * U, duration: d, ease: 'power2.in' }, t);
      tl.to(body(id), { rotation: -nose(s.data, id) * 2.6, duration: 0.18, ease: 'power2.out' }, t).to(body(id), { rotation: 0, duration: 0.3 }, t + 0.3);
    };
    const place = (id: string, i: number, t: number, was?: number, gone = t) => {
      const x = G.who[i], to = { x: x.x * U, y: x.y * U, scale: i ? 1 : tall ? 1.28 : 1.35 };
      if (was != null) tl.to(who(id), { autoAlpha: 0, duration: 0.12 }, gone);
      if (was != null) tl.set(who(id), { attr: { 'data-place': i } }, t + 0.13);
      else tl.set(who(id), { attr: { 'data-place': i } }, t - 0.01);
      tl.fromTo(who(id), { ...to, y: to.y + 1.6 * U, autoAlpha: 0 }, { ...to, autoAlpha: 1, duration: 0.36, ease: 'back.out(1.7)', immediateRender: false }, t + (was == null ? 0 : 0.42));
    };
    /** The cars change places: the ones that gain hop past, the ones that lose roll back behind them. */
    const reorder = (a: Round, b: Round, spots: Spot[], up: number, down: number, d = 0.75) => {
      const was = top(a), next = top(b);
      s.cast.forEach((id) => {
        const i = was.indexOf(id), j = next.indexOf(id), el = car(id);
        if (i < 0 && j < 0) return;
        // always from the right, so that nobody drives over the number
        if (i < 0) { enter(id, spots[j], up, 30 - j, d, true); place(id, j, up + 0.35); return; }
        if (j < 0) { leave(id, spots[i], down - 0.1); tl.to(who(id), { autoAlpha: 0, duration: 0.15 }, down - 0.1); return; }
        const x = at(spots[j]);
        if (j < i) {
          tl.set(el, { zIndex: 40 - j }, up).to(body(id), { rotation: -3, duration: 0.18, ease: 'power2.out' }, up).to(body(id), { rotation: 0, duration: 0.3, ease: 'power2.inOut' }, up + 0.3);
          tl.to(el, { x: x.x, scale: x.scale, duration: 0.64, ease: 'power2.inOut' }, up);
          tl.to(el, { y: x.y - G.hop * U, duration: 0.34, ease: 'power2.out' }, up).to(el, { y: x.y, duration: 0.3, ease: 'power2.in' }, up + 0.34);
          tl.to(body(id), { scaleY: 0.94, duration: 0.09, ease: 'power2.out' }, up + 0.63).to(body(id), { scaleY: 1, duration: 0.3, ease: 'back.out(2.5)' }, up + 0.72);
          place(id, j, up + 0.05, i);
        } else if (j > i) {
          const t = down + (j - 1) * 0.05;
          tl.set(el, { zIndex: 10 - j }, up).to(el, { ...x, duration: 0.62, ease: 'power2.inOut' }, t);
          rock(id, t + 0.44, 1);
          place(id, j, t + 0.05, i, i ? t + 0.05 : up);
        } else tl.set(el, { zIndex: 10 - j }, up);
      });
    };
    const rescore = (a: Round, b: Round, t: number) => top(b).forEach((id) => {
      const pot = one(`[data-who="${id}"] .pot`), from = a.pts[id] ?? b.pts[id], to = b.pts[id];
      tl.fromTo(pot, { '--v': from }, { '--v': to, duration: 0.55, ease: 'power2.out', immediateRender: false }, t);
      if (from !== to) tally(pot, from, to, t, 0.55);
    });

    /* ---------- the bar with the eight questions ---------- */
    const L = G.slot, sw = (L.w - L.gap * 7) / 8, slot = (i: number) => L.x + i * (sw + L.gap), cards = q('.q'), dones = q('.q .done'), steps = q('.step'), saids = q('.step small'), now = one('.now');
    gsap.set(now, { x: slot(0) * U, y: L.y * U, width: sw * U, height: L.h * U, autoAlpha: 0 });
    gsap.set(dones, { scaleX: 0 });
    steps.forEach((el, i) => gsap.set(el, { x: slot(i) * U, y: (L.y + 1.5) * U, width: (sw + L.gap - 0.2) * U }));
    gsap.set([steps, saids, one('.head')], { autoAlpha: 0 });
    const of = one('.head span');
    starts.push(() => { of.textContent = `1 of ${STEPS.length}`; });
    /** The dark mark runs to another question and leaves the answered ones coloured behind it. */
    const runTo = (from: number, to: number, t: number) => {
      const a = Math.min(from, to), b = Math.max(from, to);
      tl.to(now, { x: slot(a) * U, width: (slot(b) + sw - slot(a)) * U, duration: 0.2, ease: 'power2.in' }, t).to(now, { x: slot(to) * U, width: sw * U, duration: 0.26, ease: 'power3.out' }, t + 0.2);
      for (let i = from; i < to; i++) tl.set(dones[i], { scaleX: 1 }, t + 0.1).to(saids[i], { autoAlpha: 1, duration: 0.25 }, t + 0.2 + (i - from) * 0.05);
      tl.set(of, { textContent: `${to + 1} of ${STEPS.length}` }, t + 0.2);
    };
    const asks = (id: string) => ({ h: one(`.a-${id} h2`), ctl: one(`.a-${id} .ctl`), all: one(`.a-${id}`) });
    q('.quiz').forEach((el) => gsap.set(el, { autoAlpha: 0 }));
    const out = (id: string, t: number) => tl.to(asks(id).all, { x: -3 * U, autoAlpha: 0, duration: 0.15, ease: 'power1.in' }, t);
    const into = (id: string, t: number, dir = 1) => {
      const a = asks(id);
      tl.set(a.all, { autoAlpha: 1, x: 0 }, t).fromTo(a.h, { x: 9 * dir * U, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.42, ease: EASE, immediateRender: false }, t);
    };

    /* ---------- the budget slider ---------- */
    const thumb = one('.thumb'), track = one('.slide'), fill = one('.slide > i'), price = one('.sum b'), bars = q('.bars i'), wide = track.clientWidth;
    const draw = (v: number) => {
      const f = v / (STOPS.length - 1), k = Math.round(v);
      gsap.set(thumb, { x: f * wide }); gsap.set(fill, { scaleX: f });
      price.textContent = int(STOPS[k]);
      bars.forEach((b, i) => { b.dataset.on = i <= k ? '1' : '0'; });
    };
    const drag = (from: number, to: number, t: number, d: number) => {
      const o = { v: STOPS.indexOf(from) }, end = STOPS.indexOf(to), y = hand.of(thumb, 0.5, 0.6).y, x0 = hand.of(track, 0, 0).x + 0.1 * U;
      tl.to(o, { v: end, duration: d, ease: 'power2.inOut', onUpdate: () => draw(o.v) }, t);
      tl.to(thumb, { scale: 1.25, duration: 0.12 }, t - 0.08).to(thumb, { scale: 1, duration: 0.2, ease: 'back.out(3)' }, t + d);
      hand.grab(t - 0.08, t + d);
      tl.to(hand.el, { x: x0 + (end / (STOPS.length - 1)) * wide, y, duration: d, ease: 'power2.inOut' }, t);
      return { x: x0 + (STOPS.indexOf(from) / (STOPS.length - 1)) * wide, y };
    };
    draw(STOPS.indexOf(HIGH));

    /* ---------- 1. A few quick questions, one at a time ---------- */
    const D = G.deck, R = G.ride, tilt = [-4, 2.5, -2, 4, 3, -3, 2.5, -3.5], way = nose(s.data, hero), pic0 = s.data.pics[hero]?.hero, roof = R.base - R.w * (pic0 ? pic0.h / pic0.w : 0.4) + 0.2, pile = R.w * 0.42, start = R.cx - way * R.from;
    const brake = 0.62, side = (cx: number) => cx - way * R.w * 0.1;
    gsap.set(car(hero), { ...at({ ...R, cx: start }), zIndex: 3 });
    tl.to(car(hero), { x: at(R).x, duration: brake, ease: 'power2.out' }, 0);
    rock(hero, brake - 0.16, way, 2.6);
    cards.forEach((el, i) => {
      const k = 7 - i, [cx, cy] = D.at(i), px = (side(R.cx) - pile / 2) * U, py = (roof - 0.8 - k * 1.05) * U, t = brake + i * 0.07, loose = [0.3, -0.5, 0.4, -0.2, 0.6, -0.4, 0.2, 0][i] * U;
      const lx = (cx - D.w / 2) * U, ly = (cy - D.h / 2) * U, text = el.querySelector('span')!;
      gsap.set(el, { '--sh': 0.14, x: (side(start) - pile / 2) * U + loose, y: py, width: pile * U, height: 0.85 * U, borderRadius: 0.4 * U, zIndex: 20 - i });
      gsap.set(text, { autoAlpha: 0, width: D.w * U });
      gsap.set(el.querySelectorAll('.soft, .hot, p'), { autoAlpha: 0 });
      // the pile rides on the roof, slides forward when the car brakes, and flies off card by card
      tl.to(el, { x: px + loose, duration: brake, ease: 'power2.out' }, 0);
      if (t > brake) tl.to(el, { x: px + loose + way * k * 0.16 * U, duration: t - brake, ease: 'power1.out' }, brake);
      tl.to(el, { x: lx, width: D.w * U, height: D.h * U, borderRadius: 1.9 * U, rotation: tilt[i], duration: 0.5, ease: 'back.out(1.25)' }, t).to(el, { y: ly, duration: 0.5, ease: `back.out(${cy < 10 ? 1 : 1.7})` }, t);
      tl.to(text, { autoAlpha: 1, duration: 0.18 }, t + 0.16);
      // while they wait they hang there loosely
      const g = w('question', 'one') - 0.12 + (tall ? i : (i % 4) * 2 + (i > 3 ? 1 : 0)) * 0.045;
      tl.to(el, { rotation: tilt[i] * 0.35, y: ly + (i % 2 ? -0.5 : 0.5) * U, duration: g - t - 0.5, ease: 'sine.inOut' }, t + 0.5);
      // one at a time they fold up into the bar at the top
      tl.to(text, { autoAlpha: 0, duration: i ? 0.14 : 0.02 }, g).to(el.querySelector('.soft'), { autoAlpha: 1, duration: 0.3 }, g + 0.15);
      tl.to(el, { x: slot(i) * U, y: L.y * U, width: sw * U, height: L.h * U, borderRadius: L.h * 0.5 * U, rotation: 0, '--sh': 0, duration: 0.42, ease: 'power3.inOut' }, g);
      tl.to(steps[i], { autoAlpha: 1, duration: 0.3 }, g + 0.38);
    });
    const g = w('question', 'one') - 0.12, h1 = asks('budget').h, box = hand.of(h1, 0, 0), [c1x, c1y] = D.at(0);
    gsap.set(h1, { transformOrigin: '0 0' });
    tl.set(asks('budget').all, { autoAlpha: 1 }, g);
    tl.fromTo(h1, { x: (c1x - D.w / 2 + 1.5 + pad) * U - box.x, y: (c1y - 2.1) * U - box.y, scale: 0.5, rotation: tilt[0] * 0.35, autoAlpha: 1 }, { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.62, ease: 'power3.inOut', immediateRender: false }, g);
    tl.set(now, { autoAlpha: 1 }, g + 0.38).to(one('.head'), { autoAlpha: 1, duration: 0.3 }, g + 0.5);
    // it backs up into the car park, and the cars that fit so far roll in around it
    const back1 = w('question', 'at') - 0.06, home = bay(hero) ?? { ...G.row[0], z: 9 };
    tl.to(car(hero), { ...at(home), duration: 0.72, ease: 'power2.inOut' }, back1).set(car(hero), { zIndex: home.z }, back1);
    tl.to(body(hero), { rotation: way * 2, duration: 0.2, ease: 'power2.out' }, back1).to(body(hero), { rotation: 0, duration: 0.25 }, back1 + 0.3);
    rock(hero, back1 + 0.6, -way, 1.3);
    park.filter((b) => b.id !== hero).forEach((b, i) => enter(b.id, b, back1 + 0.2 + i * 0.045, b.z, 0.72, true));

    /* ---------- 2. How much, how many seats, where you'll charge, what matters most ---------- */
    const much = w('topics', 'How') + 0.04, ctl = w('question', 'time') + 0.1;
    tl.fromTo(one('.sum'), { y: 5 * U, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.6)' }, ctl);
    tl.fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: 0.45, ease: 'back.out(1.5)', stagger: 0.007 }, ctl + 0.14);
    tl.fromTo([track, one('.axis')], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, ctl + 0.2);
    const fits = one('.fits'), n = one('.fits strong');
    tl.fromTo(fits, { y: 6 * U, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.5)' }, ctl + 0.35);
    starts.push(() => { n.textContent = '0'; });
    tally(n, 0, s.first.n, ctl + 0.35, 0.5);
    const slide = 0.52, grip = drag(HIGH, s.low, much, slide);
    // when the price goes below what a car costs, that car drives off
    const ease = gsap.parseEase('power2.inOut'), i0 = STOPS.indexOf(HIGH), i1 = STOPS.indexOf(s.low), gone: string[] = [];
    park.filter((b) => !s.money.ids.includes(b.id)).forEach((b) => {
      let k = 0;
      while (k < 1 && STOPS[Math.round(i0 + (i1 - i0) * ease(k))] >= (s.first.price[b.id] ?? 0)) k += 0.02;
      gone.push(b.id);
      drive(b.id, b, much + k * slide - 0.04, 0.7);
    });
    hand.go(grip, much - 0.6, 0.5);
    tally(n, s.first.n, s.money.n, much + 0.16, 0.4);

    const s2 = w('topics', 'How', 2) - 0.1, tap6 = w('topics', 'seats') + 0.02;
    out('budget', s2 - 0.15); runTo(0, 1, s2 - 0.15); into('shape', s2);
    tl.fromTo(q('.a-shape .lab, .a-shape .pk'), { autoAlpha: 0, x: 8 * U }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'back.out(1.3)', stagger: 0.035, immediateRender: false }, s2 + 0.02);
    const six = one(`.a-shape [data-k="${SEATS[s.many].label}"]`);
    gsap.set(q('.a-shape .lab, .a-shape .pk, .a-driving .lab, .yn, .a-first .pk'), { autoAlpha: 0 });
    hand.go(hand.of(six, 0.62, 0.7), s2 + 0.02, tap6 - s2 - 0.06); hand.tap(tap6); pressed(p, six, tap6);
    tally(n, s.money.n, s.seats.n, tap6 + 0.06, 0.5);
    // everyone with another number of seats pulls out, and the ones that are left come forward
    const stay = top(s.seats);
    park.filter((b) => !stay.includes(b.id) && !gone.includes(b.id)).forEach((b) => drive(b.id, b, tap6 + 0.03 + (nose(s.data, b.id) > 0 ? W - b.cx : b.cx) * (0.14 / W), 0.68));
    stay.forEach((id, i) => {
      const t = tap6 + 0.16 + i * 0.06;
      if (!bay(id)) { enter(id, G.row[i], t, 10 - i); return; }
      tl.set(car(id), { zIndex: 14 - i }, t + 0.1).to(car(id), { ...at(G.row[i]), duration: 0.6, ease: 'power3.inOut' }, t);
      rock(id, t + 0.42, nose(s.data, id), 1.5);
    });

    const s3 = w('topics', 'where') - 0.16, yes = one('.a-driving .yes'), plugIn = w('topics', 'charge') + 0.02;
    out('shape', s3 - 0.15); runTo(1, 3, s3 - 0.15); into('driving', s3);
    tl.fromTo(q('.a-driving .lab, .yn'), { autoAlpha: 0, x: 8 * U }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'back.out(1.2)', stagger: 0.06, immediateRender: false }, s3 + 0.04);
    hand.go(hand.of(yes, 0.6, 0.62), s3 + 0.1, plugIn - s3 - 0.14); hand.tap(plugIn);
    tl.to(one('.yn .on'), { scale: 0.92, duration: 0.09, yoyo: true, repeat: 1 }, plugIn);
    // A cable runs from the answer to the first car that has a plug, over it in one loop and into the rear wing.
    const wire = one<SVGPathElement & HTMLElement>('.wire') as unknown as SVGPathElement, flow = one('.flow') as unknown as SVGPathElement, plug = one('.plug'), spark = one('.spark');
    const lead = Math.max(0, stay.findIndex((id) => s.data.byId[id].plug)), P0 = G.row[lead], tail = -nose(s.data, stay[lead]), pic1 = s.data.pics[stay[lead]]?.hero, tallness = pic1 ? pic1.h / pic1.w : 0.4;
    const from = hand.of(yes, 0.5, 1), x1 = from.x / U - pad, y1 = from.y / U + (tall ? 0.7 : 0.6), x2 = P0.cx + tail * P0.w * 0.4, y2 = P0.base - P0.w * tallness * 0.63, top1 = P0.base - P0.w * tallness;
    const d = tall ? `M${x1} ${y1}C${x1} ${y1 + 8} ${x2 + tail * 6.5} ${y1 + 7} ${x2 + tail * 6.5} ${y2 - 5}C${x2 + tail * 6.5} ${y2 - 1.5} ${x2 + tail * 3} ${y2} ${x2} ${y2}`
      : tail > 0 ? `M${x1} ${y1}C${x1} ${y1 + 9} ${x2 + 11} ${y2} ${x2} ${y2}`
      : `M${x1} ${y1}C${x1} ${y1 + 10} ${P0.cx + 8} ${top1 - 6.6} ${P0.cx - 5} ${top1 - 4}C${x2 - 3} ${top1 - 2} ${x2 - 9} ${y2} ${x2} ${y2}`;
    wire.setAttribute('d', d); flow.setAttribute('d', d);
    const len = wire.getTotalLength(), o = { f: 0 }, tip = () => { const a = wire.getPointAtLength(o.f * len); plug.setAttribute('cx', String(a.x)); plug.setAttribute('cy', String(a.y)); wire.setAttribute('stroke-dasharray', `${o.f * len} ${len + 1}`); };
    spark.setAttribute('cx', String(x2)); spark.setAttribute('cy', String(y2)); tip();
    gsap.set([one('.cable'), flow, spark], { autoAlpha: 0 }); gsap.set(spark, { transformOrigin: '50% 50%' });
    const inn = plugIn + 0.44, matters = w('topics', 'what') - 0.2;
    tl.set(one('.cable'), { autoAlpha: 1 }, plugIn + 0.03).to(o, { f: 1, duration: 0.42, ease: 'power2.inOut', onUpdate: tip }, plugIn + 0.03);
    tl.fromTo(spark, { scale: 0.2, autoAlpha: 0.7 }, { scale: 1.3, autoAlpha: 0, duration: 0.5, ease: 'power2.out', immediateRender: false }, inn);
    tl.to(body(stay[lead]), { scaleY: 0.95, duration: 0.09, ease: 'power2.out' }, inn).to(body(stay[lead]), { scaleY: 1, duration: 0.35, ease: 'back.out(3.5)' }, inn + 0.09);
    tl.set(flow, { autoAlpha: 1 }, inn).fromTo(flow, { strokeDashoffset: 0 }, { strokeDashoffset: -9, duration: matters - 0.16 - inn, ease: 'none' }, inn).set(flow, { autoAlpha: 0 }, matters - 0.16);
    tl.to(o, { f: 0, duration: 0.24, ease: 'power2.in', onUpdate: tip }, matters - 0.16).set(one('.cable'), { autoAlpha: 0 }, matters + 0.08);

    const picks = q('.a-first .pk'), pickA = one(`.a-first [data-k="${s.tick1}"]`), pickB = one(`.a-first [data-k="${s.tick2}"]`);
    out('driving', matters - 0.07); runTo(3, 7, matters - 0.07); into('first', matters + 0.08);
    const cols = tall ? 2 : 3;
    if ('small' in G) top(s.seats).forEach((id, i) => tl.to(car(id), { ...at(G.small[i]), duration: 0.4, ease: 'power2.inOut' }, matters - 0.1 + i * 0.04));
    picks.forEach((el, i) => tl.fromTo(el, { autoAlpha: 0, scale: 0.6, y: 3 * U }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.8)', immediateRender: false }, matters + 0.16 + (Math.floor(i / cols) + (i % cols)) * 0.085));
    // a ripple runs through the choices while the pointer looks them over
    picks.forEach((el, i) => tl.to(el, { y: -0.55 * U, duration: 0.16, ease: 'sine.out' }, w('topics', 'you') - 0.1 + (Math.floor(i / cols) + (i % cols)) * 0.07).to(el, { y: 0, duration: 0.3, ease: 'back.out(2.5)' }, w('topics', 'you') + 0.06 + (Math.floor(i / cols) + (i % cols)) * 0.07));
    hand.go(hand.of(picks[tall ? 3 : 4], 0.6, 0.8), matters + 0.3, 1.1);

    /* ---------- 3. Each answer moves the cars up or down ---------- */
    const r0 = c.start('reorder'), tapA = w('reorder', 'answer') + 0.02, up = w('reorder', 'up') - 0.06, down = w('reorder', 'down') - 0.08, tapB = w('reorder', 'while') + 0.02;
    const spotA = hand.of(pickA, 0.74, 0.84), spotB = hand.of(pickB, 0.74, 0.84), push = r0 - 0.42;
    top(s.seats).forEach((id, i) => { tl.to(car(id), { ...at(G.line[i]), duration: 0.55, ease: 'power3.inOut' }, push + i * 0.04); place(id, i, push + 0.32 + i * 0.07); });
    s.cast.forEach((id) => { const pot = one(`[data-who="${id}"] .pot`), v = s.seats.pts[id] ?? s.again.pts[id] ?? 0; starts.push(() => { pot.textContent = String(v); gsap.set(pot, { '--v': v }); }); });
    let sa = spotA, sb = spotB;
    if (tall) {
      // On a phone the other choices make room, and the two we need stand side by side.
      const a = hand.of(pickA, 0, 0), b = hand.of(pickB, 0, 0), y = 20 * U, xa = (2.6 + pad) * U, xb = (25 + pad) * U;
      tl.to(picks.filter((x) => x !== pickA && x !== pickB), { autoAlpha: 0, scale: 0.7, duration: 0.24, ease: 'power2.in', stagger: 0.012 }, push - 0.12);
      tl.to(pickA, { x: xa - a.x, y: y - a.y, duration: 0.5, ease: 'power3.inOut' }, push)
        .to(pickB, { x: xb - b.x, y: y - b.y, duration: 0.5, ease: 'power3.inOut' }, push + 0.05);
      tl.to(fits, { x: -(14 + pad) * U, duration: 0.35, ease: 'power2.in' }, push - 0.05);
      sa = { x: spotA.x + xa - a.x, y: spotA.y + y - a.y }; sb = { x: spotB.x + xb - b.x, y: spotB.y + y - b.y };
    }
    hand.go(sa, tapA - 0.75, 0.68); hand.tap(tapA); pressed(p, pickA, tapA);
    rescore(s.seats, s.once, tapA + 0.25);
    top(s.seats).forEach((id, i) => tl.to(body(id), { y: -0.35 * U, duration: 0.07, yoyo: true, repeat: 5, ease: 'sine.inOut' }, w('reorder', 'moves') + 0.12 + i * 0.05));
    reorder(s.seats, s.once, G.line, up, down);
    repaint(s.seats, s.once, up + 0.1, 0.55);
    hand.go(sb, tapB - 0.52, 0.46); hand.tap(tapB); pressed(p, pickB, tapB);
    rescore(s.once, s.both, tapB + 0.12);
    reorder(s.once, s.both, G.line, tapB + 0.36, tapB + 0.44);
    repaint(s.once, s.both, tapB + 0.46, 0.55);

    /* ---------- 4. Your best three, and why they won ---------- */
    const end = c.start('podium'), best = one('.best'), press = w('podium', 'At') + 0.03;
    if (tall) tl.to([pickA, pickB], { autoAlpha: 0, y: '-=20', duration: 0.16, ease: 'power1.in' }, end - 0.46);
    gsap.set(best, { autoAlpha: 0 });
    const spotBest = hand.of(best, 0.7, 0.66);
    tl.fromTo(best, { autoAlpha: 0, y: 3 * U, scale: 0.8 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.36, ease: 'back.out(2)' }, tall ? end - 0.3 : r0 - 0.2);
    hand.go(spotBest, press - 0.5, 0.44); hand.tap(press);
    tl.to(best, { scale: 0.94, duration: 0.09, yoyo: true, repeat: 1 }, press);
    const go = press + 0.17, bar = [...cards, now, ...steps, one('.head')];
    hand.hide(go + 0.1);
    tl.to(asks('first').all, { autoAlpha: 0, y: -4 * U, duration: 0.26, ease: 'power2.in' }, go).to(best, { autoAlpha: 0, y: -3 * U, duration: 0.22, ease: 'power2.in' }, go + 0.02);
    tl.to(bar, { y: `-=${14 * U}`, duration: 0.36, ease: 'power2.in' }, go);
    if (!tall) tl.to(fits, { x: -20 * U, duration: 0.3, ease: 'power2.in' }, go);
    tl.to(q('.who'), { autoAlpha: 0, duration: 0.15 }, go);
    const won = top(s.both).slice(0, 3), P = G.podium, lands = [w('podium', 'best') + 0.02, w('podium', 'your') - 0.12, w('podium', 'see') - 0.22];
    top(s.both).slice(3).forEach((id, i) => leave(id, G.line[3 + i], go));
    won.forEach((id, i) => {
      const st = one(`.st${i}`), x = at({ ...P[i], base: G.floor }), land = lands[i], start = go + 0.16 + (2 - i) * 0.08, el = car(id), sink = w('back', 'Changed') - (tall ? 0.06 : 0.1 - i * 0.05), up = start + 0.32;
      const pot = one(`.st${i} .pot`);
      tl.fromTo(pot, { '--v': 0 }, { '--v': s.both.pts[id], duration: land - up + 0.3, ease: 'sine.out' }, up); tally(pot, 0, s.both.pts[id], up, land - up + 0.3); starts.push(() => { pot.textContent = '0'; });
      tl.to(body(id), { scaleY: 0.95, duration: 0.08 }, land + 0.14).to(body(id), { scaleY: 1, duration: 0.32, ease: 'back.out(3)' }, land + 0.22);
      // three small jumps, the winner last and highest, before the reasons are read
      const hop = w('podium', 'three') + 0.38 + (2 - i) * 0.12;
      tl.to(body(id), { y: (i ? -0.9 : -1.6) * U, duration: 0.15, ease: 'power2.out' }, hop).to(body(id), { y: 0, duration: 0.17, ease: 'power2.in' }, hop + 0.15);
      tl.to(body(id), { scaleY: 0.96, duration: 0.07 }, hop + 0.31).to(body(id), { scaleY: 1, duration: 0.26, ease: 'back.out(3)' }, hop + 0.38);
      // "Changed your mind?" On a phone the whole podium drops out of the picture and the list of answers takes its place.
      const drop = (y: number) => { tl.fromTo(st, { y: 0 }, { y: 54 * U, duration: 0.5, ease: 'power2.in', immediateRender: false }, sink + i * 0.03).fromTo(el, { y }, { y: y + 54 * U, duration: 0.5, ease: 'power2.in', immediateRender: false }, sink + i * 0.03); };
      if (!tall) rock(id, sink + 0.36, i % 2 ? 1 : -1, 1.4);
      if (tall && !i) {
        // a phone has the winner on top: it waits there, jumps, and its card unfolds under the wheels
        const y = at({ ...P[0], base: P[0].top + 1.3 }).y;
        tl.to(el, { x: x.x, scale: x.scale, duration: 0.44, ease: 'power2.inOut' }, land - 0.3).to(el, { y: y - 4 * U, duration: 0.26, ease: 'power2.out' }, land - 0.3).to(el, { y, duration: 0.18, ease: 'power2.in' }, land - 0.04);
        const roll = (k: number) => `inset(0% 0% ${k}% 0% round ${2.8 * U}px)`;
        gsap.set(st, { autoAlpha: 0, clipPath: roll(100) });
        tl.set(st, { autoAlpha: 1 }, land - 0.02).fromTo(st, { clipPath: roll(88) }, { clipPath: roll(0), duration: 0.42, ease: 'power3.out', immediateRender: false }, land - 0.02);
        drop(y);
        return;
      }
      tl.to(el, { x: x.x, scale: x.scale, y: x.y, duration: 0.42, ease: 'power2.inOut' }, go);
      // the stand comes up through the floor and lifts the car with it
      const under = G.H + (tall ? 6.5 : 2), m = { top: under }, setY = gsap.quickSetter(el, 'y', 'px');
      const lift = () => { gsap.set(st, { y: (m.top - P[i].top) * U }); setY((Math.min(G.floor, m.top + 1.3) - G.H) * U); };
      gsap.set(st, { y: (under - P[i].top) * U });
      tl.to(m, { top: P[i].top, duration: land - start - 0.3, ease: 'power3.out', onUpdate: () => { if (tl.time() >= go + 0.42 || m.top < G.floor) lift(); else gsap.set(st, { y: (m.top - P[i].top) * U }); } }, start + 0.3);
      // when it stops, the car carries on for a moment
      tl.to(body(id), { y: -1.5 * U, duration: 0.16, ease: 'power2.out' }, land - 0.2).to(body(id), { y: 0, duration: 0.18, ease: 'power2.in' }, land - 0.04);
      if (tall) drop(at({ ...P[i], base: P[i].top + 1.3 }).y); else tl.to(m, { top: under, duration: 0.5, ease: 'power2.inOut', onUpdate: lift }, sink);
    });
    tl.fromTo(q('.won i'), { yPercent: 115, rotation: 5 }, { yPercent: 0, rotation: 0, duration: 0.55, ease: 'back.out(1.6)', stagger: 0.05 }, w('podium', 'best') + 0.04);
    gsap.set(one('.won'), { autoAlpha: 0 }); tl.set(one('.won'), { autoAlpha: 1 }, w('podium', 'best') + 0.04);
    // the reasons are marked with a pen, the winner's first
    const marks = q('.stand mark'), pens = [w('podium', 'exactly') - 0.06, w('podium', 'why') - 0.02, w('podium', 'they') + 0.08, w('podium', 'won') + 0.04];
    marks.forEach((el, i) => {
      // the pen runs from word to word and needs longer for a long one
      const inks = Array.from(el.querySelectorAll('.ink')), all = el.textContent!.length + 1;
      let t = pens[i] ?? pens[3];
      inks.forEach((x) => { const d = (0.44 * (x.textContent!.length + 1)) / all; tl.fromTo(x.firstChild, { scaleX: 0 }, { scaleX: 1, duration: d, ease: 'none' }, t); t += d; });
    });
    tl.to(body(won[0]), { y: -1.7 * U, rotation: -1.6, duration: 0.2, ease: 'power2.out' }, w('podium', 'won')).to(body(won[0]), { y: 0, rotation: 0, duration: 0.24, ease: 'bounce.out' }, w('podium', 'won') + 0.2);

    // the camera leans in while the reasons are read, and back out when the mind is changed
    tl.to(one('.page'), { scale: tall ? 1.02 : 1.035, transformOrigin: tall ? '50% 10%' : '50% 62%', duration: w('back', 'Changed') - w('podium', 'and') + 0.4, ease: 'sine.inOut' }, w('podium', 'and') - 0.45).to(one('.page'), { scale: 1, duration: 0.45, ease: 'power2.inOut' }, w('back', 'Changed') - 0.04);

    /* ---------- 5. Changed your mind? ---------- */
    const ch = w('back', 'Changed'), back = w('back', 'back') + 0.03;
    tl.to(one('.won'), { autoAlpha: 0, y: -4 * U, duration: 0.22, ease: 'power2.in' }, ch - 0.2);
    tl.set(dones, { scaleX: 1 }, ch - 0.3).set(saids, { autoAlpha: 1 }, ch - 0.31).set(now, { autoAlpha: 0 }, ch - 0.3).set(of, { textContent: 'Your result' }, ch - 0.3);
    const q1 = back + 0.12, last = 'last' in G ? G.last : G.row;
    if (tall) {
      const rows = q('.li');
      tl.to(bar, { y: `+=${14 * U}`, duration: 0.5, ease: 'back.out(1.5)' }, ch + 0.06);
      gsap.set([one('.list'), ...rows], { autoAlpha: 0 });
      tl.fromTo(one('.list'), { y: 54 * U, autoAlpha: 1 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: 'back.out(0.6)', immediateRender: false }, ch + 0.14);
      tl.fromTo(rows, { x: 5 * U, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.32, ease: EASE, stagger: 0.045, immediateRender: false }, ch + 0.28);
      hand.go(hand.of(rows[0], 0.8, 0.62), back - 0.6, 0.54); hand.tap(back);
      tl.to(rows[0], { scale: 0.96, duration: 0.09, yoyo: true, repeat: 1 }, back).to(one('.list'), { y: 54 * U, duration: 0.26, ease: 'power2.in' }, q1 - 0.03);
      tl.set(now, { x: slot(7) * U, autoAlpha: 1 }, back + 0.02); runTo(7, 0, back + 0.02);
      tl.set(dones[0], { scaleX: 0 }, q1);
    } else {
      // the eight steps of the bar come back down as cards, with the answers on them, and the one that is tapped opens again
      tl.set([...steps, now], { y: (i, el) => (el === now ? L.y : L.y + 1.5) * U, autoAlpha: 0 }, ch - 0.3).set(saids[0], { autoAlpha: 0 }, ch - 0.3);
      cards.forEach((el, i) => {
        const [cx, cy] = D.at(i), t = ch + 0.1 + (i % 4) * 0.05 + (i < 4 ? 0.12 : 0), up5 = -(D.h + 3) * U, y = (cy - D.h / 2) * U, f = back + (i > 3 ? 0.03 + (i - 4) * 0.012 : i ? 0.08 + i * 0.012 : 0.12), txt = el.querySelector('p')!;
        tl.set(el, { x: (cx - D.w / 2) * U, y: up5, width: D.w * U, height: D.h * U, borderRadius: 1.9 * U, rotation: -tilt[i] * 1.6, '--sh': 0.14, zIndex: 47 - i }, ch - 0.3).set(el.querySelector('.soft'), { autoAlpha: 0 }, ch - 0.3).set(dones[i], { height: L.h * U, bottom: 'auto' }, ch - 0.3).set(txt, { autoAlpha: 1 }, ch - 0.3);
        tl.to(el, { y, duration: 0.5, ease: 'back.out(1.35)' }, t).to(el, { rotation: tilt[i] * 0.4, duration: 0.7, ease: 'back.out(2.4)' }, t + 0.06);
        tl.to(el, { y: y + (i % 2 ? -0.45 : 0.45) * U, duration: f - t - 0.52, ease: 'sine.inOut' }, t + 0.5);
        tl.to(txt, { autoAlpha: 0, duration: 0.1 }, f);
        tl.to(el, { x: slot(i) * U, y: L.y * U, width: sw * U, height: L.h * U, borderRadius: L.h * 0.5 * U, rotation: 0, '--sh': 0, duration: 0.34, ease: 'power2.inOut' }, f);
        tl.to(steps[i], { autoAlpha: 1, duration: 0.2 }, f + 0.28);
      });
      const [bx, by] = D.at(0), hot = cards[0].querySelector('.hot')!;
      hand.go({ x: (bx + D.w * 0.24) * U, y: (by + D.h * 0.2) * U }, back - 0.6, 0.54); hand.tap(back);
      tl.to(cards[0], { scale: 0.94, duration: 0.08, yoyo: true, repeat: 1 }, back).fromTo(hot, { autoAlpha: 1, clipPath: 'circle(0% at 74% 70%)' }, { autoAlpha: 1, clipPath: 'circle(150% at 74% 70%)', duration: 0.22, ease: 'power2.out', immediateRender: false }, back + 0.02);
      tl.set(cards[0], { color: 'var(--on-accent)' }, back + 0.06);
      tl.set(of, { textContent: `1 of ${STEPS.length}` }, q1);
    }
    tl.fromTo(asks('budget').all, { x: -10 * U, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.36, ease: EASE, immediateRender: false }, q1 + 0.18);
    tl.to(fits, { x: 0, duration: 0.4, ease: EASE }, q1 + 0.02);
    won.forEach((id, i) => {
      if (tall) enter(id, G.row[i], q1 + 0.08 + i * 0.04, 10 - i, 0.45);
      else { tl.to(car(id), { ...at(last[i]), duration: 0.42, ease: 'power2.inOut' }, q1 - 0.1 + i * 0.03); place(id, i, q1 + 0.05); }
    });
    const any = w('back', 'any') + 0.05, hold = drag(s.low, HIGH, any, 0.36);
    hand.go(hold, any - 0.4, 0.3);
    tally(n, s.both.n, s.again.n, any + 0.1, 0.4);
    if (tall) reorderSmall(); else { rescore(s.both, s.again, any + 0.16); reorder(s.both, s.again, last, any + 0.2, any + 0.16, 0.58); }
    repaint(s.both, s.again, any + 0.3, 0.42);
    hand.hide(any + 0.62);
    starts.forEach((f) => f());
    function reorderSmall() {
      const was = won, next = top(s.again);
      s.cast.forEach((id) => {
        const i = was.indexOf(id), j = next.indexOf(id);
        if (i < 0 && j >= 0) enter(id, G.row[j], any + 0.24, 12, 0.6, true);
        else if (i >= 0 && j < 0) leave(id, G.row[i], any + 0.2, 0.4);
        else if (i >= 0 && i !== j) { tl.to(car(id), { ...at(G.row[j]), duration: 0.5, ease: 'power2.inOut' }, any + 0.24); rock(id, any + 0.6, 1, 1.2); }
      });
    }
  },
};
export default scene;

/** An answer is pressed: colour spreads from the finger and the tick appears. */
function pressed({ tl }: PlayTools, el: Element, t: number) {
  tl.to(el, { scale: 0.94, duration: 0.09, ease: 'power2.out' }, t).to(el, { scale: 1, duration: 0.32, ease: 'back.out(3)' }, t + 0.09);
  tl.fromTo(el.querySelector('.wash'), { clipPath: 'circle(0% at 74% 84%)' }, { clipPath: 'circle(150% at 74% 84%)', duration: 0.3, ease: 'power2.out' }, t + 0.03);
  tl.set(el, { attr: { 'data-on': '1' } }, t + 0.08);
  tl.fromTo(el.querySelector('em svg'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, t + 0.12);
}

/** The pointer, moving in soft curves. Places are measured before anything has moved. */
function handOf({ tl, q, root }: PlayTools) {
  const el = q('.f-cursor')[0], ring = q('.f-cursor i')[0], base = root.getBoundingClientRect(), k = base.width / root.clientWidth || 1;
  gsap.set(el, { autoAlpha: 0, x: root.clientWidth * 0.8, y: root.clientHeight * 1.05 });
  return {
    el,
    of: (target: Element, dx = 0.5, dy = 0.6) => { const r = target.getBoundingClientRect(); return { x: (r.left - base.left + r.width * dx) / k, y: (r.top - base.top + r.height * dy) / k }; },
    go(to: { x: number; y: number }, t: number, d: number) { tl.to(el, { autoAlpha: 1, duration: Math.min(0.2, d) }, t).to(el, { x: to.x, duration: d, ease: 'power2.inOut' }, t).to(el, { y: to.y, duration: d, ease: 'power3.inOut' }, t); },
    tap(t: number) { tl.to(el, { scale: 0.8, duration: 0.09, yoyo: true, repeat: 1 }, t - 0.02).fromTo(ring, { scale: 0, opacity: 0.5 }, { scale: 1.1, opacity: 0, duration: 0.5, ease: 'power2.out' }, t); },
    grab(t: number, until: number) { tl.to(el, { scale: 0.84, duration: 0.1 }, t).to(el, { scale: 1, duration: 0.14 }, until); },
    hide(t: number) { tl.to(el, { autoAlpha: 0, duration: 0.2 }, t); },
  };
}
