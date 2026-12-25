import { ArrowDown, ArrowUp } from 'lucide-react';
import { Fragment, memo, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { CompareButton, SaveButton } from '@/components/Actions';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { powerWord, scoreWord, STATUS_LABEL, testName } from '@/lib/engine';
import { date, int, round10 } from '@/lib/format';
import { carUrl } from '@/lib/pictures';
import { column, driveOf, noPlug, phoneOf, SORTS, whole, type ColKey, type Column, type Row } from './columns';
import type { Fit, Picked } from './pick';
import { missingText } from './pick';

const None = ({ children = 'not published' }: { children?: string }) => <span className="none">{children}</span>;
const figure = (v: number | null | undefined, text?: string) => (v == null ? <None /> : text ?? int(v));
function cell(k: ColKey, r: Row): ReactNode {
  const c = r.car;
  switch (k) {
    case 'score': return <span className="t-score"><Pot v={r.total} small /><span>{scoreWord(r.total)}</span></span>;
    case 'price': return c.priceFrom == null ? <None>not out yet</None> : <>{int(c.priceFrom)}{c.vatUnknown && <sup title="The source does not say if VAT is included">*</sup>}</>;
    case 'month': return r.month == null ? <None>not known</None> : int(r.month);
    case 'fuel': return powerWord(c);
    case 'seats': return c.seats.length ? c.seats.join(' or ') : <None />;
    case 'range': return noPlug(c) ? <None>no plug</None> : figure(round10(c.real));
    case 'total': return figure(round10(c.totalReal));
    case 'charging': return noPlug(c) ? <None>no plug</None> : c.dc === 0 ? <None>none</None> : figure(c.dc);
    case 'acc': return figure(c.acc, c.acc?.toFixed(1));
    case 'power': return figure(c.hp);
    case 'boot': return figure(c.boot);
    case 'length': return figure(c.L, c.L ? (c.L / 1000).toFixed(2) : '');
    case 'ground': return figure(c.ground);
    case 'drive': { const d = driveOf(c); return d == null ? <None /> : ['Two', 'Two or four', 'All four'][d]; }
    case 'stars': return c.ncap.stars ? <>{c.ncap.stars} stars<small>{testName(c)}</small></> : <None>no test found</None>;
    case 'warranty': return figure(column.warranty.value(r));
    case 'phone': { const p = phoneOf(c); return p == null ? <None>not confirmed</None> : ['No', 'Some trims', 'Yes'][p]; }
    case 'launch': return c.raw.uae_launch ? date(c.raw.uae_launch) : <None>not known</None>;
    default: return null;
  }
}

/** Keeps "EM-i" from breaking at the hyphen. */
const Name = ({ children }: { children: string }) => <span>{children.split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}{w.includes('-') ? <span className="nowrap">{w}</span> : w}</Fragment>)}</span>;

const Line = memo(function Line({ row, cols, best, missing }: { row: Row; cols: Column[]; best: string; missing?: string }) {
  const c = row.car, top = best.split(','), trim = (whole(row).trims?.length ?? 0) > 1 ? c.trimName : '', under = [trim, missing || (c.status !== 'sale' && STATUS_LABEL[c.status])].filter(Boolean).join('. ');
  return (
    <tr data-id={row.id}>
      <th scope="row" className="t-name">
        <div>
          <span className="mini paint" style={picPaint(row.pics)}><span className="ground" /><CarPic pics={row.pics} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
          <span><a href={carUrl(c.id)}><Name>{c.name}</Name></a>{under && <small>{under}</small>}</span>
        </div>
      </th>
      {cols.map((x) => <td key={x.k} className={x.words ? 'words' : undefined}>{top.includes(x.k) ? <mark title="The best in this list">{cell(x.k, row)}</mark> : cell(x.k, row)}</td>)}
      <td className="t-acts"><div><SaveButton id={c.id} name={c.name} look="t-act" /><CompareButton id={c.id} name={c.name} look="t-act" /></div></td>
    </tr>
  );
});

/** Marks the best figure of a column, unless half the list shares it. */
function bests(fits: Fit[], cols: Column[]) {
  const out: Record<string, string> = {};
  if (fits.length < 4) return out;
  for (const c of cols) {
    if (!c.best) continue;
    const v = fits.map((f) => c.value(f.row)).filter((x): x is number => x != null);
    if (v.length < 4) continue;
    const top = c.low ? Math.min(...v) : Math.max(...v), who = fits.filter((f) => c.value(f.row) === top);
    if (who.length <= 3) for (const f of who) out[f.row.id] = `${out[f.row.id] ?? ''}${c.k},`;
  }
  return out;
}

