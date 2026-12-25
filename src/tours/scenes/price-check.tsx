/**
 * Is it a fair price?
 * One number travels through the whole film: it hangs on the dealer's tag, is typed into the form, is lifted off it and held up against
 * the price scale, and is dragged through the three verdicts, each of which washes over the floor. The words, prices and ads are the
 * ones the page shows for the same car.
 */
import gsap from 'gsap';
import { ChevronDown, CircleAlert, CircleCheck, ExternalLink, Search, TriangleAlert } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { againstNew, aimFor, assess, dodge, domain, kmText, markKind, ticks, toQuoteCar, trimOfAd, usualTrim, zones, type MarkKind, type QuoteCar, type QuoteTrim } from '@/features/quote/model';
import { aed, clamp, int, listOf, plural } from '@/lib/format';
import type { Ad, Yardstick } from '@/lib/market';
import { PAINT, paintStyle } from '@/lib/paint';
import type { Car } from '@/lib/types';
import { loadMarket, type Loaded } from '@/stores';
import { Card, Cast, count, Cursor, Film, paintOf, pointer, tint } from '../kit';
import type { TourScene } from '../types';
import './price-check.css';

// The second-hand prices are a file of their own. The page asks for it anyway, so waiting here costs nothing.
const market = await loadMarket();

/* ---------- the example: a car with enough ads, and a list price that nearly new ones clearly undercut ---------- */
const WANTED: [id: string, trim: string][] = [['byd-seal7', 'Premium'], ['byd-sealu', 'Premium AWD'], ['denza-b8', '7-Seat Flagship'], ['jetour-dashing', '1.6T Luxury']];
const to500 = (n: number) => Math.round(n / 500) * 500;
interface Dot { ad: Ad; kind: MarkKind; level: number }
interface Plan { car: Car; q: QuoteCar; t: QuoteTrim; k: Yardstick; aim: number; quote: number; good: number; push: number; lo: number; hi: number; dots: Dot[]; shown: number; up: number }
let made: { data: Loaded; tall: boolean; plan: Plan } | null = null;
function planFor(data: Loaded, tall: boolean): Plan {
  if (made?.data === data && made.tall === tall) return made.plan;
  const all = WANTED.filter(([id]) => data.byId[id]).map(([id, name]) => { const q = toQuoteCar(data.byId[id], market, data.pics[id]); return { car: data.byId[id], q, t: q.trims.find((x) => x.name === name && x.yard) ?? q.trims.find((x) => x.yard)! }; });
  const { car, q, t } = all.find((x) => x.t?.yard?.nearlyNew && !x.t.yard.scarce && !x.t.vatUnknown && x.q.ads.length > 3) ?? all[0];
  const k = t.yard!, aim = aimFor(k).price, quote = Math.round((k.list * 1.03) / 1000) * 1000, near = k.nearlyNew ?? aim * 0.96;
  const ads = [...q.ads].sort((a, b) => a.p - b.p || a.km - b.km);
  const [lo, hi] = domain(k, aim, ads.map((a) => a.p), quote, tall ? 0.34 : 0.2);
  const levels = dodge(ads.map((a) => ((a.p - lo) / (hi - lo)) * (tall ? 42 : 88)), tall ? 2.5 : 2.7);
  const dots = ads.map((ad, i) => ({ ad, level: levels[i], kind: markKind(ad, t, q.read) }));
  // the ad that opens: nearly new, the same trim, and closest to what they ask on the whole. On a phone it also has to leave the marker in sight
  const own = dots.map((d, i) => ({ i, d })).filter((x) => x.d.kind === 'own' && (!tall || ((quote - x.d.ad.p) / (hi - lo)) * 42 > 13)).sort((a, b) => Math.abs(a.d.ad.p - near) - Math.abs(b.d.ad.p - near))[0];
  const shown = own?.i ?? dots.length - 1, reach = tall ? [-15, 8] : [-14.7, 12.7];
  // marks that are stacked higher than the ad's own stay in sight under its card
  const beside = dots.filter((d) => { const x = ((d.ad.p - dots[shown].ad.p) / (hi - lo)) * (tall ? 42 : 88); return x > reach[0] && x < reach[1]; });
  const up = Math.max(0, ...beside.map((d) => d.level - dots[shown].level));
  const plan = { car, q, t, k, aim, quote, good: to500((near + aim) / 2), push: to500((aim + k.list) / 2), lo, hi, dots, shown, up };
  made = { data, tall, plan };
  return plan;
}
/** The same list as the one behind the "Car" button, cut down to the part we scroll through. */
function listFor(data: Loaded, car: Car) {
  const cars = data.cars.filter((c) => c.priceFrom != null && c.status !== 'disc').sort((a, b) => a.name.localeCompare(b.name));
  const most = Object.entries(market.models).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([x]) => cars.find((c) => c.id === x)).filter((c): c is Car => !!c);
  const same = cars.filter((c) => c.brand.id === car.brand.id), i = same.findIndex((c) => c.id === car.id);
  return [{ title: 'Most advertised on Dubizzle', cars: most }, { title: car.brand.name, cars: same.slice(Math.max(0, i - 3), i + 4) }];
}
/** The cars we can hold against nearly new ones, counted as on the page, and their brands on two lines. */
const COMPARED = Object.entries(market.models).filter(([, m]) => m.n > 0 && Object.keys(m.est).length).map(([id]) => id);
function brandLines(data: Loaded): string[] {
  const names = [...new Set(COMPARED.flatMap((id) => data.byId[id]?.brand.name ?? []))].sort(), half = Math.ceil(names.length / 2);
  return names.length > 2 ? [`${names.slice(0, half).join(', ')},`, listOf(names.slice(half))] : [listOf(names)];
}
const trimLine = (t: QuoteTrim) => `${t.name}, ${t.yard ? aed(t.yard.list) : 'price not out yet'}`;
/** Places along the throw from the quote to the price to aim for. */
const TRAIL = [0.12, 0.23, 0.34, 0.45, 0.56, 0.67, 0.78, 0.89];
/** The floor takes the colour of each verdict in turn, and ends on the good one. */
const WASH = ['good', 'warn', 'bad', 'good'] as const;
const VERDICT = [['good', CircleCheck], ['warn', TriangleAlert], ['bad', CircleAlert]] as const;

