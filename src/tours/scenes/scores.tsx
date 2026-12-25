/**
 * How the scores work.
 * One object plays the lead: a pot that is cut into twelve columns. They get their paint, their widths, a slider and a gap,
 * and the car stands on top of them the whole time. Only the last line has a stage of its own.
 */
import { Search } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CRITERIA } from '@/lib/engine';
import { PAINT } from '@/lib/paint';
import type { Loaded } from '@/stores';
import { $scores, $weights } from '@/stores';
import { Card, Cast, Cursor, EASE, Film, FPot, paintOf, pick, picOf, scoreNow, sideOf } from '../kit';
import type { TourScene } from '../types';
import './scores.css';

/** Where things stand, in film units from the top left. The wide picture is 100 by 56, the tall one 49 by 61. */
interface Spot { x: number; floor: number; w: number }
interface Pot { x: number; y: number; s: number }
interface Plan {
  board: { x: number; y: number; w: number; h: number }; gap: number; round: number;
  car: Spot; intro: Spot; pot: Pot; big: number;
  slots: { car: Spot; pot: Pot }[];
}
const WIDE: Plan = {
  board: { x: 6, y: 25, w: 88, h: 26.2 }, gap: 1, round: 1.5,
  car: { x: 75, floor: 25.2, w: 38 }, intro: { x: 50, floor: 48, w: 58 }, pot: { x: 43.4, y: 14.1, s: 11 }, big: 21,
  slots: [15.4, 38.5, 61.5, 84.6].map((x) => ({ car: { x, floor: 45.4, w: 21.6 }, pot: { x: x - 4.7, y: 26.4, s: 11 } })),
};
const TALL: Plan = {
  board: { x: 2.4, y: 34, w: 44, h: 22.8 }, gap: 0.55, round: 0.9,
  car: { x: 31.4, floor: 34.2, w: 29.6 }, intro: { x: 24.4, floor: 50, w: 45 }, pot: { x: 2.6, y: 25, s: 9 }, big: 20,
  slots: [18.2, 31.2, 44.2].map((y) => ({ car: { x: 13.4, floor: y + 9.9, w: 19 }, pot: { x: 36, y: y + 1.7, s: 8.4 } })),
};
/**
 * These photos were taken a little from the front or the back, so one wheel hangs lower. [height of the photo, degrees, where the low wheel is] puts both on the ground.
 * The height says which photo it is: a new photo of the same car stands as it is.
 */
const LEVEL: Record<string, [number, number, number]> = { 'deepal-s07': [398, -0.3, 82], 'zeekr-9x': [380, 1.1, 21], 'aito-5': [396, 1.4, 30], 'smart-3': [464, 3.6, 34], 'mg-cyberster': [411, 1.9, 21], 'xpeng-g9': [377, -0.8, 81] };
const n = (v: number) => `calc(var(--u) * ${v})`;
const potStyle = (p: Pot) => ({ left: n(p.x), top: n(p.y), '--s': p.s }) as CSSProperties;
const SAFETY = CRITERIA.findIndex((c) => c.k === 'safety'), RESALE = CRITERIA.findIndex((c) => c.k === 'resale');

/** Everything "play" needs to know about the cars, collected while the picture is drawn. */
interface Facts { cars: { id: string; name: string; marks: number[]; why: string; ratio: number; tilt: [number, number]; score: number; paint: { '--h': number; '--c': number } }[]; order: number[]; weights: number[] }
let facts: Facts;
const whyOf = (id: string) => $scores.get()[id]?.parts.safety.why ?? '';
const untested = (id: string) => /^No crash test/.test(whyOf(id));
function collect(data: Loaded, count: number, tall: boolean): Facts {
  // Everybody drives to the left here, so a car needs a side picture with its nose on that side, and a name that fits.
  // Photos get replaced, so there is always a next choice.
  const side = (id: string) => sideOf(data, id), fits = (id: string) => data.byId[id]?.name.length <= 14 && !!side(id) && side(id)!.facing !== 'right' && !!$scores.get()[id];
  const find = (ids: string[], test: (id: string) => boolean) => [...ids, ...Object.keys(data.byId)].find((id) => fits(id) && test(id)) ?? pick(data, 'side', ...ids);
  const make = (id: string) => data.byId[id]?.brand;
  const lead = find(['deepal-s07', 'smart-3', 'geely-ex5', 'omoda-c7'], (id) => !untested(id));
  const gap = find(['zeekr-9x', 'soueast-s07', 'jaecoo-j8', 'aito-5'], (id) => untested(id) && make(id) !== make(lead));
  // four cars, four brands
  const all = [lead, gap];
  for (const id of ['smart-3', 'xpeng-g9', 'mg-cyberster', 'aito-5', 'zeekr-x', 'geely-ex5', 'omoda-c7']) if (fits(id) && !all.some((x) => make(x) === make(id))) all.push(id);
  const w = $weights.get(), sum = CRITERIA.reduce((a, c) => a + w[c.k], 0), ours = !sum || !w.safety;
  const cars = all.slice(0, count).map((id) => {
    const p = picOf(data, id, 'side'), parts = $scores.get()[id]?.parts, level = LEVEL[id], tilt: [number, number] = level && level[0] === p?.h ? [level[1], level[2]] : [0, 50];
    return { id, name: data.byId[id].name, marks: CRITERIA.map((c) => parts?.[c.k].s ?? 5), why: whyOf(id), ratio: p ? p.h / p.w : 0.37, tilt, score: scoreNow(id), paint: paintOf(data, id, 'side') };
  });
  // Who stands where at the end. The phone shows a list, so the best car is on top like on the page. The wide row climbs to it.
  const order = cars.map((_, i) => i).sort((a, b) => (tall ? cars[b].score - cars[a].score : cars[a].score - cars[b].score));
  return { cars, order, weights: CRITERIA.map((c) => (ours ? c.w : w[c.k])) };
}
const mark = (v: number) => (v >= 9.95 || v < 0.05 ? String(Math.round(v)) : v.toFixed(1));

