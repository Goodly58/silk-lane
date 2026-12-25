/** How big is it, really? Cars drawn to true scale next to a person and on the floor of a normal parking bay. */
import { useStore } from '@nanostores/react';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useReady } from '@/components/Actions';
import { Seg, Slot } from '@/components/Inputs';
import { Outline, picPaint, shapeOf } from '@/components/Pictures';
import { DEFAULT_ANSWERS, scoreOf } from '@/lib/engine';
import { int, listOf } from '@/lib/format';
import { cutSrc, url, type Pic } from '@/lib/pictures';
import { $pageTrim } from '@/features/car/state';
import { rivals } from '@/lib/rivals';
import type { Car } from '@/lib/types';
import { $answers, $data, $evaluation, $trims, $weights, loadCars } from '@/stores';
import { BAY, besideInBay, bodyWidth, bootDoubt, casesText, fullHouse, metres, mirrorsCounted, PERSON, shortNames, sizeSentence, suitcases, trueSide } from './measure';
import { Suitcases, TopView } from './drawings';
import './size.css';

interface Item { id: string; name: string; car: Car; m: Car; L: number; pic?: Pic; paint?: CSSProperties }
type Mode = 'beside' | 'over';

function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => set(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Where everything stands, in pixels. All lengths come from one number, px, the pixels in a millimetre. */
function layout(items: Item[], w: number, mode: Mode) {
  const n = items.length, small = w < 720, over = mode === 'over' && n > 1, lanes = small && !over;
  const lead = small ? 300 : 1350, gap = 460, slot = (it: Item) => Math.max(BAY.L, it.L);
  const label = small ? (over ? 96 : 78) : 88;
  if (lanes || over) {
    const longest = Math.max(...items.map(slot)), span = small ? longest + lead + 1550 : Math.max(lead + longest + 700, w / 0.118), px = w / span;
    const scene = Math.round(px * 2450), lane = scene + label, x0 = small ? lead * px : Math.max(lead * px, (w - longest * px) / 2);
    return {
      px, height: over ? lane : lane * n, label, small, person: small ? w - 1400 * px : x0 - 950 * px,
      at: items.map((_, i) => ({ x: x0, bottom: (over ? 0 : (n - 1 - i) * lane) + label, panel: over ? { x: i === 0 ? 0 : w, w: i === 0 ? w : 0, y: 0, h: lane } : { x: 0, w, y: i * lane, h: lane } })),
      persons: over ? [label] : items.map((_, i) => (n - 1 - i) * lane + label),
    };
  }
  const total = lead + items.reduce((a, it) => a + slot(it), 0) + gap * (n - 1) + 760, span = Math.max(total, w / 0.112), px = w / span, scene = Math.round(px * 2450), height = scene + label;
  let x = ((span - total) / 2 + lead) * px;
  const xs = items.map((it) => { const at = x; x += (slot(it) + gap) * px; return at; });
  return {
    px, height, label, small, person: xs[0] - 950 * px,
    at: items.map((_, i) => { const from = i ? xs[i] - (gap / 2) * px : 0, to = i < n - 1 ? xs[i + 1] - (gap / 2) * px : w; return { x: xs[i], bottom: label, panel: { x: from, w: to - from, y: 0, h: height } }; }),
    persons: [label],
  };
}

function Side({ it, flat }: { it: Item; flat?: boolean }) {
  if (!it.pic) return <Outline s={{ ...shapeOf(it.m), L: it.L }} />;
  const src = cutSrc(it.pic.file);
  if (flat) return <span className="size-flat" style={{ aspectRatio: `${it.pic.w} / ${it.pic.h}`, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }} />;
  return <img src={src} width={it.pic.w} height={it.pic.h} alt="" decoding="async" loading="lazy" />;
}
const Person = ({ style }: { style: CSSProperties }) => (
  <svg className="size-person" viewBox="0 0 60 175" style={style} aria-hidden="true"><circle cx="30" cy="14" r="13" /><path d="M14 32h32a12 12 0 0 1 12 12v44a6 6 0 0 1-12 0V56h-1v112a7 7 0 0 1-14 0v-60h-2v60a7 7 0 0 1-14 0V56h-1v32a6 6 0 0 1-12 0V44a12 12 0 0 1 12-12z" /></svg>
);
/** The white line on the floor: as long as a parking bay, with a mark at every metre. */
function Floor({ px }: { px: number }) {
  const w = BAY.L * px;
  return (
    <svg className="size-floor" width={w + 4} height={34} viewBox={`-2 0 ${w + 4} 34`} aria-hidden="true">
      <path d={`M0 1.500H${w}M0 0V14M${w} 0V14${[1, 2, 3, 4, 5].map((m) => `M${m * 1000 * px} 0v7`).join('')}`} />
      {[1, 2, 3, 4, 5].map((m) => <text key={m} x={m * 1000 * px} y={24} textAnchor={m === 5 && px < 0.05 ? 'end' : 'middle'}>{m}{m === 5 ? ' m' : ''}</text>)}
    </svg>
  );
}

/**
 * cars: the ids to draw, the main one first. pick: adds a "Compare with" choice, for the page of a single car.
 * Photos are never mirrored, because badges and number plates would read backwards.
 */
export default function SizeStage({ cars: ids, pick }: { cars: string[]; pick?: boolean }) {
  // The panels above may have the cars already, but the page from the server is drawn without them. The first drawing here has to match it.
  const ready = useReady(), loaded = useStore($data), data = ready ? loaded : null;
  const ev = useStore($evaluation), answers = useStore($answers), weights = useStore($weights), kept = useStore($trims), here = useStore($pageTrim);
  // on the page of one car, that car is drawn as the trim the page shows; every other car as the trim that suits the visitor best
  const trimOf = useMemo(() => (c: Car) => {
    const i = pick && c.id === ids[0] ? here : kept[c.id];
    return c.trims?.[i ?? -1] ?? (ev && c.trims ? scoreOf(c, ev, { ...DEFAULT_ANSWERS, ...answers }, weights).car : c);
  }, [pick, ids, here, kept, ev, answers, weights]);
  const [failed, setFailed] = useState(false), [other, setOther] = useState<string | null>(null), [mode, setMode] = useState<Mode>('beside');
  const [pair, setPair] = useState<[string, string] | null>(null), [fade, setFade] = useState(0);
  const [ref, w] = useWidth(), h = useId(), field = useId();
  useEffect(() => { loadCars().catch(() => setFailed(true)); }, []);

  const main = data?.byId[ids[0]];
  const near = useMemo(() => (pick && main && data && ev ? rivals(main, data.cars, ev, { ...DEFAULT_ANSWERS, ...answers }, weights, 8).map((r) => r.car.base ?? r.car).filter((c) => c.L) : []), [pick, main, data, ev, answers, weights]);
  const partner = pick ? other ?? near[0]?.id ?? (ids[0] === 'jetour-t2' ? 'byd-ti7' : 'jetour-t2') : null;
  const all = useMemo(() => {
    if (!data) return { items: [] as Item[], unsized: [] as Car[] };
    // a rival on its own would tell nobody anything, so it only comes in when the main car can be drawn
    const alone = pick && !(main && trimOf(main))?.L;
    const list = [...ids, ...(partner && !alone ? [partner] : [])].map((id) => data.byId[id]).filter(Boolean);
    const items: Item[] = [], unsized: Car[] = [];
    for (const car of [...new Set(list)]) {
      const m = trimOf(car);
      if (!m.L) { unsized.push(car); continue; }
      const pics = data.pics[car.id];
      items.push({ id: car.id, name: car.name, car, m, L: m.L, pic: pics?.side && trueSide(pics.side, m) ? pics.side : undefined, paint: picPaint(pics, 'side') });
    }
    const names = shortNames([...items.map((x) => x.car), ...unsized]);
    for (const x of items) x.name = names[x.id];
    return { items, unsized };
  }, [data, ids, partner, trimOf, pick, main]);

  const { items, unsized } = all, n = items.length, over = mode === 'over' && n > 1;
  const a = items.find((x) => x.id === pair?.[0]) ?? items[0], b = items.find((x) => x.id === pair?.[1] && x !== a) ?? items.find((x) => x !== a);
  // Cars that look right stand on the left and cars that look left stand on the right, so two that differ face each other.
  const shown = useMemo(() => {
    if (over) return [a, b!];
    const turn = (x: Item) => (x.pic?.facing === 'right' ? 0 : x.pic?.facing === 'left' ? 2 : 1);
    return w < 720 ? items : [...items].sort((x, y) => turn(x) - turn(y));
  }, [items, over, a, b, w]);
  const box = w && shown.length ? layout(shown, w, mode) : null;
  const drawn = shown.filter((x) => !x.pic), crossed = over && a.pic?.facing && b?.pic?.facing && a.pic.facing !== b.pic.facing;
  const unsure = over && a.pic && b?.pic && !(a.pic.facing && b.pic.facing);
  const first = items[0], rest = items.slice(1);
  const sentences = first ? (over && b ? [sizeSentence(a.name, a.m, b.name, b.m)] : rest.map((o) => sizeSentence(first.name, first.m, o.name, o.m))) : [];
  const brands = useMemo(() => {
    if (!pick || !data) return [];
    const by = new Map<string, Car[]>();
    for (const c of [...data.cars].sort((x, y) => x.name.localeCompare(y.name))) if (c.L && c.id !== ids[0]) by.set(c.brand.name, [...(by.get(c.brand.name) ?? []), c]);
    return [...by].sort((x, y) => x[0].localeCompare(y[0]));
  }, [pick, data, ids]);
  if (data && !n) {
    return (
      <section className="section wrap size" id="size" aria-labelledby={h}>
        <div className="section-head"><h2 id={h}>{ids.length > 1 ? 'How big are they, really?' : 'How big is it, really?'}</h2><p>We could not find a published size for {listOf(unsized.map((x) => `the ${x.name}`))}, so there is nothing to draw yet. Take a tape measure to the showroom: a normal parking bay is 2.5 m wide and 5.5 m long.</p></div>
      </section>
    );
  }
  const what = shown.map((x) => `${x.name}, ${metres(x.L)} m long`);

  return (
    <section className="section wrap size" id="size" aria-labelledby={h}>
      <div className="size-head">
        <div className="section-head"><h2 id={h}>{ids.length > 1 ? 'How big are they, really?' : 'How big is it, really?'}</h2><p>{ids.length > 1 || pick ? 'The cars and the person are' : 'The car and the person are'} drawn to the same scale. Each line on the floor is a normal parking bay, 5.5 m long.</p></div>
        <div className="size-tools">
          {pick && data && (
            <div className="field"><label htmlFor={field}>Compare with</label>
              <span className="slot">
                <select id={field} value={partner ?? ''} onChange={(e) => { setOther(e.target.value); setPair(null); }}>
                  {near.length > 0 && <optgroup label="Closest rivals">{near.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>}
                  {brands.map(([name, list]) => { const more = list.filter((c) => !near.includes(c)); return more.length ? <optgroup key={name} label={name}>{more.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup> : null; })}
                </select>
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </span>
            </div>
          )}
          {n > 1 && <span className="no-print"><Seg<Mode> label="How to show the cars" value={mode} onChange={(v) => { setMode(v); setFade(0); }} options={[{ value: 'beside', label: 'Side by side' }, { value: 'over', label: 'On top of each other' }]} /></span>}
        </div>
      </div>

      <div className="size-stage" ref={ref} data-small={box?.small || undefined} data-empty={!box || undefined} style={{ height: box?.height }} role="img" aria-label={what.length ? `Side view to scale: ${listOf(what)}, next to a person of 1.75 m.` : 'Side view to scale'}>
        {!box && <p className="size-wait">{failed ? 'The sizes did not load. Check your connection and reload the page.' : 'One moment'}</p>}
        {box && shown.map((it, i) => <span key={`panel-${it.id}`} className="size-panel paint" style={{ ...it.paint, left: box.at[i].panel.x, width: box.at[i].panel.w, top: box.at[i].panel.y, height: box.at[i].panel.h, '--ground-line': `${box.label}px` } as CSSProperties} data-first={i === 0 || undefined} data-last={i === shown.length - 1 || undefined} />)}
        {box && box.persons.map((bottom, i) => (
          <span key={i}>
            {[1, 2].map((m) => <span key={m} className="size-wall" style={{ bottom: bottom + m * 1000 * box.px }}>{m} m</span>)}
            <Person style={{ left: box.person, bottom, height: PERSON * box.px }} />
            {i === 0 && <span className="size-who" style={{ left: box.person + 300 * box.px, bottom: bottom - 26 }}>1.75 m</span>}
          </span>
        ))}
        {box && shown.map((it, i) => (over && i === 1 ? null : <span key={`floor-${it.id}`} className="size-mark paint" style={{ ...it.paint, left: box.at[i].x - 2, bottom: box.at[i].bottom - 34 }}><Floor px={box.px} /></span>))}
        {box && over && b && [b, a].map((it) => <span key={`flat-${it.id}`} className="size-car size-behind paint" style={{ ...it.paint, left: box.at[0].x, bottom: box.at[0].bottom, width: it.L * box.px }}><Side it={it} flat /></span>)}
        {box && shown.map((it, i) => (
          <span key={it.id} className="size-car paint" data-over={over || undefined} style={{ ...it.paint, left: box.at[i].x, bottom: box.at[i].bottom, width: it.L * box.px, opacity: over ? (it === a ? 1 - fade / 100 : fade / 100) : 1, zIndex: over ? (it === a ? 4 : 3) : 2 }}><Side it={it} /></span>
        ))}
        {box && !over && shown.map((it, i) => <span key={`tag-${it.id}`} className="size-tag" style={{ left: box.at[i].x, bottom: box.at[i].bottom - box.label + 8, maxWidth: box.small ? w - box.at[i].x - 12 : BAY.L * box.px }}><strong>{it.name}</strong> <span className="nowrap">{metres(it.L)} m</span></span>)}
        {box && over && b && (
          <>
            {Math.abs(a.L - b.L) >= 20 && <span className="size-diff" style={{ left: box.at[0].x + Math.min(a.L, b.L) * box.px, width: Math.abs(a.L - b.L) * box.px, bottom: box.label - 34 }}><b>{Math.round(Math.abs(a.L - b.L) / 10)} cm</b></span>}
            <span className="size-tag" style={{ left: box.at[0].x, top: box.height - box.label + 8, maxWidth: w - box.at[0].x - 16 }}><strong>{fade > 50 ? b.name : a.name}</strong> in front of the {fade > 50 ? a.name : b.name}</span>
          </>
        )}
      </div>

      {over && b && (
        <div className="size-over no-print">
          {n > 2 && <p className="size-pair"><Slot label="Car in front" value={a.id} onChange={(id) => setPair([id, id === b.id ? a.id : b.id])} options={items.map((x) => ({ value: x.id, label: x.name }))} /><span>over</span><Slot label="Car behind" value={b.id} onChange={(id) => setPair([id === a.id ? b.id : a.id, id])} options={items.map((x) => ({ value: x.id, label: x.name }))} /></p>}
          <label className="size-fade"><span>{a.name}</span><input type="range" min={0} max={100} value={fade} onChange={(e) => setFade(Number(e.target.value))} aria-label={`Fade from the ${a.name} to the ${b.name}`} style={{ '--p': `${fade}%` } as CSSProperties} /><span>{b.name}</span></label>
          {(crossed || unsure) && <p className="small quiet">{crossed ? 'These two photos look in different directions. Compare' : 'If the two photos look in different directions, compare'} the length and the height, not the shape.</p>}
        </div>
      )}

      <div className={pick ? 'size-words' : undefined}><div>
      {sentences.length > 0 && <div className="size-say" aria-live="polite">{sentences.map((s) => <p key={s}>{s}</p>)}</div>}
      {(drawn.length > 0 && box || (unsized.length > 0 && n > 0)) && (
        <p className="small quiet size-notes">
          {drawn.length > 0 && `The ${listOf(drawn.map((x) => x.name))} ${drawn.length > 1 ? 'are' : 'is'} drawn from ${drawn.length > 1 ? 'their' : 'its'} measurements, because we have no photo of ${drawn.length > 1 ? 'them' : 'it'} taken exactly from the side. `}
          {unsized.length > 0 && `The size of the ${listOf(unsized.map((x) => x.name))} is not published yet.`}
        </p>
      )}

      </div>
      {pick && first && rest[0] && (
        <div className="table-wrap size-table"><table>
          <thead><tr><th scope="col">In metres</th><th scope="col" className="n">{first.name}</th><th scope="col" className="n">{rest[0].name}</th></tr></thead>
          <tbody>
            {([['Length', 'L'], ['Width', 'W'], ['Height', 'H'], ['Between the front and back wheels', 'WB']] as const).map(([label, k]) => {
              const x = first.m[k], y = rest[0].m[k];
              return <tr key={k}><th scope="row">{label}</th>{[x, y].map((v, i) => <td key={i} className="n">{v ? <strong>{metres(v)}</strong> : 'Not published'}{k === 'W' && v && mirrorsCounted(i ? rest[0].m : first.m) ? <small>with mirrors</small> : null}</td>)}</tr>;
            })}
          </tbody>
        </table></div>
      )}
      </div>

      {n > 0 && (
        <div className="size-more">
          <div>
            <h3>From above, in a parking bay</h3>
            <p className="quiet">Free space in a normal bay, 2.5 m wide and 5.5 m long. Mirrors are not counted, and they need more room.</p>
            <ul className="bays" style={{ '--n': n } as CSSProperties}>
              {items.map(({ id, m, name, paint }) => {
                const side = besideInBay(m), end = Math.round((BAY.L - m.L!) / 10);
                return (
                  <li key={id} className="paint" style={paint}>
                    <TopView L={m.L!} W={bodyWidth(m) ?? 1900} body={m.body} />
                    <div><strong>{name}</strong>
                      <span>{side == null ? 'Width without mirrors not published' : `${side} cm on each side`}</span>
                      <span>{end >= 0 ? `${end} cm in length` : `${-end} cm too long for it`}</span>
                      {mirrorsCounted(m) && <span className="quiet">The published {metres(m.W!)} m seems to include them.</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <h3>In the boot</h3>
            <p className="quiet">How many suitcases to expect. Makers measure in different ways, so <a href={url('/guide/space/')}>try it with your own bags</a>.</p>
            <ul className="boots">
              {items.map(({ id, m, name, paint }) => (
                <li key={id} className="paint" style={paint}>
                  <div><strong>{name}</strong><span>{m.boot == null && m.bootThird != null ? `${int(m.bootThird)} litres` : m.boot == null ? `${m.body === 'Pickup' ? 'Load bed' : 'Boot'} size not published` : `${int(m.boot)} litres`}</span></div>
                  {m.boot == null && m.bootThird != null && <p className="small">With every seat in use</p>}
                  {m.boot != null && (bootDoubt(m) ? <p className="small">{bootDoubt(m)}{m.bootThird != null && `. ${fullHouse(m)}`}</p> : <div className="boot-cases"><Suitcases {...suitcases(m.boot)} /><span>{casesText(suitcases(m.boot))}</span></div>)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
