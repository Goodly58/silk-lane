/**
 * Welcome to Silk Lane. One drive, no cuts.
 * The lane plays the lead, and a green Zeekr X drives on it. It pulls the name in, it is too expensive for the first answer and drops back,
 * the search brings it back, and in the end the lane curls up into a ring that carries it round, one angle after the other.
 * Everything that is counted, left out or put in order here is worked out with the code of the page itself.
 */
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import gsap from 'gsap';
import type { CSSProperties, ReactNode } from 'react';
import { onPath, standWords } from '@/features/car/angles';
import { answersOf, budgetOptions, fitting, POWERS, seatOptions, type Choice } from '@/features/home/sentence';
import { priceOf } from '@/features/home/shown';
import { DEFAULT_ANSWERS, scoreWord, weightsFor } from '@/lib/engine';
import { int } from '@/lib/format';
import { PAINT, paintStyle } from '@/lib/paint';
import { angleLabel, type Photo } from '@/lib/photos';
import { cutSrc, type Pic } from '@/lib/pictures';
import { $scores, type Loaded } from '@/stores';
import { Cast, Cursor, EASE, Film, FPot, paintOf, Scene, scoreNow, sideOf, tint } from '../kit';
import type { TourScene } from '../types';
import './home.css';

const HERO = 'zeekr-x', TYPED = 'zeekr', NAME = 'Silk Lane';
/** Not one of the three pictures a card can choose from, so it is named here. */
const REAR: Pic = { file: 'zeekr-x-rear', w: 974, h: 733, angle: 'rear', facing: null };
/** How wide the car is in each picture when it stands in front, compared with its side. This keeps it the same size from every angle. */
const WIDTH: Partial<Record<string, number>> = { front34: 0.79, side: 1, rear: 0.58, rear34: 0.78 };
/** Where the camera stands for each picture, in the drawing of the car page: 0 is in front, 180 behind. It walks round the left side, and all the way back. */
const ROUND = [-40, -90, -180, -220, -400];
/** Some photos were taken a little from the front, so one wheel hangs lower. [height of the photo, degrees, where the low wheel is] puts both on the lane. */
const LEVEL: Record<string, [number, number, number]> = { 'aito-5': [396, 1.4, 30], 'smart-3': [464, 3.6, 34], 'byd-seal': [331, 2.9, 26], 'zeekr-x': [415, 0.6, 26] };

/* ---------- where things stand, in film units from the top left. The wide picture is 100 by 56, the tall one 49 by 61 ---------- */
interface Box { x: number; y: number; w: number; h: number }
/** One search result: the card itself, and what lies inside it, measured from its own corner. The third number is the size. */
interface Lay { card: (i: number) => Box; tile: Box; name: [number, number, number]; from: [number, number, number]; amount: [number, number, number]; pot: [number, number, number] }
interface Plan {
  W: number; H: number;
  /** the lane: how low it lies in front and at the back once it is a ring, how small things are back there, and how far the ring reaches to the side */
  front: number; back: number; far: number; side: number;
  land: [number, number]; sun: [number, number, number]; hill: [number, number, number];
  start: { y: number; x: number; w: number; run: number; tow: number; word: [number, number] };
  floor: number; upper: number; edge: number;
  box: Box; box2: Box; list: Lay; big: Lay; view: number; drop: number;
}
const WIDE: Plan = {
  W: 100, H: 56.25, front: 50.4, back: 25.5, far: 0.4, side: 35.5,
  land: [37, 45], sun: [89.5, 34.2, 7.5], hill: [3.7, 64, 27],
  start: { y: 38, x: 17, w: 25, run: 55, tow: 70, word: [33, 95] },
  floor: 51.2, upper: 40.2, edge: 4.5,
  box: { x: 20, y: 4.4, w: 60, h: 8.4 }, box2: { x: 20, y: 3, w: 60, h: 6.8 },
  list: { card: (i) => ({ x: 20, y: 14.1 + i * 9.7, w: 60, h: 9 }), tile: { x: 1, y: 1, w: 14.5, h: 7 }, name: [17.4, 1.2, 3], from: [17.4, 5.1, 2.1], amount: [22.4, 5.1, 2.1], pot: [51.9, 1.1, 6.8] },
  big: { card: (i) => ({ x: 5 + i * 22.75, y: 11.6, w: 21.75, h: 41.2 }), tile: { x: 1, y: 1, w: 19.75, h: 14.4 }, name: [1.9, 28.9, 2.9], from: [1.9, 32.7, 2], amount: [1.9, 35.5, 2.3], pot: [1.8, 16.9, 10.9] },
  view: 43, drop: 2.6,
};
const TALL: Plan = {
  W: 48.78, H: 60.97, front: 54, back: 28, far: 0.42, side: 13.3,
  land: [38, 47], sun: [37.5, 37.4, 6.4], hill: [2.4, 33, 14],
  start: { y: 37, x: 9.8, w: 15.6, run: 23, tow: 32, word: [19.4, 47] },
  floor: 56.6, upper: 45.9, edge: 2.2,
  box: { x: 2.4, y: 3, w: 44, h: 7 }, box2: { x: 2.4, y: -10, w: 44, h: 7 },
  list: { card: (i) => ({ x: 2.4, y: 11.3 + i * 11.6, w: 44, h: 10.8 }), tile: { x: 1, y: 1, w: 13.6, h: 8.8 }, name: [15.9, 1.8, 2.9], from: [15.9, 6, 2.2], amount: [21.5, 6, 2.2], pot: [35.5, 1.8, 7.2] },
  big: { card: (i) => ({ x: 2.4, y: 5 + i * 13.05, w: 44, h: 12.2 }), tile: { x: 1, y: 1, w: 13.6, h: 10.2 }, name: [15.9, 0.7, 2.9], from: [15.9, 4.7, 2.2], amount: [15.9, 7.7, 2.2], pot: [33.2, 1.4, 9.4] },
  view: 32.4, drop: 2.6,
};

const n = (v: number) => `calc(var(--u) * ${v})`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lay = ([x, y, size]: [number, number, number]) => ({ left: 0, top: 0, '--s': size, '--x': x, '--y': y }) as CSSProperties;

/* ---------- facts: worked out while the picture is drawn, used by "play" ---------- */
interface Driver { id: string; L: number; ratio: number; tilt: [number, number]; role: 'budget' | 'seats' | 'fuel' | 'stay'; place: number }
interface Hit { id: string; name: string; from: boolean; amount: string; score: number; ratio: number; paint: CSSProperties }
interface Facts { choice: Choice; counts: number[]; crew: Driver[]; best: { name: string; words: string; score: number }; hits: Hit[]; hero: number; views: (Pic & { wide: number })[]; paint: ReturnType<typeof paintOf>; bestPaint: ReturnType<typeof paintOf> }
let facts: Facts;

