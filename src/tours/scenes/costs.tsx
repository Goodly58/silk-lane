/**
 * Running costs. One set from start to end: the price tag falls to the floor, the cars stand on what they cost,
 * the sliders move the columns, and the car that costs the least drives away with its day-one bill.
 */
import { Check, Plus } from 'lucide-react';
import { costCar, energyLabel, PARTS, partLabel, type CostCar, type PartKey } from '@/features/costs/model';
import { ownership } from '@/lib/cost';
import { aed, int } from '@/lib/format';
import { roadLines } from '@/lib/ontheroad';
import { PAINT, paintStyle } from '@/lib/paint';
import { costInputs } from '@/stores';
import settings from '../../../data/settings.json';
import { arrive, Card, Cast, count, Cursor, EASE, Film, paintOf, pick, pointer, Scene, showScene } from '../kit';
import type { TourScene } from '../types';
import './costs.css';

const base = costInputs(settings.costs, {});
/** What the viewer sees the sliders do: from our own numbers to a short commute, then to a long one and a long stay. */
const NEAR = 12000, KM = 35000, YEARS = 8;
/** The ends of the two sliders on the page. */
const RANGE = { km: [5000, 60000], years: [1, 10] };
const TITLE = ['What', 'a', 'car', 'really', 'costs'];
const ten = (x: number) => Math.round(x / 10) * 10;
const place = (k: 'km' | 'years', v: number) => (v - RANGE[k][0]) / (RANGE[k][1] - RANGE[k][0]);
const monthly = (c: CostCar, km: number, years: number) => {
  const o = ownership(c, { ...base, km, years })!, by = 1 / years / 12;
  return { loss: o.loss * by, insurance: o.insurance * by, energy: o.energy * by, service: o.service * by, total: o.total * by };
};
let cars: CostCar[] = [];

/** One slider, as on the page. */
const Slide = ({ k, label, note }: { k: 'km' | 'years'; label: string; note?: boolean }) => (
  <div className={`range-${k} rng`}>
    <p className="lab">{label}</p>
    <p className="val f-h"><span /></p>
    <div className="rail"><i /><b /></div>
    {note && <p className="note f-s">About <span /> km a day.</p>}
  </div>
);

