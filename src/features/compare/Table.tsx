import { useStore } from '@nanostores/react';
import { Check, Minus, Plus, Star, TriangleAlert } from 'lucide-react';
import { useMemo, type CSSProperties } from 'react';
import { Help } from '@/components/Help';
import { Tick } from '@/components/Inputs';
import { aed, listOf } from '@/lib/format';
import { url } from '@/lib/pictures';
import { bestOf, GROUPS, sameCells, type Cell, type Context } from './rows';
import { $onlyDiff, useSideScroll, type Column } from './state';

const MARK = { yes: Check, some: Plus, no: Minus };
function Value({ cell, best }: { cell: Cell; best: boolean }) {
  const Mark = cell.mark && cell.mark !== 'unknown' ? MARK[cell.mark] : null;
  if (cell.list) return <ul className="cmp-checks">{cell.list.map((t) => <li key={t}><TriangleAlert size={15} aria-hidden />{t}</li>)}</ul>;
  return (
    <>
      <span className={`cmp-v${best ? ' best' : ''}${cell.known === false ? ' unknown' : ''}`} data-mark={cell.mark}>
        {best && <><Star size={16} aria-hidden /><span className="sr">Best: </span></>}
        {Mark && <Mark size={16} strokeWidth={3} aria-hidden />}
        <span>{cell.v}</span>
      </span>
      {cell.sub && <small>{cell.sub}</small>}
    </>
  );
}

/** Everything next to everything. Real table markup, so screen readers can walk it row by row. */
export function CompareTable({ cols, context }: { cols: Column[]; context: Context }) {
  const onlyDiff = useStore($onlyDiff), strip = useSideScroll();
  const groups = useMemo(() => GROUPS.map((g) => {
    const rows = g.rows.map((r) => { const cells = cols.map((c) => r.cell(c, context)); return { r, cells, best: bestOf(cells, r.better), blank: cells.every((c) => c.known === false), same: sameCells(cells) }; });
    const open = rows.filter((x) => !(x.blank && !x.r.keep));
    return { ...g, open, shown: open.filter((x) => !onlyDiff || !x.same), nobody: rows.filter((x) => x.blank && !x.r.keep && !x.r.quiet).map((x) => x.r.label) };
  }), [cols, context, onlyDiff]);
  const total = groups.reduce((a, g) => a + g.open.length, 0), shown = groups.reduce((a, g) => a + g.shown.length, 0), same = groups.reduce((a, g) => a + g.open.filter((x) => x.same).length, 0);
  const n = cols.length;
  return (
    <section className="cmp-table-part" aria-labelledby="cmp-all">
      <div className="cmp-table-head">
        <h2 id="cmp-all">Everything side by side</h2>
        <div className="cmp-table-tools">
          <span className="no-print"><Tick checked={onlyDiff} onChange={(v) => $onlyDiff.set(v)}>Show only differences</Tick></span>
          <p className="small quiet" aria-live="polite">{onlyDiff ? `${shown} of ${total} rows. The other ${total - shown} are the same for ${n === 2 ? 'both' : 'all'}.` : same ? `${total} rows, and ${same} of them are the same for ${n === 2 ? 'both' : 'all'}.` : `${total} rows.`}</p>
        </div>
        <p className="cmp-key"><span className="cmp-v best"><Star size={16} aria-hidden /><span>Best</span></span> marks the best figure in a row, when there is one.</p>
        <nav className="cmp-jump no-print" aria-label="Parts of the table">{groups.filter((g) => g.shown.length).map((g) => <a key={g.k} className="text-btn" href={`#cmp-${g.k}`}>{g.label}</a>)}</nav>
      </div>
      <div className="cmp-strip cmp-scroll" ref={strip} tabIndex={n > 2 ? 0 : undefined} role="region" aria-label="Comparison table">
        <table className="cmp-table" role="table" style={{ '--n': n } as CSSProperties}>
          <caption className="sr">{listOf(cols.map((c) => c.car.name))} compared</caption>
          <thead role="rowgroup"><tr role="row"><td role="cell" />{cols.map((c) => <th key={c.id} role="columnheader" scope="col">{c.car.name}{c.m.trimName && <small>{c.m.trimName}</small>}</th>)}</tr></thead>
          {groups.filter((g) => g.shown.length || (!onlyDiff && g.nobody.length)).map((g) => (
            <tbody key={g.k} role="rowgroup" id={`cmp-${g.k}`}>
              <tr role="row" className="cmp-group"><th role="columnheader" scope="rowgroup" colSpan={n + 1}><h3>{g.label}</h3></th></tr>
              {g.shown.map(({ r, cells, best }) => (
                <tr key={r.k} role="row">
                  <th role="rowheader" scope="row"><span>{r.label}{r.help && <Help about={r.label.toLowerCase()}>{r.help}</Help>}</span></th>
                  {cells.map((cell, i) => <td key={cols[i].id} role="cell" className="paint" style={cols[i].paint}><Value cell={cell} best={best[i]} /></td>)}
                </tr>
              ))}
              {g.nobody.length > 0 && !onlyDiff && <tr role="row" className="cmp-nobody"><td role="cell" colSpan={n + 1}><span>Not published for {n === 2 ? 'either car' : 'any of them'}: {listOf(g.nobody.map((x) => (/^(Arabic|Apple|Android|CarPlay|ISOFIX)|^\w*[A-Z]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1))))}.</span></td></tr>}
              {g.k === 'price' && g.shown.some((x) => x.r.k === 'month') && <tr role="row" className="cmp-nobody no-print"><td role="cell" colSpan={n + 1}><span>Costs are for {context.costs.years} years, {context.costs.km.toLocaleString('en-US')} km a year and petrol at {aed(context.costs.petrol).replace(/\d.*/, '')}{context.costs.petrol} a litre. <a href={url(`/costs/?cars=${cols.map((c) => c.id).join(',')}`)}>Use your own numbers</a></span></td></tr>}
            </tbody>
          ))}
        </table>
      </div>
      {onlyDiff && !shown && <p className="cmp-note">These cars are the same in every row we know about. Turn the switch off to see the figures.</p>}
    </section>
  );
}