function collect(data: Loaded, tall: boolean): Facts {
  const main = (r: { car: { id: string; base: { id: string } | null } }) => r.car.base?.id ?? r.car.id;
  const ask = (c: Choice) => { const q = answersOf(c, DEFAULT_ANSWERS); return fitting(data.cars, q, weightsFor(q)); };
  // The sentence begins with everything open, and is answered from left to right. The Zeekr has to be too expensive for the first answer.
  const open: Choice = { budget: 0, seats: '', power: 'any' };
  const budget = [150000, 125000, 100000].find((b) => !ask({ ...open, budget: b }).some((r) => main(r) === HERO)) ?? 150000;
  const steps = [open, { ...open, budget }, { budget, seats: '5', power: 'any' as const }, { budget, seats: '5', power: 'bev' as const }], lists = steps.map(ask), ids = lists.map((l) => new Set(l.map(main)));
  // Everybody drives to the left, so a car needs a side picture with its nose on that side. Photos get replaced, so there is always a next choice.
  const side = (id: string) => sideOf(data, id), can = (id: string) => !!data.byId[id] && !!side(id) && side(id)!.facing !== 'right';
  const taken = new Set([HERO]);
  const find = (likes: string[], test: (id: string) => boolean) => { const id = [...likes, ...Object.keys(data.byId)].find((x) => can(x) && !taken.has(x) && test(x)); if (id) taken.add(id); return id; };
  const order = lists[3].map(main), first = order.find(can) ?? order[0];
  taken.add(first);
  const stay = (likes: string[]) => find(likes, (id) => ids[3].has(id));
  const second = stay(['geely-ex5', ...order]), third = stay(order), dear = tall ? undefined : find(['aito-5', 'byd-shark6'], (id) => ids[0].has(id) && !ids[1].has(id));
  const seats = find(['gac-gs8', 'soueast-s07'], (id) => ids[1].has(id) && !ids[2].has(id)), thirsty = (likes: string[]) => find(likes, (id) => ids[2].has(id) && !ids[3].has(id)), fuel = thirsty(['mg-one', 'deepal-s07']), fuel2 = tall ? undefined : thirsty(['jetour-dashing', 'mg-zs']);
  const crew = (tall ? [HERO, fuel, seats, third, second, first] : [HERO, fuel, dear, second, seats, fuel2, first, third]).flatMap((id): Driver[] => {
    const p = id && side(id);
    if (!id || !p) return [];
    const level = LEVEL[id];
    return [{ id, L: data.byId[id].L ?? 4600, ratio: p.h / p.w, tilt: level?.[0] === p.h ? [level[1], level[2]] : [0, 50], role: id === HERO || id === dear ? 'budget' : id === seats ? 'seats' : id === fuel || id === fuel2 ? 'fuel' : 'stay', place: order.indexOf(id) + 1 }];
  });
  const won = lists[3].find((r) => main(r) === first)!, place = order.indexOf(first);
  // What the search shows for "zeekr", in its own order. The voice talks about prices, so only cars that have one.
  const total = (id: string) => $scores.get()[id]?.total ?? 0;
  const found = data.cars.filter((c) => `${c.name} ${c.brand.name}`.toLowerCase().includes(TYPED) && c.priceFrom != null).sort((a, b) => total(b.id) - total(a.id)).slice(0, 4);
  const hits = found.map((c): Hit => {
    const p = data.pics[c.id]?.hero;
    return { id: c.id, name: c.name, from: !c.trims || c.trims.length > 1, amount: c.priceFrom == null ? 'Price not out yet' : int(c.priceFrom), score: scoreNow(c.id), ratio: p ? p.h / p.w : 0.5, paint: paintOf(data, c.id) };
  });
  const pics = data.pics[HERO], views = [pics?.hero, pics?.side, REAR, pics?.rear].map((p) => { const v = p ?? pics?.hero ?? REAR; return { ...v, wide: WIDTH[v.angle ?? 'side'] ?? 0.8 }; });
  return {
    choice: steps[3], counts: lists.map((l) => l.length), crew, hits, hero: Math.max(0, hits.findIndex((x) => x.id === HERO)), views, paint: paintOf(data, HERO), bestPaint: paintOf(data, first),
    best: { name: data.byId[first].name, score: Math.round(won.total), words: `${place === 0 ? 'Best match' : `Number ${place + 1}`}, ${priceOf(won.car)}` },
  };
}

/** One choice in the sentence: a pill with a drum of all its options inside. */
const Pill = ({ k, options }: { k: string; options: { label: string }[] }) => (
  <span className={`pill ${k}`}><i className="focus" /><span className="win"><span className="drum">{options.map((o) => <b key={o.label}>{o.label}</b>)}</span></span><ChevronDown className="i" /></span>
);
const Roll = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`roll ${className}`}><b>{children}</b></span>;