const scene: TourScene = {
  view: ({ data, tall }) => {
    const ids = [pick(data, 'side', 'mg-4', 'byd-seal', 'geely-ex5'), pick(data, 'side', 'mg-7', 'geely-preface', 'hongqi-h6')];
    cars = ids.map((id) => costCar(data.byId[id]));
    const mine = cars[0], bill = roadLines(mine, { used: false, emirate: 'Dubai', price: mine.priceFrom ?? 0, vat: 'in', plates: 'long', insPct: base.insPct, homeCharging: true, on: {}, contract: null, extras: [] });
    return (
      <Film tall={tall} className="t-costs" style={paintStyle(PAINT.sand)}>
        <svg className="city" viewBox="0 0 220 44" preserveAspectRatio="xMidYMax meet"><path d="M0 44V30h9v-7h8v21h5V14l5-4 5 4v30h6V26h12v18h4V20h7v-5h6v29h7V31h10v13h5V24q8-6 8 0v20h5V29h9v15h4V22h5v-7h3V8h2l1-8 1 8h2v7h3v7h5v22h6V28h12v16h5V17l9 6v21h5V32h8v12h6V25h6v-6h7v25h5V29h11v15z" /></svg>
        <div className="f-floor" />
        <Scene name="price">
          {/* places the car and its tag go to, measured before anything moves */}
          <i className="spot at-car" /><i className="spot at-tag" /><i className="spot at-road" /><i className="spot at-add" />
          <div className="way"><i /></div>
          {cars.map((c, n) => PARTS.map((k) => <i key={k + n} className={`slab sh ${k} s-${k}${n} paint`} style={paintOf(data, c.id, 'side')} />))}
          <h2 className="say f-h">{TITLE.map((w, i) => <span key={i} className={`w${i}`}><i />{w}</span>)}</h2>
          <ul className="key">{PARTS.map((k) => <li key={k} className={`k-${k}`}><i className="hole"><i className={`sh ${k}`} /></i><span>{partLabel(k, cars)}</span></li>)}</ul>
          <div className="month">
            <p className="f-h small lead">{`The ${mine.name} costs the least, about`.split(' ').map((w, i) => <span key={i}>{w}</span>)}</p>
            <p className="big f-h"><span>{aed(ten(monthly(mine, KM, YEARS).total))}</span></p>
            <p className="f-h small per">a month</p>
          </div>
          <div className="pair">
            {cars.map((c, n) => (
              <div key={c.id} className={`col c${n} paint`} style={paintOf(data, c.id, 'side')}>
                <i className="plot" />
                <div className="foot"><div className="fly"><div className="tag">
                  {n === 0 && <><i className="string" /><i className="eye" /></>}
                  <strong>{c.name}</strong><b>AED <span className="cost">{int(c.priceFrom ?? 0)}</span></b>
                </div></div></div>
                <div className="tower">{PARTS.map((k) => <span key={k} className={`sh ${k}`}><span><em>{k === 'energy' ? energyLabel(c) : partLabel(k, cars)}</em><b /></span></span>)}</div>
                <i className="line" />
                <div className="lift">
                  <p className="sum"><b>AED 0</b> <small>a month</small></p>
                  <div className="act"><div className="hop"><Cast data={data} id={c.id} view="side" large={!tall || n === 0} />{PARTS.map((k) => <b key={k} className={`plus p-${k}`}>+{int(ten(monthly(c, base.km, base.years)[k]))}</b>)}</div></div>
                </div>
              </div>
            ))}
            <div className="add"><Plus className="i" /><span>Add a car</span></div>
            <p className="least">{tall ? 'Lowest' : 'Costs the least'}</p>
          </div>
          <Card className="set"><Slide k="km" label="How far do you drive in a year?" note /><Slide k="years" label="How long will you keep it?" /></Card>
          <div className="bill paint" style={paintOf(data, mine.id, 'side')}>
            <h3 className="f-t">What you pay on day one</h3>
            <ul>
              <li><strong>The car</strong><b>{aed(bill.price)}</b></li>
              {bill.lines.filter((l) => l.on).map((l) => <li key={l.k}>{l.optional && <i className="done"><Check /></i>}<strong>{l.label}</strong><b>{l.aed == null ? 'Ask' : aed(l.aed)}</b></li>)}
            </ul>
            <p className="total"><strong>Total</strong><b className="f-h small" data-total={Math.round(bill.total)}>{aed(bill.total)}</b></p>
          </div>
          {!tall && <p className="extra"><b className="f-h">{aed(bill.total - bill.price)}</b><span className="f-t">on top of the price</span></p>}
        </Scene>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, clock: c, tall, root } = p, one = (s: string) => q(s)[0], w = (s: string, x: string, n?: number) => c.word(s, x, n);
    const u = (root.clientWidth / 100) * (tall ? 2.05 : 1), film = one('.film');
    // Back to sand, also when the film is measured again after the window changed size.
    film.style.setProperty('--h', String(PAINT.sand[0]));
    film.style.setProperty('--c', String(PAINT.sand[1]));

    // ---------- the columns: one state, drawn again on every frame ----------
    const s: Record<string, number> = { km: base.km, years: base.years, up: 1 };
    PARTS.forEach((k) => cars.forEach((_, n) => { s[k + n] = 0; s[`sum-${k}${n}`] = 0; }));
    const cols = cars.map((_, n) => ({
      lift: one(`.c${n} .lift`), sum: one(`.c${n} .sum b`),
      parts: PARTS.map((k) => { const el = one(`.c${n} .tower .${k}`); return { el, k, say: el.firstElementChild as HTMLElement, num: el.querySelector('b')! }; }),
    }));
    cols.forEach((x) => { x.lift.style.translate = 'none'; });
    const plot = one('.c0 .plot').clientHeight;
    const most = Math.max(...cars.map((x) => monthly(x, KM, base.years).total)), letter = tall ? 2.2 : 1.75;
    const px = (n: number, k: PartKey, km = s.km, years = s.years) => (monthly(cars[n], km, years)[k] / most) * plot;
    const outs = { km: one('.range-km .val span'), day: one('.range-km .note span'), years: one('.range-years .val span'), kmBar: one('.range-km .rail'), yearBar: one('.range-years .rail') };
    const draw = () => {
      cols.forEach((col, n) => {
        const m = monthly(cars[n], s.km, s.years);
        let high = 0, sum = 0, last: HTMLElement | null = null;
        col.parts.forEach(({ el, k, say, num }) => {
          const g = s[k + n], h = Math.max(0, (m[k] / most) * plot * g * s.up);
          el.style.display = h > 0.6 ? '' : 'none';
          el.style.height = `${h}px`;
          el.style.borderRadius = '0';
          el.style.borderTopColor = '';
          if (h > 0.6) last = el;
          // A thin part carries its words in the middle, a thick one near its top edge, as on the page.
          const room = ((m[k] / most) * plot * Math.min(1, g) * s.up) / u - 0.2 - letter;
          say.style.opacity = String(Math.min(1, Math.max(0, (room + 0.1) * 30)));
          say.style.paddingTop = `${Math.min(0.75, Math.max(0, room / 2)) * u}px`;
          num.textContent = int(ten(m[k] * Math.min(1, g)));
          high += h; sum += m[k] * Math.min(1, s[`sum-${k}${n}`]);
        });
        if (last) { (last as HTMLElement).style.borderRadius = `${1.3 * u}px ${1.3 * u}px 0 0`; (last as HTMLElement).style.borderTopColor = 'transparent'; }
        col.lift.style.translate = `0 ${-high}px`;
        col.sum.textContent = aed(ten(sum));
      });
      outs.km.textContent = `${int(Math.round(s.km / 1000) * 1000)} km`;
      outs.day.textContent = int((Math.round(s.km / 1000) * 1000) / 365);
      outs.years.textContent = `${Math.round(s.years)} years`;
      outs.kmBar.style.setProperty('--p', String(place('km', s.km)));
      outs.yearBar.style.setProperty('--p', String(place('years', s.years)));
    };
    tl.eventCallback('onUpdate', draw);
    draw();

    // ---------- everything is measured here, while it still stands where the CSS puts it ----------
    // Texts that count up get their last words back first, so a second measuring finds the same widths.
    cars.forEach((x, n) => { one(`.c${n} .cost`).textContent = int(x.priceFrom ?? 0); cols[n].sum.textContent = aed(ten(monthly(x, KM, YEARS).total)); });
    // The dialog may still be growing to its full size, so what we read is brought back to the real size of the stage.
    const stage = root.getBoundingClientRect(), full = root.offsetWidth / stage.width;
    const box = (el: Element) => { const r = el.getBoundingClientRect(); return { x: (r.left - stage.left) * full, y: (r.top - stage.top) * full, w: r.width * full, h: r.height * full }; };
    const still = (r: { x: number; y: number; w: number; h: number }) => ({ getBoundingClientRect: () => new DOMRect(r.x, r.y, r.w, r.h) }) as unknown as HTMLElement;
    const act = one('.c0 .act'), a = box(act), first = box(one('.at-car')), road = box(one('.at-road'));
    // Wide: the pair stands large in the middle until the heading comes in, then it makes room for it.
    // Tall: it stands lower down, until the key comes in from below and pushes it up.
    const near = tall ? { g: 1, x: 0, y: 6 * u } : { g: 1.4, x: -22.3 * u, y: -3 * u }, mid = { x: 72.3 * u, y: box(one('.c0 .line')).y };
    /** Where something has to be inside the pair to be seen at this place on the stage. */
    const inside = (x: number, y: number) => ({ x: mid.x + (x - near.x - mid.x) / near.g, y: mid.y + (y - near.y - mid.y) / near.g });
    const to = (r: { x: number; y: number; w: number; h: number }, first = false) => { const o = first ? inside(r.x, r.y + r.h) : { x: r.x, y: r.y + r.h }; return { x: o.x - a.x, y: o.y - a.y - a.h, scale: r.w / a.w / (first ? near.g : 1) }; };
    const tag = box(one('.c0 .tag')), hang = box(one('.at-tag'));
    const high = (n: number, ...ks: PartKey[]) => ks.reduce((x, k) => x + px(n, k), 0);
    const slabs = PARTS.map((k) => ({ k, from: box(one(`.k-${k} .hole`)) })), floorAt = cars.map((_, n) => box(one(`.c${n} .line`)));
    const big = box(one('.month .big span')), sum0 = box(one('.c0 .sum b')), row = box(one('.bill li')).h;
    const cur = pointer({ ...p, root: still({ x: 0, y: 0, w: root.offsetWidth, h: root.offsetHeight }) });

    // The pointer: adds a car, then holds the two sliders.
    const adds = w('stack', 'adds'), grab1 = w('sliders', 'sliders') + 0.24, grab2 = w('sliders', 'how', 2);
    cur.to(still(box(one('.at-add'))), adds - 0.75, 0.7, 0.77, 0.36).tap(adds, one('.add')).hide(adds + 0.35);
    const track1 = still(box(one('.range-km .rail'))), track2 = still(box(one('.range-years .rail')));
    cur.to(track1, grab1 - 0.6, 0.55, place('km', base.km), 0.6).to(track1, grab1 + 0.08, 0.42, place('km', NEAR), 0.6).to(track1, grab1 + 0.58, 0.95, place('km', KM), 0.6);
    cur.to(track2, grab2 - 0.45, 0.42, place('years', base.years), 0.6).to(track2, grab2 + 0.12, 0.85, place('years', YEARS), 0.6).hide(grab2 + 1.25);

    showScene(p, 'price', 0);
    const hops = cars.map((_, n) => one(`.c${n} .hop`));
    /** The car leaves the ground for a moment and rocks as it lands. The number above it is pushed up with it. */
    const hop = (n: number, t: number, size = 1) => {
      tl.to(one(`.c${n} .sum`), { y: -1.5 * u * size, duration: 0.16, ease: 'power2.out' }, t).to(one(`.c${n} .sum`), { y: 0, duration: 0.34, ease: 'bounce.out' }, t + 0.17);
      tl.to(hops[n], { y: -1.3 * u * size, rotate: -1.4 * size, duration: 0.15, ease: 'power2.out' }, t)
        .to(hops[n], { y: 0, rotate: 0.9 * size, duration: 0.17, ease: 'power2.in' }, t + 0.15)
        .to(hops[n], { y: -0.3 * u * size, rotate: -0.3 * size, duration: 0.09, ease: 'power1.out' }, t + 0.32)
        .to(hops[n], { y: 0, rotate: 0, duration: 0.12, ease: 'power1.in' }, t + 0.41);
    };

    // ---------- the price ----------
    const start = w('price', 'start');
    tl.fromTo(act, { ...to(first, true), transformOrigin: '0% 100%' }, { x: 0, y: 0, scale: 1, duration: 0.95, ease: 'power3.inOut' }, start + 0.02);
    tl.fromTo(hops[0], { x: -0.93 * a.w }, { x: 0, duration: 1.05, ease: 'power3.out' }, 0);
    tl.to(hops[0], { rotate: 1.3, transformOrigin: '78% 100%', duration: 0.18, ease: 'power2.out' }, 0.52).to(hops[0], { rotate: -0.6, duration: 0.2, ease: 'sine.inOut' }, 0.72).to(hops[0], { rotate: 0, duration: 0.2, ease: 'sine.inOut' }, 0.92);
    const fall = one('.c0 .fly'), swing = one('.c0 .tag'), S = hang.w / tag.w / near.g, high1 = inside(hang.x + hang.w / 2, hang.y);
    tl.fromTo(fall, { x: high1.x - tag.x - tag.w / 2, y: high1.y - tag.y - (tall ? 17 : 10) * u, scale: S, transformOrigin: '50% 0%' }, { y: high1.y - tag.y, duration: 0.55, ease: 'back.out(1.5)' }, 0.02);
    tl.set(swing, { transformOrigin: `50% ${-12 * u}px` }, 0);
    [5, -4, 3, -3.4, 2].forEach((r, i) => tl.to(swing, { rotate: r, duration: i ? 0.29 : 0.22, ease: 'sine.inOut' }, i ? 0.03 + i * 0.29 : 0.1));
    count(p, one('.c0 .cost'), (cars[0].priceFrom ?? 0) * 0.6, cars[0].priceFrom ?? 0, w('price', 'price') - 0.2, 0.55);
    // It lets go on "start" and becomes the first thing on the floor.
    tl.to(one('.c0 .string'), { scaleY: 0, duration: 0.16, ease: 'power2.in' }, start - 0.04);
    tl.to(swing, { rotate: 0, duration: 0.3, ease: 'power1.in' }, start + 0.09);
    tl.to(fall, { y: 0, duration: 0.5, ease: 'power2.in' }, start + 0.04).to(fall, { x: 0, scale: 1, duration: 0.62, ease: 'power2.inOut' }, start - 0.02);
    tl.to(fall, { y: -0.9 * u, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, start + 0.56);
    tl.to(one('.c0 .eye'), { autoAlpha: 0, duration: 0.2 }, start + 0.4);
    if (tall) tl.fromTo(one('.f-floor'), { y: 13 * u }, { y: near.y, duration: 0.95, ease: 'power3.inOut' }, start + 0.02);
    else tl.fromTo(one('.f-floor'), { scale: 1.12 }, { scale: 1, duration: 0.95, ease: 'power3.inOut' }, start + 0.02);

    // ---------- a second car, and the heading ----------
    const room = tall ? w('stack', 'costs') - 0.06 : adds + 0.42;
    tl.fromTo(one('.pair'), { x: near.x, y: near.y, scale: near.g, transformOrigin: `${mid.x}px ${mid.y}px` }, { x: 0, y: 0, scale: 1, duration: tall ? 0.7 : 0.85, ease: tall ? 'back.out(1.3)' : 'power3.inOut' }, room);
    if (tall) tl.to(one('.f-floor'), { y: 0, duration: 0.7, ease: 'back.out(1.3)' }, room);
    tl.fromTo(q('.line'), { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power2.inOut', stagger: 0.12 }, start + 0.7);
    tl.fromTo(one('.add'), { autoAlpha: 0, scaleY: 0, transformOrigin: '50% 100%' }, { autoAlpha: 1, scaleY: 1, duration: 0.45, ease: 'back.out(1.7)' }, start + 0.85);
    tl.to(one('.add'), { scaleY: 0, autoAlpha: 0, duration: 0.22, ease: 'power2.in' }, adds + 0.18);
    tl.fromTo(hops[1], { y: -46 * u, rotate: -5, transformOrigin: '50% 100%' }, { y: 0, rotate: 1.5, duration: 0.42, ease: 'power2.in' }, adds + 0.06)
      .to(hops[1], { y: -1.6 * u, rotate: -1, duration: 0.14, ease: 'power2.out' }, adds + 0.48).to(hops[1], { y: 0, rotate: 0, duration: 0.17, ease: 'power2.in' }, adds + 0.62);
    hop(0, adds + 0.5, 0.45);
    tl.fromTo(one('.c1 .fly'), { y: -5 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'back.out(1.8)' }, adds + 0.5);
    count(p, one('.c1 .cost'), (cars[1].priceFrom ?? 0) * 0.6, cars[1].priceFrom ?? 0, adds + 0.55, 0.6);
    TITLE.forEach((x, i) => tl.fromTo(one(`.say .w${i}`), { autoAlpha: 0, y: 3.4 * u, rotate: 5 }, { autoAlpha: 1, y: 0, rotate: 0, duration: 0.5, ease: 'back.out(1.8)' }, w('stack', x) - 0.12));
    tl.fromTo(one('.say .w3 i'), { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power2.out' }, w('stack', 'really') + 0.05);
    tl.fromTo(q('.sum'), { autoAlpha: 0, y: 1.6 * u }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'back.out(2)', stagger: 0.12 }, w('stack', 'costs'));
    tl.fromTo(q('.key li'), { autoAlpha: 0, x: tall ? 0 : -3 * u, y: tall ? 2 * u : 0 }, { autoAlpha: 0.42, x: 0, y: 0, duration: 0.4, ease: EASE, stagger: 0.09 }, w('stack', 'costs') + (tall ? 0.02 : 0.12));
    if (tall) tl.to(one('.say'), { y: -9 * u, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, w('stack', 'value') - 0.32);

    // The engines idle for as long as the cars stand on their columns.
    cars.forEach((_, n) => tl.to(one(`.c${n} .f-car`), { y: -0.16 * u, duration: 0.7, ease: 'sine.inOut', yoyo: true, repeat: 17 }, 5.2 + n * 0.3));

    // ---------- the four costs, each at its word ----------
    const AIR = 0.4;
    const throwSlab = (k: PartKey, n: number, t: number, under: PartKey[]) => {
      const el = one(`.s-${k}${n}`), f = slabs.find((x) => x.k === k)!.from, g = floorAt[n], size = f.w;
      const y = g.y - high(n, ...under), flat = Math.max(0.22, Math.min(1.1, px(n, k) / size));
      // Wide: it first runs along its own row, behind the words, and turns to its place when it is past them. Tall: it is thrown straight up.
      tl.set(el, { x: f.x, y: f.y, width: size, height: size, scaleX: 1, scaleY: 1, autoAlpha: 0 }, 0).set(el, { autoAlpha: 1 }, t - AIR);
      tl.to(el, { x: g.x + g.w / 2 - size / 2, duration: AIR, ease: 'power1.in' }, t - AIR).to(el, { y: y - (size * (1 + flat)) / 2, duration: AIR, ease: tall ? 'power1.in' : 'power3.in' }, t - AIR);
      tl.to(el, { scaleX: g.w / size, scaleY: flat, duration: AIR, ease: 'power3.in' }, t - AIR).set(el, { autoAlpha: 0 }, t + 0.04);
    };
    const light = (k: PartKey, t: number, again = false) => {
      const li = one(`.k-${k}`), dot = one(`.k-${k} .hole i`);
      if (!again) tl.to(li, { autoAlpha: 1, duration: 0.2 }, t).fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'back.out(2.6)' }, t);
      tl.to(li, { scale: again ? 1.04 : 1.07, transformOrigin: '0% 50%', duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 }, t);
    };
    /** The part grows under the car, its amount sticks to the door like a small price tag, then goes up into the total. */
    const grow = (k: PartKey, n: number, t: number, duration = 0.6, ease = 'back.out(2.2)', stay = 0.46) => {
      const plus = one(`.c${n} .p-${k}`);
      tl.to(s, { [k + n]: 1, duration, ease }, t);
      tl.set(plus, { autoAlpha: 0 }, 0).fromTo(plus, { autoAlpha: 0, y: 3.4 * u, scale: 0.4, rotate: 0 }, { autoAlpha: 1, y: 0, scale: 1, rotate: -4, duration: 0.26, ease: 'back.out(2)', immediateRender: false }, t + 0.03);
      tl.to(plus, { y: -5.6 * u, scale: 0.7, rotate: 0, duration: 0.2, ease: 'power2.in' }, t + stay).to(plus, { autoAlpha: 0, duration: 0.07 }, t + stay + 0.14);
      tl.to(s, { [`sum-${k}${n}`]: 1, duration: 0.34, ease: 'power2.out' }, t + stay - 0.02);
    };
    const loss = w('stack', 'value'), fuel = w('stack', 'fuel'), plug = w('stack', 'charging'), ins = w('stack', 'insurance'), serv = w('stack', 'servicing');
    light('loss', loss - 0.42);
    [0, 1].forEach((n) => { throwSlab('loss', n, loss + n * 0.12, []); grow('loss', n, loss + n * 0.12, 0.95, 'back.out(1.25)', 0.56); hop(n, loss + 0.5 + n * 0.14, 0.7); });
    light('energy', fuel - 0.42);
    throwSlab('energy', 1, fuel, ['loss']); grow('energy', 1, fuel); hop(1, fuel, 1.1);
    light('energy', plug - 0.4, true);
    throwSlab('energy', 0, plug, ['loss']); grow('energy', 0, plug); hop(0, plug, 0.9);
    light('insurance', ins - 0.42);
    [0, 1].forEach((n) => { throwSlab('insurance', n, ins + n * 0.12, ['loss']); grow('insurance', n, ins + n * 0.12); hop(n, ins + n * 0.12, 0.8); });
    light('service', serv - 0.42);
    [0, 1].forEach((n) => { throwSlab('service', n, serv + n * 0.1, ['loss', 'insurance', 'energy']); grow('service', n, serv + n * 0.1); hop(n, serv + n * 0.1, 0.9); });
    // The dearer car to keep is the cheaper one to buy: the sticker says who wins.
    tl.fromTo(one('.least'), { autoAlpha: 0, scale: 2.1, rotate: 9 }, { autoAlpha: 1, scale: 1, rotate: -3, duration: 0.3, ease: 'power3.in' }, c.end('stack') - 0.06);
    tl.to(one('.c0 .fly'), { y: 0.45 * u, duration: 0.08, yoyo: true, repeat: 1 }, c.end('stack') + 0.22);
    // On a phone the name moves over to make room for it.
    const name = one('.c0 .tag strong');
    if (tall) tl.to(name, { x: -(name.offsetLeft - 1.8 * u), duration: 0.22, ease: 'power2.out' }, c.end('stack') + 0.12);

    // ---------- the sliders ----------
    const m = c.start('sliders');
    tl.to(one('.key'), { ...(tall ? { y: 4 * u } : { x: -8 * u }), autoAlpha: 0, duration: 0.28, ease: 'power2.in' }, m - 0.42);
    if (!tall) tl.to(one('.say'), { x: -8 * u, autoAlpha: 0, duration: 0.28, ease: 'power2.in' }, m - 0.46);
    tl.fromTo(one('.set'), tall ? { y: 26 * u } : { x: -50 * u, rotate: -3 }, { x: 0, y: 0, rotate: 0, duration: 0.65, ease: 'back.out(1.25)' }, m - 0.16);
    // One at a time: with a stagger the first one would stay big until the last one is done, and still be big when the pointer takes it.
    q('.set .rail b').forEach((b, i) => tl.to(b, { scale: 1.28, duration: 0.14, ease: 'power2.out', yoyo: true, repeat: 1 }, w('sliders', 'sliders') - 0.08 + i * 0.12));
    const hold = (thumb: Element, t: number, off: number) => {
      tl.to(one('.f-cursor'), { scale: 0.84, duration: 0.1 }, t).to(thumb, { scale: 1.18, duration: 0.14 }, t).to(one('.f-cursor'), { scale: 1, duration: 0.12 }, off).to(thumb, { scale: 1, duration: 0.3, ease: 'back.out(2.5)' }, off);
    };
    hold(one('.range-km .rail b'), grab1, grab1 + 1.62);
    tl.to(s, { km: NEAR, duration: 0.42, ease: 'power2.inOut' }, grab1 + 0.08).to(s, { km: KM, duration: 0.95, ease: 'power2.inOut' }, grab1 + 0.58);
    hold(one('.range-years .rail b'), grab2, grab2 + 1.02);
    tl.to(s, { years: YEARS, duration: 0.85, ease: 'power2.inOut' }, grab2 + 0.12);
    hop(1, grab1 + 1.3, 0.6); hop(0, grab1 + 1.36, 0.3); hop(0, grab2 + 0.9, 0.35); hop(1, grab2 + 0.95, 0.35);

    // ---------- the total per month ----------
    const e = c.start('month'), total = w('month', 'total');
    tl.to(one('.set'), tall ? { y: 28 * u, duration: 0.42, ease: 'power2.in' } : { x: -52 * u, rotate: -4, duration: 0.42, ease: 'power2.in' }, e - 0.4);
    tl.fromTo(q('.lead span'), { autoAlpha: 0, y: 2.4 * u }, { autoAlpha: 1, y: 0, duration: 0.42, ease: 'back.out(1.7)', stagger: 0.055 }, e - 0.02);
    const num = one('.month .big span'), z = sum0.h / big.h;
    if (tall) tl.fromTo(num, { autoAlpha: 0, scale: 0.4, y: 3 * u, transformOrigin: '0% 60%' }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(2)' }, total - 0.08);
    else {
      // The number slips out from behind the column, goes over to the sentence and grows.
      tl.set(num, { transformOrigin: '0% 0%', x: sum0.x - big.x + 2 * u, y: 4.5 * u, scale: z, autoAlpha: 0 }, 0).set(num, { autoAlpha: 1 }, total - 0.14);
      tl.to(num, { x: 0, duration: 0.5, ease: 'power2.inOut' }, total - 0.14).to(num, { y: 0, duration: 0.42, ease: 'power2.out' }, total - 0.14).to(num, { scale: 1, duration: 0.5, ease: 'back.out(1.8)' }, total + 0.12);
    }
    tl.to(one('.c0 .sum'), { scale: 1.14, transformOrigin: '50% 100%', duration: 0.14, yoyo: true, repeat: 1 }, total - 0.24);
    arrive(p, q('.per'), w('month', 'month') - 0.12, 0, { y: 2.4 * u });
    hop(0, w('month', 'per'), 0.9);
    tl.to(one('.least'), { scale: 1.14, rotate: -6, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out' }, w('month', 'month') + 0.02);

    // ---------- day one ----------
    const d = w('month', 'and'), day = w('month', 'pay'), go = w('month', 'get'), mine = getComputedStyle(one('.bill')), hue = Number(mine.getPropertyValue('--h')), chroma = Number(mine.getPropertyValue('--c'));
    tl.to(film, { '--c': 0.004, duration: 0.28, ease: 'power1.in' }, d - 0.05).set(film, { '--h': hue }, d + 0.24).to(film, { '--c': chroma, duration: 0.45, ease: 'power1.out' }, d + 0.25);
    tl.to(q('.month > *'), { x: tall ? 0 : -9 * u, y: tall ? 5 * u : 0, autoAlpha: 0, duration: 0.3, ease: 'power2.in', stagger: 0.04 }, d - 0.12);
    tl.to(q('.sum'), { autoAlpha: 0, duration: 0.18 }, d - 0.1);
    tl.to(s, { up: 0, duration: 0.42, ease: 'power2.in' }, d - 0.06);
    tl.to(q('.line, .least'), { autoAlpha: 0, duration: 0.2 }, d + 0.3).to(q('.fly'), { y: 14 * u, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, d + 0.12);
    hop(0, d + 0.36, 0.9);
    tl.to(hops[1], { x: 62 * u, duration: 0.72, ease: 'power2.in' }, d + 0.12).to(hops[1], { rotate: -2, duration: 0.2 }, d + 0.12);
    // On a phone the ground goes down with the car that stays, after the other one has left it.
    const down = d + (tall ? 0.32 : 0.45);
    if (tall) tl.to(one('.f-floor'), { y: 13 * u, duration: 0.75, ease: 'power3.inOut' }, down);
    tl.set(one('.city'), { autoAlpha: 0 }, 0).set(one('.city'), { autoAlpha: 1 }, d + 0.35).fromTo(one('.city'), { y: 22 * u }, { y: 0, duration: 0.8, ease: 'back.out(1.3)' }, d + 0.35);
    tl.fromTo(one('.way'), { xPercent: 102 }, { xPercent: 0, duration: 0.75, ease: 'power3.out' }, d + 0.3);
    tl.to(act, { ...to(road), duration: 0.75, ease: 'power3.inOut' }, down);
    // The bill comes down and grows by one line at a time.
    const lines = q('.bill li'), list = one('.bill ul'), sums = lines.map((li) => Number(li.querySelector('b')!.textContent!.replace(/\D/g, ''))), end = one('.bill .total b'), n = lines.length, step = (go + 0.1 - day) / (n - 1);
    tl.fromTo(one('.bill'), { yPercent: -115 }, { yPercent: 0, duration: 0.55, ease: 'back.out(1.15)' }, d + 0.12).set(list, { height: 0 }, 0);
    const run = { n: 0 };
    let so = 0;
    end.textContent = aed(0);
    lines.forEach((li, i) => {
      const t = day - 0.06 + i * step;
      so += sums[i];
      tl.to(list, { height: row * (i + 1), duration: step * 0.85, ease: 'back.out(1.6)' }, t).fromTo(li, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: step, ease: 'power1.inOut' }, t + 0.03);
      tl.to(run, { n: i === n - 1 ? Number(end.dataset.total) : so, duration: step * 0.9, ease: 'power1.out', onUpdate: () => { end.textContent = aed(run.n); } }, t + 0.03);
      const tick = li.querySelector('.done');
      if (tick) tl.fromTo(tick, { scale: 0 }, { scale: 1, duration: 0.28, ease: 'back.out(3)' }, t + 0.08);
    });
    // What comes on top of the price counts along in the sky, from the first fee on.
    const extra = q('.extra')[0], top = extra?.querySelector('b');
    if (extra && top) {
      const more = { n: 0 }, first = day - 0.06 + step;
      top.textContent = aed(0);
      tl.fromTo(extra, { autoAlpha: 0, y: -4 * u, rotate: 3 }, { autoAlpha: 1, y: 0, rotate: 0, duration: 0.5, ease: 'back.out(1.7)' }, first - 0.1);
      let sum = 0;
      sums.slice(1).forEach((x, i) => {
        sum += x;
        tl.to(more, { n: i === n - 2 ? Number(end.dataset.total) - sums[0] : sum, duration: step * 0.9, ease: 'power1.out', onUpdate: () => { top.textContent = aed(more.n); } }, first + i * step + 0.03);
      });
      tl.to(top, { scale: 1.09, transformOrigin: '0% 60%', duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 1 }, go + 0.3);
    }
    tl.to(end, { scale: 1.1, transformOrigin: '100% 60%', duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 1 }, go + 0.3);
    // And off it goes: the road runs under the wheels until the last frame.
    const left = c.duration - go;
    tl.to(one('.city'), { x: -5 * u, duration: left + 0.1, ease: 'power2.in' }, go - 0.1);
    tl.to(one('.way i'), { x: -58 * u, duration: left + 0.1, ease: 'power2.in' }, go - 0.1);
    tl.to(hops[0], { x: -0.9 * u * (a.w / road.w), rotate: 0.4, duration: 0.2, ease: 'power1.in' }, go - 0.24).to(hops[0], { x: (2.4 * u * a.w) / road.w, rotate: -1.6, transformOrigin: '20% 100%', duration: 0.42, ease: 'power2.out' }, go - 0.04)
      .to(hops[0], { rotate: 0, duration: 0.3, ease: 'sine.inOut' }, go + 0.38).to(hops[0], { x: (3.4 * u * a.w) / road.w, duration: left - 0.4, ease: 'none' }, go + 0.4);
    tl.to(one('.c0 .f-car'), { y: (-0.35 * u * a.w) / road.w, duration: 0.13, ease: 'sine.inOut', yoyo: true, repeat: 5 }, go + 0.4);
  },
};
export default scene;
