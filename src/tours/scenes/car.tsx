/**
 * One car, up close. The film is one long page, like the real one: the car rolls in, is looked at from every side,
 * changes its trim, lands in the slim bar when the page moves on, and drives along the price scale at the end.
 */
import gsap from 'gsap';
import { Check, CircleAlert, CircleCheck, Minus, TriangleAlert } from 'lucide-react';
import { onPath, spotOf, standWords, type Spot } from '@/features/car/angles';
import { loadAngles, type AngleIndex } from '@/features/compare/angles';
import { aimFor, assess, domain, MID, toQuoteCar, zones } from '@/features/quote/model';
import { CRITERIA, DEFAULT_ANSWERS, score } from '@/lib/engine';
import { aed, int } from '@/lib/format';
import type { Market } from '@/lib/market';
import { photoSrc } from '@/lib/pictures';
import type { Angle, Photo } from '@/lib/photos';
import type { Car, Criterion } from '@/lib/types';
import { badList, goodList, numberRows } from '@/lib/words';
import { $answers, $evaluation, $scores, $weights, costInputs, loadMarket, type Loaded } from '@/stores';
import { Cast, Cursor, Film, FPot, paintOf, picOf, pointer, tint } from '../kit';
import type { View } from '@/components/Pictures';
import type { TourScene } from '../types';
import './car.css';

// The car index has no inside photos and no second-hand prices, so the film asks for them before it starts.
const [shots, market] = await Promise.all([loadAngles().catch((): AngleIndex => ({})), loadMarket().catch((): Market => ({ read: '2026-12-01', models: {} }))]);

/** Cars with every angle, an inside photo and trims that really differ. The words come from their own pages; a test checks that they still match. */
const CARS: Record<string, { good: string[]; bad: string[] }> = {
  'icaur-v27': { good: ['Boot of 715 litres, larger than average', 'Surround camera on every trim', 'Battery covered for 8 years or 200,000 km'], bad: ['No crash test found', 'Only five seats despite its size'] },
  'byd-ti7': { good: ['Four-wheel drive and 480 hp on every trim', 'Massage seats and a fridge on Premium', 'About 780 km on a full tank and battery'], bad: ['No crash test found', 'Rivals go further on electricity'] },
  'byd-seal': { good: ['Five stars from Euro NCAP in 2023', 'About 460 km on a charge in summer', 'BYD has four service centres in the UAE'], bad: ['Boot of 400 litres, smaller than most rivals', 'Only 120 mm off the ground with a load'] },
};
const VIEWS: { view: View; angle: Angle; label: string }[] = [{ view: 'corner', angle: 'front34', label: 'Front corner' }, { view: 'side', angle: 'side', label: 'Side' }, { view: 'rear', angle: 'rear34', label: 'Rear corner' }];
/** The first links in the slim bar, in the order of the page. */
const LINKS = ['Trims', 'Numbers', 'Equipment', 'Score', 'Costs'];
/** Where the glass is in the cut-outs: left, top, right and bottom as parts of the picture. We climb in at the side and out at the front. */
const SIDE_GLASS = [0.2, 0.17, 0.44, 0.4], FRONT_GLASS = [0.27, 0.09, 0.6, 0.32];
const ICON = { good: CircleCheck, warn: TriangleAlert, bad: CircleAlert };

/** Everything the film says about the car, worked out once from its own record. */
function story(data: Loaded) {
  const priced = (c?: Car) => (c?.trims ?? []).filter((t) => t.priceFrom != null).length;
  const id = Object.keys(CARS).find((x) => { const p = data.pics[x]; return p?.hero && p.side && p.rear && shots[x]?.dash && priced(data.byId[x]) > 1; }) ?? 'icaur-v27';
  const car = data.byId[id], trims = car.trims!, scores = $scores.get(), on = Math.max(0, scores[id].car.trimIndex);
  // the other trim: the first one with a price that is not already on
  const off = trims.findIndex((t, i) => i !== on && t.priceFrom != null);
  const q = { ...DEFAULT_ANSWERS, ...$answers.get() }, weights = $weights.get(), span = $evaluation.get()!.span;
  const marks = [on, off].map((i) => score(trims[i], q, weights, span));
  const rows = [on, off].map((i) => numberRows(trims[i], costInputs({}, {}), { acc: 8, hp: 250, ground: 190, boot: {} }).rows.filter((r) => /^[\d.,]+$/.test(r.big)));
  const order = ['ev', 'range', 'speed', 'fast', 'home', 'total', 'fuel', 'power'], at = (k: string) => (order.indexOf(k) + 1 || 99);
  const numbers = rows[0].flatMap((a) => { const b = rows[1].find((x) => x.k === a.k); return b && b.unit === a.unit ? [{ ...a, other: b.big, moves: a.big !== b.big }] : []; })
    .sort((a, b) => Number(b.moves) - Number(a.moves) || at(a.k) - at(b.k)).slice(0, 3);
  const words = CARS[id], first = (list: string[]) => [...new Set(list)].slice(0, 3);
  const sold = data.cars.filter((c) => c.status === 'sale' && c.id !== id), average = (k: Criterion) => sold.reduce((n, c) => n + scores[c.id].parts[k].s, 0) / Math.max(1, sold.length);
  const why = CRITERIA.map((c) => ({ ...c, w: weights[c.k] })).sort((a, b) => b.w - a.w).slice(0, 5).map((c) => ({ label: c.label, w: c.w, v: Math.min(10, Math.max(0, marks[0].parts[c.k].s)), avg: average(c.k) }));
  // a quote a little under the price to aim for, judged by the same rules as on the page
  const quoted = toQuoteCar(car, market), t = quoted.trims[on], k = t.yard!, aim = aimFor(k), quote = Math.floor((aim.price - 1) / 5000) * 5000;
  return { id, car, trims, on, off, total: marks.map((m) => Math.round(m.total)), numbers, good: first([...words.good, ...goodList(car)]), bad: first([...words.bad, ...badList(car)]), why, k, t, aim, quote, verdict: assess(quote, k, t, 0, market.read), ads: quoted.ads.map((a) => a.p) };
}
type Story = ReturnType<typeof story>;
let told: { data: Loaded; s: Story } | null = null;
const storyOf = (data: Loaded) => (told?.data === data ? told : (told = { data, s: story(data) })).s;
let now: { s: Story; data: Loaded };

