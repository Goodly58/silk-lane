/** The list below the sentence. The server draws the first dozen cars, then the browser takes over with all of them. */
import { useStore } from '@nanostores/react';
import { ArrowUp, Columns3, Images, Search, Table2, X } from 'lucide-react';
import { Popover } from 'radix-ui';
import { startTransition, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReady } from '@/components/Actions';
import { Seg, Slot, Tick } from '@/components/Inputs';
import { pickPic } from '@/components/Pictures';
import { prepare } from '@/lib/engine';
import { int, plural } from '@/lib/format';
import { url, type CarPics } from '@/lib/pictures';
import type { RawBrand, RawCar } from '@/lib/types';
import { $answered, $costs, $customWeights, $data, $saved, $scores, costInputs, loadCars } from '@/stores';
import { active, cleared, EMPTY, loosenText, without, type Ask } from './ask';
import { CarTable } from './CarTable';
import { COLUMNS, SORT_MENU, SORTS, USUAL, type ColKey, type Row } from './columns';
import { Flip } from './Flip';
import { chapters, loosen, pick, rowOf, type Chapter, type Head } from './pick';
import { Shelf } from './Shelf';
import { $ask, change, moved, pickColumns } from './state';
import './cars.css';

export interface FirstCar { raw: RawCar; brand: RawBrand; pics: CarPics; total: number; month: number | null; strong: string }
interface Props {
  count: number;
  /** the opening cars and all headings, for the version drawn on the server */
  first: FirstCar[];
  plan: (Head & { n: number })[];
  checked: string;
  costs: Record<string, number>;
}
const STEP = 48, PLACE = 'silk:cars-place';
const idle = (f: () => void) => { if (typeof requestIdleCallback === 'function') { const t = requestIdleCallback(f, { timeout: 300 }); return () => cancelIdleCallback(t); } const t = setTimeout(f, 60); return () => clearTimeout(t); };

/** How many cars are on the page: a screenful at once, up to 48 while the browser has nothing better to do, and more when asked. Table rows are small, so they all come. */
function useSteps(total: number, key: string, start: number, all: boolean, grow: boolean): [number, (n: number) => void] {
  const [n, set] = useState(start), [was, setWas] = useState({ key, total });
  if (was.key !== key || was.total !== total) {
    setWas({ key, total });
    if (all) set(total); else if (n > STEP) set(STEP);
  }
  const goal = grow ? total : Math.min(total, STEP);
  useEffect(() => (n < goal ? idle(() => startTransition(() => set((x) => Math.min(goal, x + STEP)))) : undefined), [n, goal]);
  return [Math.min(n, total), set];
}
/** After a visit to a car page, the browser cannot find the old place by itself because the list was not there yet. */
interface Place { at: string; id: string; y: number }
const oldPlace = (): Place | null => {
  try {
    const p = JSON.parse(sessionStorage.getItem(PLACE) ?? 'null') as Place | null, how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    return p && p.at === location.search && (how === 'back_forward' || how === 'reload') ? p : null;
  } catch { return null; }
};

