/** The market on one line: every second-hand ad is a mark, and the visitor's quote slides along the same scale. */
import { ExternalLink } from 'lucide-react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { Popover } from 'radix-ui';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react';
import { aed, clamp, int } from '@/lib/format';
import type { Ad, Yardstick } from '@/lib/market';
import { adUrl, againstNew, aimFor, countKinds, dodge, domain, kmText, markKind, MID, ODD, stepFor, ticks, trimOfAd, warrantyText, zones, type QuoteCar, type QuoteTrim, type Verdict } from './model';

const useIsoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;
function useWidth(start: number) {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(start);
  useIsoLayout(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => set(Math.round(el.clientWidth) || start), ro = new ResizeObserver(read);
    read();
    ro.observe(el);
    return () => ro.disconnect();
  }, [start]);
  return [ref, w] as const;
}

/** width in pixels that a zone needs for its words */
const room = (text: string) => text.length * 7.6 + 24;
interface Props { car: QuoteCar; trim: QuoteTrim; k: Yardstick; quote: number | null; verdict: Verdict | null; onQuote: (price: number) => void }
export function Scale({ car, trim, k, quote, verdict, onQuote }: Props) {
  const [box, width] = useWidth(720), still = useReducedMotion();
  const [held, setHeld] = useState<[number, number] | null>(null);
  const aim = aimFor(k), size = width < 480 ? 14 : 17, step = stepFor(k.list);
  // the scale stays put while the marker is being dragged
  const [lo, hi] = held ?? domain(k, aim.price, car.ads.map((a) => a.p), quote, Math.min(0.39, 118 / width));
  const at = (p: number) => clamp(((p - lo) / (hi - lo)) * 100, 0, 100), px = (p: number) => (at(p) / 100) * width;

  const marks = useMemo(() => {
    const ads = [...car.ads].sort((a, b) => a.p - b.p || a.km - b.km), levels = dodge(ads.map((a) => ((a.p - lo) / (hi - lo)) * width), size);
    return ads.map((ad, i) => ({ ad, level: levels[i], kind: markKind(ad, trim, car.read) }));
  }, [car, trim, lo, hi, width, size]);
  const tall = marks.length ? (Math.max(...marks.map((m) => m.level)) + 1) * size + 14 : 18;
  const parts = zones(k, trim.vatUnknown, lo, hi);
  const shared = aim.price === k.list;

  // your quote, on a spring
  const shown = quote ?? k.list, pos = useMotionValue(at(shown)), left = useTransform(pos, (v) => `${v}%`), target = at(shown);
  useEffect(() => {
    if (held || still) { pos.set(target); return; }
    const run = animate(pos, target, { type: 'spring', stiffness: 260, damping: 27 });
    return () => run.stop();
  }, [target, held, still, pos]);
  const label = quote ? aed(quote) : 'Drag this, or type a price', half = quote ? 62 : 104;
  const nudge = clamp(px(shown), Math.min(half, width / 2), Math.max(width - half, width / 2)) - px(shown);
  const off = quote != null && (quote < lo || quote > hi);

  const kinds = useMemo(() => countKinds(car, trim), [car, trim]), lost = parts.filter((z) => (z.text === MID || z.text === ODD) && px(z.to) - px(z.from) <= room(z.text));

  return (
    <>
    <div className="qc-scale" ref={box} style={{ '--tall': `${tall}px`, '--dot': `${size - 2}px` } as CSSProperties}>
      <motion.div className={`qc-flag ${quote ? verdict?.cls ?? '' : 'ghost'}`} style={{ left }} aria-hidden>
        <span style={{ '--nudge': `${nudge.toFixed(1)}px` } as CSSProperties}>{label}</span>
      </motion.div>
      {marks.length > 0 && <Marks key={car.id} car={car} marks={marks} at={at} size={size} />}
      <div className="qc-zones" aria-hidden>
        {parts.map((z) => {
          // the words step aside for the marker, and leave when there is no room for both
          const a = px(z.from), b = px(z.to), text = room(z.text), knob = px(shown), free = (from: number) => knob < from - 20 || knob > from + text + 14;
          return <i key={z.cls + z.text} className={`${z.cls}${free(a) ? '' : ' end'}`} style={{ left: `${at(z.from)}%`, width: `calc(${at(z.to) - at(z.from)}% - ${z.to >= hi ? 0 : 3}px)` }}>{b - a > text && (free(a) || free(b - text)) && z.text}</i>;
        })}
      </div>
      <input className="qc-drag" type="range" min={lo} max={hi} step={step} value={clamp(shown, lo, hi)} aria-label="Your quote on the price scale"
        aria-valuetext={quote ? `${aed(quote)}${off ? ', off this scale' : ''}${verdict ? `, ${verdict.title}` : ''}` : 'No quote yet'}
        onChange={(e) => onQuote(Number(e.target.value))} onPointerDown={() => setHeld([lo, hi])} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)} onLostPointerCapture={() => setHeld(null)} />
      <motion.div className={`qc-knob${quote ? '' : ' ghost'}`} style={{ left }} aria-hidden />
      <div className="qc-ticks" aria-hidden>
        {ticks(lo, hi, width).filter((v) => { const x = px(v); return x > 14 && x < width - 14 && Math.abs(x - px(k.list)) > 34 && (shared || Math.abs(x - px(aim.price)) > 34); }).map((v) => <span key={v} style={{ left: `${at(v)}%` }}>{int(v)}</span>)}
      </div>
      {!shared && <p className="qc-at left" style={{ left: `${at(aim.price)}%` }}>{aim.label}<b>{aed(aim.price)}</b></p>}
      <p className="qc-at right" style={{ left: `${at(k.list)}%` }}>List price<b>{aed(k.list)}</b></p>
    </div>
    {(marks.length > 0 || lost.length > 0) && (
      <ul className="qc-key">
        {kinds.own > 0 && <li><i className="own" />Nearly new{car.trims.length > 1 ? `, ${trim.name}` : ''}</li>}
        {kinds.near > 0 && <li><i className="near" />Nearly new, another trim or not named</li>}
        {kinds.rest > 0 && <li><i className="rest" />Older, driven further, or for export only</li>}
        {lost.map((z) => <li key={z.text}><i className={`zone ${z.cls}`} />{z.text === MID ? 'In between, ask for more off' : z.text}</li>)}
      </ul>
    )}
    </>
  );
}

