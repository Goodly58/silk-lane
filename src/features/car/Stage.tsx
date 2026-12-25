/** The picture of the car, and the angle picker: the same places for every car, with a camera that walks round a small drawing. */
import { ChevronLeft, ChevronRight, Expand, Image as ImageIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { CarPic, type Shape } from '@/components/Pictures';
import { paintStyle } from '@/lib/paint';
import { listOf } from '@/lib/format';
import type { Photo } from '@/lib/photos';
import { carPics, cutSrc, photoSrc } from '@/lib/pictures';
import { shotLabel, sortShots, spotOf, standWords, type Place, type Shot } from './angles';
import { CameraMap } from './CameraMap';
import { openViewer } from './viewer';

export interface Maker { href: string; label: string }
const cutOut = (s: Shot, plain: boolean) => s.group === 'outside' && !!s.photo.cut && !plain;
const bigSrc = (s: Shot, plain: boolean) => (cutOut(s, plain) ? cutSrc : photoSrc)(s.photo.file, 'l');
/** Resolves when a picture can be shown without a flash, or after a second on a slow line. */
const loaded = (src: string) => { const im = new Image(); im.src = src; return Promise.race([im.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 1000))]); };

function Thumb({ s }: { s: Shot }) {
  const cut = cutOut(s, false), p = s.photo;
  return cut
    ? <><span className="ground" /><span className="car" style={{ '--ar': p.cut![0] / p.cut![1] } as CSSProperties}><img src={cutSrc(p.file, 's')} width={p.cut![0]} height={p.cut![1]} alt="" loading="lazy" decoding="async" /></span></>
    : <img src={photoSrc(p.file, 's')} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" />;
}
/** One line for every angle without a photo, so the gaps are named but do not take the place of pictures. */
function Gaps({ places, maker }: { places: Place[]; maker: Maker | null }) {
  const names = places.map((x) => x.label.toLowerCase());
  if (!names.length) return null;
  return (
    <p className="gaps">
      No photo yet of the {listOf(names)}. We only show photos we are allowed to use.
      {maker && <> <a href={maker.href} target="_blank" rel="noopener">See more on {maker.label}</a></>}
    </p>
  );
}

