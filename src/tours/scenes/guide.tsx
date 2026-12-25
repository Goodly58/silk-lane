/**
 * One shot, no cuts. Cards with questions pile up, the top one turns over and is the first article,
 * the articles become three small cards again, the first of those turns over and is its checklist,
 * and that white card stays: it is what the dealer says, and then the search box of the glossary.
 */
import { Search, Wrench } from 'lucide-react';
import gsap from 'gsap';
import { cutSrc } from '@/lib/pictures';
import { round10 } from '@/lib/format';
import { PAINT, paintStyle } from '@/lib/paint';
import { Cast, count, Cursor, EASE, Film, pick, picOf, Scene, tint } from '../kit';
import type { TourScene } from '../types';
import './guide.css';

// Everything below is written in the articles themselves, in src/content/guide.
const PILE = [
  { title: 'Which Chinese cars hold their value', paint: PAINT.sand },
  { title: 'Charging at home and on the road', paint: PAINT.sky },
  { title: 'Insuring a Chinese car', paint: PAINT.sand },
  { title: 'Car words in plain English', paint: PAINT.lilac },
];
const ARTICLES = [
  { title: 'What a Chinese car warranty really covers', minutes: 4, tasks: 6, paint: PAINT.leaf },
  { title: 'Service contracts: when they pay off', minutes: 3, tasks: 6, paint: PAINT.sand },
  { title: 'Why the range on the poster is too high', minutes: 3, tasks: 5, paint: PAINT.sky },
];
const COVER = [['whole', 'Whole car', '6 years'], ['battery', 'Battery', '8 years'], ['engine', 'Engine', '10 years']];
const CONTRACT = 7375, VISITS = 8, EACH_TIME = 8740;
const TASKS = ['Years and km for the whole car, the engine and the battery', 'Parts with shorter cover', 'The battery level that allows a claim', 'What the next owner keeps', 'The rule on outside garages', 'Any limit for business use'];
const WORDS = ['LFP', 'EREV', 'GB/T', 'CLTC'];
const FOUND = [['CLTC', 'China\u2019s range test. It reads high: WLTP is about a fifth lower.'], ['WLTP', 'The range test used in Europe. Closer to real driving than CLTC.']];

const GOLD = paintStyle([82, 0.085]);
const Coin = ({ className = '' }: { className?: string }) => <span className={`b-coin paint ${className}`} style={GOLD}><b>AED</b></span>;
const Hook = () => <svg className="b-hook" viewBox="-40 -60 80 90" aria-hidden="true"><path d="M-25-24C-25-58 27-58 27-26C27-2 0-2 0 18" /></svg>;
let km = { poster: 835, summer: 520 };

