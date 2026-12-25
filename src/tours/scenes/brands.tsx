import { ArrowDown, Wrench } from 'lucide-react';
import type { CSSProperties } from 'react';
import { partWord, riskWord } from '@/lib/engine';
import { num } from '@/lib/format';
import type { Car } from '@/lib/types';
import type { Loaded } from '@/stores';
import { calib } from '../../../data/brands/zeekr.json';
import { arrive, Cast, count, Cursor, EASE, Film, paintOf, pick, pointer, Scene, sideOf, tint } from '../kit';
import type { TourScene } from '../types';
import './brands.css';

/**
 * The film in one breath: a wall of all the names, half of them turn into question marks, one is picked and drives along
 * the facts of its row, comes home between two other brands, and is opened. One car and one name plate play every part.
 */
const STAR = 'zeekr', CAR = 'zeekr-7x';
/** The names most people here have met. The other half of the wall turns into question marks. */
const KNOWN = ['byd', 'mg', 'geely', 'chery', 'jetour', 'gwm', 'changan', 'gac', 'nio', 'xpeng', 'jac', 'baic', 'xiaomi', 'hongqi', 'exeed', 'omoda-jaecoo', 'maxus', 'smart', 'dongfeng', 'li', 'lynk', 'denza', 'leapmotor'];
const FRONT = ['zeekr-x', 'zeekr-7x', 'zeekr-001', 'zeekr-9x'];
/** Everybody drives to the right, so a car needs a side picture with its nose on that side. No picture is ever mirrored: number plates and lettering would read backwards. */
const driver = (data: Loaded, ...ids: string[]) => ids.find((id) => sideOf(data, id)?.facing === 'right') ?? pick(data, 'side', ...ids);
/** Some were photographed a little from behind, which lifts one wheel off the road. Degrees to stand on both, and how much of its height it then has to sink. */
const LEVEL: Record<string, [number, number]> = { 'zeekr-x': [0.6, 0.6], 'zeekr-7x': [-1, 1], 'zeekr-009': [-0.9, 1], 'zeekr-9x': [1, 1] };

/** Every place on the stage, in units. "by" is measured from the bottom, everything else from the top left. */
const PLACES = {
  wide: {
    W: 100, H: 56.25, base: 40, road: 12.5, hello: 20,
    own: { cx: 50, w: 47, h: 11.5 }, shop: { cx: 25.5, w: 41, x: [53, 75], w2: 19 }, cover: { x0: 8, x1: 92, w: 30, from: 1.6 }, cams: [0, 96, 214],
    lane: { x: 3, top: [8.4, 23.1, 37.8], h: 13.6, w: 23, from: 57, off: [0, 6, 37.5], tagX: 6, tagH: 6.4, by: 1.9 },
    open: { x: 5, top: 4.5, h: 8.6, big: 62, rows: [{ by: 7, k: 4.5, gap: 1.8 }, { by: 19.2, k: 4.1, gap: 5 }] },
  },
  tall: {
    W: 48.78, H: 60.97, base: 30, road: 14, hello: 15,
    own: { cx: 24.4, w: 41, h: 15.5 }, shop: { cx: 12.7, w: 22.8, x: [25.4, 36.8], w2: 10.7 }, cover: { x0: 4.4, x1: 44.4, w: 20, from: 2.6 }, cams: [0, 60, 130],
    lane: { x: 1.8, top: [5.7, 22.9, 40.1], h: 16.4, w: 17.4, from: 13.2, off: [0, 2.6, 28.4], tagX: 3.8, tagH: 5.2, by: 1.3 },
    open: { x: 3, top: 3.2, h: 7.2, big: 45, rows: [{ by: 6, k: 3.9, gap: 2.2 }, { by: 16.8, k: 3.4, gap: 3.8 }, { by: 26.1, k: 2.72, gap: 1.2 }] },
  },
};
const placesFor = (tall: boolean) => (tall ? PLACES.tall : PLACES.wide);
const U = (n: number) => `calc(var(--u) * ${n})`;
/** The same jumble every time. */
const mix = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
const strength = (c: Car) => Math.round(c.parts.brand.s * 10) / 10;