const scene: TourScene = {
  view: ({ data, tall }) => {
    const L = tall ? TALL : WIDE;
    facts = collect(data, tall);
    const { crew, best, hits, views } = facts, hero = data.byId[HERO];
    const ask = { a: <><span>I can spend</span><Pill k="budget" options={budgetOptions(0)} /></>, b: <><span>and need</span><Pill k="seats" options={seatOptions('')} /></>, c: <><span>It runs on</span><Pill k="fuel" options={POWERS} /></>, seats: <span>seats.</span> };
    return (
      <Film tall={tall} className="t-home" style={paintStyle(PAINT.sand)}>
        <Scene name="all">
          <div className="set">
            <svg className="land" viewBox={`0 0 ${L.W} ${L.H}`} aria-hidden="true">
              {/* The rear was photographed in warm studio light. This is a white balance: a little less red, so it is the same green car as in the other pictures. */}
              <filter id="home-daylight" colorInterpolationFilters="sRGB"><feColorMatrix values="0.576 0.24 0.024 0 0 0.089 0.921 0.03 0 0 0.09 0.303 0.667 0 0 0 0 0 1 0" /></filter>
              <circle className="sun paint" r={L.sun[2]} /><path className="dune far" /><path className="dune" /><path className="road two" /><path className="road" /><path className="marks" /><path className="rope" />
            </svg>

            {/* the name, and what this is */}
            <h2 className="f-h name">{NAME.split('').map((c, i) => <span key={i} className={c === ' ' ? 'gap' : 'ch'}>{c === ' ' ? '\u00a0' : c}</span>)}<i className="base" /></h2>
            <p className="f-t tag">{['The', 'Chinese', 'car', 'decider', 'for', 'the', 'UAE'].map((w, i) => <Roll key={i} className={i === 4 ? 'turn-line' : ''}>{w}</Roll>)}</p>

            {/* the sentence of the page */}
            {tall ? <>{[ask.a, <>{ask.b}{ask.seats}</>, ask.c].map((x, i) => <p key={i} className={`f-t ask q${i}`}>{x}</p>)}</> : <><p className="f-t ask q0">{ask.a}{ask.b}</p><p className="f-t ask q1">{ask.seats}{ask.c}</p></>}
            <div className="f-btn go">See the <span className="count">{facts.counts[0]}</span> cars that fit <ArrowRight className="i" /></div>

            {crew.map((c) => <Cast key={c.id} data={data} id={c.id} view="side" className="crew" style={{ '--lean': `${c.tilt[0]}deg`, '--low': `${c.tilt[1]}%` } as CSSProperties} />)}
            {crew.map((c, i) => c.role === 'stay' && c.place > 1 && <span key={c.id} className="f-t place" data-i={i}>Number {c.place}</span>)}
            <div className="f-card best"><FPot v={0} /><span className="what"><strong className="f-t">{best.name}</strong><small>{tall ? best.words.split(',')[0] : best.words}</small></span><ArrowRight className="i" /></div>

            {/* the search */}
            {hits.map((x, i) => (
              <div key={x.id} className="hit" data-i={i}>
                <span className="tile paint" style={x.paint}><Cast data={data} id={x.id} /></span>
                <strong className="nm" style={lay(L.list.name)}>{x.name}</strong>
                {x.from && <span className="from" style={lay(L.list.from)}>From</span>}
                <span className="amount" style={lay(L.list.amount)}><b className="aed"><i />AED</b> {x.amount}</span>
                <span className="hp" style={{ '--s': L.big.pot[2] } as CSSProperties}><FPot v={0} /></span>
                {!tall && <><span className="f-t of">out of<br />100</span><span className="f-t verdict">{scoreWord(x.score)}</span></>}
              </div>
            ))}
            <div className="box"><Search className="i" /><span className="hint one">Or search by name</span><span className="hint two">Car, brand or question</span><span className="typed" /><i className="caret" /></div>

            {/* the car, opened */}
            <div className="cover paint" style={facts.paint as CSSProperties} />
            <h3 className="f-h title"><Roll>{hero?.name}</Roll></h3>
            <div className="walk">
              <svg className="map" viewBox="-32 -26 152 108" aria-hidden="true">
                <rect className="body" x="0" y="8" width="88" height="40" rx="13" />
                <path className="glass" d="M60 13c5 8 5 22 0 30l-10-3c3-7 3-17 0-24zM10 14h6v28h-6c-2-9-2-19 0-28zM21 13h24v3H21zM21 40h24v3H21z" />
                {views.map((_, i) => { const s = onPath(ROUND[i]); return <circle key={i} className="spot" cx={s.x} cy={s.y} r="2.6" />; })}
                <g className="eye-at"><path className="cone" d="M0 0 30-13.500a33 33 0 0 1 0 27z" /><circle className="eye" r="6.500" /></g>
              </svg>
              <div className="words">{[...views, views[0]].map((v, i) => <p key={i}><strong className="f-t">{angleLabel(v.angle ?? 'front34')}</strong>{i === views.length && <small>{standWords(v as unknown as Photo)}</small>}</p>)}</div>
            </div>
            {views.map((v, i) => <span key={i} className="f-car view" data-i={i} style={{ width: n(L.view * v.wide) }}><span className="car"><img style={v.angle === 'rear' ? { filter: 'url(#home-daylight)' } : undefined} src={cutSrc(v.file, tall ? 's' : 'l')} width={v.w} height={v.h} alt="" loading="eager" /></span></span>)}
            <Cursor />
          </div>
        </Scene>
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, clock: c, tall } = p, L = tall ? TALL : WIDE, one = <T extends Element = HTMLElement>(s: string) => q<T>(s)[0];
    const set = one('.set'), { crew, counts, hits, hero, views, choice, best: best$ } = facts;
    // One unit in pixels, and the free space beside the picture on a short phone
    const U = set.offsetWidth / L.W, edge = Math.max(0, one('.film').offsetWidth / U - L.W) / 2, W = (s: string, w: string, nth?: number) => c.word(s, w, nth);
    /** Where something lies in the picture before it moves, in units */
    const spot = (el: HTMLElement): Box => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e && e !== set; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return { x: x / U, y: y / U, w: el.offsetWidth / U, h: el.offsetHeight / U }; };
    const foot = { transformOrigin: '50% 100%' };
    gsap.set(one('.f-scene'), { autoAlpha: 1 });

    /* ==================== the drawing: a few numbers say where everything is, and draw() puts that on the page ==================== */
    const sideScale = 1 / (1 + (1 / L.far - 1) / 2), near = L.side / (sideScale * (1 / L.far - 1) / 2), R = (near * (1 / L.far - 1)) / 2, K = (L.front - L.back) / (1 - L.far), eye = L.front - K, half = Math.PI * R, mid = L.W / 2;
    const S = { y: L.start.y, thick: 3.2, tip: 0, tow: L.start.tow, rope: 1, hill: L.hill[0], z: L.start.w / crew[0].L, go: 0, land: L.start.y - L.land[1] + 2, sun: 1, sunX: 0, upper: 0, curl: 0, step: 0, open: 0 };
    const C = crew.map((x, i) => ({ x: i ? L.W + edge + 24 + i * 17 : L.start.x + L.start.run, y: 0, k: 1, up: 0, top: 0, L: x.L }));
    const O = { x: 0, y: 0, k: 0.4 };
    const chars = q('.name .ch'), T = chars.map(() => ({ m: 0, r: 0 })), pots = [...hits, best$].map(() => ({ v: 0 })), won = pots[hits.length];

    const hill = (x: number) => S.hill * Math.exp(-(((x - L.hill[1]) / L.hill[2]) ** 2));
    /** A point of the lane: how far along it (0 is the middle of the picture) and how far to its near side. The lane lies flat, and "curl" bends it into a ring. */
    const lane = (s: number, side = 0) => {
      const k = S.curl / R, a = k * s, X = (k < 1e-5 ? s : Math.sin(a) / k) + side * Math.sin(a), Z = (k < 1e-5 ? 0 : (1 - Math.cos(a)) / k) - side * Math.cos(a), size = near / (near + Z), x = mid + X * size;
      return { x, y: eye + K * size + (S.y - L.front) - (S.curl > 0.001 ? 0 : hill(x)), size };
    };
    const f = (v: number) => v.toFixed(2), at = (o: { x: number; y: number }) => `${f(o.x)} ${f(o.y)}`;
    const road = one<SVGPathElement>('.road:not(.two)'), two = one<SVGPathElement>('.road.two'), marks = one<SVGPathElement>('.marks'), rope = one<SVGPathElement>('.rope'), dunes = q<SVGPathElement>('.dune'), sun = one<SVGCircleElement>('.sun');
    const cars = q('.crew'), views$ = q('.view'), tall$ = crew.map((x) => 20 * x.ratio), pot$ = [...q('.hp .pot'), one('.best .pot')], camera = one<SVGGElement>('.eye-at');
    crew.forEach((x, i) => { cars[i].style.width = `${20 * U}px`; cars[i].style.height = `${20 * x.ratio * U}px`; });
    const viewH = views.map((v) => (L.view * v.wide * v.h) / v.w), GAP = (2 * half) / 48;
    const base = one('.name .base'), nameTop = one('.name').offsetTop, line = (nameTop + base.offsetTop + base.offsetHeight) / U;
    const rest = chars.map((el) => ({ x: (el.offsetLeft + el.offsetWidth / 2) / U, w: el.offsetWidth / U })), left = rest[0].x - rest[0].w / 2, right = rest[rest.length - 1].x + rest[rest.length - 1].w / 2, grow = (L.start.word[1] - L.start.word[0]) / (right - left);
    chars.forEach((el) => { el.style.transformOrigin = `50% ${line * U - nameTop - el.offsetTop}px`; });
    const inTrain = (i: number) => L.start.word[0] + (rest[i].x - left) * grow;

    const draw = () => {
      const from = Math.max(-half, S.tip - mid), to = half, w = ((S.thick * near) / K) / 2, M = 72, outer: string[] = [], inner: string[] = [];
      for (let i = 0; i <= M; i++) { const s = lerp(from, to, i / M); outer.push(at(lane(s, w))); inner.push(at(lane(s, -w))); }
      const tip = [150, 120, 90, 60, 30].map((a) => at(lane(from - Math.sin((a * Math.PI) / 180) * w * 0.34, w * Math.cos((a * Math.PI) / 180) * -1)));
      road.setAttribute('d', `M${outer.join('L')}L${inner.reverse().join('L')}${S.curl ? '' : `L${tip.reverse().join('L')}`}Z`);
      const shift = S.go - (S.step * half) / 2, dash: string[] = [], thin = w * 0.09, long = GAP * 0.22;
      for (let i = -24; i < 24; i++) { const s = i * GAP + ((((shift % GAP) + GAP) % GAP)); if (s < from + long) continue; dash.push(`M${at(lane(s - long, thin))}L${at(lane(s + long, thin))}L${at(lane(s + long, -thin))}L${at(lane(s - long, -thin))}Z`); }
      // the second lane, further away
      const y2 = L.upper, h = tall ? 2.3 : 2.7, start2 = L.W + edge - S.upper * (L.W + edge * 2);
      two.setAttribute('d', S.upper > 0.001 ? `M${f(start2)} ${f(y2 - h / 2)}H${f(L.W + edge)}V${f(y2 + h / 2)}H${f(start2)}Z` : '');
      if (S.upper > 0.001) for (let x = -edge - 4 + ((S.go * 0.86) % 6.4); x < L.W + edge; x += 6.4) if (x > start2) dash.push(`M${f(x)} ${f(y2 - 0.1)}h2.6v0.2h-2.6Z`);
      marks.setAttribute('d', dash.join(''));
      const dune = (y: number, a: number, long1: number, drift: number) => { const pts: string[] = []; for (let x = -edge - 1; x <= L.W + edge + 1.01; x += (L.W + 2 * edge + 2) / 40) pts.push(`${f(x)} ${f(y + S.land - a * Math.sin((x - drift) / long1) - a * 0.45 * Math.sin((x - drift) / (long1 * 0.43) + 1))}`); return `M${pts.join('L')}V${L.H + 20}H${-edge - 1}Z`; };
      dunes[0].setAttribute('d', dune(L.land[0], 2.2, tall ? 9 : 15, S.go * 0.16)); dunes[1].setAttribute('d', dune(L.land[1], 1.7, tall ? 13 : 23, S.go * 0.4 + 6));
      sun.setAttribute('cx', f(L.sun[0] + S.sunX + S.go * 0.05)); sun.setAttribute('cy', f(L.sun[1] + S.sun * (L.sun[2] * 2 + 8) + S.land));

      C.forEach((o, i) => {
        const x = o.x, wide = o.L * S.z * o.k, slope = (Math.atan2(hill(x - 1) - hill(x + 1), 2) * 180) / Math.PI, y = lerp(lane(x - mid).y, L.upper, o.up) + o.y + Math.sin(S.go * 0.42 + i * 2.1) * 0.09 * Math.min(1, S.go / 6);
        cars[i].style.transform = `translate(${(x - 10) * U}px,${(y - tall$[i]) * U}px) rotate(${slope}deg) scale(${wide / 20})`;
        cars[i].style.zIndex = String(6 + Math.round(o.top) - (o.up > 0.5 ? 2 : 0));
      });
      chars.forEach((el, i) => {
        const { m, r } = T[i], x0 = inTrain(i) + S.tow, slope = (Math.atan2(hill(x0 - 1) - hill(x0 + 1), 2) * 180) / Math.PI, x = lerp(x0, rest[i].x, m), y = lerp(lane(x0 - mid).y, line, m) - Math.max(0, 4 * m * (1 - m)) * 3;
        el.style.transform = `translate(${(x - rest[i].x) * U}px,${(y - line) * U}px) rotate(${lerp(slope, 0, m) + r}deg) scale(${lerp(grow, 1, m)})`;
      });
      const back = C[0].x + (C[0].L * S.z) / 2 - 0.4, hook = L.start.word[0] + S.tow + 0.5, ry = lane(back - mid).y - (tall ? 2.1 : 3.3);
      rope.setAttribute('d', S.rope > 0.02 && hook > back ? `M${f(back)} ${f(ry)}Q${f((back + hook) / 2)} ${f(ry + 1.1)} ${f(hook)} ${f(lane(hook - mid).y - (tall ? 2.1 : 3.3))}` : '');

      pots.forEach((o, i) => { pot$[i]?.style.setProperty('--v', String(o.v)); if (pot$[i]) pot$[i].textContent = o.v < 0.5 ? '' : String(Math.round(o.v)); });

      // the four pictures of the car stand on the lane, a quarter of the ring apart
      views$.forEach((el, i) => {
        let s = ((i - S.step) * half) / 2;
        while (s < -half * 0.75) s += 2 * half;
        const o = i === 0 && S.open < 1 ? { x: lerp(O.x, mid, S.open), y: O.y, size: O.k } : lane(s), wide = L.view * views[i].wide;
        el.style.transform = `translate(${(o.x - wide / 2) * U}px,${(o.y - viewH[i]) * U}px) scale(${o.size})`;
        el.style.zIndex = String(20 + Math.round(o.size * 20));
      });
      const k = Math.min(3, Math.floor(S.step)), at0 = onPath(lerp(ROUND[k], ROUND[k + 1], S.step - k));
      camera.setAttribute('transform', `translate(${f(at0.x)} ${f(at0.y)}) rotate(${f(at0.turn)})`);
    };
    tl.eventCallback('onUpdate', draw);

    /* ==================== movements used more than once. Two movements of the same thing never overlap, or dragging the film would show other pictures than playing it ==================== */
    const body = cars.map((el) => el.querySelector<HTMLElement>('.car')!), vbody = views$.map((el) => el.querySelector<HTMLElement>('.car')!);
    /** a car stops: it leans into it and settles */
    const settle = (el: Element, t: number, amp = 1.4, long = 0.7) => tl.to(el, { rotation: -amp, duration: 0.13, ease: 'power1.out', ...foot }, t).to(el, { rotation: 0, duration: long, ease: 'elastic.out(1,0.4)' }, t + 0.13);
    const squash = (el: Element, t: number, by = 0.08, long = 0.5) => tl.to(el, { scaleY: 1 - by, scaleX: 1 + by * 0.45, duration: 0.08, ease: 'power2.out', ...foot }, t).to(el, { scaleY: 1, scaleX: 1, duration: long, ease: 'elastic.out(1.1,0.42)' }, t + 0.08);
    const hop = (el: Element, t: number, high: number, by = 0.09, long = 0.5) => { tl.to(el, { scaleY: 1 - by, scaleX: 1 + by * 0.4, duration: 0.09, ease: 'power2.out', ...foot }, t - 0.09).to(el, { scaleY: 1.03, scaleX: 0.99, y: -high * U, duration: 0.16, ease: 'power2.out' }, t).to(el, { y: 0, scaleY: 1, scaleX: 1, duration: 0.15, ease: 'power2.in' }, t + 0.16); return squash(el, t + 0.31, by * 0.8, long); };
    // The pointer. The shared one measures things that have not moved yet, and here most of them do.
    const arrow = one('.f-cursor'), halo = one('.f-cursor i');
    const point = (x: number, y: number, t: number, duration = 0.5) => tl.to(arrow, { x: x * U, y: y * U, duration, ease: 'power2.inOut' }, t);
    const showArrow = (on: boolean, t: number) => tl.to(arrow, { autoAlpha: on ? 1 : 0, duration: 0.18, ease: 'none' }, t);
    const tap = (t: number, el?: Element) => { tl.to(arrow, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 }, t).fromTo(halo, { scale: 0, opacity: 0.55 }, { scale: 1, opacity: 0, duration: 0.5, ease: 'power2.out' }, t); if (el) tl.to(el, { scale: 0.94, duration: 0.08, yoyo: true, repeat: 1 }, t); };
    gsap.set(arrow, { autoAlpha: 0, x: L.W * 0.62 * U, y: L.H * 1.05 * U });

    /** Puts these cars behind each other on the two lanes, from left to right, as large as the picture allows. "lead" makes the first one larger and puts it in front. */
    const lanes = crew.map((_, i) => i % 2);
    const park = (list: number[], lead = 1) => {
      let rows = [0, 1].map((up) => list.filter((i) => lanes[i] === up));
      if (lead > 1) rows = tall ? [[list[0]], list.slice(1)] : [list, []];
      else for (const a of [0, 1]) while (rows[a].length - rows[1 - a].length > 1) { const [i] = rows[a].splice(rows[a].length >> 1, 1); lanes[i] = 1 - a; rows[1 - a] = list.filter((x) => x === i || rows[1 - a].includes(x)); }
      const gap = tall ? 1.6 : 1.9, k = (i: number, up: number) => (i === list[0] ? lead : 1) * (up ? 0.93 : 1);
      const z = Math.min(...rows.map((r, up) => (r.length ? (L.W - 2 * L.edge - gap * (r.length - 1)) / r.reduce((a, i) => a + crew[i].L * k(i, up), 0) : 1)), (tall ? 17.6 : 27.6) / 4700);
      return { z, spots: rows.flatMap((r, up) => {
        const wide = r.map((i) => crew[i].L * z * k(i, up)), sum = wide.reduce((a, b) => a + b, 0) + gap * (r.length - 1);
        let x = tall && lead > 1 && !up ? L.edge : (L.W - sum) / 2;
        return r.map((i, j) => { const o = { i, x: x + wide[j] / 2, w: wide[j], up, k: k(i, up) }; x += wide[j] + gap; return o; });
      }) };
    };
    const stay = crew.map((x, i) => ({ ...x, i })).filter((x) => x.role === 'stay'), all = crew.map((_, i) => i);
    const without = (...roles: Driver['role'][]) => all.filter((i) => !roles.includes(crew[i].role));

    /* ==================== 1. Welcome to Silk Lane ==================== */
    const stop = 2;
    tl.to(C[0], { x: L.start.x, duration: stop, ease: 'power1.out' }, 0).to(S, { tow: 0, duration: stop, ease: 'power1.out' }, 0);
    // the lane is drawn by the car, and runs on when it has stopped
    S.tip = L.start.x + L.start.run - L.start.w * 0.24;
    tl.to(S, { tip: L.start.x - L.start.w * 0.24, duration: stop, ease: 'power1.out' }, 0).to(S, { tip: -edge - 4, duration: 0.35, ease: 'power1.in' }, stop);
    settle(body[0], stop - 0.16, 2);
    // The next car drives right through them and sends them up, each one when its nose gets there.
    const crowd = park(all), come = stop + 0.22, long = 1.15, ram = 2, ease = gsap.parseEase('power2.out'), spots = [...crowd.spots].sort((a, b) => a.i - b.i);
    const x1 = L.W + edge + 24, reach = (x: number) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2, z = lerp(S.z, crowd.z, gsap.parseEase('power2.inOut')(Math.min(1, m * long / 0.95))); if (lerp(x1, spots[ram].x, ease(m)) - (crew[ram].L * z) / 2 > x) a = m; else b = m; } return come + a * long; };
    tl.to(S, { z: crowd.z, duration: 0.95, ease: 'power2.inOut' }, come);
    tl.to(S, { rope: 0, duration: 0.01 }, reach(inTrain(0)) - 0.1);
    chars.forEach((_, i) => {
      const t = reach(inTrain(i) + (rest[i].w * grow) / 2), jolt = stop - 0.12 + i * 0.012;
      // first they run into each other, because the car has stopped
      tl.to(T[i], { r: -9, duration: 0.1, ease: 'power2.out' }, jolt).to(T[i], { r: 0, duration: Math.min(0.55, t - jolt - 0.11), ease: 'elastic.out(1.1,0.4)' }, jolt + 0.1);
      tl.to(T[i], { m: 1, duration: 0.62, ease: 'back.out(1.25)' }, t).to(T[i], { r: 16 - i * 4, duration: 0.18, ease: 'power2.out' }, t + 0.62 * 0.02).to(T[i], { r: 0, duration: 0.6, ease: 'elastic.out(1,0.45)' }, t + 0.2);
    });
    tl.to(S, { hill: 0, duration: 0.6, ease: 'power2.inOut' }, come + 0.45).to(S, { y: L.floor, land: 0, duration: 0.8, ease: 'power2.inOut' }, come + 0.35).to(S, { upper: 1, duration: 0.5, ease: 'power2.inOut' }, come + 0.5);
    spots.forEach(({ i, x, up, k }) => {
      const t = come + (!i ? 0.1 : up ? 0.52 + i * 0.05 : (i - ram) * 0.09), d = i ? (i === ram ? long : 1) : 0.85;
      if (i) C[i].x = i === ram ? x1 : L.W + edge + 24 + i * 9;
      Object.assign(C[i], { up, k });
      tl.to(C[i], { x, duration: d, ease: i ? 'power2.out' : 'power2.inOut' }, t);
      if (i) settle(body[i], t + d - 0.26, 1.7);
    });
    // Which one? They all want to be chosen.
    const choose = W('hello', 'choose'), tag = q('.tag b'), said = ['choose', 'Chinese', 'car', 'car', 'the', 'the', 'UAE'].map((w, i) => W('hello', w) + [0, 0, 0, 0.2, -0.1, 0, 0][i] - 0.1);
    tag.forEach((el, i) => tl.fromTo(el, { yPercent: 120, rotation: 5 }, { yPercent: 0, rotation: 0, duration: 0.45, ease: 'back.out(1.6)' }, said[i]));
    all.forEach((i, k) => hop(body[i], choose + 0.72 + k * 0.12, tall ? 1.7 : 2.2));
    tl.to(S, { sun: 0, duration: 1.1, ease: 'back.out(1.3)' }, W('hello', 'UAE') - 0.42);
    tl.to(T, { r: -4, duration: 0.12, ease: 'power1.out', stagger: 0.03 }, W('hello', 'UAE')).to(T, { r: 0, duration: 0.5, ease: 'elastic.out(1,0.4)', stagger: 0.03 }, W('hello', 'UAE') + 0.12);

    /* ==================== 2. Three answers ==================== */
    // They set off, and the name is passed like a sign beside the road.
    const off = c.end('hello') - 0.03, tell = c.start('answers'), past = L.W + edge * 2 + 8, SPEED = tall ? 11 : 16, away = c.end('answers') + 0.12;
    all.forEach((i, k) => tl.to(body[i], { rotation: 1.5, duration: 0.2, ease: 'power1.out', ...foot }, off + k * 0.02).to(body[i], { rotation: 0, duration: 0.7, ease: 'power2.inOut' }, off + 0.35 + k * 0.02));
    tl.to(S, { go: SPEED * 0.5, duration: 1, ease: 'power1.in' }, off).to(S, { go: SPEED * (0.5 + away - off - 1), duration: away - off - 1, ease: 'none' }, off + 1);
    tl.to(one('.name'), { x: past * U, duration: 0.58, ease: 'power2.in' }, off).to(one('.tag'), { x: past * U, duration: 0.58, ease: 'power2.in' }, off + 0.05).to(S, { sunX: L.W * 0.4 + edge * 2, duration: 0.95, ease: 'power2.in' }, off);
    tint(p, { '--h': PAINT.mist[0], '--c': PAINT.mist[1] }, off + 0.1, 0.9);
    const asks = q('.ask'), go = one('.go'), box = one('.box');
    const enter = (el: Element, t: number) => tl.fromTo(el, { x: -past * U }, { x: 0, duration: 0.66, ease: 'back.out(0.7)' }, t);
    asks.forEach((el, i) => enter(el, tell - 0.46 + i * 0.08));
    enter(box, tell - 0.27); enter(go, tell - 0.24);

    // Every pill is a drum with the options of the page on it. It is tapped, it rolls, and stops when the word has been said.
    const count = one('.count'), many = { n: counts[0] };
    count.textContent = String(counts[0]);
    const digits = (v: number) => { const t = document.createElement('span'); t.className = 'count'; t.style.position = 'absolute'; t.textContent = String(v); go.append(t); const w = t.offsetWidth; t.remove(); return w; };
    gsap.set(count, { width: digits(counts[0]) });
    const goAt = spot(go), slack = digits(counts[0]) - digits(counts[3]);
    const answer = (k: string, from: number, to: number, t: number, step: number) => {
      const pill = one(`.pill.${k}`), win = pill.querySelector<HTMLElement>('.win')!, drum = pill.querySelector<HTMLElement>('.drum')!, labels = [...drum.children] as HTMLElement[], size = labels.map((l) => getComputedStyle(l)), h = parseFloat(size[0].height), wide = size.map((l) => parseFloat(l.width) + 0.5), long2 = 0.36 + Math.min(0.16, Math.abs(to - from) * 0.05);
      gsap.set(win, { width: wide[from] }); gsap.set(drum, { y: -from * h });
      tl.fromTo(pill.querySelector('.focus'), { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.14, ease: 'power2.out' }, t).to(pill.querySelector('.focus'), { opacity: 0, duration: 0.3 }, t + long2 + 0.5);
      // the pill is always as wide as the option that is in its window
      const reel = { at: from }, turnTo = () => { const i = Math.max(0, Math.min(labels.length - 1, reel.at)), low = Math.floor(i), part = i - low; gsap.set(drum, { y: -reel.at * h }); gsap.set(win, { width: lerp(wide[low], wide[Math.min(labels.length - 1, low + 1)], part * part * (3 - 2 * part)) }); };
      tl.to(reel, { at: to, duration: long2, ease: 'back.out(1.1)', onUpdate: turnTo }, t + 0.06);
      tl.to(pill, { y: -0.35 * U, duration: 0.1, ease: 'power2.out', yoyo: true, repeat: 1 }, t + long2 + 0.02);
      tl.to(many, { n: counts[step], duration: 0.5, ease: 'power2.out', onUpdate: () => { count.textContent = String(Math.round(many.n)); } }, t + 0.2);
      tl.to(go, { scale: 1.035, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, t + 0.5);
      return { box: spot(pill), more: (wide[to] - wide[from]) / U };
    };
    const money = budgetOptions(0), chairs = seatOptions(''), tapAt = [W('answers', 'budget') + 0.02, W('answers', 'seats') + 0.02, W('answers', 'run') - 0.04];
    const a1 = answer('budget', money.length - 1, money.findIndex((o) => o.value === choice.budget), tapAt[0], 1);
    const a2 = answer('seats', 0, chairs.findIndex((o) => o.value === choice.seats), tapAt[1], 2);
    const a3 = answer('fuel', 0, POWERS.findIndex((o) => o.value === choice.power), tapAt[2], 3);
    // the line of the second pill moves along when the first one grows
    const a2x = a2.box.x + (tall ? 0 : a1.more);
    gsap.set(count, { width: digits(counts[0]) });
    tl.to(count, { width: digits(counts[3]), duration: 0.3, ease: 'power2.out' }, tapAt[2] + 0.36);
    showArrow(true, tapAt[0] - 0.42); point(a1.box.x + a1.box.w * 0.88, a1.box.y + a1.box.h * 0.68, tapAt[0] - 0.44, 0.42); tap(tapAt[0], one('.pill.budget'));
    point(a2x + a2.box.w * 0.88, a2.box.y + a2.box.h * 0.68, tapAt[1] - 0.5, 0.46); tap(tapAt[1], one('.pill.seats'));
    point(a2x + (a2.box.w + a2.more) * 0.78, a2.box.y + a2.box.h * 0.68, tapAt[1] + 0.17, 0.36);
    point(a3.box.x + a3.box.w * 0.86, a3.box.y + a3.box.h * 0.68, tapAt[2] - 0.72, 0.64); tap(tapAt[2], one('.pill.fuel'));
    showArrow(false, tapAt[2] + 0.55);

    /** The cars that do not fit brake, and drop back on the far side of the road. The others close up, and come nearer. */
    const leave = (role: Driver['role'], t0: number, others?: number[]) => {
      const t = t0;
      all.filter((i) => crew[i].role === role).forEach((i, j) => {
        const t = t0 + j * 0.14;
        tl.to(body[i], { rotation: -2.4, duration: 0.16, ease: 'power2.out', ...foot }, t).to(body[i], { rotation: 0, duration: 0.6, ease: 'elastic.out(1,0.5)' }, t + 0.3);
        tl.to(C[i], { y: tall ? -0.9 : -1.5, top: -3, duration: 0.25, ease: 'power1.inOut' }, t + 0.04).to(C[i], { x: L.W + edge + 26, duration: 0.95, ease: 'power2.in' }, t + 0.06);
      });
      if (!others) return;
      const next = park(others);
      tl.to(S, { z: next.z, duration: 0.66, ease: 'power2.inOut' }, t + 0.5);
      next.spots.forEach(({ i, x, up, k: big }, k) => {
        tl.to(C[i], { x, up, k: big, duration: 0.66, ease: 'power2.inOut' }, t + 0.5);
        tl.to(body[i], { rotation: 1, duration: 0.2, ease: 'sine.inOut', ...foot }, t + 0.55 + k * 0.03).to(body[i], { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, t + 0.75 + k * 0.03);
      });
    };
    leave('budget', tapAt[0] + 0.4, without('budget'));
    leave('seats', tapAt[1] + 0.32, without('budget', 'seats'));
    // the last ones do not close up, they start to overtake
    leave('fuel', tapAt[2] + 0.3);

    // We'll rank them: they overtake each other until they drive in the right order.
    const we = W('answers', "We'll"), rank = W('answers', 'rank'), ranked = [...stay].sort((a, b) => a.place - b.place).map((x) => x.i), end = park(ranked, tall ? 1.36 : 1.28), first = ranked[0];
    tl.to(S, { z: end.z, duration: 1, ease: 'power2.inOut' }, rank + 0.05);
    ranked.forEach((i, k) => {
      const to = end.spots.find((o) => o.i === i)!, t = rank - 0.06 + k * 0.1, d = 1.02 - k * 0.06, out = ranked.length - 1 - k;
      tl.set(C[i], { top: out * 2 }, t - 0.02);
      tl.to(C[i], { x: to.x, k: to.k, up: to.up, duration: d, ease: 'power2.inOut' }, t);
      if (out) tl.to(C[i], { y: out * (tall ? 0.7 : 0.75), duration: d * 0.35, ease: 'sine.inOut' }, t).to(C[i], { y: 0, duration: d * 0.45, ease: 'sine.inOut' }, t + d * 0.6);
      tl.to(body[i], { rotation: out ? 1.7 : -1, duration: 0.22, ease: 'power1.out', ...foot }, t).to(body[i], { rotation: 0, duration: 0.46, ease: 'power2.inOut' }, t + 0.4);
      settle(body[i], t + d, k ? 1 : 1.7, 0.34);
    });
    tint(p, facts.bestPaint, we, 0.8);
    if (!tall) tl.to(S, { upper: 0, duration: 0.42, ease: 'power2.in' }, rank + 0.34);
    // and everybody gets a place
    const best = one('.best'), top = (o: { i: number; w: number; up: number }) => (o.up ? L.upper : L.floor) - o.w * crew[o.i].ratio, lead2 = end.spots.find((o) => o.i === first)!, forYou = W('answers', 'for');
    if (!tall) { best.style.left = `${goAt.x * U}px`; best.style.top = `${(top(lead2) - L.drop) * U - best.offsetHeight}px`; } else { best.style.left = `${(lead2.x + lead2.w / 2 + 0.9) * U}px`; best.style.top = `${(L.floor - 1) * U - best.offsetHeight}px`; }
    tl.fromTo(best, { autoAlpha: 0, scale: 0.5, y: 3 * U, transformOrigin: tall ? '0% 80%' : '30% 120%' }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.45, ease: 'back.out(1.7)' }, forYou - 0.16).to(won, { v: best$.score, duration: 0.42, ease: 'back.out(1.5)' }, forYou - 0.02);
    const flags = q('.place');
    flags.forEach((el) => {
      const i = Number(el.dataset.i), o = end.spots.find((x) => x.i === i)!, k = ranked.indexOf(i);
      el.style.left = `${o.x * U - el.offsetWidth / 2}px`; el.style.top = `${(top(o) - (tall ? 0.6 : 1.1)) * U - el.offsetHeight}px`;
      tl.fromTo(el, { autoAlpha: 0, scale: 0.4, transformOrigin: '50% 100%' }, { autoAlpha: 1, scale: 1, duration: 0.36, ease: 'back.out(2)' }, W('answers', 'every') + 0.2 + k * 0.12);
    });
    hop(body[first], forYou + 0.04, 1.1, 0.06);

    /* ==================== 3. Or search by name ==================== */
    // They drive off. The sentence stays behind, only the search comes along.
    const or = c.start('search');
    tl.to([best, ...flags], { autoAlpha: 0, scale: 0.6, duration: 0.18, ease: 'power2.in' }, away);
    ranked.forEach((i, k) => tl.to(body[i], { rotation: 1.8, duration: 0.18, ease: 'power1.out', ...foot }, away + k * 0.05).to(C[i], { x: -edge - 45, duration: 0.62, ease: 'power2.in' }, away + 0.04 + k * 0.05));
    tl.to(S, { go: `+=${SPEED * 1.6}`, duration: 0.9, ease: 'power1.out' }, away);
    asks.forEach((el, i) => tl.to(el, { x: past * U, duration: 0.55, ease: 'power2.in' }, away + 0.04 + i * 0.05));
    tl.to(go, { x: (tall ? past : -past) * U, duration: 0.5, ease: 'power2.in' }, away);
    const boxAt = { x: tall ? goAt.x : goAt.x + goAt.w + 1.3, y: tall ? goAt.y + goAt.h + 1.4 : goAt.y, w: tall ? goAt.w : 27.5, h: goAt.h };
    const put = (b: Box) => ({ left: b.x * U, top: b.y * U, width: b.w * U, height: b.h * U });
    gsap.set(box, put(boxAt));
    if (!tall) tl.to(box, { left: boxAt.x * U - slack, duration: 0.3, ease: 'power2.out' }, tapAt[2] + 0.36);
    showArrow(true, away + 0.1); point(boxAt.x + boxAt.w * (tall ? 0.6 : 0.45), boxAt.y + boxAt.h * 0.62, away + 0.05, 0.42); tap(or - 0.1, box);
    tl.to(box, { ...put(L.box), duration: 0.5, ease: 'back.out(1.25)' }, or + 0.02);
    const fs = tall ? 3.5 : 3.9, small = tall ? 2.4 : 2.2;
    gsap.set(one('.hint.one'), { scale: small / fs, transformOrigin: '0% 50%' }); gsap.set(q('.hint.two'), { autoAlpha: 0 }); gsap.set(one('.box .i'), { scale: 0.72 });
    tl.to(one('.box .i'), { scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, or + 0.04);
    tl.to(one('.hint.one'), { autoAlpha: 0, x: 2 * U, duration: 0.16 }, or + 0.04).fromTo(one('.hint.two'), { autoAlpha: 0, x: -2 * U }, { autoAlpha: 1, x: 0, duration: 0.25, ease: EASE }, or + 0.14);
    showArrow(false, or + 0.25); point(L.W * 0.5, L.H * 1.1, or + 0.3, 0.5);
    tl.to(S, { y: L.H + 9, duration: 0.5, ease: 'power2.in' }, or + 0.02).to(S, { land: tall ? 3 : 2, duration: 0.8, ease: 'power2.inOut' }, or).to(S, { go: `+=${tall ? 16 : 26}`, duration: 8, ease: 'none' }, or + 0.4);
    if (tall) tl.to(S, { upper: 0, duration: 0.45, ease: 'power2.in' }, away + 0.3);
    // the colour runs out and comes back as another one, or it would go through pink on its way
    const film = one('.film');
    tl.to(film, { '--c': 0.004, duration: 0.3, ease: 'power1.in' }, or - 0.14); tint(p, { '--h': PAINT.lilac[0], '--c': 0.004 }, or + 0.17, 0.01); tl.to(film, { '--c': PAINT.lilac[1], duration: 0.45, ease: 'power1.out' }, or + 0.2);
    // z, e, e, k, r
    const typed = one('.typed'), caret = one('.caret'), type0 = W('search', 'search') + 0.06, each = 0.115;
    typed.textContent = TYPED;
    const wide = TYPED.split('').map((_, i) => { typed.textContent = TYPED.slice(0, i + 1); return typed.offsetWidth; });
    typed.textContent = '';
    gsap.set(caret, { autoAlpha: 0 });
    gsap.set(caret, { x: -0.75 * U }); tl.set(caret, { autoAlpha: 1 }, or + 0.3).set(one('.hint.two'), { autoAlpha: 0 }, type0);
    const keys = { n: 0 };
    tl.to(keys, { n: TYPED.length, duration: TYPED.length * each, ease: 'none', onUpdate: () => { typed.textContent = TYPED.slice(0, Math.round(keys.n + 0.49)); } }, type0);
    wide.forEach((w, i) => { tl.set(caret, { x: w + 0.5 * U }, type0 + i * each + 0.01); tl.to(box, { y: 0.28 * U, duration: 0.04, yoyo: true, repeat: 1 }, type0 + i * each); });
    for (let t = type0 + TYPED.length * each + 0.35; t < c.start('score') - 0.75; t += 0.8) tl.set(caret, { autoAlpha: 0 }, t).set(caret, { autoAlpha: 1 }, t + 0.4);
    tl.set(caret, { autoAlpha: 0 }, c.start('score') - 0.3);

    // The results slide out from behind the search box, and the cars drive in.
    const hit = q('.hit'), part = (k: string) => hit.map((h) => h.querySelector<HTMLElement>(k)), tiles = part('.tile'), names = part('.nm'), froms = part('.from'), amounts = part('.amount'), hp = part('.hp'), hcar = part('.tile .f-car'), hbody = part('.tile .car');
    const carIn = (t: Box, ratio: number) => { const w = Math.min(t.w * 0.86, (t.h * 0.86) / ratio); return { w, x: (t.w - w) / 2, y: t.h * 0.93 - w * ratio }; };
    const CW = 17;
    const inside = (M: Lay, i: number) => { const k = carIn(M.tile, hits[i].ratio); return { tile: put(M.tile), car: { x: k.x * U, y: k.y * U, scale: k.w / CW }, name: { x: M.name[0] * U, y: M.name[1] * U, scale: M.name[2] / L.list.name[2] }, from: { x: M.from[0] * U, y: M.from[1] * U, scale: M.from[2] / L.list.from[2] }, amount: { x: (hits[i].from ? M.amount[0] : M.from[0]) * U, y: M.amount[1] * U, scale: M.amount[2] / L.list.amount[2] }, pot: { x: M.pot[0] * U, y: M.pot[1] * U, scale: M.pot[2] / L.big.pot[2] } }; };
    const show = W('search', 'name') - 0.12;
    hit.forEach((el, i) => {
      const at1 = inside(L.list, i), card = L.list.card(i), t = show + i * 0.07;
      gsap.set(el, { ...put(card), autoAlpha: 0, zIndex: 15 - i }); gsap.set(tiles[i], at1.tile); gsap.set(hcar[i], { ...at1.car, transformOrigin: '0% 0%' });
      ([[names[i], at1.name], [froms[i], at1.from], [amounts[i], at1.amount], [hp[i], at1.pot]] as const).forEach(([x, v]) => { if (x) gsap.set(x, { ...v, transformOrigin: '0% 0%' }); });
      tl.set(el, { autoAlpha: 1 }, t).fromTo(el, { y: (L.box.y - card.y) * U, scale: 0.96 }, { y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.15)' }, t);
      tl.fromTo(hbody[i], { x: 21 * U }, { x: 0, duration: 0.6, ease: 'power3.out' }, t + 0.12); settle(hbody[i]!, t + 0.52, 2);
    });
    // there it is again
    const heard = W('search', 'heard');
    // it jumps right out of its little picture
    tl.set(tiles[hero], { overflow: 'visible' }, heard - 0.08).set(tiles[hero], { overflow: 'hidden' }, c.start('score') - 0.45).set(hit[hero], { zIndex: 16 }, heard - 0.08).set(hit[hero], { zIndex: 15 - hero }, c.start('score') - 0.45);
    hop(hbody[hero]!, heard + 0.02, 3.8, 0.1, 0.06);
    tl.to(hit[hero], { scale: 1.035, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 }, heard);

    /* ==================== 4. Out of a hundred, and in dirhams ==================== */
    const every = c.start('score'), score = W('score', 'score'), full = W('score', 'hundred'), turn = every - 0.42;
    tl.to(box, { ...put(L.box2), duration: 0.5, ease: 'power2.inOut' }, turn);
    hit.forEach((el, i) => {
      const v = inside(L.big, i), t = turn + (tall ? 0 : (hit.length - 1 - i) * 0.03), move = { duration: 0.6, ease: 'back.out(1.1)' }, { left: x1, width: w1, ...tallness } = put(L.big.card(i));
      if (tall) tl.to(el, { ...put(L.big.card(i)), ...move }, t).to(tiles[i], { ...v.tile, ...move }, t).to(hcar[i], { ...v.car, ...move }, t).to(hp[i], { ...v.pot, ...move }, t);
      else {
        // first every row slides into its own column, like stairs, and only then it grows. So no card ever covers another one.
        const up = { duration: 0.46, ease: 'back.out(1.15)' };
        tl.to(el, { left: x1, width: w1, duration: 0.34, ease: 'power2.inOut' }, t).to(el, { ...tallness, ...up }, t + 0.22).to(tiles[i], { ...v.tile, ...up }, t + 0.22).to(hcar[i], { ...v.car, ...up }, t + 0.22);
        tl.to(hp[i], { scale: 0, duration: 0.12, ease: 'power2.in' }, t).set(hp[i], { x: v.pot.x, y: v.pot.y, transformOrigin: '50% 50%' }, t + 0.13).to(hp[i], { scale: 1, duration: 0.36, ease: 'back.out(1.7)' }, t + 0.38);
      }
      ([[names[i], v.name], [froms[i], v.from], [amounts[i], v.amount]] as const).forEach(([x, w], j) => {
        if (!x) return;
        if (tall) { const { x: right, ...low } = w; tl.to(x, { ...low, ...move }, t).to(x, { x: right, duration: 0.34, ease: 'power2.inOut' }, t + 0.08); return; }
        tl.to(x, { autoAlpha: 0, duration: 0.1, ease: 'none' }, t).set(x, w, t + 0.12).fromTo(x, { autoAlpha: 0, y: w.y + 1.6 * U }, { autoAlpha: 1, y: w.y, duration: 0.36, ease: 'back.out(1.6)', immediateRender: false }, t + 0.42 + j * 0.05);
      });
      // the paint rises to the brim, and then each pot keeps what it earned
      const pot = hp[i]!.querySelector('.pot')!, o = pots[i];
      tl.to(o, { v: 100, duration: full - score + 0.06, ease: 'power1.inOut' }, score + 0.02 + i * 0.03);
      tl.to(pot, { scaleY: 1.07, scaleX: 0.97, duration: 0.1, ease: 'power2.out', ...foot }, full + 0.06 + i * 0.03).to(pot, { scaleY: 1, scaleX: 1, duration: 0.5, ease: 'elastic.out(1.1,0.4)' }, full + 0.16 + i * 0.03);
      const settleAt = full + 0.48 + i * 0.09, of = el.querySelector('.of'), verdict = el.querySelector('.verdict');
      if (of) tl.fromTo(of, { autoAlpha: 0, x: -1.5 * U }, { autoAlpha: 1, x: 0, duration: 0.3, ease: 'back.out(1.8)' }, W('score', 'out') - 0.05 + i * 0.04).to(of, { autoAlpha: 0, y: -1.2 * U, duration: 0.16, ease: 'power1.in' }, settleAt + 0.02);
      if (verdict) tl.fromTo(verdict, { autoAlpha: 0, scale: 0.6, transformOrigin: '0% 60%' }, { autoAlpha: 1, scale: 1, duration: 0.36, ease: 'back.out(2)' }, settleAt + 0.26);
      tl.to(o, { v: hits[i].score, duration: 0.55, ease: 'back.out(1.6)' }, settleAt);
      tl.to(pot, { rotation: i % 2 ? 4 : -4, duration: 0.12, ease: 'sine.inOut', ...foot }, settleAt + 0.2).to(pot, { rotation: 0, duration: 0.5, ease: 'elastic.out(1.1,0.4)' }, settleAt + 0.32);
      // every price, one after the other
      const big = tall ? 2.62 : 3.02, cost = W('score', 'every', 2) + 0.1 + i * 0.13;
      tl.to(amounts[i], { scale: big / L.list.amount[2], y: (L.big.amount[1] - (tall ? 0.25 : 0.1)) * U, color: 'var(--ink)', duration: 0.42, ease: 'back.out(2.2)' }, cost);
      const mark = amounts[i]!.querySelector('.aed i'), aed = W('score', 'dirhams') - 0.02 + i * 0.05;
      tl.fromTo(mark, { scaleX: 0 }, { scaleX: 1, transformOrigin: '0% 50%', duration: 0.34, ease: 'power2.out' }, aed);
      tl.to(amounts[i]!.querySelector('.aed'), { y: -0.35 * U, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, aed + 0.08);
    });
    // the cards never lie completely still while the voice finishes
    hit.forEach((el, i) => tl.to(el, { y: -0.45 * U, duration: 0.85, ease: 'sine.inOut', yoyo: true, repeat: 3 }, every + 0.36 + i * 0.18));
    tl.to(q('.hit .tile .car'), { y: -0.6 * U, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: 0.12 }, full - 0.35);

    /* ==================== 5. Open it ==================== */
    const found = c.start('angles'), like = W('angles', 'like'), open = W('angles', 'Open') - 0.3, look = W('angles', 'look');
    // the pointer walks along the cards, and they rise a little, as cards do
    const centre = (i: number) => { const b = L.big.card(i); return tall ? { x: b.x + b.w * 0.24, y: b.y + b.h * 0.72 } : { x: b.x + b.w * 0.56, y: b.y + b.h * 0.34 }; };
    const lift = tall ? { x: 0.9 * U } : { y: -1.3 * U }, down = tall ? { x: 0 } : { y: 0 }, stops = Array.from({ length: hero + 1 }, (_, i) => lerp(found - 0.05, like, hero ? i / hero : 1));
    tl.set(arrow, { x: (tall ? L.W * 0.7 : -3) * U, y: (tall ? -4 : L.H * 0.8) * U }, found - 0.6); showArrow(true, found - 0.42);
    stops.forEach((t, i) => {
      const o = centre(i);
      point(o.x, o.y, t - (i ? 0.26 : 0.4), i ? 0.26 : 0.4);
      tl.to(hit[i], { ...lift, duration: 0.22, ease: 'back.out(2)' }, t - 0.06);
      if (i < hero) tl.to(hit[i], { ...down, duration: 0.3, ease: 'power2.out' }, t + 0.2);
    });
    hop(hbody[hero]!, like + 0.12, 1.2, 0.07);
    tap(open, hit[hero]);
    // The card opens until it is the whole picture, the way it does on the page. The car stays, and grows.
    const card = L.big.card(hero), tile = L.big.tile, k0 = carIn(tile, hits[hero]?.ratio ?? 0.6), cover = one('.cover'), dx = tall ? 0.9 : 0, dy = tall ? 0 : -1.3, grown = open + 0.55;
    const v0 = L.view * views[0].wide;
    Object.assign(O, { x: card.x + tile.x + k0.x + k0.w / 2 + dx, y: card.y + tile.y + k0.y + k0.w * (hits[hero]?.ratio ?? 0.6) + dy, k: k0.w / v0 });
    gsap.set(cover, { ...put({ x: card.x + tile.x + dx, y: card.y + tile.y + dy, w: tile.w, h: tile.h }), borderRadius: 1.7 * U, autoAlpha: 0 }); gsap.set(views$, { autoAlpha: 0 });
    tl.set(cover, { autoAlpha: 1 }, open + 0.12).set(views$[0], { autoAlpha: 1 }, open + 0.12).set(hcar[hero], { autoAlpha: 0 }, open + 0.12);
    tl.to(cover, { left: (-edge - 1) * U, top: -1 * U, width: (L.W + 2 * edge + 2) * U, height: (L.H + 2) * U, borderRadius: 0, duration: 0.4, ease: 'power3.inOut' }, open + 0.12);
    tl.set([...hit, box], { autoAlpha: 0 }, grown - 0.02).set(S, { land: L.H - L.land[0] + 3.4, tip: -999, y: L.H + 9, thick: tall ? 3.4 : 4.4, go: 0 }, grown - 0.03);
    tint(p, facts.paint, grown - 0.04, 0.02);
    tl.set(cover, { autoAlpha: 0 }, grown);
    showArrow(false, open + 0.2);
    // it jumps out of its card and lands on the lane, which comes up to meet it
    const land = grown + 0.12;
    tl.to(O, { k: 1, duration: land - open - 0.12, ease: 'power2.inOut' }, open + 0.12).to(S, { open: 0.999, duration: land - open - 0.12, ease: 'power2.inOut' }, open + 0.12);
    const jump = Math.min(O.y, L.front) - (tall ? 1 : 2);
    tl.to(O, { y: jump, duration: 0.22, ease: 'power2.out' }, open + 0.12).to(O, { y: L.front, duration: land - open - 0.34, ease: 'power2.in' }, open + 0.34).set(S, { open: 1 }, land + 0.01);
    tl.to(S, { y: L.front, duration: 0.3, ease: 'power2.out' }, grown - 0.01).to(S, { land: tall ? 1 : 0, duration: 0.5, ease: 'back.out(1.1)' }, grown);
    squash(vbody[0], land, 0.09);
    tl.fromTo(one('.title b'), { yPercent: 120, rotation: 4 }, { yPercent: 0, rotation: 0, duration: 0.45, ease: 'back.out(1.5)' }, grown - 0.04);
    tl.fromTo(one('.map'), { autoAlpha: 0, scale: 0.6, rotation: -14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(1.6)' }, grown + 0.06);

    // The lane curls up into a ring, and brings the car from its other sides. Then it goes round, one angle on every beat.
    tl.set(views$.slice(1), { autoAlpha: 1 }, land + 0.02).to(S, { curl: 1, duration: 0.6, ease: 'power2.inOut' }, land + 0.02);
    // four even beats, the last one ends just after "angle"
    const begin = look - 0.02, last = W('angles', 'angle') + 0.5, beat = (last - begin) / 4, words = q('.words p');
    gsap.set(words, { autoAlpha: 0 });
    const swap = (i: number, t: number) => { if (i) tl.to(words[i - 1], { autoAlpha: 0, y: -1.6 * U, duration: 0.09, ease: 'power1.in' }, t - 0.11); tl.fromTo(words[i], { autoAlpha: 0, y: 2 * U }, { autoAlpha: 1, y: 0, duration: 0.26, ease: 'back.out(1.7)' }, t); };
    swap(0, grown + 0.12);
    for (let i = 0; i < 4; i++) {
      const t = begin + i * beat;
      tl.to(S, { step: i + 1, duration: beat, ease: 'sine.inOut' }, t);
      swap(i + 1, t + beat * 0.5);
      settle(vbody[(i + 1) % 4], t + beat * 0.82, 1.3, i < 3 ? 0.7 : 0.3);
    }
    // when it stands still, there is time to read where you stand
    tl.fromTo(one('.words small'), { autoAlpha: 0, y: 1.2 * U }, { autoAlpha: 1, y: 0, duration: 0.24, ease: 'back.out(1.6)' }, last - 0.02);
    draw();
    // so that no car is still missing when it drives in
    q<HTMLImageElement>('img').forEach((el) => { el.decode().catch(() => undefined); });
  },
};
export default scene;