const scene: TourScene = {
  view: ({ data, tall }) => {
    const L = tall ? TALL : WIDE;
    facts = collect(data, L.slots.length, tall);
    const [lead, gap] = facts.cars, order = facts.order.map((i) => facts.cars[i]);
    const words = gap.why.replace(/\.$/, '').split(' ');
    // On the wide picture every score stands on the roof of its car, like the question in the first shot.
    if (!tall) WIDE.slots.forEach((s, i) => { if (order[i]) s.pot.y = s.car.floor - s.car.w * order[i].ratio + 0.3 - s.pot.s; });
    return (
      <Film tall={tall} className="t-scores" style={lead.paint as CSSProperties}>
        <div className="cam">
          <div className="f-floor" />
          <div className="lid">
            <div className="board">
              {CRITERIA.map((c, i) => (
                <div key={c.k} className="tile">
                  <i className="fill" />
                  {i === SAFETY && <span className="hole"><b>?</b></span>}
                  <b className="mark" /><span className="lab">{c.short}</span>
                </div>
              ))}
            </div>
            <b className="ask">?</b>
          </div>

          <div className="slate">
            <p className="sl s-twelve"><span><b className="twelve">12</b></span><span><b>things</b></span></p>
            <p className="sl s-safety"><span><b>{CRITERIA[SAFETY].label}</b></span></p>
            <p className="sl s-resale"><span><b>{CRITERIA[RESALE].label}</b></span></p>
            <p className="sl s-ten"><span><b>A mark</b></span><span><b>out of 10</b></span></p>
            <p className="sl s-more"><span><b>Wide columns</b></span><span><b>count more</b></span></p>
          </div>

          {tall && L.slots.map((s, i) => <div key={i} className="shelf" style={{ top: n(s.pot.y - 1.7) }} />)}
          <h2 className="f-h nobody">{['Nobody', 'pays', 'to be here'].map((w) => <span key={w}><b>{w}</b></span>)}</h2>
          {L.slots.map((s, i) => <strong key={i} className="f-t nm" style={tall ? { left: n(24.6), top: n(s.pot.y - 1.7), width: n(9.9) } : { left: n(s.car.x - 11.5), top: n(47.2), width: n(23) }}>{order[i]?.name}</strong>)}

          <div className="total" style={potStyle(L.pot)}><FPot v={lead.score} /></div>
          {L.slots.map((s, i) => order[i] && <div key={i} className="rowpot" data-slot={i} style={potStyle(s.pot)}><FPot v={order[i].score} /></div>)}
          {L.slots.map((_, i) => <i key={i} className="coin"><b>AED</b></i>)}
          {facts.cars.map((c) => <Cast key={c.id} data={data} id={c.id} view="side" large={!tall || c === lead} className="actor" style={{ left: n(L.car.x - L.car.w / 2), top: n(L.car.floor - L.car.w * c.ratio), width: n(L.car.w), '--lean': `${c.tilt[0]}deg`, '--low': `${c.tilt[1]}%` } as CSSProperties} />)}

          <div className="flip">
            <Card className="face front">
              <div className="top"><strong className="f-t">{CRITERIA[SAFETY].label}</strong><span className="counts">Counts <b>13%</b></span></div>
              <div className="rail"><i className="run" /><i className="thumb" /></div>
            </Card>
            <Card className="face back">
              <span className="f-pot got"><span className="pot">?</span></span>
              <div><small>{gap.name}</small><i className="wait" /><i className="wait short" /><p className="found">{words.map((w, i) => <span key={i}>{w}{i === words.length - 1 ? '.' : ''}</span>)}<i className="under" /></p></div>
            </Card>
          </div>
          <span className="lens"><Search strokeWidth={1.7} /></span>
          <Cursor />
        </div>
      </Film>
    );
  },

  play: ({ tl, q, clock: c, tall }) => {
    const L = tall ? TALL : WIDE, one = (s: string) => q(s)[0];
    // One unit in pixels, the same sum as in the CSS. "edge" is the free space beside the picture on a short phone.
    const film = one('.film'), U = tall ? Math.min(film.clientWidth * 0.0205, film.clientHeight * 0.01724) : film.clientWidth / 100;
    const edge = tall ? Math.max(0, film.clientWidth / U - 48.78) / 2 : 0, { cars, order, weights } = facts;
    const tiles = q('.tile'), fills = q('.fill'), marks = q('.mark'), labs = q('.lab'), labH = labs.map((l) => l.offsetHeight);
    const board = one('.board'), ask = one('.ask'), lid = one('.lid');
    const actors = cars.map((x) => q(`.actor`).find((e) => e.dataset.car === x.id)!), body = actors.map((a) => a.querySelector('.car')!);

    /* ---- the twelve columns: a few numbers say what they look like, and draw() puts that on the page ---- */
    const roof = L.intro.floor - L.intro.w * cars[0].ratio + 0.35;
    const start = { x: L.intro.x - L.big / 2 + (tall ? 1 : 2), y: roof - L.big, w: L.big, h: L.big };
    const S = { ...start, gap: 0, outer: L.big * 0.32, inner: 0, mix: 0, fill: 0, who: 0, got: 0 };
    const T = weights.map((w) => ({ w, v: 0, hot: 0, on: 0 }));
    const small = tall ? 2.45 : 2.7, room = tall ? 2.8 : 4.55, clamp = (v: number) => Math.max(0, Math.min(1, v));
    const total = one('.total .pot'), counts = one('.counts b'), run = one('.run'), thumb = one('.thumb'), got = one('.got .pot');
    const railW = one('.rail').clientWidth, thumbW = thumb.offsetWidth;
    const slide = (w: number) => clamp(w / 40) * (railW - thumbW);
    const draw = () => {
      const sum = T.reduce((a, t) => a + t.w, 0) || 1, share = T.map((t) => Math.max(0, (1 - S.mix) / 12 + (S.mix * t.w) / sum));
      const gaps = share.map((s, i) => (i === 11 ? 0 : S.gap * Math.min(1, s * 60, share[i + 1] * 60)));
      const avail = S.w - gaps.reduce((a, g) => a + g, 0), lastSeen = share.reduce((a, s, i) => (s > 0.004 ? i : a), 0);
      Object.assign(board.style, { left: `${S.x * U}px`, top: `${S.y * U}px`, width: `${S.w * U}px`, height: `${S.h * U}px`, borderRadius: `${S.outer * U}px`, background: S.gap < 0.06 ? 'var(--soft)' : 'none', overflow: S.outer > L.round + 0.01 ? 'hidden' : 'visible' });
      Object.assign(ask.style, { left: `${S.x * U}px`, top: `${S.y * U}px`, width: `${S.w * U}px`, height: `${S.h * U}px` });
      let x = 0;
      tiles.forEach((el, i) => {
        const w = avail * share[i], t = T[i], level = Math.min(1, t.v / 10) * S.h, l = i === 0 ? S.outer : S.inner, r = i === lastSeen ? S.outer : S.inner;
        const real = cars[S.who].marks[i], shown = Math.min(t.v, real);
        el.style.left = `${x * U}px`; el.style.width = `${w * U + (S.gap < 0.06 && i < 11 ? 0.8 : 0)}px`; el.style.borderRadius = `${l * U}px ${r * U}px ${r * U}px ${l * U}px`;
        el.style.setProperty('--hot', `${clamp(t.hot) * 100}%`);
        // words change colour in one go, halfway they would have the colour of the column
        el.style.setProperty('--say', t.hot > 0.45 ? '100%' : '0%');
        fills[i].style.height = `${level * U}px`;
        // no names while the pot is still round, its corners would cut them
        const seen = clamp((w - small) / 0.05) * clamp(3 - S.outer / L.round);
        labs[i].style.opacity = String(seen);
        marks[i].textContent = mark(shown);
        marks[i].style.opacity = String(clamp((w - room) / 0.05) * t.on);
        // The mark rides on the paint. If the paint is going to stop so high that there is no room above it, the mark dives under the surface just before.
        const last = S.h - (tall ? 3.4 : 4.3), dive = (real / 10) * S.h > last ? clamp(level - last + 1) : 0;
        marks[i].style.bottom = `${Math.max(level + 0.5 - dive * (tall ? 3.4 : 4.3), (labH[i] / U + 1.3) * seen) * U}px`;
        x += w + (gaps[i] ?? 0);
      });
      const score = (T.reduce((a, t, i) => a + t.w * cars[S.who].marks[i], 0) / sum) * 10;
      total.style.setProperty('--v', String(score * S.fill)); total.textContent = S.fill < 0.02 ? '?' : String(Math.round(score * Math.min(1, S.fill)));
      counts.textContent = `${Math.round((T[SAFETY].w / sum) * 100)}%`;
      run.style.width = `${slide(T[SAFETY].w) + thumbW / 2}px`; thumb.style.left = `${slide(T[SAFETY].w)}px`;
      got.style.setProperty('--v', String(S.got * 10)); got.textContent = S.got < 0.1 ? '?' : mark(S.got);
    };
    tl.eventCallback('onUpdate', draw);

    /* ---- movements used more than once ---- */
    const stand = (s: Spot) => ({ x: (s.x - L.car.x) * U, y: (s.floor - L.car.floor) * U, scale: s.w / L.car.w });
    const foot = { transformOrigin: '50% 100%' };
    /** a car stops: it leans into it and settles */
    const settle = (el: Element, t: number, amp = 1.3) => tl.to(el, { rotation: -amp, duration: 0.13, ease: 'power1.out', ...foot }, t).to(el, { rotation: 0, duration: 0.75, ease: 'elastic.out(1,0.38)' }, t + 0.13);
    const squash = (el: Element, t: number, amount = 0.08) => tl.to(el, { scaleY: 1 - amount, scaleX: 1 + amount * 0.45, duration: 0.09, ease: 'power2.out', ...foot }, t).to(el, { scaleY: 1, scaleX: 1, duration: 0.6, ease: 'elastic.out(1.1,0.4)' }, t + 0.09);
    /** something heavy lands: the columns near it dip first */
    const thud = (t: number, at: number, amp = 0.9) => tiles.forEach((el, i) => { const d = Math.abs(i - at); tl.to(el, { y: (amp * U) / (1 + d * 0.35), duration: 0.09, ease: 'power2.out' }, t + d * 0.022).to(el, { y: 0, duration: 0.55, ease: 'elastic.out(1.1,0.42)' }, t + 0.09 + d * 0.022); });
    const wave = (t: number, list: number[], amp: number, step: number, long = 0.4) => list.forEach((i, k) => tl.to(tiles[i], { y: -amp * U, duration: long * 0.45, ease: 'sine.out' }, t + k * step).to(tiles[i], { y: 0, duration: long * 0.55, ease: 'back.out(2)' }, t + k * step + long * 0.45));
    const lift = (i: number, t: number, down: number) => tl.to(tiles[i], { y: (tall ? -2.6 : -3.4) * U, duration: 0.42, ease: 'back.out(2.6)' }, t).to(T[i], { hot: 1, duration: 0.2 }, t).to(tiles[i], { y: 0, duration: 0.3, ease: 'power2.in' }, down).to(T[i], { hot: 0, duration: 0.3 }, down + 0.05);
    /** words roll through a slot, like a departures board */
    const roll = (s: string, t: number, out: number) => { const b = q(`${s} b`); tl.set(one(s), { autoAlpha: 1 }, t).fromTo(b, { yPercent: 115 }, { yPercent: 0, duration: 0.45, ease: 'back.out(1.4)', stagger: 0.07 }, t).to(b, { yPercent: -115, duration: 0.24, ease: 'power2.in', stagger: 0.03 }, out).set(one(s), { autoAlpha: 0 }, out + 0.3); };
    const W = (scene: string, word: string, nth?: number) => c.word(scene, word, nth);

    /* ---- 1. How do we score a car? A question lands on its roof. ---- */
    const land = W('twelve', 'score') + 0.16;
    tl.set(q('.sl, .total, .rowpot, .coin, .nm, .flip, .lens'), { autoAlpha: 0 }, 0).set(actors.slice(1), { autoAlpha: 0 }, 0).set(q('.f-cursor'), { autoAlpha: 0 }, 0);
    tl.set(actors[0], { ...stand(L.intro), ...foot }, 0);
    tl.from(body[0], { x: (tall ? 21 : 33) * U, duration: 0.8, ease: 'power3.out' }, 0);
    settle(body[0], 0.52, 1.5);
    tl.set(lid, { transformOrigin: `${(start.x + start.w / 2) * U}px ${roof * U}px` }, 0);
    tl.fromTo(lid, { y: -(L.big + roof) * U }, { y: 0, duration: 0.4, ease: 'power2.in' }, land - 0.4);
    tl.to(lid, { scaleY: 0.84, scaleX: 1.08, duration: 0.09, ease: 'power2.out' }, land).to(lid, { scaleY: 1, scaleX: 1, duration: 0.7, ease: 'elastic.out(1.1,0.36)' }, land + 0.09);
    squash(body[0], land, 0.06);
    // it rocks on the roof while the question hangs
    const rock = W('twelve', 'car') + 0.02, cut = W('twelve', 'twelve'), hop = cut + 0.12, down = W('twelve', 'things') + 0.24;
    tl.to(lid, { rotation: 5, duration: 0.2, ease: 'sine.inOut' }, rock).to(lid, { rotation: -4, duration: 0.28, ease: 'sine.inOut' }, rock + 0.2).to(lid, { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, rock + 0.48);
    tl.to(ask, { rotation: -14, duration: 0.22, ease: 'sine.inOut' }, rock).to(ask, { rotation: 10, duration: 0.28, ease: 'sine.inOut' }, rock + 0.22).to(ask, { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, rock + 0.5);
    // On twelve things: the pot is cut into twelve, and the slices become the floor the car stands on.
    tl.to(lid, { scaleY: 0.92, scaleX: 1.04, duration: 0.14, ease: 'power2.out' }, cut - 0.2).to(lid, { scaleY: 1, scaleX: 1, duration: 0.2, ease: 'back.out(3)' }, cut - 0.06);
    tl.to(ask, { y: -L.big * 0.8 * U, scale: 0.4, autoAlpha: 0, duration: 0.3, ease: 'back.in(1.4)' }, cut - 0.12);
    tl.to(S, { gap: 0.4, duration: 0.16, ease: 'power2.out' }, cut);
    tiles.forEach((el, i) => tl.to(el, { y: (i % 2 ? 1 : -1) * 0.9 * U, duration: 0.1, ease: 'power2.out' }, cut + i * 0.012).to(el, { y: 0, duration: 0.25, ease: 'back.out(2)' }, cut + 0.12 + i * 0.012));
    tl.to(S, { x: L.board.x, w: L.board.w, duration: 0.56, ease: 'power3.inOut' }, hop).to(S, { y: L.board.y, h: L.board.h, duration: 0.56, ease: 'power2.inOut' }, hop);
    tl.to(S, { gap: L.gap, inner: L.round, outer: L.round, duration: 0.5, ease: 'power2.inOut' }, hop + 0.08);
    // The slices open out in front of the car, and it jumps up behind them. Above them it comes to the front again.
    tl.set(lid, { zIndex: 1 }, 0).set(lid, { zIndex: 0 }, hop + 0.36);
    const home = stand(L.car);
    tl.to(body[0], { scaleY: 0.92, duration: 0.14, ease: 'power2.out', ...foot }, hop - 0.16).to(body[0], { scaleY: 1.04, duration: 0.14, ease: 'power2.out' }, hop - 0.02).to(body[0], { scaleY: 1, duration: 0.3 }, hop + 0.12);
    tl.to(actors[0], { x: home.x, scale: home.scale, duration: down - hop, ease: 'power1.inOut' }, hop);
    tl.to(actors[0], { y: home.y - (tall ? 2.2 : 7) * U, duration: (down - hop) * 0.62, ease: 'power2.out' }, hop).to(actors[0], { y: home.y, duration: (down - hop) * 0.38, ease: 'power2.in' }, hop + (down - hop) * 0.62);
    tl.to(body[0], { rotation: 5, duration: (down - hop) * 0.5, ease: 'sine.out' }, hop).to(body[0], { rotation: 0, duration: (down - hop) * 0.5, ease: 'sine.in' }, hop + (down - hop) * 0.5);
    squash(body[0], down, 0.1);
    thud(down, 9);
    const safety = W('twelve', 'crash') - 0.06, resale = W('twelve', 'holds') - 0.06;
    // The number counts the slices on "twelve", its word comes on "things".
    const say12 = cut + (tall ? 0.05 : -0.02), [numeral, unit] = q('.s-twelve span > b');
    tl.set(one('.s-twelve'), { autoAlpha: 1 }, say12);
    ([[numeral, say12], [unit, W('twelve', 'things') + (tall ? 0.02 : -0.06)]] as const).forEach(([el, t]) => tl.fromTo(el, { yPercent: 115 }, { yPercent: 0, duration: 0.42, ease: 'back.out(1.4)' }, t));
    tl.to([numeral, unit], { yPercent: -115, duration: 0.24, ease: 'power2.in', stagger: 0.03 }, safety - 0.42).set(one('.s-twelve'), { autoAlpha: 0 }, safety - 0.12);
    const twelve = { n: 1 }, twelveEl = one('.twelve');
    twelveEl.textContent = '1';
    tl.to(twelve, { n: 12, duration: 0.4, ease: 'none', onUpdate: () => { twelveEl.textContent = String(Math.round(twelve.n)); } }, say12 + 0.04);
    // From crash safety, along all the others, to resale value.
    const along = W('twelve', 'to') - 0.22, rest = CRITERIA.map((_, i) => i).filter((i) => i > RESALE), end = c.end('twelve') + 0.25;
    lift(SAFETY, safety, along - 0.05);
    roll('.s-safety', safety, resale - 0.28);
    // The car drives on, the Safety column shoots up like a wall, and it brakes so hard that its back wheels come off the ground.
    const go = tall ? 2.7 : 17;
    tl.to(actors[0], { x: home.x - go * 0.86 * U, duration: 0.44, ease: 'power2.in' }, safety - 0.42).to(actors[0], { x: home.x - go * U, duration: 0.2, ease: 'power2.out' }, safety + 0.02);
    tl.set(body[0], { transformOrigin: '17% 100%' }, safety - 0.02).to(body[0], { rotation: tall ? -4.5 : -4, duration: 0.17, ease: 'power2.out' }, safety).to(body[0], { rotation: 0, duration: 0.5, ease: 'bounce.out' }, safety + 0.17).set(body[0], foot, safety + 0.7);
    wave(along, rest, tall ? 1.5 : 1.9, 0.085, 0.42);
    const ride = along + (tall ? 0.1 : 0.26);
    tl.to(body[0], { rotation: 1.7, y: -0.9 * U, duration: 0.2, ease: 'sine.inOut' }, ride).to(body[0], { rotation: -1.7, y: -1.1 * U, duration: 0.3, ease: 'sine.inOut' }, ride + 0.2).to(body[0], { rotation: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.45)' }, ride + 0.5);
    // the wave carries the car back to its place
    tl.to(actors[0], { x: home.x, duration: 0.95, ease: 'power2.inOut' }, along + 0.1);
    lift(RESALE, resale, end);
    // It holds its value: the others sink, this one stays up.
    const sink = W('twelve', 'its') - 0.02, low = (tall ? 1.1 : 1.35) * U;
    tiles.forEach((el, i) => { if (i !== RESALE) { const d = Math.abs(i - RESALE) * 0.018; tl.to(el, { y: low, duration: 0.42, ease: 'power2.inOut' }, sink + d).to(el, { y: 0, duration: 0.34, ease: 'back.out(2)' }, end + d); } });
    tl.to(body[0], { y: low, duration: 0.42, ease: 'power2.inOut' }, sink + 0.1).to(body[0], { y: 0, duration: 0.34, ease: 'back.out(2)' }, end + 0.1);
    roll('.s-resale', resale, end + 0.05);
    tl.to(tiles[RESALE], { scaleY: 1.06, ...foot, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' }, W('twelve', 'value'));

    /* ---- 2. A mark for each, and some count more. ---- */
    const each = c.start('marks'), pour = W('marks', 'gets') + 0.06, some = W('marks', 'some') - 0.05, lands = W('marks', 'others') - 0.02;
    wave(each, tiles.map((_, i) => i), 0.9, 0.035, 0.34);
    roll('.s-ten', W('marks', 'gets') - 0.16, some - 0.28);
    T.forEach((t, i) => tl.to(t, { v: cars[0].marks[i], duration: 0.72, ease: 'back.out(1.5)' }, pour + i * 0.062).to(t, { on: 1, duration: 0.12 }, pour + i * 0.062 + 0.04));
    tl.to(body[0], { y: -0.5 * U, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, pour + 0.2);
    roll('.s-more', some, c.start('weights') - 0.6);
    tl.to(S, { mix: 1.05, duration: 0.7, ease: 'power3.inOut' }, some + 0.05).to(S, { mix: 1, duration: 0.3, ease: 'sine.inOut' }, some + 0.75);
    tl.to(body[0], { rotation: -1.4, duration: 0.35, ease: 'sine.inOut' }, some + 0.1).to(body[0], { rotation: 0, duration: 0.7, ease: 'elastic.out(1,0.4)' }, some + 0.5);
    // The painted part is the score, so the pot comes back with the answer.
    const pot = one('.total');
    // On the tall picture it hops in from the side, because the words are above its place.
    tl.set(pot, { autoAlpha: 1 }, lands - 0.4);
    if (tall) tl.fromTo(pot, { x: -(14 + edge) * U, rotation: -40 }, { x: 0, rotation: 0, duration: 0.4, ease: 'none' }, lands - 0.4).fromTo(pot, { y: 0 }, { y: -4 * U, duration: 0.2, ease: 'power2.out' }, lands - 0.4).to(pot, { y: 0, duration: 0.2, ease: 'power2.in' }, lands - 0.2);
    else tl.fromTo(pot, { y: -(L.pot.y + L.pot.s + 4) * U, rotation: -9 }, { y: 0, rotation: 0, duration: 0.4, ease: 'power2.in' }, lands - 0.4);
    squash(pot, lands, 0.14);
    thud(lands, tall ? 1 : 4, 0.8);
    tl.to(body[0], { y: -0.7 * U, duration: 0.12, ease: 'power2.out' }, lands + 0.03).to(body[0], { y: 0, duration: 0.4, ease: 'bounce.out' }, lands + 0.15);
    tl.to(S, { fill: 1, duration: 0.62, ease: 'back.out(1.3)' }, lands + 0.12);

    /* ---- 3. You can change how much each one counts. ---- */
    const you = c.start('weights'), grab = W('weights', 'change'), drop = W('weights', 'counts') + 0.02, flip = one('.flip'), cur = q('.f-cursor'), ring = q('.f-cursor i');
    const w0 = weights[SAFETY], w1 = w0 <= 22 ? 34 : 8;
    const rail = one('.rail'), face = one('.front'), railX = flip.offsetLeft + face.offsetLeft + rail.offsetLeft, railY = flip.offsetTop + face.offsetTop + rail.offsetTop + rail.offsetHeight * 0.55;
    const hand = (w: number) => ({ x: railX + slide(w) + thumbW * 0.5, y: railY });
    tl.fromTo(flip, { autoAlpha: 0, scale: 0.5, y: 10 * U, transformOrigin: tall ? '60% 100%' : '88% 100%' }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' }, you - 0.27);
    tl.to(T[SAFETY], { hot: 1, duration: 0.25 }, you - 0.25);
    tl.to(tiles[SAFETY], { y: -1 * U, duration: 0.16, ease: 'sine.out' }, you - 0.26).to(tiles[SAFETY], { y: 0, duration: 0.4, ease: 'back.out(3)' }, you - 0.1);
    tl.fromTo(cur, { x: hand(w0).x + 16 * U, y: hand(w0).y + 18 * U, autoAlpha: 0 }, { ...hand(w0), autoAlpha: 1, duration: 0.42, ease: 'power2.out' }, you - 0.12);
    tl.to(cur, { scale: 0.84, duration: 0.1 }, grab - 0.06).fromTo(ring, { scale: 0, opacity: 0.55 }, { scale: 1, opacity: 0, duration: 0.55, ease: 'power2.out' }, grab - 0.04).to(thumb, { scale: 1.16, duration: 0.14, ease: 'back.out(3)' }, grab - 0.04);
    const mid = w0 + (w1 - w0) * 0.45, half = grab + (drop - grab) * 0.5;
    ([[mid, grab + 0.06, half - grab - 0.06, 'power2.inOut'], [w1, half, drop - half, 'power2.inOut']] as const).forEach(([w, t, d, ease]) => { tl.to(T[SAFETY], { w, duration: d, ease }, t).to(cur, { x: hand(w).x, duration: d, ease }, t); });
    tl.to(body[0], { rotation: 1.6, duration: drop - grab, ease: 'sine.inOut' }, grab + 0.05).to(body[0], { rotation: 0, duration: 0.32, ease: 'back.out(3)' }, drop + 0.02);
    tl.to(cur, { scale: 1, duration: 0.14 }, drop + 0.05).to(thumb, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, drop + 0.05).to(cur, { x: hand(w1).x + 7 * U, y: hand(w1).y + 13 * U, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, drop + 0.14);
    tl.to(one('.counts b'), { scale: 1.12, transformOrigin: '100% 70%', duration: 0.12, yoyo: true, repeat: 1, ease: 'sine.inOut' }, drop);
    tl.to(pot, { y: -1.6 * U, duration: 0.15, ease: 'power2.out' }, drop + 0.02).to(pot, { y: 0, duration: 0.4, ease: 'bounce.out' }, drop + 0.17);

    /* ---- 4. The next car has never been crash tested, and the page says so. ---- */
    const when = c.start('unknown'), say = W('unknown', 'say'), away = when - 0.62, arrive = when - 0.18, side = (tall ? 38 + edge : 48) * U;
    tl.to(body[0], { rotation: 1.8, duration: 0.14, ease: 'sine.out' }, away - 0.06).to(actors[0], { x: side, duration: 0.5, ease: 'power2.in' }, away).to(body[0], { rotation: 0, duration: 0.2 }, away + 0.3);
    tl.to(S, { fill: 0, duration: 0.35, ease: 'power2.in' }, away + 0.05).set(S, { who: 1 }, away + 0.58);
    T.forEach((t, i) => { tl.to(t, { v: 0, duration: 0.34, ease: 'power2.in' }, away + 0.05 + i * 0.012).to(t, { on: 0, duration: 0.1 }, away + 0.29 + i * 0.012); if (i !== SAFETY) tl.to(t, { v: cars[1].marks[i], duration: 0.6, ease: 'back.out(1.4)' }, arrive + 0.2 + i * 0.035).to(t, { on: 1, duration: 0.12 }, arrive + 0.24 + i * 0.035); });
    tl.to(T[SAFETY], { hot: 0, duration: 0.3 }, away + 0.05);
    // the colour runs out together with the paint, and comes back as the next car
    tl.to(film, { '--c': 0.006, duration: 0.36, ease: 'power1.in' }, away + 0.04).set(film, { '--h': cars[1].paint['--h'] }, away + 0.42).to(film, { '--c': cars[1].paint['--c'], duration: 0.6, ease: 'power1.out' }, away + 0.46);
    tl.set(actors[1], { autoAlpha: 1, x: side, ...foot }, arrive).to(actors[1], { x: 0, duration: 0.72, ease: 'power3.out' }, arrive);
    settle(body[1], arrive + 0.5, 1.5);
    const front = one('.front'), back = one('.back');
    tl.set(back, { rotationX: 90, autoAlpha: 0, transformPerspective: 60 * U }, 0).set(front, { transformPerspective: 60 * U }, 0);
    tl.to(front, { rotationX: -90, duration: 0.24, ease: 'power2.in' }, arrive).set(front, { autoAlpha: 0 }, arrive + 0.24).set(back, { autoAlpha: 1 }, arrive + 0.24).to(back, { rotationX: 0, duration: 0.55, ease: 'back.out(1.8)' }, arrive + 0.24);
    const hole = one('.hole'), huh = one('.hole b'), look = when - 0.02, lens = one('.lens');
    tl.set(hole, { autoAlpha: 0 }, 0).to(hole, { autoAlpha: 1, duration: 0.2 }, arrive + 0.2);
    // a looking glass goes over the empty column and finds nothing
    const sum1 = weights.reduce((a, w) => a + w, 0) - w0 + w1, x0 = L.board.x + L.board.w * (weights.slice(0, SAFETY).reduce((a, w) => a + w, 0) / sum1), wide = (L.board.w * w1) / sum1;
    const over = (fx: number, fy: number) => ({ x: (x0 + wide * fx) * U, y: (L.board.y + L.board.h * fy) * U });
    tl.fromTo(lens, { ...over(-0.6, 1.15), rotation: -40, autoAlpha: 0 }, { ...over(0.3, 0.3), rotation: 0, autoAlpha: 1, duration: 0.42, ease: 'power2.out' }, look)
      .to(lens, { ...over(tall ? 0.5 : 0.62, 0.36), rotation: 10, duration: 0.26, ease: 'sine.inOut' }, look + 0.42).to(lens, { ...over(0.34, 0.5), rotation: -6, duration: 0.26, ease: 'sine.inOut' }, look + 0.68)
      .to(lens, { ...over(1.3, 1.3), rotation: 30, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, look + 0.94);
    // the empty score shrugs
    const dunno = W('unknown', "don't");
    ([[-9, 0.16], [8, 0.22], [-5, 0.2], [0, 0.2]] as const).reduce((t, [rotation, duration]) => { tl.to(pot, { rotation, duration, ease: 'sine.inOut', ...foot }, t); return t + duration; }, dunno);
    const shrug = W('unknown', 'something') + 0.4;
    tl.fromTo(huh, { scale: 0, rotation: -25 }, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.6)' }, shrug);
    // empty lines wait for an answer, until the words take their place
    const found = W('unknown', 'we', 2) - 0.04;
    tl.fromTo(q('.wait'), { scaleX: 0 }, { scaleX: 1, transformOrigin: '0% 50%', duration: 0.4, ease: 'power2.out', stagger: 0.1 }, arrive + 0.42).to(q('.wait'), { scaleX: 0.92, duration: 0.2, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: 0.06 }, arrive + 0.94).to(q('.wait'), { scaleX: 0, transformOrigin: '0% 50%', duration: 0.18, ease: 'power2.in', stagger: 0.04 }, found - 0.24);
    tl.fromTo(q('.found span'), { yPercent: 70, scale: 0.8, autoAlpha: 0 }, { yPercent: 0, scale: 1, autoAlpha: 1, duration: 0.38, ease: 'back.out(2)', stagger: 0.1 }, found);
    tl.fromTo(one('.under'), { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: 'power2.inOut' }, say + 0.12);
    // it still gets a mark, a little below the middle
    tl.to(huh, { scale: 0, duration: 0.18, ease: 'back.in(2)' }, say - 0.02).to(T[SAFETY], { v: cars[1].marks[SAFETY], duration: 0.45, ease: 'back.out(1.6)' }, say + 0.22).to(T[SAFETY], { on: 1, duration: 0.12 }, say + 0.24).to(S, { got: cars[1].marks[SAFETY], duration: 0.45, ease: 'power2.out' }, say + 0.22);
    tl.to(S, { fill: 1, duration: 0.4, ease: 'back.out(1.3)' }, say + 0.24);

    /* ---- 5. And no brand pays to be here. ---- */
    const clear = c.end('unknown') + 0.17, no = W('independent', 'no'), brand = W('independent', 'brand'), pays = W('independent', 'pays'), B = order.indexOf(1);
    // The card leaves the way it came in, the columns and the score fall through the floor.
    tl.to(flip, { rotation: -5, y: -28 * U, duration: 0.36, ease: 'power2.in' }, clear - 0.08);
    tiles.forEach((el, i) => tl.to(el, { y: 45 * U, rotation: (i % 2 ? 1 : -1) * (3 + (i % 3) * 3), duration: 0.5, ease: 'power2.in' }, clear + i * 0.016));
    tl.to(pot, { y: 45 * U, rotation: -30, duration: 0.5, ease: 'back.in(1.1)' }, clear);
    const hue = cars[1].paint['--h'], short = hue + ((((PAINT.lilac[0] - hue) % 360) + 540) % 360) - 180;
    tl.to(film, { '--h': short, '--c': PAINT.lilac[1], duration: 0.8, ease: 'power2.inOut' }, clear + 0.1);
    // the blue car drops to the ground and drives to its place in the row
    const spotB = stand(L.slots[B].car), drive = clear + 0.36;
    if (tall) tl.to(actors[1], { x: spotB.x, scale: spotB.scale, duration: 0.62, ease: 'power2.inOut' }, clear + 0.1).to(actors[1], { y: spotB.y - 5 * U, duration: 0.3, ease: 'power2.out' }, clear + 0.08).to(actors[1], { y: spotB.y, duration: 0.34, ease: 'power2.in' }, clear + 0.38);
    else tl.to(actors[1], { y: spotB.y, duration: 0.34, ease: 'power2.in' }, clear + 0.06).to(actors[1], { scale: spotB.scale, duration: 0.8, ease: 'power2.inOut' }, clear + 0.06).to(actors[1], { x: spotB.x, duration: 0.6, ease: 'power2.inOut' }, drive - 0.14);
    squash(body[1], clear + (tall ? 0.72 : 0.4), 0.09);
    if (!tall) settle(body[1], drive + 0.36, 1.8);
    // on the phone the rows of the list come up from below, once the columns are gone
    if (tall) q('.shelf').forEach((el, i) => tl.fromTo(el, { y: 62 * U }, { y: 0, duration: 0.46, ease: 'back.out(1)' }, clear + 0.3 + i * 0.05));
    // Every car gets its score in the same way: it falls onto the roof.
    const names = q('.nm'), potOf = (slot: number) => q('.rowpot').find((e) => e.dataset.slot === String(slot));
    const give = (slot: number, t: number) => {
      const el = potOf(slot), under = body[order[slot]];
      if (names[slot]) tl.fromTo(names[slot], { autoAlpha: 0, y: 1.6 * U }, { autoAlpha: 1, y: 0, duration: 0.36, ease: EASE }, t);
      if (!el) return;
      if (tall) { tl.fromTo(el, { autoAlpha: 0, scale: 0.4, rotation: 14 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.38, ease: 'back.out(1.8)' }, t); return; }
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, t).fromTo(el, { y: -8.5 * U, rotation: -7 }, { y: 0, rotation: 0, duration: 0.26, ease: 'power2.in' }, t);
      tl.to(el, { scaleY: 0.86, scaleX: 1.05, duration: 0.07, ease: 'power2.out', ...foot }, t + 0.26).to(el, { scaleY: 1, scaleX: 1, duration: 0.4, ease: 'elastic.out(1.1,0.42)' }, t + 0.33);
      squash(under, t + 0.26, 0.05);
    };
    give(B, clear + (tall ? 0.88 : 0.84));
    // the others drive in behind each other
    order.map((_, slot) => slot).filter((slot) => slot !== B).forEach((slot, k) => {
      const a = order[slot], spot = stand(L.slots[slot].car), t = clear + (tall ? 0.6 + k * 0.1 : 0.5 + k * 0.07);
      tl.set(actors[a], { autoAlpha: 1, ...spot, x: spot.x + (tall ? 50 + edge : 75) * U, ...foot }, t).to(actors[a], { x: spot.x, duration: 0.7, ease: 'power3.out' }, t);
      settle(body[a], t + 0.46, 1.8);
      give(slot, t + (tall ? 0.4 : 0.38));
    });
    // Each car tosses a coin at its score. The score shakes its head, and the coin goes straight back to where it came from.
    order.forEach((_, i) => {
      const coin = q('.coin')[i], s = L.slots[i], inner = potOf(i)?.querySelector('.pot'), hit = pays + 0.04 + i * (tall ? 0.14 : 0.07), r = coin.offsetWidth / 2 / U, h = s.car.w * 0.36;
      const from = { x: s.car.x + (tall ? 6 : 8), y: s.car.floor - h * 0.6 }, at = tall ? { x: s.pot.x - 0.7, y: s.pot.y - 1 } : { x: s.pot.x + s.pot.s * 0.62, y: s.pot.y - r + 0.15 }, top = at.y - (tall ? 0.6 : 3.8);
      // [how x moves, how long y goes up] on the way there and on the way back. On the phone the coin first jumps up, so it flies over the name of the car.
      const [there, up, back, stay] = tall ? (['power1.in', 0.2, 'power1.out', 0.34] as const) : (['none', 0.27, 'none', 0.2] as const);
      const to = (o: { x: number; y: number }) => ({ x: (o.x - r) * U, y: (o.y - r) * U });
      tl.set(coin, { ...to(from), rotation: -200, scale: 0.6 }, 0).set(coin, { autoAlpha: 1 }, hit - 0.46);
      tl.to(coin, { x: to(at).x, duration: 0.46, ease: there }, hit - 0.46).to(coin, { rotation: 0, scale: 1, duration: 0.46, ease: 'none' }, hit - 0.46).to(coin, { y: to({ x: 0, y: top }).y, duration: up, ease: 'power2.out' }, hit - 0.46).to(coin, { y: to(at).y, duration: 0.46 - up, ease: 'power2.in' }, hit - 0.46 + up);
      tl.to(coin, { x: to(from).x, duration: 0.56, ease: back }, hit).to(coin, { rotation: -230, scale: 0.6, duration: 0.56, ease: 'none' }, hit).to(coin, { y: to({ x: 0, y: at.y - (tall ? 0.8 : 2.8) }).y, duration: stay, ease: 'power2.out' }, hit).to(coin, { y: to(from).y, duration: 0.56 - stay, ease: 'power2.in' }, hit + stay).set(coin, { autoAlpha: 0 }, hit + 0.57);
      if (!inner) return;
      tl.to(inner, { ...(tall ? { scaleX: 0.9, scaleY: 1.04, transformOrigin: '100% 100%' } : { scaleY: 0.88, scaleX: 1.05, ...foot }), duration: 0.07 }, hit).to(inner, { scaleY: 1, scaleX: 1, duration: 0.45, ease: 'elastic.out(1.1,0.4)' }, hit + 0.07);
      [1, -0.9, 0.8, -0.5, 0].forEach((d, k) => tl.to(inner, { x: d * U, duration: 0.09, ease: 'sine.inOut' }, hit + 0.1 + k * 0.09));
      tl.to(body[order[i]], { rotation: 1.4, duration: 0.1, ease: 'sine.out' }, hit + 0.5).to(body[order[i]], { rotation: 0, duration: 0.4, ease: 'back.out(3)' }, hit + 0.6);
    });
    const say5 = q('.nobody span b');
    [no - 0.08, pays - 0.06, W('independent', 'to') - 0.04].forEach((t, i) => tl.fromTo(say5[i], { yPercent: 115 }, { yPercent: 0, duration: 0.5, ease: 'back.out(1.5)' }, t));
    // one last nod from everybody
    actors.forEach((_, a) => tl.to(body[a], { y: -0.8 * U, duration: 0.13, ease: 'power2.out' }, W('independent', 'here') + a * 0.05).to(body[a], { y: 0, duration: 0.42, ease: 'bounce.out' }, W('independent', 'here') + 0.13 + a * 0.05));

    /* ---- a slow camera, so the picture never stands completely still ---- */
    const cam = one('.cam');
    ([[1.05, 0, 0, cut, 'sine.inOut'], [1, 0, cut, 0.8, 'power2.inOut'], [1.028, -0.5, cut + 0.9, each - cut - 1.1, 'sine.inOut'], [1, 0, each - 0.1, 0.9, 'sine.inOut'], [1.025, 0.6, each + 0.9, some - each - 1, 'sine.inOut'], [1.006, 0, some, 1.1, 'sine.inOut'], [1.03, 0.8, you - 0.6, drop - you + 0.6, 'sine.inOut'], [1.0, 0, away, 0.9, 'sine.inOut'], [1.03, 0.6, when + 0.2, clear - when - 0.3, 'sine.inOut'], [1, 0, clear, 0.7, 'power2.inOut'], [1.02, 0, brand, c.duration - brand, 'sine.inOut']] as const)
      .forEach(([scale, x, t, duration, ease]) => tl.to(cam, { scale, x: x * U, duration, ease }, t));
    draw();
  },
};
export default scene;