function ColumnPicker({ cols }: { cols: ColKey[] }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="btn plain compact cols-btn"><Columns3 className="icon" aria-hidden />Columns</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="pop cols-pop" align="end" sideOffset={8} collisionPadding={12}>
          <p className="label" id="cols-label">Columns to show</p>
          <div role="group" aria-labelledby="cols-label">
            {COLUMNS.filter((c) => c.k !== 'name').map((c) => <Tick key={c.k} checked={cols.includes(c.k)} onChange={(on) => pickColumns(COLUMNS.map((x) => x.k).filter((k) => (k === c.k ? on : cols.includes(k))))}>{c.head}</Tick>)}
          </div>
          <button type="button" className="text-btn" onClick={() => pickColumns(null)} disabled={cols.join() === USUAL.join()}>Back to the usual ones</button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default function Results({ count, first, plan, checked, costs }: Props) {
  const ready = useReady(), data = useStore($data), scores = useStore($scores), saved = useStore($saved), ownCosts = useStore($costs);
  const live = useStore($ask), answered = useStore($answered), weights = useStore($customWeights);
  const [failed, setFailed] = useState(false), [stuck, setStuck] = useState(false);
  const box = useRef<HTMLElement>(null), place = useRef<Place | null>(null);
  const load = () => { setFailed(false); loadCars().catch(() => setFailed(true)); };
  useEffect(() => { place.current = oldPlace(); load(); }, []);

  const on = ready && !!data, ask = ready ? live : EMPTY, a = useDeferredValue(ask);
  const inputs = costInputs(costs, ready ? ownCosts : {}), key = JSON.stringify(inputs);
  const rows = useMemo<Row[] | null>(() => (on ? data.cars.map((c) => rowOf(c, scores[c.id], data.pics[c.id], inputs)) : null), [on, data, scores, key]);
  // Only the saved filter looks at the saved list: saving a car must not redraw the others.
  const mine = a.saved ? saved : null;
  const picked = useMemo(() => (rows ? pick(rows, a, mine ?? []) : null), [rows, a, mine]);
  const list = useMemo<Chapter[]>(() => {
    if (picked) return chapters(picked, a, checked);
    let at = 0;
    return plan.map((h) => ({ ...h, fits: first.slice(at, (at += h.n)).map((f) => ({ row: { id: f.raw.id, car: prepare(f.raw, f.brand), total: f.total, month: f.month, pics: f.pics, strong: f.strong } })) })).filter((c) => c.fits.length);
  }, [picked, a, checked, plan, first]);
  const fits = picked ? picked.fits.length : count, more = picked?.maybe.length ?? 0, total = picked ? fits + (a.maybe ? more : 0) : first.length;
  const move = useMemo(() => JSON.stringify([a, mine]), [a, mine]);
  const [show, setShow] = useSteps(total, move, first.length, !!place.current, a.view === 'table');
  const filters = active(a), few = !!picked && fits < 4 && filters.length > 0;
  const wider = useMemo(() => (few && rows ? loosen(rows, a, mine ?? []) : []), [few, rows, a, mine]);
  const cols = useMemo(() => {
    const k = a.cols ?? USUAL, s = SORTS[a.sort].col.k;
    return COLUMNS.filter((c) => c.k !== 'name' && (k.includes(c.k) || c.k === s));
  }, [a.cols, a.sort]);

  // The colour at the top of the page follows the car that is first in the list.
  const top = list[0]?.fits[0]?.row, paint = pickPic(top?.pics)?.paint ?? top?.pics?.photo?.paint;
  useEffect(() => {
    if (!on || !paint) return;
    const h = document.querySelector<HTMLElement>('header.hero');
    h?.classList.add('paint'); h?.style.setProperty('--h', String(paint[0])); h?.style.setProperty('--c', String(paint[1]));
  }, [on, paint?.[0], paint?.[1]]);

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '0px' });
    seen.observe(box.current!.querySelector('.bar-edge')!);
    return () => seen.disconnect();
  }, []);
  useLayoutEffect(() => {
    const p = place.current;
    if (!p || !picked) return;
    const find = () => box.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(p.id)}"]`);
    if (a !== ask || !find()) return; // wait for the list in the order the address asks for
    place.current = null;
    // Cards above get their real height once they come into view, so hold the place for a moment, unless the visitor moves first.
    const until = performance.now() + 900, stop = new AbortController();
    const hold = () => {
      const el = find(); // a card can be drawn anew while the list settles
      if (stop.signal.aborted || !el) return;
      const off = el.getBoundingClientRect().top - p.y;
      if (Math.abs(off) > 1) scrollBy({ top: off, behavior: 'instant' });
      if (performance.now() < until) requestAnimationFrame(hold); else stop.abort();
    };
    for (const k of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(k, () => stop.abort(), { signal: stop.signal, passive: true });
    hold();
  }, [picked, show, a, ask]);
  useEffect(() => {
    const keep = () => {
      const el = scrollY > 200 && [...box.current!.querySelectorAll<HTMLElement>('[data-id]')].find((x) => x.getBoundingClientRect().bottom > 90);
      try { if (el) sessionStorage.setItem(PLACE, JSON.stringify({ at: location.search, id: el.dataset.id!, y: el.getBoundingClientRect().top } satisfies Place)); else sessionStorage.removeItem(PLACE); } catch { /* storage is off */ }
    };
    addEventListener('pagehide', keep);
    return () => removeEventListener('pagehide', keep);
  }, []);

  // Saved cars and names were picked on purpose, so there is no point in offering to drop those.
  const extra = few && fits > 0 ? wider.filter((w) => w.n > fits && w.k !== 'saved' && w.k !== 'q').slice(0, 2) : [];
  const toTop = () => { document.querySelector('header.hero')?.scrollIntoView(); document.querySelector<HTMLElement>('.ask select')?.focus({ preventScroll: true }); };
  const said = !filters.length ? plural(fits, 'car') : filters.join() === 'saved' ? (fits ? plural(fits, 'saved car') : 'No saved cars') : fits === 1 ? '1 car fits' : fits ? `${int(fits)} cars fit` : 'No car fits';
  /** For buttons that disappear when they are used: the next stop for the keyboard is the new count. */
  const widen = (b: Ask) => { change(b); box.current?.querySelector('output')?.focus({ preventScroll: true }); };
  const menu = SORT_MENU.includes(ask.sort) ? SORT_MENU : [...SORT_MENU, ask.sort];
  const noneSaved = a.saved && ready && !saved.length;
  const mode = weights ? 'Scores use your own weights.' : answered ? 'Scores are for you, from your answers.' : 'Scores use our standard mix.';
  return (
    <section className="results" ref={box} data-live={on || failed || undefined} aria-label="Cars">
      <span className="bar-edge" aria-hidden />
      <div className={`bar${stuck ? ' stuck' : ''}`}>
        <div className="wrap">
          <output aria-live="polite" tabIndex={-1}>{said}</output>
          <button type="button" className="text-btn to-top" onClick={toTop} tabIndex={stuck ? undefined : -1}><ArrowUp className="icon" aria-hidden />Change what you ask for</button>
          <div className="find">
            <Search className="icon" aria-hidden />
            <input type="search" aria-label="Find a car by name" placeholder="Find by name" autoComplete="off" value={ask.q} onChange={(e) => change({ q: e.target.value.slice(0, 60) }, true)} />
            {ask.q && <button type="button" className="icon-btn" onClick={(e) => { change({ q: '' }); (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus(); }} aria-label="Clear the name"><X size={20} aria-hidden /></button>}
          </div>
          <Slot label="Sort by" value={ask.sort} onChange={(sort) => change({ sort })} options={menu.map((s) => ({ value: s, label: SORTS[s].label }))} />
          {ask.view === 'table' && <ColumnPicker cols={ask.cols ?? USUAL} />}
          <Seg label="View" value={ask.view} onChange={(view) => change({ view })} options={[{ value: 'pictures', label: 'Pictures', icon: <Images className="icon" aria-hidden /> }, { value: 'table', label: 'Table', icon: <Table2 className="icon" aria-hidden /> }]} />
        </div>
      </div>

      <div className="wrap notes">
        <p>{ready ? mode : 'Scores use our standard mix.'} <a href={url(ready && weights ? '/scores/' : '/find/')}>{ready && weights ? 'Change them' : ready && answered ? 'Change your answers' : 'Make them yours'}</a> or <a href={url('/scores/')}>see how they work</a>.</p>
        {more > 0 && (
          <p>
            {a.maybe ? `${more === 1 ? '1 car that might fit is' : `${more} cars that might fit are`} at the end of the list.` : `${more === 1 ? '1 more car' : `${more} more cars`} might fit: ${picked!.missing} is not published for ${more === 1 ? 'it' : 'them'}.`}{' '}
            <button type="button" onClick={() => change({ maybe: !a.maybe })}>{a.maybe ? 'Hide' : 'Show'} {more === 1 ? 'it' : 'them'}{!a.maybe && ' too'}</button>
          </p>
        )}
      </div>

      {failed && !data && <div className="wrap empty" role="alert"><h2>The full list did not load</h2><p>Check your connection. These are the first cars only, and the filters do not work yet.</p><button type="button" className="btn" onClick={load}>Try again</button></div>}

      <Flip className="list" move={move} lively={() => moved !== 'start'} rewind={() => moved === 'here'}>
        {total > 0 && (a.view === 'table' && picked
          ? <CarTable picked={picked} showMaybe={a.maybe} cols={cols} sort={a.sort} onSort={(sort) => change({ sort })} show={show} />
          : <div className="wrap"><Shelf list={list} sort={a.sort} max={a.max} show={show} /></div>)}
      </Flip>
      {picked && show < total && show >= STEP && a.view !== 'table' && (
        <div className="wrap more-cars">
          <p>That was {show} of {total} cars.</p>
          <button type="button" className="btn" onClick={() => startTransition(() => setShow(show + STEP))}>Show {total - show > STEP ? `${STEP} more` : `the last ${total - show}`}</button>
          {total - show > STEP && <button type="button" className="btn plain" onClick={() => startTransition(() => setShow(total))}>Show all</button>}
        </div>
      )}

      {picked && !fits && (
        <div className="wrap empty">
          <h2>{noneSaved ? 'You have not saved a car yet' : filters.length === 1 && a.q ? `No car is called ${a.q.trim()}` : 'No car fits all of that'}</h2>
          <p>{noneSaved ? 'Tap Save on any car and it will wait for you here. The list stays in this browser.' : wider.length ? 'Give up one thing and the list opens up. This one helps the most:' : 'Take away a few things you asked for, and try again.'}</p>
          <div className="empty-acts">
            {noneSaved ? <button type="button" className="btn" onClick={() => widen(without(a, 'saved'))}>Show all the cars</button> : (
              <>
                {wider[0] && <button type="button" className="btn" onClick={() => widen(without(a, wider[0].k))}>{loosenText(wider[0].k)} ({plural(wider[0].n, 'car')})</button>}
                <button type="button" className={wider[0] ? 'btn plain' : 'btn'} onClick={() => widen(cleared(a))}>Start again with all {count}</button>
              </>
            )}
          </div>
        </div>
      )}
      {extra.length > 0 && (
        <div className="wrap wider"><p>Want more to choose from?</p>{extra.map((w) => <button key={w.k} type="button" className="btn plain compact" onClick={() => widen(without(a, w.k))}>{loosenText(w.k)} ({plural(w.n, 'car')})</button>)}</div>
      )}

      <div className="wrap end-note">
        {a.view === 'table' && total > 0 && <p><span className="key">12</span> marks the best figure in a column. All figures in a row are for the trim named under the car: the cheapest one that fits, or the one that does best at what you sort by. Only the score is for the trim that suits you best. <b>*</b> means the source does not say if VAT is included: with VAT it could be 5% more.</p>}
        <p>The cost of owning a car counts lost value, insurance, fuel or charging, and servicing over {inputs.years} years at {int(inputs.km)} km a year. <a href={url('/costs/')}>Change that on Running costs</a>.</p>
        {a.view !== 'table' && <p>Many sources do not say if VAT is included in a price. Each car&rsquo;s own page tells you, and shows the price with VAT added.</p>}
      </div>

      <div className="peek" data-on={stuck} inert={!stuck}><span>{said}</span><button type="button" onClick={toTop}><ArrowUp size={18} aria-hidden />Change</button></div>
    </section>
  );
}
