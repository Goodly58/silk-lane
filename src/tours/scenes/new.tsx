import gsap from 'gsap';
import { CircleSlash, Store, Tag, type LucideIcon } from 'lucide-react';
import { priceText } from '@/components/CarCard';
import { PAINT, paintStyle } from '@/lib/paint';
import type { Loaded } from '@/stores';
import newsJson from '../../../data/news.json';
import { Cast, count, Cursor, EASE, Film, paintOf } from '../kit';
import type { TourScene } from '../types';
import './new.css';

interface News { date: string; kind: string; title: string; text?: string; car?: string; brand?: string; noted?: boolean }
const NEWS = newsJson.items as News[], TODAY = newsJson.checked.slice(0, 10);
/** The visitor in the film was here on this day, so what has a later date is marked as new, just as on the page. */
const LAST = '2026-11-30';
const FRESH = NEWS.filter((n) => n.kind !== 'soon' && n.date > LAST && n.date <= (n.date.length > 7 ? TODAY : TODAY.slice(0, 7))).length;
const line = (kind: string, car: string) => NEWS.find((n) => n.kind === kind && n.car === car) ?? NEWS.find((n) => n.kind === kind && n.car)!;
const GONE = line('gone', 'byd-han'), PRICE = line('price', 'geely-ex5'), BRAND = line('brand', 'lepas-l8');
/** On the page "Coming soon" stands between the newest cars and the list, so it goes by on the way down. */
const AHEAD = NEWS.filter((n) => n.kind === 'soon' && n.car), SOON = ['geely-m9', 'jetour-g700-topfire'].map((id, i) => AHEAD.find((n) => n.car === id) ?? AHEAD[i]).filter(Boolean);
/** The order of the page: newest first. */
const ROWS: { n: News; key: string; label: string; Icon: LucideIcon }[] = [
  { n: GONE, key: 'gone', label: 'No longer sold', Icon: CircleSlash }, { n: PRICE, key: 'price', label: 'Price', Icon: Tag }, { n: BRAND, key: 'brand', label: 'Brand', Icon: Store },
];
const say = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso.padEnd(10, '-01')}T00:00:00`).toLocaleDateString('en-GB', o);
const monthYear = (iso: string) => say(iso.slice(0, 7), { month: 'long', year: 'numeric' });
const dayMonth = (iso: string) => say(iso, { day: 'numeric', month: 'long' });
const when = (n: News) => (n.date.length > 7 ? `${n.noted ? 'Noticed on ' : ''}${dayMonth(n.date)}` : n.noted ? `Noticed in ${say(n.date, { month: 'long' })}` : monthYear(n.date));
/** "The 2027 Geely EX5 starts at AED 114,900" and "It was AED 99,900. The new one ..." */
const [, PRICE_LEAD, PRICE_NOW] = PRICE.title.match(/^(.*?) AED ([\d,]+)/) ?? ['', PRICE.title, ''];
const [PRICE_WAS, PRICE_OLD] = PRICE.text?.match(/[^.]*AED ([\d,]+)\./) ?? ['', PRICE_NOW];
const [BRAND_NAME, ...BRAND_REST] = BRAND.title.split(', ');
const [, GONE_WHO, GONE_WHAT] = GONE.title.match(/^(.*?) (has .*)$/) ?? ['', GONE.title, ''];

/** The same cars as the strip on the page: on sale, newest first, and only with a real picture. */
const newest = (data: Loaded) => data.cars.filter((c) => c.raw.uae_launch && c.status === 'sale' && data.pics[c.id]?.hero)
  .sort((a, b) => b.raw.uae_launch!.localeCompare(a.raw.uae_launch!) || a.name.localeCompare(b.name)).slice(0, 7);

const Kind = ({ i, children }: { i: 0 | 1 | 2; children?: React.ReactNode }) => { const { Icon, label } = ROWS[i]; return <p className="kind"><Icon className="i" /><strong>{label}</strong>{children}</p>; };

const scene: TourScene = {
  view: ({ data, tall }) => (
    <Film tall={tall} className="t-new" style={paintStyle(PAINT.sky)}>
      <div className="sheet" />
      <div className="top">
        <h2 className="f-h just"><span>Just</span> <span>arrived</span></h2>
        <div className="strip"><div className="zoom"><div className="belt">
          {newest(data).map((c, i) => (
            <div key={c.id} className="bay paint" style={{ ...paintOf(data, c.id), '--i': i } as React.CSSProperties}>
              <p className="on"><span className="mark">{monthYear(c.raw.uae_launch!)}</span></p>
              <Cast data={data} id={c.id} />
              <div className="who"><strong className="f-t">{c.name}</strong><p>{priceText(c)}</p></div>
            </div>
          ))}
        </div></div></div>
      </div>

      <div className="soon">
        <h2 className="f-h">Coming soon</h2>
        {SOON.slice(0, tall ? 1 : 2).map((n) => (
          <div key={n.title} className="next paint" style={paintOf(data, n.car!)}>
            <Cast data={data} id={n.car!} />
            <p>{monthYear(n.date)}</p>
            <h3 className="f-t">{n.title}</h3>
          </div>
        ))}
      </div>

      <div className="list">
        <div className="head">
          <h2 className="f-h all">Everything that changed</h2>
          <p className="since"><strong><b className="n">{FRESH}</b> things new</strong> <span className="mark">since your last visit on {dayMonth(LAST)}</span></p>
        </div>
        <div className="rows">
          {ROWS.map(({ n, key }, i) => (
            <div key={key} className="row paint" data-row={key} style={paintOf(data, n.car!)}>
              <span className="slot" />
              <div className="txt">
                <Kind i={i as 0 | 1 | 2}><span className="when mark">{when(n)}</span>{n.date > LAST && <b className="fresh">New to you</b>}</Kind>
                <h3 className="f-t"><span className="ttl">{n.title}</span></h3>
              </div>
            </div>
          ))}
        </div>

        <div className="world paint" data-world="price" style={paintOf(data, PRICE.car!)}>
          <div className="f-floor" />
          <Cast data={data} id={PRICE.car!} />
          <div className="rig">
            <svg className="string" viewBox="0 0 10 100" preserveAspectRatio="none"><path d="M5 0V100" /></svg>
            <div className="tag">
              <svg className="shape" viewBox="0 0 400 330" preserveAspectRatio="none"><path fillRule="evenodd" d="M92 6H308Q318 6 326 13L388 66Q396 73 396 84V300Q396 326 370 326H30Q4 326 4 300V84Q4 73 12 66L74 13Q82 6 92 6zM200 24a16 16 0 1 0 0.1 0z" /></svg>
              <div className="tag-in">
                <Kind i={1} />
                <div className="lead"><p className="f-t old">{data.byId[PRICE.car!]?.name}</p><p className="f-t now">{PRICE_LEAD}</p></div>
                <p className="f-h amount"><small>AED</small> <span className="old">{PRICE_OLD}</span><span className="now">{PRICE_NOW}</span></p>
                <p className="was">{PRICE_WAS}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="world paint" data-world="brand" style={paintOf(data, BRAND.car!)}>
          <div className="f-floor" />
          <Cast data={data} id={BRAND.car!} />
          <div className="awning">{Array.from({ length: tall ? 7 : 11 }, (_, i) => <i key={i} />)}</div>
          <div className="sign">
            <Kind i={2} />
            <p className="f-h word">{BRAND_NAME.split('').map((l, i) => <span key={i}>{l}</span>)}</p>
            <p className="f-t rest">{BRAND_REST.join(', ')}</p>
          </div>
        </div>

        <div className="world paint" data-world="gone" style={paintOf(data, GONE.car!)}>
          <div className="f-floor" />
          <svg className="spot" viewBox="0 0 640 130" preserveAspectRatio="none"><path d="M10 122 96 10H544L630 122" /></svg>
          <Cast data={data} id={GONE.car!} large />
          <div className="bye">
            <Kind i={0} />
            <p className="f-h"><span className="b1">{GONE_WHO}</span> <span className="b2">{GONE_WHAT}</span></p>
          </div>
        </div>
        <span className="stamp"><CircleSlash /></span>
      </div>
      <Cursor />
    </Film>
  ),

  play: ({ tl, q, root, clock: c, tall }) => {
    const one = (s: string) => q(s)[0], W = root.clientWidth, H = root.clientHeight, u = tall ? Math.min(W * 0.0205, H * 0.0164) : W * 0.01;
    /** Where something stands on the stage before anything has moved. */
    const box = (el: HTMLElement) => {
      let left = 0, top = 0, e: HTMLElement | null = el;
      while (e && e !== root) { left += e.offsetLeft; top += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
      return { left, top, width: el.offsetWidth, height: el.offsetHeight };
    };
    /** A car that is shoved: it lags behind, swings back and settles. "way" is 1 when the ground moves to the right. */
    const jolt = (els: Element[] | Element, t: number, way: number, k = 1, stagger = 0.03) => tl.to(els, {
      keyframes: [{ x: -1.8 * u * way * k, rotate: -1.4 * way * k, duration: 0.14, ease: 'power2.out' }, { x: 0.6 * u * way * k, rotate: 0.8 * way * k, duration: 0.2, ease: 'sine.inOut' }, { x: 0, rotate: 0, duration: 0.24, ease: 'sine.inOut' }],
      stagger,
    }, t);

    /** The camera keeps creeping closer to a car while the voice finishes its sentence. */
    const creep = (el: Element, from: number, to: number, scale = 1.04) => tl.fromTo(el.querySelector('.car'), { scale: 1 }, { scale, duration: to - from, ease: 'none', immediateRender: false }, from);

    // Everything is measured first, then put in its opening place.
    const top = one('.top'), list = one('.list'), strip = one('.strip'), zoom = one('.zoom'), belt = one('.belt');
    const S = box(strip), bw = one('.bay').offsetWidth, big = Math.min(W / (tall ? 1.42 : 3) / bw, (H * 0.94) / S.height), full = { left: 0, top: 0, width: W, height: H, borderRadius: 0 };
    const ttl = q('.row .ttl').map(box), slots = Object.fromEntries(['gone', 'price', 'brand'].map((k) => [k, { ...box(one(`[data-row=${k}] .slot`)), borderRadius: 1.8 * u }]));
    const world = (k: string) => one(`[data-world=${k}]`), carOf = (k: string) => one(`[data-world=${k}] .f-car`);
    const SMALL = { left: '7%', width: '86%', bottom: '12%' };
    const middle = (n: number, bottom: string) => ({ left: `${50 - (50 * n * u) / W}%`, width: `${(100 * n * u) / W}%`, bottom });
    const BIG: Record<string, typeof SMALL> = tall
      ? { price: middle(37.5, '6.5%'), brand: middle(38, '6.5%'), gone: middle(42, '19%') }
      : { price: { left: '47.5%', width: '48.5%', bottom: '11%' }, brand: { left: '46.5%', width: '49%', bottom: '11%' }, gone: middle(52, '15%') };

    // The big sign ends up as the small one in front of "No longer sold". The window may still be growing, so what is measured on the screen is scaled back.
    const icon = one('[data-row=gone] .kind svg'), stamp = one('.stamp'), P = box(stamp);
    const fly = (() => {
      const r = icon.getBoundingClientRect(), p = icon.parentElement!, k = p.getBoundingClientRect(), b = box(p), z = W / root.getBoundingClientRect().width;
      return { x: b.left + (r.left + r.width / 2 - k.left) * z - P.left - P.width / 2, y: b.top + (r.top + r.height / 2 - k.top) * z - P.top - P.height / 2, scale: (r.width * z) / P.width };
    })();
    const soon = one('.soon'), way = H + soon.offsetHeight;

    gsap.set(strip, full);
    gsap.set(zoom, { scale: big, transformOrigin: '0 0', y: (H - S.height * big) / 2 });
    gsap.set(belt, { x: -4 * bw });
    gsap.set(soon, { y: H });
    gsap.set(list, { y: way });
    gsap.set(one('.since'), { y: 12 * u });
    gsap.set(q('.just span'), { y: -14 * u });
    gsap.set(q('.mark, .ttl'), { '--p': 0 });
    gsap.set(q('.fresh, .rig, .awning, .sign, .bye, .spot, .stamp, .was, .now'), { autoAlpha: 0 });
    for (const k of ['gone', 'price', 'brand']) { gsap.set(world(k), slots[k]); gsap.set(carOf(k), SMALL); }

    // 1. Arrivals. Every new car takes the first place and shoves the others along.
    const cars = q('.bay .f-car');
    const push = (to: number, t: number) => { tl.to(belt, { x: -to * bw, duration: 0.6, ease: 'back.out(1.25)' }, t); jolt(cars.slice(to, to + 5), t + 0.03, 1, 1, 0.035); };
    const the = c.word('arrivals', 'latest');
    push(3, the - 0.2);
    push(2, c.word('arrivals', 'cars') + 0.02);
    push(1, c.word('arrivals', 'UAE') - 0.32);
    // The picture steps back: these colours are the strip at the top of the page.
    const back = c.word('arrivals', 'at') - 0.3;
    tl.to(strip, { ...S, borderRadius: tall ? 0 : 3.6 * u, duration: 0.8, ease: 'power3.inOut' }, back).to(zoom, { scale: 1, y: 0, duration: 0.8, ease: 'power3.inOut' }, back);
    tl.to(q('.just span'), { y: 0, duration: 0.6, ease: 'back.out(1.5)', stagger: 0.09 }, back + 0.3);
    const first = c.word('arrivals', 'newest') - 0.12;
    tl.to(belt, { x: 0, duration: 0.65, ease: 'back.out(1.25)' }, first);
    jolt(cars.slice(1, 5), first + 0.04, 1, 1.3, 0.04);
    tl.from(cars[0], { x: -20 * u, duration: 0.75, ease: 'power3.out' }, first).to(cars[0], { rotate: 1.6, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' }, first + 0.5);
    const won = c.word('arrivals', 'first') - 0.04;
    tl.to(one('.bay .mark'), { '--p': 1, duration: 0.35, ease: 'power2.out' }, won).to(one('.bay .on'), { scale: 1.12, transformOrigin: '0 50%', duration: 0.22, ease: 'back.out(2)' }, won).to(one('.bay .on'), { scale: 1, duration: 0.3, ease: 'power2.inOut' }, won + 0.36);
    creep(cars[0], won, won + 1.1, 1.035);

    // 2. Below them: the page scrolls past "Coming soon" to the list, and three of its lines open up one after the other.
    const down = c.start('feed') - 0.56, SCROLL = { duration: 1.08, ease: 'power2.inOut' };
    tl.to(top, { y: -way, ...SCROLL }, down).to(soon, { y: H - way, ...SCROLL }, down).to(list, { y: 0, ...SCROLL }, down);
    jolt(q('.next .f-car'), down + 0.42, -1, 0.8, 0);
    tl.from(q('.row .txt'), { y: 3 * u, duration: 0.6, ease: 'power3.out', stagger: 0.05 }, down + 0.62);

    const open = (k: string, t: number, d = 0.55) => {
      tl.set(world(k), { zIndex: 4 }, t).to(world(k), { ...full, duration: d, ease: 'power3.inOut' }, t);
      tl.fromTo(carOf(k), SMALL, { ...BIG[k], duration: d, ease: 'power3.inOut', immediateRender: false }, t);
    };
    // Price: the tag drops on its string, then turns over to show the new price.
    const price = c.word('feed', 'price'), changes = c.word('feed', 'changes');
    open('price', price - 0.43);
    tl.set(one('.rig'), { autoAlpha: 1 }, price - 0.13).fromTo(one('.rig'), { y: -46 * u }, { y: 0, duration: 0.5, ease: 'back.out(1.35)' }, price - 0.13);
    tl.fromTo(one('.rig'), { rotate: 9 }, { keyframes: [-5, 3.4, -2.4, 1.6, -1, 0.5].map((rotate) => ({ rotate, duration: 0.29, ease: 'sine.inOut' })) }, price - 0.11);
    tl.to(one('.tag'), { rotationY: 90, transformPerspective: 210 * u, duration: 0.15, ease: 'power1.in' }, changes - 0.05)
      .set(q('.old'), { autoAlpha: 0 }, changes + 0.1).set(q('.now'), { autoAlpha: 1 }, changes + 0.1)
      .fromTo(one('.tag'), { rotationY: -90 }, { rotationY: 0, duration: 0.5, ease: 'back.out(1.9)', immediateRender: false }, changes + 0.1);
    tl.fromTo(one('.was'), { autoAlpha: 0, y: 1.6 * u }, { autoAlpha: 1, y: 0, duration: 0.35, ease: EASE }, changes + 0.32);
    jolt(carOf('price'), changes + 0.08, 1, 0.7);
    creep(carOf('price'), price, price + 1.8);

    // The other two wait out of sight while the first one covers the list.
    const swap = price + 0.4;
    for (const k of ['brand', 'gone']) { tl.set(world(k), { ...full, zIndex: k === 'brand' ? 5 : 6, ...(k === 'brand' ? { x: W } : { y: H }) }, swap).set(carOf(k), BIG[k], swap); }

    // New brand: the car drives in, the awning of its showroom rolls out, the name goes up.
    const brand = c.word('feed', 'new') - 0.22;
    // each world tucks a few pixels under the next one, so no gap ever shows between them
    tl.to(world('price'), { x: 4 - W, duration: 0.55, ease: 'power3.inOut' }, brand).to(world('brand'), { x: 0, duration: 0.55, ease: 'power3.inOut' }, brand);
    tl.fromTo(carOf('brand'), { x: 46 * u }, { x: 0, duration: 1, ease: 'power3.out', immediateRender: false }, brand + 0.12).to(carOf('brand'), { rotate: -1.3, duration: 0.15, yoyo: true, repeat: 1, ease: 'sine.inOut' }, brand + 0.72);
    tl.set(q('.awning, .sign'), { autoAlpha: 1 }, brand);
    tl.fromTo(q('.awning i'), { yPercent: -125 }, { yPercent: 0, duration: 0.5, ease: 'back.out(1.9)', stagger: 0.028 }, brand + 0.24);
    tl.fromTo(q('.word span'), { yPercent: 118, rotate: 9 }, { yPercent: 0, rotate: 0, duration: 0.55, ease: 'back.out(1.6)', stagger: 0.045 }, brand + 0.3);
    tl.fromTo([one('.sign .kind'), one('.sign .rest')], { autoAlpha: 0, x: -3 * u }, { autoAlpha: 1, x: 0, duration: 0.4, ease: EASE, stagger: 0.12 }, brand + 0.5);

    creep(carOf('brand'), brand + 0.7, brand + 2);

    // No longer sold: the car drives away and leaves an empty place.
    const gone = c.word('feed', 'cars') - 0.3, no = c.word('feed', 'no'), sold = c.word('feed', 'sold');
    tl.to(world('brand'), { y: 4 - H, duration: 0.55, ease: 'power3.inOut' }, gone).to(world('gone'), { y: 0, duration: 0.55, ease: 'power3.inOut' }, gone);
    tl.set(q('.bye, .spot'), { autoAlpha: 1 }, gone);
    tl.fromTo(carOf('gone'), { y: -2.4 * u }, { y: 0, duration: 0.45, ease: 'bounce.out', immediateRender: false }, gone + 0.42);
    tl.fromTo(one('.b1'), { y: 3 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: EASE }, gone + 0.35);
    tl.fromTo(one('.bye .kind'), { scale: 0.7, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' }, no - 0.05);
    tl.to(carOf('gone'), { x: -2.4 * u, rotate: 0.7, duration: 0.24, ease: 'power2.out' }, no).to(carOf('gone'), { x: W / 2 + 33 * u, rotate: -1.5, duration: 0.54, ease: 'power2.in' }, no + 0.24);
    tl.fromTo(one('.b2'), { y: 3 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: EASE }, no + 0.28);
    const ring = stamp.querySelector('circle')!, bar = stamp.querySelector('line, path')! as SVGGeometryElement, ringLen = 2 * Math.PI * 10, barLen = bar.getTotalLength();
    gsap.set(ring, { strokeDasharray: ringLen, strokeDashoffset: ringLen, fillOpacity: 0 });
    gsap.set(bar, { strokeDasharray: barLen, strokeDashoffset: barLen, opacity: 0 });
    tl.set(stamp, { autoAlpha: 1 }, sold).to(ring, { strokeDashoffset: 0, fillOpacity: 1, duration: 0.32, ease: 'power2.inOut' }, sold).set(bar, { opacity: 1 }, sold + 0.3).to(bar, { strokeDashoffset: 0, duration: 0.12, ease: 'power2.out' }, sold + 0.3);
    tl.fromTo(stamp, { scale: 0.86 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, sold + 0.28);

    // 3. The empty place folds back into its line, and the whole list is there again.
    const every = c.word('date', 'Every'), fold = every - 0.42;
    tl.set([world('price'), world('brand')], { x: 0, y: 0, zIndex: 1 }, no).set(q('.rig, .awning, .sign'), { autoAlpha: 0 }, no);
    for (const k of ['price', 'brand']) tl.set(world(k), slots[k], no).set(carOf(k), SMALL, no).set(carOf(k).querySelector('.car'), { scale: 1 }, no);
    tl.to(q('.bye, .spot'), { autoAlpha: 0, duration: 0.2 }, fold);
    tl.to(world('gone'), { ...slots.gone, duration: 0.62, ease: 'power3.inOut' }, fold).set(world('gone'), { zIndex: 1 }, fold + 0.62);
    // the sign rolls over to its line, and the picture of the car goes back into its frame
    const land = fold + 0.68;
    tl.set(icon, { autoAlpha: 0 }, no).to(stamp, { x: fly.x, rotate: -180, duration: land - fold, ease: 'power2.inOut' }, fold).to(stamp, { y: fly.y, scale: fly.scale, duration: land - fold, ease: 'power3.inOut' }, fold).to(ring, { fillOpacity: 0, duration: 0.3 }, land - 0.3);
    tl.set(stamp, { autoAlpha: 0 }, land).set(icon, { autoAlpha: 1 }, land).fromTo(icon, { scale: 1.28 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', immediateRender: false }, land);
    tl.set(carOf('gone'), { ...SMALL, x: 0, rotate: 0, y: 12 * u }, every).to(carOf('gone'), { y: 0, duration: 0.5, ease: 'back.out(1.5)' }, every + 0.06);
    const txt = q('.row .txt'), tiles = ['gone', 'price', 'brand'].map(world), pics = ['gone', 'price', 'brand'].map(carOf);
    tl.set(txt, { autoAlpha: 0 }, no).fromTo(txt, { autoAlpha: 0, x: 4 * u }, { autoAlpha: 1, x: 0, duration: 0.42, ease: 'power3.out', stagger: 0.15, immediateRender: false }, every - 0.08);
    jolt(pics.slice(1), every + 0.14, 1, 0.35, 0.15);

    // A date and a link on every line.
    const date = c.word('date', 'date'), link = c.word('date', 'link');
    tl.to(q('.when'), { '--p': 1, duration: 0.3, ease: 'power2.out', stagger: 0.1 }, date - 0.06);
    const cur = one('.f-cursor'), at = (i: number, dx: number) => ({ x: ttl[i].left + ttl[i].width * dx, y: ttl[i].top + ttl[i].height * 0.94 });
    gsap.set(cur, { autoAlpha: 0, x: W * 0.8, y: H * 0.98 });
    tl.to(cur, { autoAlpha: 1, ...at(0, 0.8), duration: 0.5, ease: 'power2.inOut' }, link - 0.55).to(cur, { ...at(1, 0.72), duration: 0.24, ease: 'sine.inOut' }, link + 0.08).to(cur, { ...at(2, 0.78), duration: 0.24, ease: 'sine.inOut' }, link + 0.34).to(cur, { autoAlpha: 0, x: W * 0.9, y: H * 1.02, duration: 0.4, ease: 'power2.in' }, link + 0.66);
    q('.ttl').forEach((el, i) => tl.to(el, { '--p': 1, duration: 0.26, ease: 'power2.out' }, link - 0.06 + i * 0.25));

    // What changed since the last visit.
    const so = c.word('date', 'so'), changed = c.word('date', 'changed'), since = c.word('date', 'since');
    tl.to(one('.all'), { y: -12 * u, duration: 0.56, ease: 'power3.inOut' }, so - 0.04).to(one('.since'), { y: 0, duration: 0.56, ease: 'power3.inOut' }, so - 0.04);
    count({ tl, q, root, clock: c, tall }, one('.n'), 0, FRESH, so + 0.22, changed - so - 0.22, (n) => String(Math.max(2, Math.round(n))));
    // the marks have done their work, so only what is new stands out
    tl.to(q('.when'), { '--p': 0, duration: 0.26, ease: 'power2.in', stagger: 0.06 }, so + 0.4).to(q('.ttl'), { '--p': 0, duration: 0.26, ease: 'power2.in', stagger: 0.06 }, so + 0.4);
    q('.fresh').forEach((el, i) => {
      const t = changed + i * 0.16, tile = tiles[i];
      tl.fromTo(el, { autoAlpha: 0, scale: 0.3, rotate: -9 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.45, ease: 'back.out(2.6)' }, t);
      tl.to(tile, { y: -1.1 * u, duration: 0.16, ease: 'power2.out' }, t).to(tile, { y: 0, duration: 0.5, ease: 'bounce.out' }, t + 0.16);
    });
    tl.to([one('[data-row=brand] .txt'), world('brand')], { opacity: 0.6, duration: 0.5, ease: 'power1.inOut' }, changed + 0.3);
    tl.to(one('.since .mark'), { '--p': 1, duration: c.word('date', 'looked') - since + 0.2, ease: 'power1.out' }, since - 0.04);
    tl.to(list, { scale: 1.03, transformOrigin: '30% 45%', duration: c.duration - every, ease: 'sine.in' }, every);
    // a last nod from the new lines
    jolt(pics.slice(0, 2), c.word('date', 'looked') + 0.1, -1, 0.35, 0.12);
  },
};
export default scene;