const scene: TourScene = {
  view: ({ data, tall }) => {
    const p = planFor(data, tall), { car, q, t, k } = p, id = car.id, at = (v: number) => `${((v - p.lo) / (p.hi - p.lo)) * 100}%`;
    const first = data.byId['jetour-t2'] ? toQuoteCar(data.byId['jetour-t2'], market) : q, firstTrim = first.trims.find((x) => x.i === usualTrim(first))!, start = q.trims.find((x) => x.i === usualTrim(q))!;
    const says = [p.good, p.push, p.quote].map((v) => assess(v, k, t, 0, q.read)), pic = data.pics[id]?.hero, shown = p.dots[p.shown], diff = againstNew(shown.ad, q);
    return (
      <Film tall={tall} className="t-pc" style={{ ...paintStyle(PAINT.clay), '--shape': pic ? pic.w / pic.h : 2 } as CSSProperties}>
        <div className="f-floor">{WASH.map((x, i) => <i key={i} className={`wash ${x}`} />)}</div>
        <i className="spot s1" /><i className="spot s2" /><i className="spot s3" />

        {/* the form, as on the page */}
        <div className="form">
          <h2 className="f-h small ttl">Check your quote</h2>
          <div className="fld"><span className="lab">Car</span><div className="box car-box"><Roll lines={[first.name, car.name]} /><ChevronDown className="i" /></div></div>
          <div className="fld"><span className="lab">Trim</span><div className="box trim-box"><Roll lines={[trimLine(firstTrim), trimLine(start), trimLine(t)]} /><ChevronDown className="i" /></div></div>
          <div className="fld"><span className="lab">The price you were given</span><div className="box paid"><span className="cur">AED</span><span className="hint">Type it here</span><span className="typed">{int(p.quote)}</span><i className="caret" /></div></div>
          <Card className="opts">{q.trims.filter((x) => x.yard).map((x) => <span key={x.i} className={x.i === t.i ? 'yes' : ''}>{trimLine(x)}</span>)}</Card>
        </div>

        {/* the price scale, as on the page */}
        <div className="scale">
          <div className="bar"><i className="rail" />{zones(k, t.vatUnknown, p.lo, p.hi).map((z) => <i key={z.cls} className={`zone ${z.cls}`} style={{ left: at(z.from), width: `calc(${((z.to - z.from) / (p.hi - p.lo)) * 100}% - ${z.to >= p.hi ? 0 : 0.3} * var(--u))` }}><b />{z.cls === 'good' && <span>{z.text}</span>}{z.cls === 'bad' && !tall && <span className="end">{z.text}</span>}</i>)}</div>
          {p.dots.map((d, i) => <i key={d.ad.u} className={`dot ${d.kind}`} style={{ left: at(d.ad.p), '--l': d.level } as CSSProperties} data-i={i} />)}
          {p.dots.map((d, i) => d.kind !== 'rest' && <span key={d.ad.u} className="mini" style={{ left: at(d.ad.p) }} data-i={i}><Cast data={data} id={id} /></span>)}
          {TRAIL.map((f) => <i key={f} className="trail" style={{ left: at(p.quote + (p.aim - p.quote) * f), '--f': f } as CSSProperties} />)}
          {ticks(p.lo, p.hi, tall ? 390 : 620).filter((v) => v > p.lo + (p.hi - p.lo) * 0.05 && v < k.list - (p.hi - p.lo) * 0.08).map((v) => <span key={v} className="at" data-v={v} style={{ left: `max(${at(v)}, var(--u) * 3.1)` }}>{int(v)}</span>)}
          <div className="post list" style={{ left: at(k.list) }}><i /><p>List price<b>{aed(k.list)}</b></p></div>
          <div className="post aim" style={{ left: at(p.aim) }}><i /><p>Good price, up to<b>{aed(p.aim)}</b></p></div>
          <span className="rings" style={{ left: at(p.aim) }}><i /><i /><i /></span>
          {[p.good, p.push, p.push - 1500].map((v, i) => <i key={i} className={`mark m${i}`} style={{ left: at(v) }} />)}
          <i className="over" style={{ left: at(k.list), width: `calc(${at(p.quote)} - ${at(k.list)})` }} />
          <div className="flag" style={{ left: at(p.quote) }}><i className="pole" /><span className="pill">{aed(p.quote)}</span></div>
          <i className="knob" style={{ left: at(p.quote) }}><b /></i>
          <i className="ball" style={{ left: at(p.aim) }} />
          <Card className="ad" style={{ left: at(shown.ad.p), '--l': shown.level, '--up': p.up } as CSSProperties}>
            <strong>{aed(shown.ad.p)}</strong><p>{shown.ad.y}, {kmText(shown.ad.km)}<br />{trimOfAd(shown.ad)}</p>
            {!tall && diff && <p className="quiet">{diff.text}{diff.text === 'Same as new' ? '' : ' than new'}.</p>}
            <p className="go">See the ad on Dubizzle<ExternalLink className="i" /></p>
          </Card>
        </div>

        {/* what the page says about it */}
        <div className="says">
          <div className="say s-list"><p className="lab"><span>List price</span></p><p className="big"><span className="n">{aed(k.list)}</span></p>{!t.vatUnknown && <p className="sub"><span>with VAT</span></p>}</div>
          <div className="say s-some"><p className="lab"><span>Nearly new prices for</span></p>{brandLines(data).map((x) => <p key={x} className="big"><span>{x}</span></p>)}<p className="sub"><span>{plural(COMPARED.filter((x) => data.byId[x]).length, 'car')} so far</span></p></div>
          <div className="say s-near"><p className="lab"><span>Nearly new ones ask about</span></p><p className="big"><span className="n">{aed(k.nearlyNew)}</span></p><p className="sub"><span>Asking prices on Dubizzle</span></p></div>
          {VERDICT.map(([cls, Icon], i) => <div key={cls} className={`say v v${i}`}><p className={`word ${cls}`}><Icon className="i" />{says[i].title}</p><p className="sub"><span>{says[i].text.split('. ')[0].replace(/\.$/, '')}.</span></p></div>)}
          <div className="say s-aim"><p className="lab"><span>Price to aim for</span></p><p className="big"><span><span className="n">{aed(p.aim)}</span><small>or less</small></span></p><p className="sub"><span>{aed(p.quote - p.aim)} less than your quote.</span></p></div>
        </div>

        {/* the list of cars */}
        <Card className="picker">
          <div className="find"><Search className="i" /><span>Car or brand, such as T2 or BYD</span></div>
          <div className="window"><div className="cars">
            {listFor(data, car).map((g) => (
              <div key={g.title}><p className="grp">{g.title}</p>
                {g.cars.map((c) => { const n = market.models[c.id]?.n ?? 0; return (
                  <div key={c.id} className={`row${c.id === id ? ' yes' : ''}`}>
                    <span className="tile paint" style={picPaint(data.pics[c.id])}><span className="f-car"><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} eager sameSize decorative /></span></span>
                    <span className="what"><strong>{c.name}</strong><small>{c.trims && c.trims.length > 1 ? 'From ' : ''}{aed(c.priceFrom)}</small></span>
                    {n > 0 && <small>{plural(n, 'ad')}</small>}
                  </div>
                ); })}
              </div>
            ))}
          </div></div>
        </Card>

        <div className="hero"><div className="rock"><Cast data={data} id={id} large /></div></div>
        <div className="hang"><i className="rope" /><Card className="tag"><i className="hole" /><span>The dealer&rsquo;s price</span><b><small>AED</small>{int(p.quote).split('').map((c, i) => <em key={i}>{c}</em>)}</b></Card><i className="ask">?</i></div>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, root, clock: c, tall } = p, one = <T extends Element = HTMLElement>(s: string) => q<T>(s)[0];
    const plan = made!.plan, END = c.duration, box = root.getBoundingClientRect(), U = (box.width / 100) * (tall ? 2.05 : 1), W = box.width / U;
    const el = { hero: one('.hero'), rock: one('.rock'), hang: one('.hang'), tag: one('.tag'), cars: one('.cars'), flag: one('.flag'), pill: one('.pill'), pole: one('.pole'), knob: one('.knob'), num: one('.typed'), hint: one('.hint'), caret: one('.caret'), ball: one('.ball'), picker: one('.picker') };
    for (const x of Object.values(el)) x.style.transform = '';
    el.num.textContent = int(plan.quote);

    /* ---------- where everything rests, in units, before anything has moved ---------- */
    const at = (e: Element) => { const r = e.getBoundingClientRect(); return { x: (r.left - box.left) / U, y: (r.top - box.top) / U, w: r.width / U, h: r.height / U, cx: (r.left - box.left + r.width / 2) / U, cy: (r.top - box.top + r.height / 2) / U, bottom: (r.bottom - box.top) / U }; };
    const view = at(one('.window')), rowAt = at(one('.row.yes'));
    // the list is rolled up to our car before we measure it, so that the pointer knows where to tap
    const listY = view.y + rowAt.h * (tall ? 1.35 : 2.05) - rowAt.y;
    el.cars.style.transform = `translateY(${listY * U}px)`;
    const s1 = at(one('.spot.s1')), s2 = at(one('.spot.s2')), s3 = at(one('.spot.s3')), mini = at(one('.row.yes .car')), chosen = at(one('.row.yes strong')), field = at(one('.car-box .roll span')), money = at(el.num), cash = at(one('.cur')), pill = at(el.pill), hang = at(el.hang), bar = at(one('.bar')), grow = at(one('.car-box')), pick = at(one('.picker'));
    const perAed = bar.w / (plan.hi - plan.lo);

    /* ---------- when ---------- */
    const w = c.word, tap1 = w('type', 'Choose') + 0.03, tap2 = w('type', 'car') + 0.18, tap3 = w('type', 'and') + 0.02, tap4 = w('type', 'trim') + 0.12, tap5 = w('type', 'then'), key0 = w('type', 'type'), key1 = w('type', 'you') - 0.1;
    const lift = c.end('type') + 0.16, land = w('bar', 'against') + 0.02, list = w('bar', 'list'), some = w('bar', 'for'), near = w('bar', 'against', 2), open = w('bar', 'Dubizzle') - 0.05;
    const good = w('verdict', 'good') + 0.02, push = w('verdict', 'push') - 0.08, more = w('verdict', 'more'), high = w('verdict', 'too') - 0.06;
    const toss = w('aim', "you'll") - 0.12, hit = w('aim', 'number') - 0.12, aimed = w('aim', 'aim');

    /* ---------- the pointer: planned first, while everything still lies where it will be tapped ---------- */
    const cur = pointer(p), knob = one('.knob');
    cur.to(one('.car-box'), tap1 - 0.46, 0.42, 0.8).tap(tap1, one('.car-box'))
      .to(one('.row.yes'), tap1 + 0.16, tap2 - tap1 - 0.2, 0.66, 0.55).tap(tap2, one('.row.yes'))
      .to(one('.trim-box'), tap3 - 0.42, 0.38, 0.8).tap(tap3, one('.trim-box'))
      .to(one('.opts .yes'), tap3 + 0.08, 0.3, 0.55).tap(tap4, one('.opts .yes'))
      .to(one('.paid'), tap5 - 0.5, 0.46, 0.72, 0.62).tap(tap5, one('.paid')).hide(key0 + 0.5)
      .to(q('.dot')[plan.shown], open - 0.62, 0.55, 0.6, 0.7).tap(open, q('.dot')[plan.shown])
      .to(knob, good - 1.36, 0.42).tap(good - 0.9)
      .to(one('.m0'), good - 0.76, 0.72).to(one('.m1'), push - 0.72, 0.68)
      .to(one('.m2'), push + 0.12, 0.16).to(one('.m1'), push + 0.3, 0.3).to(one('.m2'), more + 0.02, 0.16).to(one('.m1'), more + 0.2, 0.3)
      .to(knob, high - 0.78, 0.76).hide(high + 0.35);

    /* ---------- weight: tracks say where things go, and springs say how they feel about it ---------- */
    type Step = [from: number, to: number, value: number, ease?: string];
    const ease = Object.fromEntries(['none', 'power1.out', 'power1.in', 'power2.in', 'power2.out', 'power2.inOut', 'power3.out', 'power3.inOut', 'back.out(1.5)', 'back.out(1.2)', 'sine.inOut'].map((e) => [e, gsap.parseEase(e)]));
    const track = (start: number, steps: Step[]) => (t: number) => steps.reduce((v, [a, b, to, e = 'power2.inOut']) => (t <= a ? v : t >= b ? to : v + (to - v) * ease[e]((t - a) / (b - a))), start);
    const HZ = 120, frames = Math.ceil(END * HZ) + 2;
    const pull = (f: (t: number) => number, t: number) => ((f(t + 1 / HZ) - 2 * f(t) + f(t - 1 / HZ)) * HZ * HZ);
    /** A damped spring, worked out once for the whole film so that any moment can be shown at any time. kicks are pushes at one moment. */
    const spring = (hz: number, damp: number, kicks: [t: number, speed: number][], force: (t: number) => number = () => 0) => {
      const out = new Float32Array(frames), k = 2 * Math.PI * hz;
      let x = 0, v = 0;
      for (let i = 0; i < frames; i++) {
        for (const [t, s] of kicks) if (Math.round(t * HZ) === i) v += s;
        v += (-k * k * x - 2 * damp * k * v + clamp(force(i / HZ), -900, 900)) / HZ;
        x += v / HZ;
        out[i] = x;
      }
      return (t: number) => out[clamp(Math.round(t * HZ), 0, frames - 1)];
    };

    // The car: drives in, leaves, jumps out of the list, and rides up on the rising floor.
    const gone = c.end('ask') + 0.02, back = tap2 + 0.07, down = back + 0.56, rise: [number, number] = [lift + 0.02, lift + 0.78];
    const drive = track(s1.cx - (tall ? 26 : 30), [[0, 1.25, s1.cx, 'power3.out'], [gone, gone + 0.62, s1.cx + W, 'power2.in']]);
    const step = track(0, [[good - 0.05, good + 0.4, 1.1, 'power2.out'], [push + 0.02, push + 0.24, tall ? 2.4 : 5, 'power2.in'], [push + 0.24, push + 0.75, 0.6, 'power2.out'], [more - 0.2, more + 0.02, tall ? 2.4 : 5, 'power2.in'], [more + 0.02, more + 0.6, 1, 'power2.out'], [high - 0.12, high + 0.35, tall ? -0.6 : -2.4, 'power2.out'], [toss, hit + 0.6, 1, 'power2.inOut']]);
    const along = track(0, [[back, down, 1, 'power1.out']]), size = track(0, [[back, down, 1, 'power2.out']]), up = track(0, [[rise[0], rise[1], 1, 'power3.inOut']]), creep = track(0, [[down, lift, 1, 'sine.inOut']]), last = track(0, [[toss, END, 1, 'sine.inOut']]), close = track(0, [[good - 0.1, good + 0.5, 1, 'back.out(1.5)'], [toss - 0.1, hit, 0]]);
    const lean = spring(1.55, 0.2, [[down, 34], [w('type', 'type') + 0.6, 4], [land + 0.02, 9], [good, 16], [push + 0.24, 24], [more + 0.02, 24], [high, -40], [hit, 20]], (t) => (t < gone + 0.7 ? -pull(drive, t) * 0.55 : 0));
    const heave = spring(2.3, 0.2, [[down, 24], [rise[1] - 0.1, -9], [land, 15], [good, -13], [high, -11], [hit, -9]]);
    const heroAt = (t: number) => {
      if (t < gone + 0.7) return { x: drive(t), y: s1.bottom, s: s1.w / s2.w, on: 1, air: 0 };
      if (t < back) return { x: s2.cx, y: s2.bottom, s: 1, on: 0, air: 0 };
      const f = along(t), g = size(t), h = clamp((t - back) / (down - back), 0, 1), r = up(t), n = close(t);
      return {
        x: mini.cx + (s2.cx - mini.cx) * f + (s3.cx - s2.cx) * r + step(t) + (tall ? -3.6 : 1.6) * n,
        y: mini.bottom + (s2.bottom - mini.bottom) * h - 4 * (tall ? 9 : 13) * h * (1 - h) + (s3.bottom - s2.bottom) * r,
        s: ((mini.w / s2.w) * (1 - g) + g + (s3.w / s2.w - 1) * r + (creep(t) - r) * 0.02 * (t < rise[1] ? 1 : 0) + last(t) * 0.025) * (1 + (tall ? 0.22 : 0.12) * n),
        on: 1, air: h < 1 ? 1 : 0,
      };
    };

    // The tag swings from the ceiling. It is caught by its rope, slapped with a question, and brushed by the car that leaves.
    const S = tall ? 1.42 : 1.5, home = tall ? 24.4 : 26.5;
    const rope = track(-42, [[0.28, 0.86, tall ? 5 : 1.5, 'back.out(1.2)'], ...(tall ? [[gone, gone + 0.5, -24, 'power2.in'], [down - 0.1, down + 0.35, 0, 'back.out(1.2)']] as Step[] : [[gone, gone + 0.6, 0]] as Step[]), [lift - 0.1, lift + 0.08, 1.4, 'power2.out'], [lift + 0.08, lift + 0.42, -26, 'power2.in']]);
    const hung = track(home, [[gone - 0.04, gone + 0.62, hang.cx]]), grown = track(S, [[gone - 0.04, gone + 0.62, 1]]);
    const slap = w('ask', 'good') + 0.04;
    const sway = spring(0.78, 0.13, [[0.62, 22], [slap, -30], [gone + 0.3, 26], [down, -16], [key0 + 0.4, 5], [key1 + 0.05, -16]], (t) => pull(hung, t) * 0.22);

    // The number: off the form, up in the air, down onto the scale, and then wherever the pointer drags it.
    const price = track(plan.quote, [[good - 0.76, good - 0.04, plan.good], [push - 0.72, push - 0.04, plan.push], [push + 0.12, push + 0.28, plan.push - 1500], [push + 0.3, push + 0.6, plan.push], [more + 0.02, more + 0.18, plan.push - 1500], [more + 0.2, more + 0.5, plan.push], [high - 0.78, high - 0.02, plan.quote]]);
    const numC = { x: (cash.x + money.x + money.w) / 2, y: money.cy }, big = (money.x + money.w - cash.x) / (pill.w * 0.8);
    const held = { x: tall ? 24.4 : 71, y: tall ? 10 : 12.5 };
    const fx = track(numC.x - pill.cx, [[lift + 0.06, lift + 0.8, held.x - pill.cx], [land - 0.3, land, 0, 'power1.in']]), fy = track(numC.y - pill.cy, [[lift, lift + 0.74, held.y - pill.cy], [land - 0.42, land - 0.26, held.y - pill.cy - 1.3, 'power2.out'], [land - 0.26, land, 0, 'power2.in']]);
    const fs = track(big, [[lift, lift + 0.7, tall ? 1.75 : 2.15, 'power2.inOut'], [land - 0.28, land, 1, 'power2.in']]), ink = track(0, [[lift + 0.36, lift + 0.43, 1, 'none']]);
    const flagLean = spring(1.7, 0.16, [[lift + 0.05, -30], [land, 40], [list + 0.84, 24], [hit, -30]], (t) => -pull(price, t) * perAed * 0.75 - (t < land ? pull(fx, t) * 0.12 : 0));
    const dip = spring(3, 0.22, [[land, 16], [good, 4], [high, 4]]);
    const caught = (t: number) => (t < good - 0.02 ? '' : price(t) <= plan.aim ? 'good' : price(t) <= plan.k.list * 1.01 ? 'warn' : 'bad');

    const wide = !tall, floorHigh = wide ? 0.55 : 0.5, washes = q('.wash'), floorTop = (box.height / U) * (1 - floorHigh), spots = [plan.good, plan.push, plan.quote, plan.aim].map((v) => bar.x + (v - plan.lo) * perAed);
    const flood = [good - 0.04, push - 0.04, high - 0.02, hit].map((t) => track(0, [[t, t + 0.95, 1, 'power2.out']]));
    const text = int(plan.quote), digits = text.replace(/\D/g, ''), shade = Number(getComputedStyle(one('.film')).getPropertyValue('--shadow')) || 0.3;
    const move = (e: HTMLElement, x: number, y: number, rest = '') => { e.style.transform = `translate(${(x * U).toFixed(2)}px,${(y * U).toFixed(2)}px)${rest}`; };
    // the car field opens into the list. The list then closes around the chosen name, which lands exactly where the field shows it
    const listIn = track(listY + rowAt.h * 7.4, [[tap1 + 0.1, tap2 - 0.1, listY, 'power3.out'], [tap2 + 0.18, tap2 + 0.5, listY + field.cy - chosen.cy]]), listOver = track(0, [[tap2 + 0.2, tap2 + 0.5, field.x - chosen.x]]);
    const open1 = track(0, [[tap1 + 0.05, tap1 + 0.42, 1, 'power3.out'], [tap2 + 0.2, tap2 + 0.5, 0]]), shut = [grow.y - pick.y, pick.x + pick.w - grow.x - grow.w, pick.bottom - grow.bottom, grow.x - pick.x, 1.8], ajar = [-3, -4, -6, -4, 2.4];
    const draw = (t: number) => {
      const h = heroAt(t);
      move(el.hero, h.x - s2.cx, h.y - s2.bottom, ` scale(${h.s.toFixed(4)})`);
      el.hero.style.opacity = String(h.on);
      el.hero.style.setProperty('--shadow', String(shade * (1 - h.air * 0.85)));
      const y = heave(t);
      move(el.rock, 0, clamp(y, -9, 0) * 0.8, ` rotate(${clamp(lean(t) + Math.sin(t * 2.1) * 0.22, -4, 4).toFixed(3)}deg) scaleY(${(1 - clamp(y, 0, 3) * 0.035).toFixed(4)})`);
      move(el.hang, hung(t) - hang.cx, rope(t), ` rotate(${(sway(t) + Math.sin(t * 2.3) * 0.5).toFixed(3)}deg) scale(${grown(t).toFixed(4)})`);
      move(el.cars, listOver(t), listIn(t));
      const g = open1(t), cut = shut.map((a, i) => `${((a + (ajar[i] - a) * g) * U).toFixed(1)}px`);
      el.picker.style.clipPath = `inset(${cut.slice(0, 4).join(' ')} round ${cut[4]})`;
      // typed one digit at a time, with the commas where the page puts them
      const n = t < key0 ? 0 : Math.min(digits.length, 1 + Math.floor(((t - key0) / (key1 - key0)) * (digits.length - 1)));
      el.num.textContent = n ? int(Number(digits.slice(0, n))) : '';
      el.hint.style.opacity = n ? '0' : '1';
      el.caret.style.opacity = t > tap5 && t < lift && (n < digits.length && n > 0 ? true : Math.floor(t * 3.2) % 2 === 0) ? '1' : '0';
      // the marker on the scale
      const v = price(t), x = (v - plan.quote) * perAed, free = t < land;
      el.flag.style.opacity = t < lift ? '0' : '1';
      move(el.flag, x + (free ? fx(t) : 0), (free ? fy(t) : 0) + dip(t) * 0.7, ` rotate(${clamp(flagLean(t) + Math.sin(t * 1.9) * 0.7, -13, 13).toFixed(3)}deg)`);
      el.pill.style.transform = `scale(${fs(t).toFixed(4)})`;
      el.pill.style.setProperty('--m', `${(ink(t) * 100).toFixed(1)}%`);
      el.pill.style.color = ink(t) > 0.5 ? 'var(--surface)' : 'var(--ink)';
      el.pill.textContent = aed(v === plan.quote ? v : to500(v));
      el.flag.dataset.tone = caught(t);
      move(el.knob, x, dip(t) * 0.7);
      // each verdict runs over the floor from under the marker
      washes.forEach((x, i) => { const r = flood[i](t); x.style.visibility = r > 0 ? 'inherit' : 'hidden'; x.style.clipPath = `circle(${(r * W * 1.1 * U).toFixed(1)}px at ${(spots[i] * U).toFixed(1)}px ${((bar.cy - floorTop) * U).toFixed(1)}px)`; });
      // thrown from the quote to the number to aim for
      const b = clamp((t - toss) / (hit - toss), 0, 1), far = (plan.quote - plan.aim) * perAed * (1 - b);
      move(el.ball, far, -4 * (tall ? 4.6 : 5) * b * (1 - b) - (1 - b) * bar.h * 0.5);
      el.ball.style.opacity = t < toss ? '0' : '1';
    };

    /* ---------- one: the question ---------- */
    const EASE = 'power3.out';
    tl.fromTo(one('.ask'), { autoAlpha: 0, scale: 2.6, rotate: -40 }, { autoAlpha: 1, scale: 1, rotate: 12, duration: 0.24, ease: 'power3.in' }, slap - 0.2).to(one('.ask'), { scale: 1.12, duration: 0.12, yoyo: true, repeat: 1, ease: 'sine.inOut' }, slap + 0.05);

    /* ---------- two: the car, the trim, the price ---------- */
    const parts = q('.ttl, .fld');
    tl.set(one('.form'), { visibility: 'visible' }, gone);
    tl.fromTo(parts, { x: -24 * U, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.1)', stagger: 0.05 }, gone + 0.26);
    const lines = (name: string, i: number, t: number) => { const l = q(`${name} .roll span`); tl.to(l[i], { yPercent: -115, duration: 0.3, ease: 'power2.in' }, t).fromTo(l[i + 1], { yPercent: 115 }, { yPercent: 0, duration: 0.42, ease: 'back.out(1.6)' }, t + 0.16); };
    tl.fromTo(one('.picker'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, tap1 + 0.05).to(one('.picker'), { autoAlpha: 0, duration: 0.08 }, tap2 + 0.52);
    tl.to(q('.row.yes small, .row.yes .tile'), { opacity: 0, duration: 0.16 }, tap2 + 0.26).to(one('.row.yes'), { '--on': 0, duration: 0.16 }, tap2 + 0.26);
    tl.fromTo(one('.row.yes'), { '--on': 0 }, { '--on': 1, duration: 0.12 }, tap2 - 0.06);
    tl.fromTo(one('.row.yes .car'), { opacity: 1 }, { opacity: 0, duration: 0.01 }, back);
    tint(p, paintOf(made!.data, plan.car.id), back, 0.7);
    const named = q('.car-box .roll span');
    tl.set(named[0], { yPercent: -115 }, tap2 + 0.3).fromTo(named[1], { yPercent: 115 }, { yPercent: 0, duration: 0.01 }, tap2 + 0.3);
    lines('.trim-box', 0, tap2 + 0.5);
    // the choices unroll from under their field
    tl.set(one('.opts'), { visibility: 'visible' }, tap3 + 0.04).fromTo(one('.opts'), { clipPath: 'inset(0% -10% 100% -10%)' }, { clipPath: 'inset(0% -10% -40% -10%)', duration: 0.26, ease: 'power2.out' }, tap3 + 0.04);
    tl.fromTo(q('.opts span'), { y: -4 * U }, { y: 0, duration: 0.36, ease: 'back.out(1.6)', stagger: 0.03 }, tap3 + 0.04);
    tl.fromTo(one('.opts .yes'), { '--on': 0 }, { '--on': 1, duration: 0.12 }, tap4 - 0.16);
    tl.to(one('.opts'), { clipPath: 'inset(0% -10% 100% -10%)', duration: 0.18, ease: 'power2.in' }, tap4 + 0.12).set(one('.opts'), { visibility: 'hidden' }, tap4 + 0.31);
    lines('.trim-box', 1, tap4 + 0.1);
    tl.fromTo(one('.paid'), { '--ring': 0 }, { '--ring': 1, duration: 0.18 }, tap5 + 0.04).to(one('.paid'), { '--ring': 0, duration: 0.2 }, lift);
    // every digit on the tag hops as it is copied
    const ems = q('.tag em').filter((e) => /\d/.test(e.textContent ?? ''));
    ems.forEach((e, i) => { const t = key0 + (i / (ems.length - 1)) * (key1 - key0); tl.to(e, { y: -0.9 * U, duration: 0.09, ease: 'power2.out' }, t - 0.02).to(e, { y: 0, duration: 0.22, ease: 'bounce.out' }, t + 0.07); });
    tl.set(q('.typed, .cur'), { autoAlpha: 0 }, lift);
    tl.to(parts, { x: (tall ? -56 : -54) * U, autoAlpha: 0, duration: 0.42, ease: 'power2.in', stagger: { each: 0.045, from: 'end' } }, lift + 0.06);

    /* ---------- three: held up against the list price and the ads ---------- */
    tl.fromTo(one('.f-floor'), { left: wide ? '-14%' : '-60%', right: wide ? '-14%' : '-60%', bottom: wide ? '-26%' : '-16%', height: wide ? '62%' : '46%', borderRadius: '50% 50% 50% 50% / 50% 50% 50% 50%' }, { left: '0%', right: '0%', bottom: '0%', height: `${floorHigh * 100}%`, borderRadius: '4% 4% 0% 0% / 7% 7% 0% 0%', duration: rise[1] - rise[0], ease: 'power3.inOut' }, rise[0]);
    tl.set(one('.scale'), { visibility: 'visible' }, lift);
    tl.fromTo(one('.rail'), { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: 'power2.inOut' }, lift + 0.42);
    tl.fromTo(el.pole, { scaleY: 0 }, { scaleY: 1, duration: 0.16, ease: 'power2.in' }, land - 0.14);
    tl.fromTo(one('.knob b'), { scale: 0 }, { scale: 1, duration: 0.45, ease: 'back.out(2.4)' }, land);
    tl.fromTo(one('.bar'), { y: 0 }, { y: 0.55 * U, duration: 0.07, yoyo: true, repeat: 1 }, land);
    const post = (name: string, t: number, side: number) => { tl.set(one(name), { visibility: 'visible' }, t).fromTo(one(`${name} i`), { scaleY: 0 }, { scaleY: 1, duration: 0.3, ease: 'back.out(2)' }, t).fromTo(one(`${name} p`), { autoAlpha: 0, x: side * 3 * U }, { autoAlpha: 1, x: 0, duration: 0.4, ease: 'back.out(1.5)' }, t + 0.1); };
    /** The lines at the top roll in and out like the board at an airport. */
    const say = (name: string, t: number, out?: number) => {
      const l = q(`${name} > ${out ? 'p' : 'p:not(.sub)'} > span`);
      tl.set(one(name), { visibility: 'visible' }, t).fromTo(l, { yPercent: 115 }, { yPercent: 0, duration: 0.45, ease: 'back.out(1.25)', stagger: 0.07 }, t);
      if (out) tl.to(l, { yPercent: -115, duration: 0.28, ease: 'power2.in', stagger: 0.04 }, out).set(one(name), { visibility: 'hidden' }, out + 0.4);
    };
    post('.post.list', list - 0.04, 1);
    say('.s-list', list - 0.12, some - 0.3);
    // not every brand has ads, so the ones that do are named
    say('.s-some', some, near - 0.08);
    tl.fromTo(q('.at'), { autoAlpha: 0, y: -1.2 * U }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'back.out(2)', stagger: 0.07 }, lift + 0.62);
    // the stretch between the list price and the quote
    tl.fromTo(one('.over'), { autoAlpha: 0, scaleX: 0 }, { autoAlpha: 1, scaleX: 1, duration: 0.42, ease: 'power2.inOut' }, list + 0.44).to(one('.over'), { autoAlpha: 0.45, duration: 0.24, yoyo: true, repeat: 1, ease: 'sine.inOut' }, list + 0.92).to(one('.over'), { autoAlpha: 0, scaleX: 0, duration: 0.3, ease: 'power2.in' }, near + 0.04);
    // older ads drop onto the scale as marks. The nearly new ones drive along it, the dearest in front, park at their price, and become marks too
    const dots = q('.dot'), old = dots.filter((_, i) => plan.dots[i].kind === 'rest'), minis = q('.mini').reverse();
    old.forEach((d, i) => { const t = near + 0.04 + i * Math.min(0.13, 0.4 / old.length); tl.fromTo(d, { y: (tall ? -9 : -11) * U }, { y: 0, duration: 0.5, ease: 'bounce.out' }, t).fromTo(d, { opacity: 0 }, { opacity: 1, duration: 0.1 }, t); });
    const go = w('bar', 'nearly') - 0.2, park = w('bar', 'cars') + 0.14, lag = Math.min(0.12, 0.4 / minis.length);
    minis.forEach((m, i) => {
      const dot = dots[Number(m.dataset.i)], a = at(m), b = at(dot), t = go + i * lag, stop = t + 0.78, turn = park + i * Math.min(0.07, 0.25 / minis.length), body = m.firstElementChild!;
      tl.fromTo(m, { x: -(a.cx + a.w) * U }, { x: 0, duration: 0.78, ease: 'power2.out' }, t).fromTo(m, { opacity: 0 }, { opacity: 1, duration: 0.02 }, t);
      tl.fromTo(body, { rotate: -2, transformOrigin: '50% 100%' }, { rotate: 3, duration: 0.3, ease: 'sine.inOut' }, stop - 0.42).to(body, { rotate: 0, duration: 0.42, ease: 'elastic.out(1,0.45)' }, stop - 0.12);
      tl.to(m, { y: -1.1 * U, duration: 0.09, ease: 'power2.out' }, turn).to(m, { y: (b.cy - a.cy) * U, scale: 0.18, duration: 0.15, ease: 'power2.in' }, turn + 0.09).to(m, { opacity: 0, duration: 0.05 }, turn + 0.2);
      tl.fromTo(dot, { opacity: 0 }, { opacity: 1, duration: 0.03 }, turn + 0.19).fromTo(dot, { scale: 0.4 }, { scale: 1, duration: 0.42, ease: 'back.out(3.4)' }, turn + 0.19);
    });
    say('.s-near', near + 0.2, good - 0.62);
    count(p, one('.s-near .n'), plan.k.list, plan.k.nearlyNew ?? plan.aim, go + 0.02, 0.85, (n) => aed(n));
    tl.fromTo(one('.ad'), { autoAlpha: 0, scale: 0.2, rotate: -5, transformOrigin: 'var(--ox) 100%' }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.42, ease: 'back.out(1.35)' }, open + 0.04).to(one('.ad'), { y: -0.5 * U, duration: 0.4, yoyo: true, repeat: 1, ease: 'sine.inOut' }, open + 0.42).to(one('.ad'), { autoAlpha: 0, scale: 0.2, duration: 0.22, ease: 'power2.in' }, good - 1.0);

    /* ---------- four: the three verdicts ---------- */
    // colour runs out from under the marker
    const pour = (name: string, t: number, from: string) => { tl.fromTo(q(`${name} b`), { scaleX: 0, transformOrigin: from }, { scaleX: 1, duration: 0.6, ease: EASE }, t).fromTo(q(`${name} span`), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, t + 0.25); };
    pour('.zone.good', good - 0.06, '92% 50%');
    pour('.zone.odd', good + 0.2, '100% 50%');
    pour('.zone.warn', push - 0.42, '0% 50%');
    pour('.zone.bad', high - 0.28, '0% 50%');
    const pop = (t: number) => tl.fromTo(one('.knob b'), { scale: 1 }, { scale: 1.22, duration: 0.11, yoyo: true, repeat: 1, ease: 'sine.inOut', immediateRender: false }, t);
    [good, push, high].forEach(pop);
    tl.to(dots[plan.shown], { y: -1.5 * U, duration: 0.12, ease: 'power2.out' }, good - 0.08).to(dots[plan.shown], { y: 0, duration: 0.34, ease: 'bounce.out' }, good + 0.04);
    const word = (i: number) => one(`.v${i} .word`), under = (i: number, t: number, out: number) => { const s = one(`.v${i} .sub span`); tl.fromTo(s, { yPercent: 115 }, { yPercent: 0, duration: 0.4, ease: 'back.out(1.3)' }, t).to(s, { yPercent: -115, duration: 0.22, ease: 'power2.in' }, out); };
    tl.set(q('.v'), { visibility: 'visible' }, good - 0.4);
    // good: a light hop
    tl.fromTo(word(0), { autoAlpha: 0, scale: 0.5, y: 5 * U, rotate: -7 }, { autoAlpha: 1, scale: 1, y: 0, rotate: 0, duration: 0.5, ease: 'back.out(2.2)' }, good - 0.06);
    under(0, good + 0.34, push - 0.3);
    tl.to(word(0), { y: -0.7 * U, duration: 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut' }, good + 0.62);
    // push for more: it shoves the last word away, and keeps pushing
    // it comes from outside the picture, and at the moment they touch both move at the same speed. Shares of its own width stay right while its font loads
    const pusher = at(word(1)), shove = 0.34, speed = (3 * pusher.w) / shove, run = (pusher.x + 2) / speed, hitAt = push - 0.1, away = W - pusher.x + 3;
    tl.fromTo(word(1), { xPercent: -100, x: -(pusher.x + 2) * U }, { x: 0, duration: run, ease: 'none' }, hitAt - run).to(word(1), { xPercent: 0, duration: shove, ease: 'power2.out' }, hitAt);
    tl.to(word(0), { x: away * U, duration: (2 * away) / speed, ease: 'power1.out' }, hitAt).to(word(0), { rotate: 7, duration: 0.3, ease: 'power1.in' }, hitAt + 0.06).set(word(0), { autoAlpha: 0 }, hitAt + (2 * away) / speed + 0.01);
    // one push has to be over before the next begins, or dragging the film backwards would lose one of them
    [push + 0.24, more + 0.02].forEach((t, i, all) => tl.to(word(1), { x: 2.2 * U, skewX: -5, duration: 0.13, ease: 'power2.out' }, t).to(word(1), { x: 0, skewX: 0, duration: Math.min(0.45, (all[i + 1] ?? END) - t - 0.14), ease: 'elastic.out(1,0.5)' }, t + 0.13));
    under(1, push + 0.42, high - 0.26);
    // too high: it comes up from below and overshoots
    // again one push: they touch, and the old word leaves at the speed of the new one
    const spring2 = tall ? 1.5 : 2.6, lob = (pusher.h * (spring2 + 3)) / 0.6, gap2 = pusher.bottom + 3;
    tl.fromTo(word(2), { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: `back.out(${spring2})` }, high - 0.08).fromTo(word(2), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.03 }, high - 0.08);
    tl.to(word(1), { y: -gap2 * U, duration: (2 * gap2) / lob, ease: 'power1.out' }, high - 0.08).to(word(1), { rotate: -5, duration: 0.24, ease: 'power1.in' }, high - 0.04).set(word(1), { autoAlpha: 0 }, high - 0.07 + (2 * gap2) / lob);
    under(2, high + 0.44, toss - 0.1);
    tl.to(word(2), { rotate: -2.2, transformOrigin: '0% 100%', duration: 0.09, yoyo: true, repeat: 5, ease: 'sine.inOut' }, high + 0.58);

    /* ---------- five: the number to aim for ---------- */
    tl.to(word(2), { scale: 0.6, transformOrigin: '0% 0%', duration: 0.45, ease: 'back.out(1.3)' }, toss - 0.02);
    q('.trail').forEach((x, i) => { const t = toss + TRAIL[i] * (hit - toss); tl.fromTo(x, { autoAlpha: 0, scale: 0 }, { autoAlpha: 1, scale: 1, duration: 0.14, ease: 'back.out(3)' }, t).to(x, { autoAlpha: 0, scale: 0, duration: 0.25 }, hit + 0.55 + i * 0.04); });
    // the numbers under the scale make room for the new one
    tl.to(q('.at').filter((x) => { const g = plan.aim - Number(x.dataset.v); return g * perAed > -5 && g * perAed < (tall ? 26 : 22); }), { autoAlpha: 0, duration: 0.2 }, hit - 0.1);
    post('.post.aim', hit, -1);
    say('.s-aim', hit - 0.3);
    count(p, one('.s-aim .n'), plan.quote, plan.aim, hit - 0.16, 0.5, (n) => aed(to500(n)));
    tl.fromTo(q('.s-aim .sub span'), { yPercent: 115 }, { yPercent: 0, duration: 0.42, ease: 'back.out(1.3)' }, aimed + 0.02);
    const beat = { duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' };
    tl.to(one('.s-aim .n'), { scale: 1.05, transformOrigin: '0% 70%', ...beat }, aimed).to(one('.s-aim small'), { x: at(one('.s-aim .n')).w * 0.05 * U, ...beat }, aimed);
    q('.rings i').forEach((r, i) => { const t = [hit, aimed, aimed + 0.28][i]; tl.fromTo(r, { scale: 0.15 }, { scale: 1, duration: 0.8, ease: 'power2.out' }, t).fromTo(r, { autoAlpha: 0 }, { autoAlpha: 0.9, duration: 0.06 }, t).to(r, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, t + 0.18); });

    // People who asked for less movement see the first moment as a still, so for them the car and the tag are already there.
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.45 : 0;
    const film = { get t() { return 0; }, set t(v: number) { draw(Math.max(v, calm)); } };
    tl.fromTo(film, { t: 0 }, { t: END, duration: END, ease: 'none' }, 0);
    draw(calm);
  },
};
export default scene;

/** Lines of which one shows. They roll over when another is chosen. */
const Roll = ({ lines }: { lines: string[] }) => <b className="roll">{lines.map((x, i) => <span key={i}>{x}</span>)}</b>;