const numberOf = (big: string) => Number(big.replace(/,/g, ''));
const spot = (data: Loaded, id: string, v: (typeof VIEWS)[number]): Photo => ({ ...picOf(data, id, v.view), angle: v.angle } as unknown as Photo);
const DASH = { angle: 'dash' } as Photo;
/** The same rule as on the page: a long side view may be wider than a short rear view, so the car keeps its height. */
const widthOf = (data: Loaded, id: string, v: View) => { const p = picOf(data, id, v); return Math.min(1, ((p?.w ?? 2) / (p?.h ?? 1)) * 0.54); };

const scene: TourScene = {
  view: ({ data, tall }) => {
    const s = storyOf(data), { id, car, trims } = s, dash = shots[id]?.dash;
    now = { s, data };
    const [lo, hi] = domain(s.k, s.aim.price, s.ads, s.quote, tall ? 0.35 : 0.15), at = (p: number) => `${(((p - lo) / (hi - lo)) * 100).toFixed(2)}%`;
    // the words in a zone step aside when the marker is going to stop on them, as they do on the page
    const covered = (from: number, text: string) => { const x = ((s.quote - from) / (hi - lo)) * (tall ? 44 : 82); return x > -2 && x < text.length * (tall ? 1.1 : 0.9) + 3.4; };
    const Verdict = ICON[s.verdict.cls];
    const labels = trims.map((t, i) => <span key={i} className="tc-seg">{t.trimName}<b>{t.priceFrom == null ? 'No price yet' : int(t.priceFrom)}</b></span>);
    return (
      <Film tall={tall} className="t-car" style={paintOf(data, id) as React.CSSProperties}>
        <div className="tc-long">
          <section className="tc-hero">
            <div className="f-floor" />
            <div className="tc-fit">
              <h2 className="tc-name f-h">{car.name.split('').map((c, i) => <span key={i}>{c === ' ' ? '\u00a0' : c}</span>)}</h2>
              <div className="tc-who"><span className="tc-name-at f-h">{car.name}</span><FPot v={s.total[0]} /></div>
              {['title', 'close', 'stage', 'trim'].map((x) => <i key={x} className={`tc-at tc-at-${x}`} />)}

              <svg className="tc-map" viewBox="-32 -26 152 108" aria-hidden="true">
                <rect className="tc-body" y="8" width="88" height="40" rx="13" />
                <path className="tc-glass" d="M60 13c5 8 5 22 0 30l-10-3c3-7 3-17 0-24zM10 14h6v28h-6c-2-9-2-19 0-28zM21 13h24v3H21zM21 40h24v3H21z" />
                {VIEWS.map((v) => { const p = spotOf(spot(data, id, v)); return <circle key={v.view} className="tc-spot" cx={p.x} cy={p.y} r="2.6" />; })}
                <g className="tc-cam"><path d="M0 0 30-13.500a33 33 0 0 1 0 27z" fill="var(--accent)" opacity="0.24" /><circle r="6.500" fill="var(--accent)" /></g>
              </svg>
              <div className="tc-where">
                {[...VIEWS.map((v) => ({ label: v.label, words: standWords(spot(data, id, v)) })), { label: 'Dashboard', words: standWords(DASH) }].map((x) => <p key={x.label}><strong className="f-t">{x.label}</strong><small className="f-s">{x.words}</small></p>)}
              </div>
              <div className="tc-strip">
                <h3 className="tc-out f-t">Outside</h3><h3 className="tc-in f-t">Inside</h3>
                {VIEWS.map((v) => (
                  <div key={v.view} className="tc-angle"><span className="tc-thumb paint" style={paintOf(data, id, v.view)}><span className="ground" /><Cast data={data} id={id} view={v.view} large style={{ width: `${widthOf(data, id, v.view) * 82}%`, left: `${(100 - widthOf(data, id, v.view) * 82) / 2}%` }} /></span>{v.label}</div>
                ))}
                <div className="tc-angle tc-last"><span className="tc-thumb">{dash && <img src={photoSrc(dash.file)} alt="" />}</span>Dashboard</div>
              </div>
              <div className="tc-switch" style={{ '--n': trims.length } as React.CSSProperties}>{labels}<div className="tc-over">{labels}</div></div>
              <p className="tc-price"><i className="tc-hl" /><small>AED</small><span>{int(trims[s.on].priceFrom!)}</span></p>
              <ul className="tc-nums">{s.numbers.map((r) => <li key={r.k}><strong><i className="tc-hl" /><span>{r.big}</span><small>{r.unit}</small></strong><em>{r.title}</em></li>)}</ul>
            </div>
            <i className="tc-ring" />
          </section>

          <section className="tc-part tc-verdict"><div className="tc-fit">
            {([['Good', s.good, Check, 'yes'], ['Not so good', s.bad, Minus, 'no']] as const).map(([title, list, Icon, kind]) => (
              <div key={kind} className={`tc-list tc-${kind}`}><h3 className="f-h small">{title}</h3>{list.map((x) => <p key={x}><i className="tc-line" /><b><Icon className="i" strokeWidth={3} /></b><span>{x}</span></p>)}</div>
            ))}
          </div></section>

          <section className="tc-part tc-why"><div className="tc-fit">
            <div className="tc-scored"><h3 className="f-h small">Why it scores</h3><p className="tc-legend"><i />The mark on each bar is the average car on sale.</p><FPot v={s.total[0]} className="huge" /></div>
            <ul>{s.why.map((r) => <li key={r.label} style={{ '--w': r.w } as React.CSSProperties}><span>{r.label}</span><div className="tc-track"><i /><u style={{ left: `${r.avg * 10}%` }} /></div><b>{r.v.toFixed(1)}</b></li>)}</ul>
          </div></section>

          <section className="tc-part tc-quote"><div className="tc-fit">
            <div className="tc-panel">
              <h3 className="f-h small tc-ask">Is your quote fair?</h3>
              <p className="tc-label">The price you were given</p>
              <div className="tc-field"><small>AED</small><span className="tc-typed" /><i className="tc-caret" /><em>Type it here</em><i className="tc-focus" /></div>
              <p className="tc-hint">The list price is {aed(s.k.list)}{s.t.vatUnknown ? '' : s.t.vatAdded ? ' with 5% VAT added' : ' with VAT'}. Type your price to see how it compares.</p>
              <div className="tc-say"><p className={`tc-word tc-${s.verdict.cls}`}><Verdict className="i" />{s.verdict.title}</p><p className="tc-text">{s.verdict.text}</p></div>
              <div className="tc-scale">
                {zones(s.k, s.t.vatUnknown, lo, hi).map((z) => <i key={z.cls} className={`tc-zone tc-z-${z.cls}${covered(z.from, z.text) ? ' tc-end' : ''}`} style={{ left: at(z.from), width: `calc(${(((z.to - z.from) / (hi - lo)) * 100).toFixed(2)}% - ${z.to >= hi ? 0 : 0.35} * var(--u))` }}>{z.text !== MID && z.cls !== 'odd' ? z.text : ''}</i>)}
                {s.aim.price !== s.k.list && <p className="tc-mark tc-left" style={{ left: at(s.aim.price) }}>{s.aim.label}<b>{aed(s.aim.price)}</b></p>}
                <p className="tc-mark tc-right" style={{ left: at(s.k.list) }}>List price<b>{aed(s.k.list)}</b></p>
                <i className="tc-knob" style={{ left: at(s.k.list) }} /><i className="tc-goal" style={{ left: at(s.quote) }} />
                <div className="tc-lane" style={{ left: at(s.k.list) }}><Cast data={data} id={id} view="side" large /></div>
              </div>
            </div>
          </div></section>
        </div>

        <div className="tc-bar">
          <span className="tc-mini"><i className="tc-at tc-at-bar" /></span>
          <p><strong>{car.name}</strong><small>{aed(trims[s.on].priceFrom)}{!tall && `, ${trims[s.on].trimName}`}</small></p>
          {!tall && <div className="tc-nav"><i className="tc-here" />{LINKS.map((x) => <span key={x}>{x}</span>)}</div>}
          <span className="f-btn tc-check">Check a quote</span>
        </div>
        <div className="tc-fit"><div className="tc-ride"><div className="tc-drift"><div className="tc-rock">
          {VIEWS.map((v) => <Cast key={v.view} data={data} id={id} view={v.view} large className={`tc-view tc-${v.view}`} style={{ width: `${widthOf(data, id, v.view) * 100}%`, left: `${(100 - widthOf(data, id, v.view) * 100) / 2}%` }} />)}
        </div></div></div><div className="tc-inside">{dash && <img src={photoSrc(dash.file)} alt="" />}</div></div>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, root, clock: c } = p, { s, data } = now, one = (x: string) => q(x)[0];
    const cur = pointer(p), arrow = one('.f-cursor');

    // the colour starts from this car again when the window changed size half way
    for (const [k, v] of Object.entries(paintOf(data, s.id))) one('.film').style.setProperty(k, String(v));
    const inside = one('.tc-inside');
    inside.style.translate = 'none';
    // Everything is measured first, before anything has moved. The dialog may still be growing, hence the zoom.
    const base = root.getBoundingClientRect(), zoom = root.offsetWidth / base.width, u = parseFloat(getComputedStyle(one('.film')).fontSize) / 2;
    interface Box { x: number; y: number; w: number; h: number }
    const box = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: (r.left - base.left) * zoom, y: (r.top - base.top) * zoom, w: r.width * zoom, h: r.height * zoom }; };
    const ride = one('.tc-ride'), from = box(ride);
    /** where the car has to go to stand in a marked place */
    const stand = (name: string) => { const b = box(one(`.tc-at-${name}`)); return { x: b.x + b.w / 2 - from.x - from.w / 2, y: b.y + b.h - from.y - from.h, scale: b.w / from.w }; };
    const title = stand('title'), close = stand('close'), stage = stand('stage'), beside = stand('trim'), parked = stand('bar');
    const name = one('.tc-name'), big = box(name), small = box(one('.tc-name-at'));
    const thumbs = q('.tc-angle'), cells = q('.tc-thumb').filter((e) => e.closest('.tc-angle')).map(box), pads = q('.tc-switch > .tc-seg').map(box), sw = box(one('.tc-switch'));
    const parts = ['.tc-verdict', '.tc-why', '.tc-quote'].map((x) => box(one(x)).y), field = box(one('.tc-field')), check = box(one('.tc-check')), goal = box(one('.tc-goal')).x - box(one('.tc-knob')).x - box(one('.tc-knob')).w / 2;
    const links = q('.tc-nav span').map(box), nav = q('.tc-nav').map(box)[0], room = box(inside);
    const glass = (view: string, [l, t, r, b]: number[]) => { const c = box(one(`.tc-rock .tc-${view} img`) ?? one(`.tc-rock .tc-${view}`)); return { l: c.x + c.w * l, t: c.y + c.h * t, r: c.x + c.w * r, b: c.y + c.h * b, round: 1.4 * u }; };
    const sideGlass = glass('rear', SIDE_GLASS), frontGlass = glass('corner', FRONT_GLASS);

    const go = (b: Box, t: number, d: number, dx = 0.5, dy = 0.62, up = 0) => tl.to(arrow, { autoAlpha: 1, x: b.x + b.w * dx, y: b.y - up + b.h * dy, duration: d, ease: 'power2.inOut' }, t);
    /** A number that can change more than once. */
    const counter = (start: number, write: (n: number) => void) => { const o = { n: start }, show = () => write(o.n); show(); return (n: number, t: number, d: number, ease = 'power3.out') => tl.to(o, { n, duration: d, ease, onUpdate: show }, t); };
    /** Slides from place to place like something soft: the front edge runs ahead and the back edge catches up. */
    const slider = (at: Box, paint: (a: number, b: number) => void) => {
      const o = { a: at.x, b: at.x + at.w }, show = () => paint(o.a, o.b);
      let last = at;
      show();
      return (to: Box, t: number) => {
        // on a long way the two edges stay closer together, so it never becomes a wide band
        const right = to.x > last.x, far = Math.min(1, Math.abs(to.x - last.x) / to.w / 4), front = 0.25 + far * 0.13, back = 0.46 - far * 0.02;
        last = to;
        tl.to(o, { a: to.x, duration: right ? back : front, ease: 'power3.out', onUpdate: show }, t).to(o, { b: to.x + to.w, duration: right ? front : back, ease: 'power3.out', onUpdate: show }, t);
      };
    };
    /** The nose dips as the car stops. It points to the left, so "down" is a turn to the left. */
    const brake = (el: Element, t: number, deg = -1.5) => tl.to(el, { rotation: deg, duration: 0.16, ease: 'power2.out' }, t).to(el, { rotation: 0, duration: 0.75, ease: 'elastic.out(1, 0.42)' }, t + 0.16);

    /** Draws an icon line by line, as with a pen. "back" starts at the far end of the line: a tick is drawn from the left. */
    const draw = (icon: Element, t: number, d: number, back = false) => icon.querySelectorAll<SVGGeometryElement>('path, line, circle').forEach((x, i) => {
      const n = x.getTotalLength();
      gsap.set(x, { strokeDasharray: `${n} ${n + 8}` });
      tl.fromTo(x, { strokeDashoffset: back ? -n - 2 : n + 2 }, { strokeDashoffset: 0, duration: d, ease: 'power2.inOut' }, t + i * d * 0.8);
    });

    // ---- One car, up close: it rolls in under its name, then the camera steps up to it.
    const rock = one('.tc-rock'), drift = one('.tc-drift'), [corner, side, rear] = VIEWS.map((v) => one(`.tc-rock .tc-${v.view}`));
    gsap.set(q('.tc-rock, .tc-drift, .tc-view, .tc-ride, .tc-lane .f-car'), { transformOrigin: '50% 100%' });
    gsap.set([side, rear, ...q('.tc-inside, .tc-where p, .tc-say > *, .tc-caret, .tc-here')], { autoAlpha: 0 });
    gsap.set(name, { transformOrigin: '0 0' });
    tl.fromTo(ride, { ...title, x: title.x + from.w * title.scale * 0.8 }, { ...title, duration: 1.1, ease: 'power3.out' }, 0);
    brake(rock, 0.72, -1.7);
    // the letters lean over, pale, until the car comes past from the right and stands them up
    tl.fromTo(q('.tc-name span'), { yPercent: 34, rotation: 11, opacity: 0.16, transformOrigin: '0 100%' }, { yPercent: 0, rotation: 0, opacity: 1, duration: 0.6, ease: 'back.out(2.2)', stagger: { each: 0.03, from: 'end' } }, 0.04);
    const near = c.word('angles', 'up') - 0.06;
    tl.to(name, { x: small.x - big.x, y: small.y - big.y, scale: small.h / big.h, duration: 0.62, ease: 'power3.inOut' }, near);
    tl.to(ride, { ...close, duration: 0.66, ease: 'power3.inOut' }, near).fromTo('.tc-hero .f-floor', { scale: 1, transformOrigin: '50% 100%' }, { scale: 1.14, duration: 0.66, ease: 'power3.inOut' }, near);
    const potEl = one('.tc-who .pot'), pot = counter(0, (n) => { potEl.textContent = String(Math.round(n)); potEl.style.setProperty('--v', n.toFixed(1)); });
    tl.from(one('.tc-who .f-pot'), { scale: 0, rotation: -14, duration: 0.5, ease: 'back.out(2)' }, near + 0.42);
    pot(s.total[0], near + 0.55, 0.8);

    // ---- The angles: the tray comes up, the camera steps back, and every tap walks it round the car.
    const pick = c.word('angles', 'Pick'), taps = [c.word('angles', 'angle') + 0.03, c.word('angles', 'around') + 0.02, c.word('angles', 'inside') - 0.02, c.word('angles', 'out') + 0.03];
    tl.to(ride, { ...stage, duration: 0.6, ease: 'power2.inOut' }, pick - 0.22).to('.tc-hero .f-floor', { scale: 1, duration: 0.6, ease: 'power2.inOut' }, pick - 0.22);
    tl.fromTo(thumbs, { y: 17 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, ease: 'back.out(1.25)', stagger: 0.055 }, pick - 0.16);
    tl.fromTo(q('.tc-strip h3'), { y: -1.6 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.34, ease: 'power2.out', stagger: 0.2 }, pick + 0.24);
    tl.fromTo(one('.tc-map'), { autoAlpha: 0, scale: 0.8, transformOrigin: '50% 60%' }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, pick - 0.05);
    const ring = one('.tc-ring'), over = 0.55 * u, slideRing = slider(cells[0], (a, b) => { ring.style.left = `${a - over}px`; ring.style.width = `${b - a + 2 * over}px`; });
    ring.style.top = `${cells[0].y - over}px`; ring.style.height = `${cells[0].h + 2 * over}px`;
    tl.fromTo(ring, { autoAlpha: 0, scale: 1.12 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, pick + 0.24);
    // the camera on the little map takes the short way round, outside the car
    const cam = q<SVGGElement>('.tc-cam')[0], seat: Spot[] = [...VIEWS.map((v) => spotOf(spot(data, s.id, v))), spotOf(DASH)];
    const place = (x: Spot) => cam.setAttribute('transform', `translate(${x.x.toFixed(2)} ${x.y.toFixed(2)}) rotate(${x.turn.toFixed(1)})`);
    const short = (a: number, b: number) => a + ((((b - a) % 360) + 540) % 360) - 180;
    const walk = (i: number, j: number, t: number) => {
      const a = seat[i], b = seat[j], o = { n: 0 };
      tl.to(o, { n: 1, duration: 0.56, ease: 'power2.inOut', onUpdate: () => place(a.round != null && b.round != null ? onPath(a.round + (short(a.round, b.round) - a.round) * o.n) : { x: a.x + (b.x - a.x) * o.n, y: a.y + (b.y - a.y) * o.n, turn: a.turn + (short(a.turn, b.turn) - a.turn) * o.n }) }, t);
    };
    place(seat[0]);
    const where = q('.tc-where p');
    tl.fromTo(where[0], { y: 1.6 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, pick + 0.2);
    const tell = (i: number, j: number, t: number) => tl.to(where[i], { autoAlpha: 0, y: -1.2 * u, duration: 0.14, ease: 'power1.in' }, t).fromTo(where[j], { autoAlpha: 0, y: 1.4 * u }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'back.out(2)', immediateRender: false }, t + 0.13);
    const tap = (i: number, j: number, t: number) => { cur.tap(t, thumbs[j]); slideRing(cells[j], t + 0.04); walk(i, j, t + 0.04); tell(i, j, t + 0.06); };
    // the car turns: it gets narrow, changes at its narrowest, and opens up again
    const turn = (out: Element, into: Element, t: number) => tl.to(out, { scaleX: 0.7, duration: 0.13, ease: 'power2.in' }, t).set(out, { autoAlpha: 0 }, t + 0.13).set(into, { autoAlpha: 1, scaleX: 0.7 }, t + 0.13).to(into, { scaleX: 1, duration: 0.42, ease: 'back.out(2.2)' }, t + 0.131);
    go(cells[1], pick - 0.1, taps[0] - pick + 0.04);
    tap(0, 1, taps[0]);
    turn(corner, side, taps[0] + 0.05);
    tint(p, paintOf(data, s.id, 'side'), taps[0] + 0.05, 0.45);
    go(cells[2], taps[0] + 0.32, taps[1] - taps[0] - 0.38);
    tap(1, 2, taps[1]);
    turn(side, rear, taps[1] + 0.05);
    tint(p, paintOf(data, s.id, 'rear'), taps[1] + 0.05, 0.45);
    go(cells[3], taps[1] + 0.3, taps[2] - taps[1] - 0.36);
    tap(2, 3, taps[2]);
    // inside: the side window grows until we sit in the car, and shrinks to the windscreen on the way out
    const hole = { ...sideGlass, near: 1.14 }, picture = one('.tc-inside img');
    const cutHole = () => {
      const w = hole.r - hole.l, h = hole.b - hole.t, size = Math.max(w / room.w, h / room.h);
      inside.style.translate = `${(hole.l + w / 2 - room.x - room.w / 2).toFixed(1)}px ${(hole.t + h / 2 - room.y - room.h / 2).toFixed(1)}px`;
      inside.style.clipPath = `inset(${((room.h - h) / 2).toFixed(1)}px ${((room.w - w) / 2).toFixed(1)}px round ${hole.round.toFixed(1)}px)`;
      if (picture) picture.style.scale = String((size + (1 - size) * 0.22) * hole.near);
    };
    cutHole();
    tl.set(inside, { autoAlpha: 1 }, taps[2] + 0.04).to(hole, { l: room.x, t: room.y, r: room.x + room.w, b: room.y + room.h, round: 3.2 * u, duration: 0.5, ease: 'power2.inOut', onUpdate: cutHole }, taps[2] + 0.04);
    tl.to(hole, { near: 1, duration: taps[3] - taps[2], ease: 'sine.out', onUpdate: cutHole }, taps[2] + 0.04);
    tl.to(rear, { scale: 0.78, duration: 0.24, ease: 'power2.in' }, taps[2] + 0.16).set(rear, { autoAlpha: 0 }, taps[2] + 0.44);
    go(cells[0], taps[2] + 0.3, taps[3] - taps[2] - 0.36);
    tap(3, 0, taps[3]);
    tl.to(hole, { ...frontGlass, duration: 0.42, ease: 'power3.inOut', onUpdate: cutHole }, taps[3] + 0.04).set(inside, { autoAlpha: 0 }, taps[3] + 0.47);
    tl.set(corner, { autoAlpha: 1, scale: 0.78 }, taps[3] + 0.04).to(corner, { scale: 1, duration: 0.5, ease: 'back.out(1.5)' }, taps[3] + 0.14);
    tint(p, paintOf(data, s.id), taps[3] + 0.05, 0.45);
    tl.to(drift, { scale: 1.03, duration: taps[2] - taps[0], ease: 'none' }, taps[0]).to(drift, { scale: 1, duration: 0.5, ease: 'power1.inOut' }, taps[3]);

    // ---- The trim: the tray drops away, the car moves over, and the price and the numbers follow the switch.
    const choose = c.word('trim', 'Choose'), first = c.word('trim', 'trim') + 0.02, second = c.word('trim', 'price') - 0.1;
    tl.to([...thumbs, ...q('.tc-strip h3')], { y: 15 * u, autoAlpha: 0, duration: 0.34, ease: 'power2.in', stagger: 0.02 }, choose - 0.44).to(ring, { autoAlpha: 0, duration: 0.14 }, choose - 0.48);
    tl.to([one('.tc-map'), where[0]], { autoAlpha: 0, x: -8 * u, duration: 0.3, ease: 'power2.in' }, choose - 0.4);
    tl.to(ride, { ...beside, duration: 0.7, ease: 'power3.inOut' }, choose - 0.36);
    brake(rock, choose + 0.22, 1.2);
    const seg = one('.tc-over'), pad = 0.5 * u, slidePill = slider(pads[s.on], (a, b) => { seg.style.clipPath = `inset(${pad}px ${(sw.x + sw.w - b).toFixed(1)}px ${pad}px ${(a - sw.x).toFixed(1)}px round ${1.5 * u}px)`; });
    tl.from(one('.tc-switch'), { autoAlpha: 0, y: 5 * u, scale: 0.92, duration: 0.5, ease: 'back.out(1.6)' }, choose - 0.1);
    tl.from(one('.tc-price'), { autoAlpha: 0, y: 4 * u, duration: 0.45, ease: 'back.out(1.5)' }, choose + 0.04);
    tl.from(q('.tc-nums li'), { autoAlpha: 0, y: 4 * u, duration: 0.45, ease: 'back.out(1.4)', stagger: 0.07 }, choose + 0.1);
    const priceEl = one('.tc-price span'), a = s.trims[s.on].priceFrom!, b = s.trims[s.off].priceFrom!, price = counter(a, (n) => { priceEl.textContent = int(n); });
    const rolls = q('.tc-nums strong > span').map((el, i) => { const r = s.numbers[i], tenth = /\./.test(r.big + r.other); return { r, to: counter(numberOf(r.big), (n) => { el.textContent = tenth ? n.toFixed(1) : int(n); }) }; });
    /** A stroke of colour behind a number, at the moment it is named. */
    const stroke = (el: Element, t: number) => tl.fromTo(el, { scaleX: 0, opacity: 1, transformOrigin: '0 50%' }, { scaleX: 1, duration: 0.3, ease: 'power2.out' }, t).to(el, { opacity: 0, duration: 0.6, ease: 'power1.in' }, t + 0.45);
    go(pads[s.off], choose - 0.3, first - choose + 0.26, 0.76, 0.72);
    cur.tap(first);
    slidePill(pads[s.off], first + 0.04);
    price(b, first + 0.08, 0.5);
    rolls.forEach((x, i) => x.to(numberOf(x.r.other), first + 0.12 + i * 0.05, 0.45));
    pot(s.total[1], first + 0.15, 0.4);
    tl.to(rock, { scaleY: 0.975, duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.inOut' }, first + 0.06);
    go(pads[s.on], first + 0.42, second - first - 0.48, 0.76, 0.72);
    cur.tap(second);
    slidePill(pads[s.on], second + 0.04);
    price(a, second + 0.1, 0.6);
    stroke(one('.tc-price .tc-hl'), second + 0.12);
    const count = [c.word('trim', 'numbers') - 0.06, c.word('trim', 'numbers') + 0.16, c.word('trim', 'change') + 0.02];
    rolls.forEach((x, i) => { x.to(numberOf(x.r.big), count[i], 0.5); stroke(q('.tc-nums .tc-hl')[i], count[i]); });
    pot(s.total[0], count[2], 0.45);
    brake(rock, count[0], 1.5);
    tl.to(arrow, { x: `+=${6 * u}`, y: `+=${9 * u}`, autoAlpha: 0, duration: 0.6, ease: 'power2.inOut' }, second + 0.5);
    tl.to(drift, { scale: 1.055, duration: c.word('verdict', 'Below') - choose - 0.68, ease: 'none' }, choose + 0.6);

    // ---- Below that: the page moves up, and the car hops into the slim bar.
    const long = one('.tc-long'), below = c.word('verdict', 'Below') - 0.08, bar = one('.tc-bar');
    tl.to(long, { y: -parts[0], duration: 0.85, ease: 'power3.inOut' }, below);
    tl.fromTo(bar, { yPercent: -130, y: 0 }, { yPercent: 0, duration: 0.45, ease: 'back.out(1.2)' }, below + 0.38);
    // it rises with the page, hangs over its place for a moment, and drops in: the bar gives a little
    tl.to(ride, { x: parked.x, scale: parked.scale, duration: 0.8, ease: 'power2.inOut' }, below + 0.05).to(ride, { y: parked.y - 1.2 * u, duration: 0.82, ease: 'power3.inOut' }, below).to(drift, { scale: 1, duration: 0.3 }, below + 0.1);
    tl.to(rock, { rotation: -7, duration: 0.3, ease: 'sine.inOut' }, below + 0.2).to(rock, { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, below + 0.58);
    tl.to(ride, { y: parked.y + 0.6 * u, duration: 0.14, ease: 'power2.in' }, below + 0.82).to(ride, { y: parked.y, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, below + 0.96);
    tl.to(bar, { y: 0.6 * u, duration: 0.05, ease: 'power1.out' }, below + 0.91).to(bar, { y: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, below + 0.96);
    // the car lands first, and the name comes out from behind it
    tl.fromTo(one('.tc-bar p'), { clipPath: 'inset(-10% 100% -10% 0%)', x: -3 * u }, { clipPath: 'inset(-10% -4% -10% 0%)', x: 0, duration: 0.5, ease: 'power3.out' }, below + 0.88);
    // an empty checklist waits first; every point is ticked off, or struck, as it is said
    const list = (kind: string, t: number, gap: number) => q(`.tc-${kind} p`).forEach((row, i) => {
      const [line, icon, text] = ['.tc-line', 'b', 'span'].map((x) => row.querySelector(x)!);
      tl.from(line, { scaleX: 0, transformOrigin: '0 50%', duration: 0.5, ease: 'power2.out' }, below + 0.62 + i * 0.09);
      const said = t + i * gap;
      tl.from(icon, { scale: 0, rotation: -24, duration: 0.45, ease: 'back.out(2)' }, below + (kind === 'yes' ? 0.7 : 0.8) + i * 0.09);
      draw(icon, said, 0.2, kind === 'yes');
      tl.to(icon, { scale: 1.2, duration: 0.1, ease: 'power2.out' }, said + 0.04).to(icon, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, said + 0.14);
      tl.fromTo(text, { clipPath: 'inset(-10% 100% -10% 0%)', x: -1.6 * u }, { clipPath: 'inset(-10% -4% -10% 0%)', x: 0, duration: 0.36, ease: 'power3.out' }, said + 0.06);
    });
    list('yes', c.word('verdict', "what's") + 0.02, 0.17);
    list('no', c.word('verdict', 'what') + 0.04, 0.17);
    const said = (k: string, t: number) => tl.to(one(`.tc-${k} h3`), { scale: 1.07, transformOrigin: '0 60%', duration: 0.16, yoyo: true, repeat: 1, ease: 'power1.inOut' }, t);
    said('yes', c.word('verdict', 'good'));
    said('no', c.word('verdict', "isn't"));
    const why = c.word('verdict', 'why');
    tl.to(long, { y: -parts[0] - 1.6 * u, duration: why - 0.3 - below - 0.85, ease: 'none' }, below + 0.85);
    // the bar says where we are: it passes the parts in between and stops at the score
    if (nav) {
      const here = one('.tc-here'), slideHere = slider(links[0], (a, b) => { here.style.left = `${a - nav.x}px`; here.style.width = `${b - a}px`; });
      tl.to(here, { autoAlpha: 1, duration: 0.12 }, why - 0.24).to(here, { autoAlpha: 0, duration: 0.2 }, c.word('quote', 'Got') + 0.36);
      slideHere(links[LINKS.indexOf('Score')], why - 0.14);
    }
    // why it scored: the bars run out, and together they fill the pot
    tl.to(long, { y: -parts[1], duration: 0.66, ease: 'power3.inOut' }, why - 0.3);
    const bars = q('.tc-track i'), marks = q('.tc-track u'), values = q('.tc-why li b'), grow = why + 0.08;
    s.why.forEach((r, i) => {
      tl.fromTo(bars[i], { width: '0%' }, { width: `${r.v * 10}%`, duration: 0.75, ease: 'back.out(1.15)' }, grow + i * 0.11);
      counter(0, (n) => { values[i].textContent = n.toFixed(1); })(r.v, grow + i * 0.11, 0.7);
      tl.from(marks[i], { scaleY: 0, autoAlpha: 0, duration: 0.3, ease: 'back.out(2)' }, c.word('verdict', 'way') - 0.15 + i * 0.07);
    });
    tl.from(one('.tc-legend'), { autoAlpha: 0, y: 1.6 * u, duration: 0.4, ease: 'power3.out' }, c.word('verdict', 'way') - 0.2);
    const full = one('.tc-scored .pot'), fill = counter(0, (n) => { full.textContent = String(Math.round(n)); full.style.setProperty('--v', n.toFixed(1)); });
    fill(s.total[0], grow + 0.02, 1.05, 'sine.inOut');
    tl.to(full, { scale: 1.06, duration: 0.14, yoyo: true, repeat: 1, ease: 'power1.inOut' }, grow + 1.04);
    tl.to(long, { y: -parts[1] - 1.8 * u, duration: c.word('quote', 'Got') - why - 0.1, ease: 'none' }, why + 0.36);

    // ---- Got a quote: the button in the bar jumps to the price check.
    const got = c.word('quote', 'Got'), press = got + 0.16;
    tl.set(arrow, { x: base.width * zoom * 0.62, y: base.height * zoom * 0.86 }, got - 0.9);
    go(check, got - 0.6, press - got + 0.54, 0.6, 0.62);
    cur.tap(press, one('.tc-check'));
    tl.to(long, { y: -parts[2], duration: 0.66, ease: 'power3.inOut' }, press + 0.1);
    tl.from(q('.tc-ask, .tc-label, .tc-field, .tc-hint'), { y: 9 * u, duration: 0.7, ease: 'power3.out', stagger: 0.05 }, press + 0.3);
    const lane = one('.tc-lane'), little = one('.tc-lane .f-car'), knob = one('.tc-knob');
    tl.from(lane, { x: 75 * u, duration: 0.95, ease: 'power3.out' }, press + 0.42);
    brake(little, press + 1.0, -2);
    const typeAt = c.word('quote', 'Type');
    go(field, press + 0.36, typeAt - press - 0.52, 0.42, 0.66, parts[2]);
    cur.tap(typeAt - 0.12);
    tl.fromTo(one('.tc-focus'), { autoAlpha: 0, scaleX: 1.03, scaleY: 1.14 }, { autoAlpha: 1, scaleX: 1, scaleY: 1, duration: 0.2, ease: 'power2.out' }, typeAt - 0.08);
    tl.set(one('.tc-caret'), { autoAlpha: 1 }, typeAt - 0.06).set(one('.tc-field em'), { autoAlpha: 0 }, typeAt + 0.04);
    const digits = String(s.quote), typed = one('.tc-typed'), key = { n: 0 };
    typed.textContent = '';
    tl.to(key, { n: digits.length, duration: 0.56, ease: 'none', onUpdate: () => { const x = digits.slice(0, Math.round(key.n)); typed.textContent = x ? int(Number(x)) : ''; } }, typeAt + 0.02);
    tl.to(arrow, { x: `+=${9 * u}`, y: `+=${4 * u}`, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, typeAt + 0.1);
    for (let i = 0; i < 6; i++) tl.set(one('.tc-caret'), { opacity: i % 2 }, typeAt + 0.86 + i * 0.24);
    // the car drives down the scale with the marker, and stops where the quote belongs
    const tellYou = c.word('quote', "we'll") - 0.13;
    tl.fromTo(knob, { '--on': 0 }, { '--on': 1, duration: 0.15 }, tellYou - 0.05);
    tl.to([lane, knob], { x: goal, duration: 0.56, ease: 'power2.inOut' }, tellYou);
    // it crouches while the price is typed, and lifts its nose when it sets off
    tl.to(little, { rotation: -1, scaleY: 0.965, duration: 0.5, ease: 'sine.inOut' }, tellYou - 0.52).to(little, { scaleY: 1, duration: 0.2, ease: 'power2.out' }, tellYou);
    tl.to(little, { rotation: 1.6, duration: 0.18, ease: 'power2.out' }, tellYou + 0.02);
    brake(little, tellYou + 0.42, -2.4);
    const land = tellYou + 0.44, zone = one(`.tc-z-${s.verdict.cls}`);
    if (zone) tl.to(zone, { scaleY: 1.22, duration: 0.13, yoyo: true, repeat: 1, ease: 'power1.inOut' }, land);
    tl.to(one('.tc-hint'), { autoAlpha: 0, y: -2 * u, duration: 0.16, ease: 'power1.in' }, land - 0.3);
    tl.to(one('.tc-word'), { autoAlpha: 1, duration: 0.06 }, land - 0.13).fromTo(one('.tc-word'), { scale: 0.4, rotation: -6, transformOrigin: '0 50%' }, { scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(2)' }, land - 0.13);
    draw(one('.tc-word .i'), land - 0.1, 0.17);
    tl.fromTo(one('.tc-text'), { autoAlpha: 0, y: 2 * u }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out' }, land + 0.04);
    const fair = c.word('quote', 'fair');
    tl.to(little, { y: (p.tall ? -1.1 : -1.5) * u, duration: 0.15, ease: 'power2.out' }, fair).to(little, { y: 0, duration: 0.42, ease: 'bounce.out' }, fair + 0.15);
    tl.to(one('.tc-word'), { scale: 1.07, duration: 0.13, ease: 'power2.out' }, fair).to(one('.tc-word'), { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, fair + 0.13);
  },
};
export default scene;