function Head({ cols, sort, onSort, copy }: { cols: Column[]; sort: string; onSort: (name: string) => void; copy?: boolean }) {
  const now = SORTS[sort];
  const one = (c: Column) => {
    const on = now.col.k === c.k, next = SORTS[on ? now.other : c.sorts[0][0]];
    return (
      <th key={c.k} scope="col" className={c.k === 'name' ? 't-name' : c.words ? 'words' : undefined} aria-sort={on ? (now.up ? 'ascending' : 'descending') : undefined}>
        <button type="button" tabIndex={copy ? -1 : undefined} onClick={() => onSort(next.name)} title={next.label}>
          <span>{c.head}{c.unit && <small>{c.unit}</small>}</span>{on && (now.up ? <ArrowUp size={16} strokeWidth={2.6} aria-hidden /> : <ArrowDown size={16} strokeWidth={2.6} aria-hidden />)}
        </button>
      </th>
    );
  };
  return <thead><tr>{one(column.name)}{cols.map(one)}<th scope="col" className="t-acts"><span className="sr">Save or compare</span></th></tr></thead>;
}
const ACTS = 100;
const Widths = ({ cols }: { cols: Column[] }) => <colgroup><col className="w-name" />{cols.map((c) => <col key={c.k} className={`w-${c.k}`} style={{ '--cw': `${c.w}px` } as React.CSSProperties} />)}<col style={{ '--cw': `${ACTS}px` } as React.CSSProperties} /></colgroup>;

/** Cars as figures. The headings stay in view while the page scrolls, and the names while the table scrolls sideways. */
export function CarTable({ picked, showMaybe, cols, sort, onSort, show }: { picked: Picked; showMaybe: boolean; cols: Column[]; sort: string; onSort: (name: string) => void; show: number }) {
  const area = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), float = useRef<HTMLDivElement>(null);
  const best = useMemo(() => bests(picked.fits, cols), [picked, cols]);
  const width = cols.reduce((s, c) => s + c.w, ACTS);

  useEffect(() => {
    const a = area.current!, s = scroller.current!, f = float.current!;
    const slide = () => { f.scrollLeft = s.scrollLeft; a.classList.toggle('slid', s.scrollLeft > 4); a.classList.toggle('more', s.scrollLeft < s.scrollWidth - s.clientWidth - 4); };
    slide();
    s.addEventListener('scroll', slide, { passive: true });
    const size = new ResizeObserver(slide);
    size.observe(s);
    const top = parseFloat(getComputedStyle(a).getPropertyValue('--stick')) || 0;
    const seen = new IntersectionObserver(([e]) => { a.classList.toggle('floating', !e.isIntersecting && e.boundingClientRect.top < innerHeight / 2); slide(); }, { rootMargin: `-${top}px 0px 0px 0px` });
    seen.observe(s.querySelector('thead')!);
    return () => { s.removeEventListener('scroll', slide); size.disconnect(); seen.disconnect(); };
  }, [cols]);

  // On a small screen the column that decides the order may be out of sight: bring it next to the names.
  useEffect(() => {
    const s = scroller.current!, th = s.querySelector<HTMLElement>('thead th[aria-sort]:not(.t-name)'), name = s.querySelector<HTMLElement>('thead .t-name');
    if (!th || !name) return;
    const a = th.getBoundingClientRect(), left = a.left - name.getBoundingClientRect().right, right = a.right - s.getBoundingClientRect().right;
    if (left < 0 || right > 0) s.scrollBy({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, [sort]);

  const lines = picked.fits.slice(0, show), rest = showMaybe ? picked.maybe.slice(0, Math.max(0, show - lines.length)) : [];
  return (
    <div className="t-area" ref={area} style={{ '--w': `${width}px` } as React.CSSProperties}>
      <div className="t-float" aria-hidden><div ref={float}><table><Widths cols={cols} /><Head cols={cols} sort={sort} onSort={onSort} copy /></table></div></div>
      <div className="t-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Table of cars. It scrolls sideways when it does not fit">
        <table>
          <caption className="sr">Cars and their figures. Use the headings to sort.</caption>
          <Widths cols={cols} />
          <Head cols={cols} sort={sort} onSort={onSort} />
          <tbody>{lines.map((f) => <Line key={f.row.id} row={f.row} cols={cols} best={best[f.row.id] ?? ''} />)}</tbody>
          {rest.length > 0 && (
            <tbody>
              <tr className="t-split"><th colSpan={cols.length + 2} scope="rowgroup"><span>Might fit. Something you asked for is not published, so ask the dealer</span></th></tr>
              {rest.map((f) => <Line key={f.row.id} row={f.row} cols={cols} best="" missing={missingText(f.missing!)} />)}
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