/** Known and unknown names take turns, and the star stands in the middle of the wall. */
function wall(data: Loaded) {
  const list = [...new Map(data.cars.map((c) => [c.brand.id, c])).values()].map((c) => {
    const own = data.cars.filter((x) => x.brand.id === c.brand.id);
    return { id: c.brand.id, name: c.brand.name.replace(/\s*\(.*\)$/, ''), known: KNOWN.includes(c.brand.id), paint: paintOf(data, (own.find((x) => data.pics[x.id]?.side) ?? own[0]).id, 'side') };
  }).filter((b) => b.id !== STAR).sort((a, b) => mix(a.id) - mix(b.id));
  const a = list.filter((b) => b.known), b = list.filter((x) => !x.known), out: typeof list = [];
  while (a.length || b.length) { if (a.length) out.push(a.shift()!); if (b.length) out.push(b.shift()!); }
  out.splice(Math.floor(out.length / 2) + 1, 0, { id: STAR, name: 'Zeekr', known: false, paint: paintOf(data, CAR, 'side') });
  return out;
}
/** How wide a car is drawn, in metres. A photo from the front corner is sized by the height of the car, as on the page, or it would tower over the others. */
function wide(data: Loaded, c: Car): number {
  const L = (c.L ?? 4800) / 1000, p = data.pics[c.id]?.hero;
  return sideOf(data, c.id) || !p ? L : Math.min(L, (((c.H ?? 1680) / 1000) * 1.13 * p.w) / p.h);
}
/** All its cars like in a family photo: the shortest left, the longest right, as on the page. */
function group(data: Loaded, tall: boolean) {
  const P = placesFor(tall), all = data.cars.filter((c) => c.brand.id === STAR && c.status !== 'disc').sort((a, b) => (a.L ?? 0) - (b.L ?? 0));
  const front = all.filter((c) => FRONT.includes(c.id)), back = all.filter((c) => !FRONT.includes(c.id));
  const ranks = tall ? [front.slice(2), front.slice(0, 2), back] : [front, back];
  const cars = ranks.flatMap((cs, r) => {
    const { by, k, gap } = P.open.rows[r], len = cs.reduce((n, c) => n + wide(data, c), 0), kk = Math.min(k, (P.W - 6 - gap * (cs.length - 1)) / len);
    let x = (P.W - len * kk - gap * (cs.length - 1)) / 2;
    return cs.map((c) => { const w = wide(data, c) * kk, out = { id: c.id, name: c.name, x, by, w, r }; x += w + gap; return out; });
  });
  return { total: all.length, cars };
}
const Plate = ({ name, className = '', style }: { name: string; className?: string; style?: CSSProperties }) => <span className={`plate ${className}`} style={style}>{name}</span>;
const Side = ({ data, id, className = '', style, large }: { data: Loaded; id: string; className?: string; style?: CSSProperties; large?: boolean }) => <Cast data={data} id={id} view="side" large={large} className={className} style={{ '--level': `${LEVEL[id]?.[0] ?? 0}deg`, '--sink': `${LEVEL[id]?.[1] ?? 0}%`, ...style } as CSSProperties} />;
const Mark = ({ v, name, className = '', style }: { v: number; name?: string; className?: string; style?: CSSProperties }) => (
  <span className={`mark ${className}`} style={style}><span className="f-pot"><span className="pot" style={{ '--v': v * 10 } as CSSProperties}>{v.toFixed(1)}</span></span><span className="f-t word">{name ?? partWord(v)}</span></span>
);

let facts = { centres: 2, years: 5, usual: 6, marks: [0, 0, 0], reports: [0, 0], cars: [] as ReturnType<typeof group>['cars'], paint: { '--h': 46, '--c': 0.05 } };