const scene: TourScene = {
  view: ({ data, tall }) => {
    const car = pick(data, 'side', 'jetour-t1-idm', 'jetour-t1', 'jetour-t2-idm'), side = picOf(data, car, 'side'), cloth = side ? { maskImage: `url(${cutSrc(side.file)})`, WebkitMaskImage: `url(${cutSrc(side.file)})` } : undefined;
    const star = data.byId[pick(data, 'corner', 'xiaomi-yu7', 'lynk-z10', 'zeekr-007')];
    km = { poster: star.rangeOfficial ?? km.poster, summer: round10(star.real) ?? km.summer };
    return (
      <Film tall={tall} className="t-guide" style={paintStyle(PAINT.leaf)}>
        <div className="f-floor" />
        <Scene name="all">
          <div className="b-hello">
            <h2 className="f-h b-name">{['The', 'buying', 'guide'].map((w) => <span key={w}><b>{w}</b></span>)}</h2>
            <div className="b-pile">
              {PILE.map((c, i) => <div key={i} className="b-sheet b-low paint" style={paintStyle(c.paint)}><p className="f-h">{c.title}</p></div>)}
              <div className="b-sheet b-q"><div><Hook /><Coin /></div></div>
            </div>
            <Coin className="b-lost" />
          </div>

          <div className="b-paper" />
          <article className="b-sheet b-open paint" style={paintStyle(ARTICLES[0].paint)}>
            <div className="f-floor" />
            <h3 className="f-h b-title">{ARTICLES[0].title}</h3>
            <div className="b-art one">
              <div className="b-body">
                <Cast data={data} id={car} view="side" large />
                <i className="b-cloth under" style={cloth} /><i className="b-cloth" style={cloth} />
                {COVER.map(([k, name, years]) => <div key={k} className={`b-tag ${k}`}><i className="stem" /><i className="back" /><strong>{years}</strong><small>{name}</small></div>)}
              </div>
            </div>
          </article>

          <article className="b-sheet b-open paint" style={paintStyle(ARTICLES[1].paint)}>
            <div className="f-floor" />
            <h3 className="f-h b-title">{ARTICLES[1].title}</h3>
            <div className="b-art two">
              <svg className="b-scale" viewBox="-58 -44 116 92" aria-hidden="true">
                <path className="post" d="M0-32V40M-11 41H11" />
                <g className="beam">
                  <path className="bar" d="M-36-32H36" />
                  <g className="pan left">
                    <path className="cord" d="M-36-32-53 5M-36-32-19 5" /><path className="dish" d="M-55 5h38c-3 7-9 9-19 9s-16-2-19-9z" />
                    <g className="paper"><rect x="-51" y="-26" width="30" height="31" rx="3" /><text x="-36" y="-17.5" className="n">Contract</text><text x="-36" y="-9.5" className="v">AED {CONTRACT.toLocaleString('en-US')}</text></g>
                    <g className="stamp"><rect x="-49.5" y="-6" width="27" height="9" rx="3" /><text x="-36" y="0.6">Pays off</text></g>
                  </g>
                  <g className="pan right">
                    <path className="cord" d="M36-32 19 5M36-32 53 5" />
                    {Array.from({ length: VISITS }, (_, i) => <g key={i} className="visit"><circle cx={23 + (i % 4) * 8.7} cy={0.6 - Math.floor(i / 4) * 8.7} r="4.2" /><Wrench x={20.6 + (i % 4) * 8.7} y={-1.8 - Math.floor(i / 4) * 8.7} width="4.8" height="4.8" /></g>)}
                    <path className="dish" d="M17 5h38c-3 7-9 9-19 9s-16-2-19-9z" />
                    <text x="36" y="22" className="v visits">8 visits</text><text x="36" y="29.5" className="n">about AED <tspan className="sum">{EACH_TIME.toLocaleString('en-US')}</tspan></text>
                  </g>
                </g>
                <circle className="pin" cy="-32" r="3.6" />
              </svg>
            </div>
          </article>

          <article className="b-sheet b-open paint" style={paintStyle(ARTICLES[2].paint)}>
            <div className="f-floor" />
            <h3 className="f-h b-title">{ARTICLES[2].title}</h3>
            <div className="b-art three">
              <div className="b-stand"><i className="leg" /><i className="leg" />
                <div className="b-board paint" style={paintStyle([34, 0.05])}><i className="b-hole" /><span className="f-t b-test">CLTC</span><Cast data={data} id={star.id} /><i className="b-shine" /></div>
              </div>
              <div className="b-plate"><i /><i /><strong className="f-h"><span className="km">{km.poster}</span> km</strong></div>
              <p className="f-t b-summer">in a UAE summer</p>
            </div>
          </article>

          {ARTICLES.map((a, i) => <div key={a.title} className={`b-note n${i}`}><strong className="f-t">{a.title}</strong><p><b><span>{a.minutes}</span> minutes</b> <span className="list">Checklist of {a.tasks}</span></p></div>)}

          <div className="b-dealer"><div><i /><b className="f-t">Dealer</b></div></div>
          <Cast data={data} id={car} className="b-there" />

          <i className="b-at bubble" /><i className="b-at box" />
          <div className="b-found f-card"><h3 className="f-t">2 words</h3><dl>{FOUND.map(([w, m]) => <div key={w}><dt className="f-t">{w}</dt><dd>{m}</dd></div>)}</dl></div>
          <div className="b-slab f-card">
            <svg className="b-tail" viewBox="0 0 40 40" aria-hidden="true"><path d={tall ? 'M2 0C6 14 6 28 0 40C16 34 32 22 36 0z' : 'M0 2C14 6 28 6 40 0C34 16 22 32 0 36z'} /></svg>
            <div className="b-clip"><div className="b-list">
              <h3 className="f-t">Get these in writing</h3>
              <ul>{TASKS.map((t) => <li key={t}><i className="tickbox"><svg viewBox="0 0 24 24"><path d="M6 12.5 10.4 17 18.4 7.6" /></svg></i><span>{t}</span></li>)}</ul>
              <p><b className="done">6 to tick</b><b className="print">Print</b><b className="untick">Untick all</b></p>
            </div></div>
            <div className="b-say">
              <svg className="b-glass b-lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /></svg>
              <div className="b-word f-h">{WORDS.map((w) => <span key={w}>{w.split('').map((c, i) => <b key={i}>{c}</b>)}</span>)}</div>
              <Search className="b-glass b-ring" />
            </div>
            <div className="b-huh"><Hook /><Coin /></div>
          </div>
          <h2 className="f-h b-gloss">{(tall ? ['Car words in', 'plain English'] : ['Car words', 'in plain', 'English']).map((w) => <span key={w}><b>{w}</b></span>)}</h2>
          <Coin className="b-kept" />
        </Scene>
        <Cursor />
      </Film>
    );
  },

  play: (p) => {
    const { tl, q, clock: c, tall, root } = p, one = (s: string) => q(s)[0];
    // the dialog may still be growing while this runs, so what is measured is put back to its real size
    const stage = root.getBoundingClientRect(), W = root.clientWidth, H = root.clientHeight, grow = W / stage.width, u = W * (tall ? 0.0205 : 0.01), deep = W * 1.7;
    const box = (el: Element) => { const r = el.getBoundingClientRect(), left = (r.left - stage.left) * grow, top = (r.top - stage.top) * grow, width = r.width * grow, height = r.height * grow; return { left, top, width, height, x: left + width / 2, y: top + height / 2 }; };
    /** A sheet is as large as the stage. This puts its middle somewhere (in % of the stage) at another size. */
    const at = (x: number, y: number, scale: number, rotation = 0) => ({ xPercent: x - 50, yPercent: y - 50, scale, rotation });
    const whole = at(50, 50, 1);
    /** The knock a thing gives to what it lands on. */
    const knock = (el: Element | Element[], t: number, by = 0.7) => tl.to(el, { y: by * u, duration: 0.06, ease: 'power1.out', yoyo: true, repeat: 1 }, t);
    // Undoing a timeline (a turned phone, a resized window) also takes away the colour React gave the picture.
    const film = one('.film');
    film.style.setProperty('--h', String(PAINT.leaf[0])); film.style.setProperty('--c', String(PAINT.leaf[1]));
    // there from the very first frame: it is also the still that waits behind the play button
    gsap.set(one('.f-scene'), { autoAlpha: 1 });

    const T = { flip: 2.56, one: c.start('topics'), two: 5.66, three: 8.24, small: 11.52, turn: 13.46, bubble: 15.76, search: c.word('word', 'Look') + 0.06 };

    // ---------- measured first, before anything has moved ----------
    const qCard = one('.b-q'), qCoin = one('.b-q .b-coin'), lost = one('.b-lost'), dot = box(qCoin), lostAt = box(lost);
    const ten = one('.b-tag.engine strong'), tenAt = box(ten), body = box(one('.b-body'));
    const plate = one('.b-plate'), plateAt = box(plate), summer = one('.b-summer'), summerAt = box(summer);
    const slab = one('.b-slab'), slabAt = box(slab), bubble = box(one('.b-at.bubble')), search = box(one('.b-at.box'));
    const glass = q('.b-glass'), ring = one('.b-ring'), glassAt = box(ring), letters = q('.b-word > span:last-child b'), wordAt = letters.map(box), from0 = wordAt[0].left - slabAt.left, wide = wordAt[wordAt.length - 1].left + wordAt[wordAt.length - 1].width - wordAt[0].left;
    const huhCoin = one('.b-huh .b-coin'), huhAt = box(huhCoin), kept = one('.b-kept'), keptAt = box(kept);

    // The pointer opens the checklist of the first article, then goes down the list.
    // The shared pointer measures while the dialog may still be growing, and its rings are longer than the time between two ticks.
    const arrow = one('.f-cursor'), halo = one('.f-cursor i'), rows = q('.b-list li'), ticks = q('.tickbox');
    gsap.set(arrow, { autoAlpha: 0, x: W * 0.7, y: H * 1.05 });
    const point = (el: Element, t: number, duration: number, dx: number, dy: number) => { const b = box(el); tl.to(arrow, { autoAlpha: 1, x: b.left + b.width * dx, y: b.top + b.height * dy, duration, ease: 'power2.inOut' }, t); };
    const tap = (t: number, ring = 0.2) => { tl.to(arrow, { scale: 0.8, duration: 0.07, yoyo: true, repeat: 1 }, t).fromTo(halo, { scale: 0, opacity: 0.6 }, { scale: 1, opacity: 0, duration: ring, ease: 'power2.out' }, t); };
    const s = 'checklist', tickAt = [c.word(s, 'tick'), c.word(s, 'off'), c.word(s, 'checklists'), c.word(s, 'checklists') + 0.29, c.word(s, 'at'), c.word(s, 'dealer')];
    const link = one('.b-note.n0 strong');
    point(link, T.turn - 0.62, 0.55, 0.72, 0.8); tap(T.turn - 0.06, 0.5); tl.to(link, { scale: 0.95, duration: 0.09, yoyo: true, repeat: 1 }, T.turn - 0.06);
    ticks.forEach((el, i) => { point(el, tickAt[i] - (i ? 0.17 : 0.4), i ? 0.17 : 0.38, 0.55, 0.6); tap(tickAt[i]); });
    // it is gone only after it has arrived, or it would come back when the film is dragged
    point(one('.b-list .done'), tickAt[5] + 0.15, 0.22, 0.9, 0.3); tl.to(arrow, { autoAlpha: 0, duration: 0.2 }, T.bubble - 0.02);

    // ---------- 1. Short answers to the questions that cost people money ----------
    const P = tall ? { x: 50, y: 62, s: 0.47 } : { x: 71.5, y: 43, s: 0.46 }, pile = one('.b-pile'), title = q('.b-name span');
    const lie = [[-1.5, 2.5, -7], [2.2, -0.5, 5], [-1, 0.5, -3.5], [1.5, 1.5, 7]];
    /** What lands on the pile throws the words of the title up. */
    const jolt = (els: Element | Element[], t: number, by: number) => tl.to(els, { y: -by * u, duration: 0.1, ease: 'power2.out', stagger: { each: 0.035, from: 'end' } }, t).to(els, { y: 0, duration: 0.2, ease: 'bounce.out', stagger: { each: 0.035, from: 'end' } }, t + 0.1);
    q('.b-low').forEach((el, i) => {
      const [x, y, r] = lie[i], land = [0, 0.3, 0.6, 0.88][i], rest = at(P.x + x, P.y + y, P.s, r), side = i % 2 ? 1 : -1;
      if (!i) { gsap.set(el, rest); return; }
      // on a phone they are dealt from the sides, so they never cross the title
      gsap.set(el, tall ? { ...rest, xPercent: rest.xPercent + side * 112, rotation: r + side * 34 } : { ...rest, yPercent: rest.yPercent - 82, rotation: r - 16 });
      tl.to(el, { xPercent: rest.xPercent, yPercent: rest.yPercent, rotation: r, duration: 0.36, ease: tall ? 'power2.out' : 'power2.in' }, land - 0.3);
      knock(pile, land + (tall ? -0.02 : 0.06));
      jolt(title[i - 1], land + 0.05, 1.1);
    });
    const landQ = c.word('stack', 'questions') + 0.2, qr = -2;
    gsap.set(qCard, { ...at(P.x, P.y + (tall ? 105 : -130), P.s * (tall ? 1.25 : 1), tall ? -14 : 12), transformPerspective: deep });
    tl.to(qCard, { yPercent: P.y - 50, scale: P.s, rotation: qr, duration: 0.36, ease: tall ? 'power3.out' : 'power2.in' }, landQ - 0.36);
    knock(pile, landQ - (tall ? 0.14 : 0), 1.6);
    jolt(title, landQ - (tall ? 0.12 : -0.02), 1.5);
    // the dot is a coin: it comes loose, falls and rolls away
    const loose = c.word('stack', 'cost') - 0.05, drop = c.word('stack', 'money') - 0.3;
    [-26, 24, -20, 14].forEach((r, i) => tl.to(qCoin, { rotation: r, x: r * 0.05 * u, scale: 1.12, duration: (drop - loose) / 4, ease: 'sine.inOut' }, loose + i * (drop - loose) / 4));
    tl.to(one('.b-q .b-hook'), { rotation: -5, transformOrigin: '50% 100%', duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' }, loose);
    const turn = (qr * Math.PI) / 180, ox = (dot.x - W / 2) * P.s, oy = (dot.y - H / 2) * P.s, from = { x: (P.x / 100) * W + ox * Math.cos(turn) - oy * Math.sin(turn), y: (P.y / 100) * H + ox * Math.sin(turn) + oy * Math.cos(turn) };
    gsap.set(lost, { x: from.x - lostAt.x, y: from.y - lostAt.y, autoAlpha: 0 });
    tl.set(qCoin, { autoAlpha: 0 }, drop).set(lost, { autoAlpha: 1 }, drop);
    const far = -from.x - 6 * u, spin = (x: number) => (x / (3.2 * u)) * 57.3;
    tl.to(lost, { y: 0, duration: 0.85, ease: 'bounce.out' }, drop).to(lost, { x: from.x - lostAt.x + far, rotation: spin(far), duration: 1.5, ease: 'power1.in' }, drop + 0.02);

    // ---------- 2. Three articles, each a sheet as large as the stage ----------
    const [A, B, C] = q('.b-open'), arts = q('.b-art');
    // the question turns over and is the first answer
    const mid = at(tall ? 50 : 62, tall ? 58 : 50, tall ? 0.62 : 0.58);
    tl.to(qCard, { yPercent: P.y - (tall ? 51 : 56), scale: P.s * 1.06, rotation: 0, duration: 0.18, ease: 'power2.out' }, T.flip - 0.12);
    tl.to(qCard, { ...mid, rotationY: 90, duration: 0.3, ease: 'power2.in' }, T.flip + 0.06).set(qCard, { autoAlpha: 0 }, T.flip + 0.36);
    gsap.set(A, { ...mid, rotationY: -90, transformPerspective: deep, autoAlpha: 0 });
    tl.set(A, { autoAlpha: 1 }, T.flip + 0.36).to(A, { ...whole, '--r': 0, duration: 0.6, ease: 'back.out(1.15)' }, T.flip + 0.36).to(A, { rotationY: 0, duration: 0.5, ease: 'power3.out' }, T.flip + 0.36);
    tl.set(one('.b-hello'), { autoAlpha: 0 }, T.flip + 1.1);

    // Warranty: "10 years" is a cover over the whole car, until it is pulled back to the engine.
    const cloths = q('.b-cloth'), car = one('.one .f-car'), tag = (k: string) => one(`.b-tag.${k}`), w = c.word('topics', 'really');
    gsap.set(cloths, { '--x': -8 });
    tl.fromTo(cloths, { '--w': 0 }, { '--w': 7, duration: w - T.one + 0.3, ease: 'sine.inOut' }, T.one - 0.3);
    gsap.set(q('.b-tag .back, .b-tag small'), { autoAlpha: 0 });
    gsap.set(ten, { x: body.left + body.width * 0.47 - tenAt.x, y: body.top + body.height * 0.5 - tenAt.y, scale: tall ? 2.2 : 2.5, color: 'var(--on-accent)' });
    tl.fromTo(arts[0], { scale: 0.97 }, { scale: 1.03, duration: T.two - T.one + 0.6, ease: 'none' }, T.one - 0.2);
    tl.to(ten, { scale: tall ? 2.5 : 2.85, duration: 0.15, ease: 'power2.out', yoyo: true, repeat: 1 }, c.word('topics', 'warranty') + 0.02);
    tl.to(one('.b-body'), { y: -0.7 * u, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 1 }, c.word('topics', 'warranty'));
    // two small tugs first
    [0.42, 0.24].forEach((before, i) => { tl.to(cloths, { '--x': 3 + i * 3, duration: 0.09, ease: 'power2.out', yoyo: true, repeat: 1 }, w - before).to(car, { rotation: 0.5, transformOrigin: '88% 100%', duration: 0.09, yoyo: true, repeat: 1 }, w - before); });
    tl.to(cloths[1], { '--x': 71, duration: 0.72, ease: 'back.inOut(1.25)' }, w - 0.05).to(cloths[0], { '--x': 69, duration: 0.86, ease: 'back.inOut(1.6)' }, w - 0.05);
    tl.to(ten, { x: 0, scale: 1, duration: 0.54, ease: 'power2.inOut' }, w - 0.04).to(ten, { y: 0, duration: 0.5, ease: 'back.inOut(1.3)' }, w + 0.14).to(ten, { color: 'var(--ink)', duration: 0.14 }, w + 0.36);
    tl.to([car, ...cloths], { rotation: 1.1, transformOrigin: '88% 100%', duration: 0.2, ease: 'power2.out' }, w + 0.16).to([car, ...cloths], { rotation: 0, duration: 0.7, ease: 'elastic.out(1.1, 0.4)' }, w + 0.38);
    const shows = (k: string, t: number, first = false) => {
      const el = tag(k);
      tl.fromTo(el.querySelector('.stem'), { scaleY: 0, autoAlpha: 0 }, { scaleY: 1, autoAlpha: 1, transformOrigin: '50% 0%', duration: 0.26, ease: 'power2.out' }, t + 0.06);
      tl.fromTo(el.querySelector('.back'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.34, ease: 'back.out(2)' }, t).to(el.querySelector('small'), { autoAlpha: 1, duration: 0.15 }, t + 0.08);
      if (!first) tl.fromTo(el.querySelector('strong'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.36, ease: 'back.out(2.2)' }, t + 0.03);
    };
    const covers = c.word('topics', 'covers');
    shows('engine', covers - 0.05, true); shows('battery', covers + 0.17); shows('whole', covers + 0.36);

    // Service contract: pay for the visits one by one and see which side is heavier.
    gsap.set(B, at(165, 66, 1, 15));
    tl.to(B, { ...whole, '--r': 0, duration: 0.52, ease: 'power3.out' }, T.two).to(A, { xPercent: -14, rotation: -2, duration: 0.45, ease: 'power2.out' }, T.two + 0.04);
    const beam = one('.beam'), pans = [one('.pan.left'), one('.pan.right')], visits = q('.visit'), left = -12;
    gsap.set(beam, { svgOrigin: '0 -32' }); gsap.set(pans[0], { svgOrigin: '-36 -32' }); gsap.set(pans[1], { svgOrigin: '36 -32' });
    const lean = (deg: number, t: number, duration: number, ease: string) => tl.to(beam, { rotation: deg, duration, ease }, t).to(pans, { rotation: -deg, duration, ease }, t);
    gsap.set(beam, { rotation: 0 }); gsap.set(pans, { rotation: 0 });
    tl.fromTo(one('.left .paper'), { y: -15, scale: tall ? 1.2 : 1.4, rotation: -7, transformOrigin: '50% 100%' }, { y: 0, scale: 1, rotation: 0, duration: 0.24, ease: 'power2.in' }, T.two + 0.25).fromTo(one('.left .paper'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, T.two + 0.25);
    lean(left, T.two + 0.48, 0.3, 'back.out(2)');
    const pays = c.word('topics', 'pays'), first = 6.42, gap = (pays - 0.02 - first) / (VISITS - 1), counted = one('.visits'), sum = one('.sum');
    const label = [counted, sum.parentElement!];
    tl.set(label, { autoAlpha: 0 }, 0).to(label, { autoAlpha: 1, duration: 0.15 }, first);
    visits.forEach((el, i) => {
      const land = first + i * gap;
      tl.fromTo(el, { y: tall ? -36 : -58, autoAlpha: 0 }, { y: 0, duration: 0.24, ease: 'power2.in' }, land - 0.24).to(el, { autoAlpha: 1, duration: 0.05 }, land - 0.23);
      tl.set(counted, { textContent: `${i + 1} visit${i ? 's' : ''}` }, land).set(sum, { textContent: Math.round((EACH_TIME / VISITS) * (i + 1)).toLocaleString('en-US') }, land);
      if (i < VISITS - 1) lean(left + (i + 1) * 1.6, land, Math.min(0.12, gap), 'power2.out');
    });
    lean(11, pays, 1.15, 'elastic.out(1, 0.42)');
    const off = c.word('topics', 'off');
    tl.fromTo(one('.stamp'), { scale: tall ? 1.45 : 1.9, rotation: 12, transformOrigin: '50% 50%' }, { scale: 1, rotation: -5, duration: 0.15, ease: 'power3.in' }, off - 0.1).fromTo(one('.stamp'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.04 }, off - 0.1);
    tl.to(one('.left .paper'), { y: 1.4, duration: 0.07, yoyo: true, repeat: 1 }, off + 0.05);
    tl.fromTo(arts[1], { scale: 0.98 }, { scale: 1.03, duration: T.three - T.two + 0.4, ease: 'none' }, T.two);

    // Range: the number hangs too high, so it comes down.
    gsap.set(C, at(44, -72, 1, -7));
    tl.to(C, { ...whole, '--r': 0, duration: 0.52, ease: 'power3.out' }, T.three).to(B, { yPercent: 12, rotation: 1.5, duration: 0.45, ease: 'power2.out' }, T.three + 0.04);
    const range = c.word('topics', 'range'), poster = c.word('topics', 'poster'), too = c.word('topics', 'too'), high = c.word('topics', 'high');
    tl.fromTo(one('.b-stand'), { yPercent: 105, rotation: 4 }, { yPercent: 0, rotation: 0, transformOrigin: '50% 100%', duration: 0.62, ease: 'back.out(1.35)' }, T.three + 0.28);
    tl.fromTo(one('.b-board .f-car'), { xPercent: 90 }, { xPercent: 0, duration: 0.7, ease: 'power3.out' }, T.three + 0.6).fromTo(one('.b-board .f-car'), { rotation: 0 }, { rotation: -1.4, transformOrigin: '30% 100%', duration: 0.12, yoyo: true, repeat: 1 }, T.three + 1.12);
    tl.fromTo(one('.b-test'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, range + 0.32);
    const aside = summerAt.left - 1.6 * u - plateAt.left - plateAt.width;
    // from above, and on a phone from the side: the title is above it there
    gsap.set(plate, { x: tall ? -28 * u : 0, y: tall ? -1.5 * u : -19 * u, rotation: tall ? 9 : -5, transformOrigin: '0% 0%' });
    tl.to(plate, { x: 0, y: 0, duration: 0.26, ease: 'power2.in' }, range - 0.12).to(plate, { rotation: 0, duration: 0.8, ease: 'elastic.out(1.2, 0.35)' }, range + 0.14);
    tl.set(one('.b-hole'), { autoAlpha: 0 }, 0).set(one('.b-hole'), { autoAlpha: 1 }, range + 0.4);
    count(p, one('.km'), 0, km.poster, range - 0.05, 0.6);
    tl.fromTo(one('.b-shine'), { xPercent: -160 }, { xPercent: 420, duration: 0.6, ease: 'power1.inOut' }, poster - 0.06);
    tl.to(one('.b-stand'), { scale: 1.025, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' }, poster);
    // one nail lets go, then the other
    tl.to(plate, { rotation: 24, duration: 0.3, ease: 'bounce.out' }, too - 0.1);
    const down = H * (tall ? 0.812 : 0.77) - plateAt.top, fall = high - 0.06;
    tl.to(plate, { y: down, duration: 0.62, ease: 'bounce.out' }, fall).to(plate, { x: aside, duration: 0.4, ease: 'power1.out' }, fall).to(plate, { rotation: 0, duration: 0.24, ease: 'power1.in' }, fall);
    const n = { v: km.poster }, kmEl = one('.km');
    tl.to(n, { v: km.summer, duration: 0.34, ease: 'power1.in', onUpdate: () => { kmEl.textContent = String(Math.round(n.v)); } }, fall);
    tl.to(one('.b-stand'), { rotation: -1.2, duration: 0.1, yoyo: true, repeat: 1 }, fall);
    tl.fromTo(summer, { autoAlpha: 0, x: -3 * u }, { autoAlpha: 1, x: 0, duration: 0.3, ease: 'back.out(1.6)' }, high + 0.26);
    tl.fromTo(arts[2], { scale: 0.98 }, { scale: 1.02, duration: T.small - T.three, ease: 'none' }, T.three);

    // ---------- 3. Each one takes a few minutes, and the checklist ----------
    const small = tall ? { s: 0.245, spots: [[17, 18.5], [17, 49], [17, 79.5]] } : { s: 0.29, spots: [[18.5, 32.5], [50, 32.5], [81.5, 32.5]] };
    tl.set([A, B], { ...whole }, T.small - 0.8).set(one('.b-paper'), { autoAlpha: 1 }, T.small - 0.8);
    gsap.set(one('.b-paper'), { autoAlpha: 0 });
    const zoom = tall ? [0.98, 1, 1] : [1.2, 1.08, 1.06];
    [C, B, A].forEach((el, k) => {
      const i = 2 - k, [x, y] = small.spots[i];
      tl.to(el, { ...at(x, y, small.s), '--r': 7, duration: 0.56, ease: 'back.out(1.25)' }, T.small + k * 0.05);
      tl.to(el.querySelector('.b-title'), { autoAlpha: 0, duration: 0.16 }, T.small);
      tl.to(arts[i], { ...(tall ? { y: -0.12 * H } : { x: -0.195 * W }), scale: zoom[i], duration: 0.5, ease: 'power2.inOut' }, T.small);
      // each one, in turn
      tl.to(el, { yPercent: y - 53, duration: 0.13, ease: 'power2.out', yoyo: true, repeat: 1 }, c.start(s) + 0.12 + i * 0.17);
    });
    const notes = q('.b-note'), few = c.word(s, 'few') - 0.08;
    tl.fromTo(q('.b-note strong'), { autoAlpha: 0, y: 2.4 * u }, { autoAlpha: 1, y: 0, duration: 0.36, ease: EASE, stagger: 0.09 }, T.small + 0.34);
    notes.forEach((el, i) => {
      const b = el.querySelector('p b')!, t = few + i * 0.1;
      tl.fromTo(b, { autoAlpha: 0, scale: 0.5, transformOrigin: '0% 60%' }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(2.4)' }, t);
      count(p, b.querySelector('span')!, 2, ARTICLES[i].minutes, t, 0.35);
      tl.fromTo(el.querySelector('.list'), { autoAlpha: 0, x: 1.4 * u }, { autoAlpha: 1, x: 0, duration: 0.3, ease: EASE }, t + 0.25);
    });
    // the first card turns over, the page underneath falls away
    const [sx, sy] = small.spots[0], half = { x: (sx / 100) * W - slabAt.x, y: (sy / 100) * H - slabAt.y };
    tl.to(A, { rotationY: 90, scale: small.s * 1.25, duration: 0.2, ease: 'power2.in' }, T.turn).set(A, { autoAlpha: 0 }, T.turn + 0.2);
    gsap.set(slab, { ...half, scale: (small.s * 1.25 * H) / slabAt.height, rotationY: -90, transformPerspective: deep, autoAlpha: 0 });
    tl.set(slab, { autoAlpha: 1 }, T.turn + 0.2).to(slab, { x: 0, y: 0, scale: 1, rotationY: 0, duration: 0.46, ease: 'back.out(1.2)' }, T.turn + 0.2);
    tl.to(notes, { autoAlpha: 0, y: 3 * u, duration: 0.2, ease: 'power1.in', stagger: 0.03 }, T.turn);
    [B, C].forEach((el, i) => tl.to(el, { yPercent: 95, rotation: i ? 14 : -9, duration: 0.42, ease: 'power2.in' }, T.turn + 0.03 + i * 0.05).set(el, { autoAlpha: 0 }, T.turn + 0.6));
    tl.to(one('.b-paper'), { yPercent: 124, rotation: 11, '--r': 5, transformOrigin: '30% 50%', duration: 0.56, ease: 'power2.in' }, T.turn + 0.04);
    // the ticks, one on each beat
    const done = one('.b-list .done'), untick = one('.untick');
    // like on the page, "Untick all" is only there once something is ticked
    gsap.set(one('.print'), { x: untick.offsetWidth + 2.6 * u }); gsap.set(untick, { autoAlpha: 0 });
    tl.to(one('.print'), { x: 0, duration: 0.22, ease: 'power2.out' }, tickAt[0] + 0.05).to(untick, { autoAlpha: 1, duration: 0.18 }, tickAt[0] + 0.12);
    gsap.set(q('.tickbox path'), { strokeDasharray: 24, strokeDashoffset: 24 });
    ticks.forEach((el, i) => {
      const t = tickAt[i] + 0.04;
      tl.to(el, { backgroundColor: 'var(--accent)', boxShadow: 'inset 0 0 0 0px var(--fill)', duration: 0.08 }, t).to(el, { scale: 1.22, duration: 0.09, ease: 'power2.out', yoyo: true, repeat: 1 }, t);
      tl.to(el.querySelector('path'), { strokeDashoffset: 0, duration: 0.16, ease: 'power2.out' }, t + 0.03).to(rows[i].querySelector('span'), { color: 'var(--ink-2)', x: 0.6 * u, duration: 0.16 }, t);
      tl.set(done, { textContent: i < 5 ? `${i + 1} of 6 done` : 'All done' }, t).to(done, { scale: 1.12, transformOrigin: '0% 50%', duration: 0.07, yoyo: true, repeat: 1 }, t);
    });
    // the same car drives out from behind its list and stops at the dealer
    const there = one('.b-there'), sign = one('.b-dealer > div'), dealer = c.word(s, 'dealer');
    gsap.set(there, { x: -(tall ? 46 : 50) * u, autoAlpha: 0 });
    tl.set(there, { autoAlpha: 1 }, T.turn + 0.62).to(there, { x: 0, duration: 0.92, ease: 'power3.out' }, T.turn + 0.72);
    tl.to(there, { rotation: 1, transformOrigin: '80% 100%', duration: 0.13, ease: 'power2.out' }, dealer - 0.42).to(there, { rotation: 0, duration: 0.8, ease: 'elastic.out(1.2, 0.35)' }, dealer - 0.29);
    gsap.set(sign, { yPercent: 130, rotation: -12, transformOrigin: '50% 100%' });
    tl.to(sign, { yPercent: 0, duration: 0.36, ease: 'back.out(1.7)' }, dealer - 0.24).to(sign, { rotation: 0, duration: 0.7, ease: 'elastic.out(1.3, 0.34)' }, dealer - 0.12);

    // ---------- 4. A word you do not know ----------
    const morph = (to: ReturnType<typeof box>) => ({ left: to.left, top: to.top, width: to.width, height: to.height });
    tl.to([one('.b-list h3'), ...rows, one('.b-list p')], { autoAlpha: 0, y: 2 * u, duration: 0.16, ease: 'power1.in', stagger: 0.016 }, T.bubble - 0.12);
    tl.to(slab, { ...morph(bubble), duration: 0.5, ease: 'back.out(1.5)' }, T.bubble + 0.06);
    const tail = one('.b-tail');
    tl.fromTo(tail, { scale: 0, autoAlpha: 0, transformOrigin: tall ? '50% 0%' : '0% 50%' }, { scale: 1, autoAlpha: 1, duration: 0.34, ease: 'back.out(2.4)' }, T.bubble + 0.36);
    const words = q('.b-word > span'), say = [T.bubble + 0.18, c.word('word', "Don't") - 0.1, c.word('word', 'know') - 0.03, c.word('word', 'word') - 0.04], last = words.length - 1;
    gsap.set(words, { yPercent: 110 });
    words.forEach((el, i) => {
      tl.to(el, { yPercent: 0, duration: i === last ? 0.4 : 0.2, ease: i === last ? 'back.out(1.8)' : 'power3.out' }, say[i]);
      if (i < last) tl.to(el, { yPercent: -110, duration: 0.16, ease: 'power2.in' }, say[i + 1] - 0.06);
      if (i) tl.to(slab, { scale: 1.01 + i * 0.01, duration: 0.09, ease: 'power2.out', yoyo: true, repeat: 1 }, say[i] + 0.05);
      tl.to(sign, { rotation: i % 2 ? -5 : 5, duration: 0.1, yoyo: true, repeat: 1, ease: 'sine.inOut' }, say[i] + 0.04);
    });
    const huh = one('.b-huh');
    tl.fromTo(huh, { autoAlpha: 0, scale: 0.2, rotation: 40, transformOrigin: '50% 100%' }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.9)' }, say[last] + 0.12);

    // nobody at the dealer explains it, so the glass comes out
    const away = c.end('word') - 1.72;
    tl.to(there, { rotation: -1.6, transformOrigin: '20% 100%', duration: 0.18, ease: 'power2.out' }, away).to(there, { x: 62 * u, duration: 0.55, ease: 'power2.in' }, away + 0.06).set(there, { autoAlpha: 0 }, away + 0.62);
    tl.to(sign, { yPercent: 135, rotation: 14, duration: 0.34, ease: 'back.in(1.4)' }, away + 0.22).to(tail, { scale: 0, duration: 0.2, ease: 'power2.in' }, away + 0.3);
    tint(p, { '--h': PAINT.lilac[0], '--c': PAINT.lilac[1] }, away + 0.1, 0.7);
    // the glass goes over the word from the back to the front, and the letters swell under it
    const L = T.search, big = tall ? 4.3 : 5.4, over = (share: number) => from0 + wide * share - glassAt.width / 2, sweep = L - 0.4;
    gsap.set(glass, { x: over(1.15), y: 15 * u, scale: big, rotation: 50, autoAlpha: 0 }); gsap.set(ring, { color: 'var(--fill)' });
    tl.to(glass, { autoAlpha: 1, duration: 0.1 }, sweep - 0.3).to(glass, { x: over(0.86), y: 1.1 * u, rotation: 0, duration: 0.32, ease: 'power2.out' }, sweep - 0.3).to(glass, { x: over(0.02), duration: 0.42, ease: 'sine.in' }, sweep + 0.02);
    [...letters].reverse().forEach((el, i) => tl.to(el, { scale: 1.3, duration: 0.13, ease: 'sine.out', yoyo: true, repeat: 1 }, sweep - 0.08 + i * 0.12));
    // look it up: everything shrinks into the search box
    const word = one('.b-word'), fit = (tall ? 3.6 : 3.8) / (tall ? 11 : 13);
    tl.to(slab, { ...morph(search), duration: 0.5, ease: 'back.out(1.15)' }, L);
    tl.to(word, { scale: fit, x: (tall ? 3.6 : 3.4) * u, transformOrigin: '0% 50%', duration: 0.46, ease: 'back.out(1.1)' }, L).to(glass, { x: 2.4 * u, y: 0, scale: 1, duration: 0.46, ease: 'back.out(1.1)' }, L).to(ring, { color: 'var(--ink)', duration: 0.3 }, L + 0.1).to(one('.b-lens circle'), { fillOpacity: 0, duration: 0.3 }, L + 0.1);
    // the question mark falls apart, and this time the coin stays
    tl.to(q('.b-huh .b-hook'), { rotation: 70, y: 5 * u, autoAlpha: 0, transformOrigin: '50% 100%', duration: 0.3, ease: 'power2.in' }, L - 0.06);
    const out = { x: bubble.left + (huhAt.x - slabAt.left) - keptAt.x, y: bubble.y + (huhAt.y - slabAt.y) - keptAt.y };
    gsap.set(kept, { ...out, autoAlpha: 0, rotation: tall ? -720 : spin(out.x) });
    tl.set(huhCoin, { autoAlpha: 0 }, L - 0.06).set(kept, { autoAlpha: 1 }, L - 0.06);
    if (tall) tl.to(kept, { y: -9 * u, duration: 0.34, ease: 'power2.out' }, L - 0.06).to(kept, { y: 0, duration: 0.85, ease: 'bounce.out' }, L + 0.28).to(kept, { x: 0, rotation: 0, duration: 1.1, ease: 'power2.out' }, L - 0.06);
    else tl.to(kept, { y: 0, duration: 0.8, ease: 'bounce.out' }, L - 0.06).to(kept, { x: 0, rotation: 0, duration: 1.36, ease: 'power2.out' }, L - 0.02);
    const gloss = c.word('word', 'glossary');
    tl.fromTo(one('.b-found'), { clipPath: 'inset(0% -6% 100% -6%)', y: -5 * u }, { clipPath: 'inset(0% -6% -14% -6%)', y: 0, duration: 0.5, ease: EASE }, L + 0.27);
    tl.set(one('.b-found'), { autoAlpha: 0 }, 0).set(one('.b-found'), { autoAlpha: 1 }, L + 0.27);
    tl.fromTo(q('.b-found h3, .b-found dl > div'), { autoAlpha: 0, y: -1.6 * u }, { autoAlpha: 1, y: 0, duration: 0.34, ease: 'back.out(1.6)', stagger: 0.1 }, L + 0.36);
    tl.fromTo(q('.b-gloss b'), { yPercent: 115, rotation: 4 }, { yPercent: 0, rotation: 0, duration: 0.5, ease: 'back.out(1.5)', stagger: 0.08 }, gloss - 0.16);
  },
};
export default scene;