interface Mark { ad: Ad; level: number; kind: 'own' | 'near' | 'rest' }
/** One tab stop for all marks, arrow keys to move. Hover or focus shows the ad, a tap or Enter keeps it open. */
function Marks({ car, marks, at, size }: { car: QuoteCar; marks: Mark[]; at: (p: number) => number; size: number }) {
  const [active, setActive] = useState<{ i: number; pinned: boolean } | null>(null), [stop, setStop] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]), anchor = useRef<HTMLButtonElement>(null!), link = useRef<HTMLAnchorElement>(null), timer = useRef(0), byKey = useRef(false), hush = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (i: number, pinned: boolean) => { clearTimeout(timer.current); const el = refs.current[i]; if (!el) return; anchor.current = el; setStop(i); setActive({ i, pinned }); };
  const hide = () => { clearTimeout(timer.current); setActive(null); };
  const later = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setActive((a) => (a?.pinned ? a : null)), 180); };
  const keys = (e: KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: marks.length - 1 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') byKey.current = true;
    if (to == null) return;
    e.preventDefault();
    refs.current[clamp(to, 0, marks.length - 1)]?.focus();
  };
  // fingers are wider than the marks, so a tap picks the closest one
  const tap = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    let best = -1, near = 30;
    refs.current.forEach((el, i) => { if (!el) return; const r = el.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < near) { near = d; best = i; } });
    if (best >= 0) show(best, true);
  };
  const m = active && marks[active.i], diff = m && againstNew(m.ad, car);
  return (
    <div className="qc-marks" role="group" aria-label="Second-hand ads by price. Use the arrow keys to go through them." onClick={tap}>
      {marks.map(({ ad, level, kind }, i) => (
        <button key={ad.u} ref={(el) => { refs.current[i] = el; }} type="button" className={`qc-mark ${kind}`} tabIndex={i === Math.min(stop, marks.length - 1) ? 0 : -1} aria-haspopup="dialog" aria-expanded={active?.i === i && active.pinned}
          style={{ left: `${at(ad.p)}%`, bottom: `${level * size + 6}px`, '--i': i } as CSSProperties} aria-label={`${aed(ad.p)}, ${ad.y}, ${kmText(ad.km)}, ${trimOfAd(ad)}`}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !active?.pinned) show(i, false); }} onPointerLeave={later}
          onFocus={() => { if (hush.current) { hush.current = false; return; } if (!active?.pinned) show(i, false); }} onBlur={later} onKeyDown={(e) => keys(e, i)}
          onClick={() => { show(i, true); if (byKey.current) { byKey.current = false; requestAnimationFrame(() => link.current?.focus()); } }} />
      ))}
      <Popover.Root open={!!m} onOpenChange={(o) => { if (!o) hide(); }}>
        <Popover.Anchor virtualRef={anchor} />
        <Popover.Portal>
          {m && (
            <Popover.Content className="pop qc-card" side="top" sideOffset={10} collisionPadding={12} aria-label="Second-hand ad" onOpenAutoFocus={(e) => e.preventDefault()}
              onCloseAutoFocus={(e) => { e.preventDefault(); if (document.activeElement === document.body) { hush.current = true; refs.current[stop]?.focus({ preventScroll: true }); } }}
              onInteractOutside={(e) => { if (refs.current.includes(e.target as HTMLButtonElement)) e.preventDefault(); }}
              onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={later}>
              <strong>{aed(m.ad.p)}</strong>
              <p>{m.ad.y}, {kmText(m.ad.km)}<br />{trimOfAd(m.ad)}</p>
              <p className="small quiet">{diff && `${diff.text}${diff.text === 'Same as new' ? '' : ' than new'}. `}{m.ad.x ? 'Export only. ' : ''}{warrantyText(m.ad)}.</p>
              <a ref={link} className="link small" href={adUrl(m.ad)} target="_blank" rel="noopener">See the ad on Dubizzle<ExternalLink className="icon" aria-hidden /></a>
              <Popover.Arrow className="qc-arrow" width={18} height={9} />
            </Popover.Content>
          )}
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