export function Stage({ id, name, shape, photos, thirdRow, maker, height, children }: { id: string; name: string; shape: Shape; photos: Photo[]; thirdRow: boolean; maker: Maker | null; /** fixes the height, in px */ height?: number; children?: ReactNode }) {
  const { shots, places } = useMemo(() => sortShots(photos, thirdRow), [photos, thirdRow]);
  const first = useMemo(() => { const p = carPics(photos), f = (p.hero ?? p.photo)?.file; return Math.max(0, shots.findIndex((s) => s.photo.file === f)); }, [photos, shots]);
  const [at, setAt] = useState(first), [plain, setPlain] = useState(false);
  // what is on the stage: it follows "at" once the new picture has loaded
  const [seen, setSeen] = useState({ i: first, plain: false, dir: 0 });
  const turn = useRef(0), press = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false), root = useRef<HTMLDivElement>(null);
  const n = shots.length, now = shots[at], shown = shots[seen.i];

  const show = (i: number, dir: number, asPhoto = plain) => {
    const s = shots[i], k = ++turn.current;
    setAt(i);
    setPlain(asPhoto);
    void loaded(bigSrc(s, asPhoto)).then(() => {
      if (k !== turn.current) return;
      setSeen({ i, plain: asPhoto, dir });
      if (s.group === 'outside' && s.photo.paint) {
        document.documentElement.style.setProperty('--h', String(s.photo.paint[0]));
        document.documentElement.style.setProperty('--c', String(s.photo.paint[1]));
      }
    });
  };
  const step = (d: number) => { if (n > 1) show((at + d + n) % n, d); };
  const choose = (p: Place) => {
    if (p.key === now.key && p.shots.length > 1) show(p.shots[(now.n + 1) % p.shots.length], 1);
    else if (p.key !== now.key) show(p.shots[0], p.shots[0] > at ? 1 : -1);
  };
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || n < 2) return;
    e.preventDefault();
    const next = shots[(at + d + n) % n];
    step(d);
    if ((e.target as HTMLElement).closest('.angle')) root.current?.parentElement?.querySelector<HTMLElement>(`[data-place="${next.key}"]`)?.focus();
  };
  const down = (e: PointerEvent) => { swiped.current = false; press.current = { x: e.clientX, y: e.clientY }; };
  const up = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    const dx = e.clientX - p.x;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - p.y) * 1.3) { swiped.current = true; step(dx < 0 ? 1 : -1); }
  };
  const open = () => { if (!swiped.current && n) void openViewer(shots, at, name, (i) => show(i, i > at ? 1 : -1)); };

  // once somebody reaches for the pictures, fetch the ones on either side, so the next step is instant
  const [near, setNear] = useState(false), reach = () => setNear(true);
  useEffect(() => {
    if (n < 2 || !near || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const t = setTimeout(() => { for (const d of [1, -1]) new Image().src = bigSrc(shots[(at + d + n) % n], plain); }, 150);
    return () => clearTimeout(t);
  }, [at, plain, n, shots, near]);

  if (!n) {
    return (
      <div className="car-view bare" ref={root} style={{ height }}>
        {children}
        <div className="stage-pic"><CarPic name={name} shape={shape} eager sameSize /></div>
        <p className="no-photos"><strong>No photo yet</strong>This outline is drawn from its measurements. We only show photos with a free licence, and nobody has shared one of this car.{maker && <> <a href={maker.href} target="_blank" rel="noopener">See the pictures on {maker.label}</a>.</>}</p>
      </div>
    );
  }
  const p = shown.photo, cut = cutOut(shown, seen.plain), credit = now.photo, move = seen.dir > 0 ? 'lead-in' : seen.dir < 0 ? 'lead-back' : '';
  const label = shotLabel(now), canSwitch = now.group === 'outside' && !!now.photo.cut;
  const box = p.box, focus = box ? `${(((box[0] + box[2]) / 2) * 100).toFixed(0)}% ${(((box[1] + box[3]) / 2) * 100).toFixed(0)}%` : undefined;
  const here = spotOf(now.photo), dots = places.filter((x) => x.shots.length && x.key !== now.key && x.group === 'outside').map((x) => spotOf(shots[x.shots[0]].photo));
  return (
    <>
      <div className="car-view" ref={root} style={{ height }} onPointerEnter={reach} onFocus={reach} onKeyDown={keys} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { press.current = null; }}>
        {children}
        <button type="button" className="stage-pic" onClick={open}>
          {cut ? (
            <span key={`${p.file}-cut`} className={`car ${move}`} data-hero-car={id} style={{ '--ar': (p.cut![0] / p.cut![1]).toFixed(3) } as CSSProperties}>
              <img src={cutSrc(p.file)} width={p.cut![0]} height={p.cut![1]} alt={`${name}, ${shotLabel(shown).toLowerCase()}`} draggable={false} fetchPriority="high" />
            </span>
          ) : (
            <span key={p.file} className={`photo ${move && 'fade-in'}`} style={{ '--ar': (p.w / p.h).toFixed(3) } as CSSProperties}>
              <img src={photoSrc(p.file)} width={p.w} height={p.h} alt={`${name}, ${shotLabel(shown).toLowerCase()}`} draggable={false} style={focus ? { objectPosition: focus } : undefined} fetchPriority="high" />
            </span>
          )}
          <span className="sr">. Open full screen</span>
        </button>
        <div className="stage-foot">
          <div className="walk">
            <CameraMap spot={here} others={dots} />
            <div className="walk-text">
              <strong>{label}{now.of > 1 && <span className="of"> {now.n + 1} of {now.of}</span>}</strong>
              <small>{standWords(now.photo)}</small>
              {now.photo.note && <small className="differs">{now.photo.note}</small>}
              {now.of > 1 && now.of <= 8 && (
                <span className="steps">{Array.from({ length: now.of }, (_, i) => <button key={i} type="button" aria-label={`${label}, photo ${i + 1} of ${now.of}`} aria-current={i === now.n || undefined} onClick={() => show(at - now.n + i, i > now.n ? 1 : -1)} />)}</span>
              )}
            </div>
          </div>
          <div className="stage-tools">
            {canSwitch && <button type="button" className="text-btn" aria-pressed={plain} onClick={() => show(at, 0, !plain)}><ImageIcon className="icon" aria-hidden />{plain ? 'Show the cut-out' : 'Show the photo'}</button>}
            {n > 1 && <button type="button" className="icon-btn" onClick={() => step(-1)} aria-label="Previous picture" title="Previous picture"><ChevronLeft className="icon" /></button>}
            {n > 1 && <button type="button" className="icon-btn" onClick={() => step(1)} aria-label="Next picture" title="Next picture"><ChevronRight className="icon" /></button>}
            <button type="button" className="icon-btn" onClick={open} aria-label="Open the photos full screen" title="Full screen"><Expand className="icon" /></button>
          </div>
          <p className="credit">Photo: <a href={credit.source} target="_blank" rel="noopener">{credit.author}</a>, {credit.license_url ? <a href={credit.license_url} target="_blank" rel="noopener">{credit.license}</a> : credit.license}.</p>
        </div>
        <p className="sr" aria-live="polite">{seen.dir !== 0 || seen.plain ? `${label}${now.of > 1 ? `, photo ${now.n + 1} of ${now.of}` : ''}` : ''}</p>
      </div>
      <div className="angles" role="group" aria-label="Choose an angle" onKeyDown={keys}>
        {(['outside', 'inside', 'details'] as const).map((g) => {
          const list = places.filter((x) => x.group === g && x.shots.length);
          return list.length > 0 && (
            <div key={g} className={g} style={{ '--n': list.length } as CSSProperties}>
              <h2>{g === 'outside' ? 'Outside' : g === 'inside' ? 'Inside' : 'Close up'}</h2>
              <ul>
                {list.map((x) => {
                  const s = shots[x.shots[0]];
                  return (
                    <li key={x.key}>
                      <button type="button" className="angle paint" data-place={x.key} aria-pressed={now.key === x.key} style={paintStyle(s.photo.paint)} onClick={() => choose(x)}>
                          <span className="thumb"><Thumb s={s} />{s.of > 1 && <b><span className="sr">, </span>{s.of}<span className="sr"> photos. </span></b>}</span>{x.label}
                        </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <Gaps places={places.filter((x) => !x.shots.length)} maker={maker} />
      </div>
    </>
  );
}