const scene: TourScene = {
  view: ({ data, tall }) => {
    const P = placesFor(tall), star = data.byId[CAR], u = star.brand.uae, L = P.lane;
    const strong = driver(data, 'geely-ex5-emi', 'byd-ti7', 'geely-okavango'), weak = driver(data, 'hongqi-ousado', 'hongqi-guoya', 'voyah-dream');
    const lanes = [strong, star.id, weak].map((id) => data.byId[id]), family = group(data, tall);
    // the brand's own cover: cars that have another one come first, so the last word is with the others
    const own = (c: Car) => Number(!!(c.raw.warranty || c.raw.brand_uae));
    const covers = [...new Map([...data.cars].sort((a, b) => own(b) - own(a)).map((c) => [c.brand.id, num(c.brand.uae.warranty_vehicle?.years)])).values()].filter((x): x is number => x != null).sort((a, b) => a - b);
    const years = num(u.warranty_vehicle?.years) ?? 5, km = num(u.warranty_vehicle?.km);
    facts = {
      centres: num(u.service_centres) ?? 2, years, usual: covers[Math.floor(covers.length / 2)], marks: lanes.map(strength),
      reports: [star.parts.reliability.s, star.parts.resale.s], cars: family.cars, paint: paintOf(data, star.id, 'side'),
    };
    const C = P.cover, year = (C.x1 - C.x0) / 10;
    return (
      <Film tall={tall} className="t-brands">
        <svg className="dunes" viewBox="0 0 1600 200" preserveAspectRatio="none"><path d="M0 200V120C140 60 230 40 360 92S560 150 700 84 930 20 1060 78s210 70 320 10 160-40 220-20V200Z" /></svg>
        <div className="band" />
        <div className="frame" style={{ width: U(P.W), marginLeft: U(-P.W / 2) }}>
        <Scene name="names">
          <div className="wall">{wall(data).map((b) => (
            <span key={b.id} className={`tile paint ${b.id === STAR ? 'ghost' : ''}`} data-known={b.known || undefined} style={b.paint}><span className="nm">{b.name}</span><span className="qm"><b>?</b></span></span>
          ))}</div>
        </Scene>

        <Scene name="facts">
          <div className="world">
            <div className="dash" style={{ left: U(-P.W), width: U(Math.floor((P.cams[2] + 0.8 * P.W) / 10) * 10 + 5), bottom: U(P.road * 0.42) }} />
            <div className="owner paint" style={{ ...paintOf(data, pick(data, 'side', 'geely-cityray', 'geely-emgrand'), 'side'), left: U(P.W * 0.5 - (tall ? 22 : 32)), width: U(tall ? 44 : 64), height: U(P.own.h), bottom: U(P.road - 0.6) }}>
              <span className="f-h">{calib.group_short}</span>
            </div>
            {Array.from({ length: facts.centres }, (_, i) => (
              <div key={i} className="shop" style={{ left: U(P.cams[1] + P.shop.x[i % 2]), width: U(P.shop.w2), bottom: U(P.road - 0.4) }}>
                {i === facts.centres - 1 && <span className="flag"><i className="pole" /><span className="cloth">{Array.from({ length: 20 }, (_, k) => <i key={k} data-red={k < 5 || undefined} />)}</span></span>}
                <span className="roof"><Wrench className="i" /></span><span className="gate"><i /></span>
              </div>
            ))}
            <div className="years" style={{ left: U(P.cams[2] + C.x0), width: U(C.x1 - C.x0), bottom: U(P.road - 3.2) }}>
              <i className="run" /><b style={{ left: `${facts.usual * 10}%` }} />
              <span className="f-t" style={{ left: 0 }}>0</span><span className="f-t usual" style={{ left: `${facts.usual * 10}%` }}>usual {facts.usual}</span><span className="f-t last">10 years</span>
              {Array.from({ length: 9 }, (_, i) => <u key={i} style={{ left: U(year * (i + 1)) }} />)}
            </div>
          </div>
          <div className="fact at-shop"><p className="f-t">Dealer and service</p><p className="f-h"><b className="n">{facts.centres}</b><span>service centre{facts.centres !== 1 && <i className="more">s</i>}</span></p></div>
          <div className="fact at-cover"><p className="f-t">Warranty</p><p className="f-h"><b className="n">{years}</b><span>years</span></p>{km != null && <p className="f-t km">or {km.toLocaleString('en-US')} km</p>}</div>
        </Scene>

        <Scene name="strength">
          <div className="sheet" />
          <p className="f-t head" style={{ top: U(tall ? 1.8 : 3.2) }}>Strength <ArrowDown className="i" /></p>
          {lanes.map((c, i) => {
            const top = L.top[i], mid = i === 1;
            return (
              <div key={c.id} className={`lane l${i} paint`} data-out={i === 2 || undefined} style={paintOf(data, c.id, 'side')}>
                <div className="panel" style={{ left: U(L.x), top: U(top), width: U(P.W * 1.5), height: U(L.h) }}><i /></div>
                {!mid && <Plate name={c.brand.name} className="tag" style={{ left: U(L.tagX), top: U(top + (tall ? 1.5 : (L.h - L.tagH) / 2)), height: U(L.tagH) }} />}
                <Mark v={strength(c)} style={{ top: U(top + (tall ? 1 : (L.h - 9) / 2)) }} />
                <p className="f-t risk" style={{ bottom: U(P.H - top - L.h + (tall ? 2.6 : 5)) }}>{riskWord(c.brand.exit_risk)} risk <span>of leaving</span></p>
                {!mid && <Side data={data} id={c.id} className="racer" style={{ left: U(L.from - L.w / 2), width: U(L.w), bottom: U(P.H - top - L.h + L.by) }} />}
              </div>
            );
          })}
        </Scene>

        <Scene name="open">
          <p className="f-h title one">{family.total} cars, side by side</p>
          <p className="f-h title two">What owners and sellers report</p>
          {family.cars.filter((c) => c.id !== star.id).sort((a, b) => b.r - a.r).map((c) => <Side key={c.id} data={data} id={c.id} className="kin" style={{ left: U(c.x), width: U(c.w), bottom: U(c.by) }} />)}
          {family.cars.map((c) => <p key={c.id} className="f-t kin-name" style={{ left: U(c.x), width: U(c.w), bottom: U(c.by - (tall ? 2.8 : 3.2)) }}>{c.name}</p>)}
        </Scene>

        <Side data={data} id={star.id} large className="star" style={{ width: U(P.base) }} />
        <span className="plate who"><span className="me">Zeekr</span><span className="nm paint" style={facts.paint as CSSProperties}>Zeekr</span><span className="qm paint" style={facts.paint as CSSProperties}>?</span></span>
        <div className="says">{(['Reliability', 'Resale value'] as const).map((t, i) => <div key={t} className={`f-card say s${i}`}><strong className="f-t">{t}</strong><Mark v={facts.reports[i]} /></div>)}</div>
        </div>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, root, clock: c, tall } = p, P = placesFor(tall), L = P.lane, one = (s: string) => q(s)[0];
    // one unit in pixels, and how far the stage reaches past our picture on a short phone
    const frame = parseFloat(getComputedStyle(one('.frame')).width), u = frame / P.W, over = (root.clientWidth - frame) / 2 / u;
    // the dialog is still growing while we measure, so what we measure has its own unit
    const stage = one('.frame').getBoundingClientRect(), seen = stage.width / P.W;
    // a car that is still being unpacked would arrive as a shadow only
    q<HTMLImageElement>('.f-car img').forEach((el) => { el.decoding = 'sync'; });
    const cur = pointer(p), tap = c.word('open', 'Tap') + 0.06;
    const box = (e: Element) => { const r = e.getBoundingClientRect(); return { cx: (r.left + r.width / 2 - stage.left) / seen, by: (stage.bottom - r.bottom) / seen, w: r.width / seen, h: r.height / seen }; };

    /* The two actors. They are placed by hand from these numbers, so the plate can ride on the roof of the car. */
    const ghost = box(one('.ghost')), star = one('.star'), who = one('.who');
    const car = { cx: -P.base, by: P.road, w: P.own.w, tilt: 0, squat: 1 };
    const plate = { cx: ghost.cx, by: ghost.by, h: ghost.h, on: 0, hop: 0, flip: 0, tilt: 0, flat: 1 };
    Object.assign(who.style, { width: `${ghost.w * u}px`, height: `${ghost.h * u}px`, fontSize: getComputedStyle(one('.ghost')).fontSize });
    const place = () => {
      star.style.transform = `translate(${(car.cx - P.base / 2) * u}px, ${-car.by * u}px) rotate(${car.tilt}deg) scale(${car.w / P.base}, ${(car.w / P.base) * car.squat})`;
      const roof = { cx: car.cx + car.w * 0.01, by: car.by + car.w * 0.375 * car.squat, h: car.w * 0.2 }, o = plate.on, mixed = (a: number, b: number) => a + (b - a) * o;
      who.style.transform = `translate(${(mixed(plate.cx, roof.cx) - ghost.w / 2) * u}px, ${-(mixed(plate.by, roof.by) + plate.hop) * u}px) perspective(${60 * u}px) rotate(${plate.tilt + car.tilt * o}deg) rotateX(${plate.flip}deg) scale(${(mixed(plate.h, roof.h) / ghost.h) * (2 - plate.flat)}, ${(mixed(plate.h, roof.h) / ghost.h) * plate.flat})`;
    };
    place();
    const drive = (to: Partial<typeof car>, t: number, duration: number, ease = 'power2.inOut') => tl.to(car, { ...to, duration, ease, onUpdate: place }, t);
    const sign = (to: Partial<typeof plate>, t: number, duration: number, ease = 'power2.inOut') => tl.to(plate, { ...to, duration, ease, onUpdate: place }, t);
    /** The springs give way under a weight and come back. */
    const squat = (t: number, by = 0.93) => { drive({ squat: by }, t, 0.09, 'power2.out'); drive({ squat: 1 }, t + 0.09, 0.42, 'elastic.out(1.1, 0.5)'); };
    /** Stopping: the body leans on the brakes and settles. */
    const brake = (t: number, deg = 1.3) => { drive({ tilt: deg }, t, 0.16, 'power2.out'); drive({ tilt: 0 }, t + 0.16, 0.5, 'elastic.out(1, 0.45)'); };
    const pull = (t: number, deg = -1.4) => { drive({ tilt: deg }, t, 0.2, 'power2.out'); drive({ tilt: 0 }, t + 0.25, 0.35, 'power1.inOut'); };
    const plateW = (h: number) => (ghost.w / ghost.h) * h;

    // the pointer is told where to go before the roads are moved out of the picture
    cur.to(q('.panel')[1], tap - 0.6, 0.55, (L.tagX + plateW(L.tagH) * 0.62 - L.x) / (P.W * 1.5), (tall ? 5.2 : L.h / 2 + 1.4) / L.h).tap(tap).hide(tap + 0.24);

    /* 1. The wall. Blocks fall into place, every second one turns into a question, and one is taken out. */
    const tiles = q('.tile').map((el) => ({ el, ...box(el), n: mix(el.textContent ?? '') / 9973 }));
    const levels = [...new Set(tiles.map((t) => Math.round(t.by)))].sort((a, b) => a - b), left = Math.min(...tiles.map((t) => t.cx));
    for (const t of tiles) {
      // the film opens in the middle of the work: the first rows lie, the next ones are in the air
      const level = levels.indexOf(Math.round(t.by)), start = -0.75 + (level / levels.length) * 1.27 + ((t.cx - left) / P.W) * 0.18 + t.n * 0.06, fall = 0.34;
      if (start <= -fall) continue;
      const gone = Math.max(0, -start) / fall, high = (P.H - t.by + 1) * (1 - gone * gone), at = Math.max(0, start), land = start + fall, ease = gone ? 'none' : 'power1.in';
      if (t.el.classList.contains('ghost')) {
        plate.by = t.by + high; plate.tilt = (1 - gone) * 8; place();
        sign({ by: t.by, tilt: 0 }, at, land - at, ease); sign({ flat: 0.84 }, land, 0.06); sign({ flat: 1 }, land + 0.06, 0.3, 'back.out(3)');
        continue;
      }
      tl.fromTo(t.el, { y: -high * u, rotation: (t.n - 0.5) * 18 * (1 - gone) }, { y: 0, rotation: 0, duration: land - at, ease }, at);
      tl.to(t.el, { scaleY: 0.84, scaleX: 1.03, transformOrigin: '50% 100%', duration: 0.06 }, land).to(t.el, { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'back.out(3)' }, land + 0.06);
    }
    // half
    const half = c.word('names', 'half'), begin = c.word('names', 'Start'), here = c.word('names', 'here');
    const turn = (el: Element, t: number) => {
      tl.to(el, { rotationX: 90, transformPerspective: 60 * u, transformOrigin: '50% 50%', duration: 0.13, ease: 'power1.in' }, t).set(el.querySelector('.qm'), { autoAlpha: 1 }, t + 0.13)
        .fromTo(el, { rotationX: -90 }, { rotationX: 0, duration: 0.34, ease: 'back.out(2.2)', immediateRender: false }, t + 0.13);
    };
    const unknown = tiles.filter((t) => !t.el.dataset.known);
    for (const t of unknown) {
      const at = half - 0.04 + (t.cx / P.W) * 0.42 + t.n * 0.12;
      if (t.el.classList.contains('ghost')) { sign({ flip: 90 }, at, 0.13, 'power1.in'); tl.set(who.querySelector('.qm'), { autoAlpha: 1 }, at + 0.13).set(who.querySelector('.nm'), { autoAlpha: 0 }, at + 0.13); sign({ flip: 0 }, at + 0.13, 0.3, 'back.out(2.2)'); continue; }
      turn(t.el, at);
      const lean = t.n > 0.5 ? 1 : -1, when = half + 0.66 + (t.cx / P.W) * 0.3 + t.n * 0.12;
      tl.to(t.el.querySelector('.qm b'), { rotation: lean * 24, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, when).to(t.el, { rotation: lean * 2.5, duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, when);
    }
    // Start here
    sign({ h: ghost.h * 0.9 }, begin - 0.2, 0.18, 'power2.out');
    sign({ flip: 90 }, begin - 0.02, 0.1, 'power1.in');
    tl.set(who.querySelector('.qm'), { autoAlpha: 0 }, begin + 0.08);
    sign({ flip: 0 }, begin + 0.08, 0.3, 'back.out(1.6)');
    sign({ cx: P.W / 2, by: P.H * 0.42, h: P.hello }, begin + 0.02, 0.5, 'back.out(1.5)');
    for (const t of tiles) {
      if (t.el.classList.contains('ghost')) continue;
      const dx = t.cx - ghost.cx, dy = t.by - ghost.by, far = Math.hypot(dx, dy), at = begin + 0.04 + far * 0.0028;
      tl.to(t.el, { x: (dx * 0.22 + (Math.sign(dx) || 1) * 5) * u, y: `-=${(3 + t.n * 5) * u}`, rotation: (t.n - 0.5) * 30, duration: 0.24, ease: 'power2.out' }, at)
        .to(t.el, { y: (P.H + 12) * u, x: `+=${(Math.sign(dx) || 1) * 6 * u}`, rotation: (t.n - 0.5) * 130, duration: 0.46 + t.n * 0.12, ease: 'power2.in' }, at + 0.24);
    }
    tint(p, facts.paint, begin, 0.8);
    tl.set(one('[data-scene=names]'), { autoAlpha: 0 }, here + 0.75);

    /* 2. The row, driven along. First the owner, who carries the car. */
    const row = c.start('facts'), owns = c.word('facts', 'owns'), service = c.word('facts', 'service'), centres = c.word('facts', 'centres'), uae = c.word('facts', 'UAE'), long = c.word('facts', 'long'), lasts = c.word('facts', 'lasts');
    const world = one('.world'), dunes = one('.dunes');
    const camera = (i: number, t: number, duration: number, ease = 'power2.inOut') => tl.to(world, { x: -P.cams[i] * u, duration, ease }, t).to(dunes, { x: -P.cams[i] * u * 0.24, duration, ease }, t);
    tl.set(one('[data-scene=facts]'), { autoAlpha: 1 }, begin + 0.2);
    tl.fromTo(one('.band'), { height: P.road * 0.62 * u }, { height: (P.road + 4) * u, duration: 0.7, ease: 'power2.inOut' }, begin + 0.1);
    tl.fromTo(dunes, { yPercent: 105 }, { yPercent: 0, duration: 0.9, ease: EASE }, begin + 0.35);
    tl.fromTo(one('.dash'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, begin + 0.5);
    drive({ cx: P.own.cx }, here + 0.28, 0.78, 'power3.out');
    brake(here + 0.74);
    sign({ on: 1, hop: 3.4 }, here + 0.3, 0.5, 'power2.inOut');
    sign({ hop: 0 }, row + 0.08, 0.14, 'power2.in');
    squat(row + 0.2, 0.9);
    // owns
    // one movement drives both: the car waits until the block touches its wheels and rides up on it
    const owner = one('.owner'), deep = P.own.h + P.road + 2, rise = { k: 0 };
    const raise = () => { const under = (1 - rise.k) * deep; owner.style.transform = `translateY(${under * u}px)`; car.by = Math.max(P.road, P.road - 0.6 + P.own.h - under); place(); };
    owner.style.transform = `translateY(${deep * u}px)`;
    tl.to(rise, { k: 1, duration: 0.56, ease: 'back.out(1.5)', onUpdate: raise }, owns - 0.16);
    squat(owns - 0.02, 0.88);
    sign({ hop: 2.6 }, owns + 0.12, 0.16, 'power2.out'); sign({ hop: 0 }, owns + 0.28, 0.16, 'power2.in');
    squat(owns + 0.44, 0.94);

    // How many service centres: off the block, on to the next stop.
    const go1 = c.word('facts', 'how') - 0.34;
    camera(1, go1, 0.95);
    drive({ cx: P.shop.cx, w: P.shop.w }, go1, 0.95);
    // the front wheels leave the block first, then the back ones
    drive({ tilt: -1.4 }, go1 - 0.05, 0.2, 'power2.out'); drive({ tilt: 3.4 }, go1 + 0.33, 0.19, 'power1.inOut'); drive({ tilt: 0 }, go1 + 0.54, 0.12, 'power2.in');
    drive({ by: P.road }, go1 + 0.47, 0.19, 'power2.in');
    squat(go1 + 0.66, 0.84);
    sign({ hop: 2 }, go1 + 0.55, 0.12, 'power2.out'); sign({ hop: 0 }, go1 + 0.67, 0.16, 'power2.in');
    const shops = q('.shop'), beats = [service - 0.1, centres - 0.1];
    const label = (sel: string, t: number) => { tl.fromTo(q(`${sel} > :first-child`), { autoAlpha: 0, y: 2 * u }, { autoAlpha: 1, y: 0, duration: 0.35, ease: EASE }, t); };
    label('.at-shop', go1 + 0.55);
    tl.fromTo(q('.at-shop .f-h > *'), { autoAlpha: 0, scale: 0.5, transformOrigin: '0% 100%' }, { autoAlpha: 1, scale: 1, duration: 0.42, ease: 'back.out(1.9)', stagger: 0.08 }, service - 0.06);
    const n = one('.at-shop .n');
    if (facts.centres > 1) tl.set(n, { textContent: '1' }, 0).set(n, { textContent: String(facts.centres) }, centres).fromTo(q('.more'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, centres);
    tl.fromTo(n, { scaleY: 1 }, { scaleY: 0.74, duration: 0.09, yoyo: true, repeat: 1, ease: 'power2.out', immediateRender: false }, centres - 0.07);
    shops.forEach((el, i) => {
      const t = beats[i] ?? beats[1] + 0.12 * (i - 1);
      tl.fromTo(el, { scaleY: 0, scaleX: 0.8, transformOrigin: '50% 100%' }, { scaleY: 1, scaleX: 1, duration: 0.45, ease: 'back.out(2)' }, t);
      tl.fromTo(el.querySelector('.gate i'), { yPercent: 0 }, { yPercent: -72, duration: 0.55, ease: 'power2.inOut' }, t + 0.5);
      tl.fromTo(el.querySelector('.roof .i'), { rotation: -60 }, { rotation: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' }, t + 0.18);
    });
    // in the UAE: the flag goes up and catches the wind
    const strips = q('.cloth i');
    tl.fromTo(one('.pole'), { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.3, ease: 'back.out(1.6)' }, c.word('facts', 'has'));
    tl.fromTo(one('.cloth'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.5, ease: 'back.out(1.5)' }, uae - 0.14);
    strips.forEach((el, i) => tl.fromTo(el, { y: 0 }, { y: -0.055 * (i + 1) * u, duration: 0.3, yoyo: true, repeat: 5, ease: 'sine.inOut' }, uae + 0.05 + i * 0.024));
    // and our plate jumps to look
    sign({ hop: 1.5 }, uae + 0.16, 0.15, 'power2.out'); sign({ hop: 0 }, uae + 0.31, 0.15, 'power2.in');
    squat(uae + 0.45, 0.95);

    // How long the warranty lasts: the road is now a ruler of ten years.
    const go2 = c.word('facts', 'and') - 0.3, C = P.cover, year = (C.x1 - C.x0) / 10, start = go2 + 0.82, nose = (y: number) => C.x0 + year * y - C.w / 2;
    tl.to(q('.at-shop'), { autoAlpha: 0, x: -14 * u, duration: 0.35, ease: 'power2.in' }, go2 + 0.05);
    pull(go2 - 0.05);
    camera(2, go2, 0.95);
    // the nose of the car is the end of the bar, so the picture and the number say the same
    drive({ cx: nose(C.from), w: C.w }, go2, 0.82);
    label('.at-cover', go2 + 0.6);
    tl.fromTo(q('.at-cover .f-h > *'), { autoAlpha: 0, scale: 0.5, transformOrigin: '50% 100%' }, { autoAlpha: 1, scale: 1, duration: 0.42, ease: 'back.out(1.9)', stagger: 0.06 }, long - 0.06);
    const run = lasts - start + 0.12;
    drive({ cx: nose(facts.years) }, start, run, 'power1.inOut');
    brake(lasts + 0.02, 1.5);
    tl.fromTo(one('.run'), { width: 0 }, { width: year * C.from * u, duration: 0.18, ease: 'power1.out' }, start - 0.18)
      .fromTo(one('.run'), { width: year * C.from * u }, { width: year * facts.years * u, duration: run, ease: 'power1.inOut', immediateRender: false }, start);
    // the number ticks as the car passes each mark
    const passed = { n: C.from }, big = one('.at-cover .n'), unit = one('.at-cover .n + span'), write = () => { const y = Math.floor(passed.n + 0.06); big.textContent = String(y); unit.textContent = y === 1 ? 'year' : 'years'; };
    write();
    tl.to(passed, { n: facts.years, duration: run, ease: 'power1.inOut', onUpdate: write }, start);
    tl.fromTo(q('.years u'), { scaleY: 0 }, { scaleY: 1, duration: 0.25, stagger: 0.05, ease: 'back.out(2)' }, go2 + 0.5);
    arrive(p, q('.at-cover .km'), lasts - 0.02, 0, { y: 1.6 * u });
    tl.fromTo(q('.years b, .usual'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, lasts - 0.3);

    /* 3. The picture closes into one row and pulls its neighbours in. Then the weaker the score, the further it rolls. */
    const s = c.start('strength'), swap = s - 0.52, shut = 0.56, curve = 'power2.inOut', full = { left: -over * u - 2, top: -2, width: root.clientWidth + 4, height: P.H * u + 4, borderRadius: 0 }, likely = c.word('strength', 'likely'), stay = c.word('strength', 'stay'), score = c.word('strength', 'strength');
    const lanes = q('.lane'), road = lanes[1].querySelector<HTMLElement>('.panel')!, away = [-L.top[1] * u, 0, (P.H - L.top[1] - L.h) * u];
    tl.to(q('.at-cover'), { autoAlpha: 0, y: -8 * u, duration: 0.28, ease: 'power1.in' }, swap - 0.1);
    tl.to(q('.years span, .years b'), { autoAlpha: 0, duration: 0.12 }, swap - 0.22).to(one('.years'), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.17, ease: 'power2.in' }, swap - 0.18);
    tl.to(dunes, { yPercent: 105, duration: 0.3, ease: 'power2.in' }, swap - 0.3);
    tl.set(one('[data-scene=strength]'), { autoAlpha: 1 }, swap).set(one('[data-scene=facts]'), { autoAlpha: 0 }, swap + 0.2);
    tl.fromTo(road, full, { left: L.x * u, top: L.top[1] * u, width: P.W * 1.5 * u, height: L.h * u, borderRadius: 3 * u, duration: shut, ease: curve }, swap);
    tl.fromTo(road.querySelector('i'), { height: `${((P.road + 4) / P.H) * 100}%` }, { height: '34%', duration: shut, ease: curve }, swap);
    [0, 2].forEach((i) => tl.fromTo(lanes[i], { y: away[i] }, { y: 0, duration: shut, ease: curve }, swap));
    const floorOf = (i: number) => P.H - L.top[i] - L.h + L.by;
    const tagBy = (i: number) => P.H - L.top[i] - (tall ? 1.5 : (L.h - L.tagH) / 2) - L.tagH;
    drive({ cx: L.from, by: floorOf(1), w: L.w }, swap, shut, curve);
    sign({ on: 0, cx: L.tagX + plateW(L.tagH) / 2, by: tagBy(1), h: L.tagH }, swap, shut, curve);
    // the rows stop, the cars on them do not at once: the upper one is pressed down, the lower one thrown up
    const racers = q('.racer'), stop = swap + shut - 0.12;
    tl.to(racers[0], { scaleY: 0.88, transformOrigin: '50% 100%', duration: 0.1, ease: 'power2.out' }, stop).to(racers[0], { scaleY: 1, duration: 0.45, ease: 'elastic.out(1.1, 0.5)' }, stop + 0.1);
    tl.to(racers[1], { y: -1.3 * u, rotation: -1.5, transformOrigin: '50% 100%', duration: 0.14, ease: 'power2.out' }, stop).to(racers[1], { y: 0, rotation: 0, duration: 0.15, ease: 'power2.in' }, stop + 0.14)
      .to(racers[1], { scaleY: 0.91, duration: 0.07 }, stop + 0.29).to(racers[1], { scaleY: 1, duration: 0.4, ease: 'elastic.out(1.1, 0.5)' }, stop + 0.36);
    squat(stop + 0.08, 0.92);
    arrive(p, q('.head'), s + 0.02, 0, { y: -2 * u });
    const marks = lanes.map((el) => el.querySelector<HTMLElement>('.mark')!), risks = lanes.map((el) => el.querySelector('.risk')!);
    marks.forEach((m, i) => {
      const pot = m.querySelector('.pot')!, v = facts.marks[i], t = score + i * 0.14;
      tl.fromTo(pot, { autoAlpha: 0, scale: 0.4, y: -3 * u }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: 'back.out(1.8)' }, s - 0.1 + i * 0.09);
      tl.fromTo(pot, { '--v': 0 }, { '--v': v * 10, duration: 0.85, ease: 'power2.out' }, t);
      count(p, pot, 0, v, t, 0.85, (x) => x.toFixed(1));
      tl.fromTo(m.querySelector('.word'), { autoAlpha: 0, x: -1.5 * u }, { autoAlpha: 1, x: 0, duration: 0.35, ease: 'back.out(1.6)' }, t + 0.6);
    });
    // how likely it is to stay
    const [, midOff, outOff] = L.off;
    racers.forEach((el) => tl.to(el, { y: -0.22 * u, duration: 0.05, yoyo: true, repeat: 7 }, likely - 0.42));
    tl.to(racers[1], { rotation: -1.6, duration: 0.2 }, likely - 0.05).to(racers[1], { rotation: 0, duration: 0.4 }, likely + 0.2);
    tl.to(racers[1], { x: (outOff + over) * u, duration: stay - likely + 0.1, ease: 'power2.inOut' }, likely - 0.05).to(racers[1], { x: (outOff + over + (tall ? 2.6 : 4)) * u, duration: 1, ease: 'sine.inOut' }, stay + 0.06);
    pull(likely, -0.9);
    drive({ cx: L.from + midOff }, likely + 0.05, 0.75);
    brake(likely + 0.7, 1);
    risks.forEach((r, i) => tl.fromTo(r, { autoAlpha: 0, x: (i === 2 ? -3 : 3) * u }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'back.out(1.5)' }, [likely + 0.2, likely + 0.62, likely + 0.9][i]));
    // stay: the two that hold their ground press into the road
    tl.to(racers[0], { scaleY: 0.92, transformOrigin: '50% 100%', duration: 0.09 }, stay).to(racers[0], { scaleY: 1, duration: 0.45, ease: 'elastic.out(1.1, 0.5)' }, stay + 0.09);
    squat(stay + 0.08, 0.92);

    /* 4. Tap a brand: its road becomes the whole picture. */
    const all = c.word('open', 'all'), what = c.word('open', 'what'), owners = c.word('open', 'owners'), O = P.open;
    sign({ h: L.tagH * 0.9 }, tap, 0.09, 'power1.out');
    // its road grows and pushes the other two out, so everything on it moves with one and the same curve
    const grow = tap + 0.12, open = 0.6;
    [0, 2].forEach((i) => tl.to(lanes[i], { y: away[i], duration: open, ease: curve }, grow));
    tl.to([risks[1], one('.head')], { autoAlpha: 0, duration: 0.18 }, grow - 0.04);
    tl.to(road, { ...full, duration: open, ease: curve }, grow);
    tl.to(road.querySelector('i'), { height: `${tall ? 48 : 43}%`, duration: open, ease: curve }, grow);
    tl.set(q('[data-scene=open], .says'), { autoAlpha: 1 }, grow);
    drive({ cx: P.W / 2, by: tall ? 12 : 7, w: O.big }, grow, open, curve);
    brake(grow + open - 0.12, 1.1);
    const pw = plateW(O.h), m = marks[1], mh = tall ? 6.4 : 9;
    sign({ cx: O.x + pw / 2, by: P.H - O.top - O.h, h: O.h }, grow, open, curve);
    tl.to(m, { x: (O.x + pw + 2) * u - m.offsetLeft, y: (O.top + O.h / 2) * u - m.offsetTop - m.offsetHeight / 2, scale: O.h / mh, transformOrigin: '0% 50%', duration: open, ease: curve }, grow);
    // all of its cars
    const home = facts.cars.find((x) => x.id === CAR)!, kin = q('.kin');
    drive({ cx: home.x + home.w / 2, by: home.by, w: home.w }, all - 0.32, 0.6);
    // whoever has the longest way goes first, so nobody drives through anybody
    const guests = kin.map((el) => { const at = facts.cars.find((x) => x.id === el.dataset.car)!, side = at.x + at.w / 2 < home.x + home.w / 2 ? -1 : 1; return { el, at, side, way: side < 0 ? at.x + at.w : P.W - at.x }; });
    guests.forEach(({ el, at, side, way }) => {
      const ahead = guests.filter((g) => g.at.r === at.r && g.side === side && g.way > way).length, t = all - 0.3 + (1 - Math.min(at.r, 1)) * 0.14 + ahead * 0.15, d = 0.85;
      tl.fromTo(el, { x: side * (way + over + 4) * u }, { x: 0, duration: d, ease: 'power3.out' }, t);
      tl.fromTo(el, { rotation: 0 }, { rotation: side * -1.5, transformOrigin: '50% 100%', duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut', immediateRender: false }, t + d - 0.42);
    });
    tl.fromTo(q('.kin-name'), { autoAlpha: 0, y: -1.2 * u }, { autoAlpha: 1, y: 0, duration: 0.3, ease: EASE, stagger: 0.05 }, all + 0.5);
    tl.fromTo(one('.title.one'), { autoAlpha: 0, y: 3 * u }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(1.6)' }, all - 0.1);
    // and what owners say
    tl.to(one('.title.one'), { autoAlpha: 0, y: -2.4 * u, duration: 0.2, ease: 'power1.in' }, what - 0.24);
    tl.fromTo(one('.title.two'), { autoAlpha: 0, y: 3 * u }, { autoAlpha: 1, y: 0, duration: 0.42, ease: 'back.out(1.6)' }, what - 0.06);
    q('.say').forEach((el, i) => {
      const t = owners - 0.16 + i * 0.2, pot = el.querySelector('.pot')!, v = facts.reports[i];
      tl.fromTo(el, { autoAlpha: 0, scale: 0.3, rotation: i ? 8 : -8, transformOrigin: i ? '70% 118%' : '30% 118%' }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(1.7)' }, t);
      tl.fromTo(pot, { '--v': 0 }, { '--v': v * 10, duration: 0.6, ease: 'power2.out' }, t + 0.12);
      count(p, pot, 0, v, t + 0.12, 0.6, (x) => x.toFixed(1));
      tl.to(el, { y: -0.5 * u, duration: 0.35, yoyo: true, repeat: 1, ease: 'sine.inOut' }, t + 0.5);
    });
    kin.forEach((el, i) => tl.to(el, { y: -0.9 * u, duration: 0.13, yoyo: true, repeat: 1, ease: 'power2.out' }, owners + 0.1 + i * 0.05));
  },
};
export default scene;
