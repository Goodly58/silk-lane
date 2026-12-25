import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, List, Network, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Seg, Slot } from '@/components/Inputs';
import { CarPic, picPaint } from '@/components/Pictures';
import { aedShort, plural } from '@/lib/format';
import { brandUrl } from '@/lib/pictures';
import { rank } from '@/lib/search';
import type { Family } from './families';
import { StrengthMark } from './Mark';
import type { BrandRow, Power } from './rows';
import './brands.css';

type Sort = 'strength' | 'name' | 'centres' | 'warranty' | 'cars' | 'price' | 'resale';
type View = 'list' | 'family';
/** Which way each column sorts first: the useful end on top. */
const FIRST: Record<Sort, 1 | -1> = { strength: -1, name: 1, centres: -1, warranty: -1, cars: -1, price: 1, resale: -1 };
const COLUMNS: { k: Sort; label: string; cls: string }[] = [
  { k: 'name', label: 'Brand', cls: 'c-name' }, { k: 'strength', label: 'Strength', cls: 'c-strength' }, { k: 'centres', label: 'Dealer and service', cls: 'c-dealer' },
  { k: 'warranty', label: 'Warranty', cls: 'c-warranty' }, { k: 'price', label: 'Cars and prices', cls: 'c-cars' }, { k: 'resale', label: 'Resale', cls: 'c-resale' },
];
const SORTS: { value: Sort; label: string }[] = [
  { value: 'strength', label: 'Strongest first' }, { value: 'centres', label: 'Most service centres' }, { value: 'warranty', label: 'Longest warranty' }, { value: 'resale', label: 'Best resale' },
  { value: 'price', label: 'Lowest price' }, { value: 'cars', label: 'Most cars' }, { value: 'name', label: 'A to Z' },
];
const RISKS = [{ r: 1, label: 'Very low' }, { r: 2, label: 'Low' }, { r: 3, label: 'Medium' }, { r: 4, label: 'High' }, { r: 5, label: 'Very high' }];
const value = (b: BrandRow, k: Sort): number | string | null => ({ strength: b.strength, name: b.name.toLowerCase(), centres: b.centres, warranty: b.warranty, cars: b.cars, price: b.from, resale: b.resale })[k];
function compare(a: BrandRow, b: BrandRow, k: Sort, dir: 1 | -1) {
  const x = value(a, k), y = value(b, k);
  // what we do not know goes last, whichever way the list runs
  if (x == null || y == null) return x === y ? b.strength - a.strength : x == null ? 1 : -1;
  return (x < y ? -1 : x > y ? 1 : 0) * dir || b.strength - a.strength || a.name.localeCompare(b.name);
}

function Row({ b, still }: { b: BrandRow; still: boolean }) {
  return (
    <motion.li layout={still ? false : 'position'} transition={{ duration: 0.35, ease: [0.3, 0.75, 0.25, 1] }} className="b-row paint" style={picPaint(b.pics)}>
      <span className="b-pic" aria-hidden><span className="ground" /><CarPic pics={b.pics} name={b.carName} shape={b.shape} sameSize decorative /></span>
      <div className="c-name"><h3><a href={brandUrl(b.id)}>{b.name}</a></h3><p>{b.owner}</p></div>
      <div className="c-strength"><StrengthMark v={b.strength} word={b.word} /></div>
      <dl>
        <div className="c-dealer"><dt>Dealer and service</dt><dd>{b.official ? b.dealer : <span className="warn">{b.dealer}</span>}<small>{b.centres == null ? 'Service centres not published' : b.centres === 0 ? 'No service centre' : plural(b.centres, 'service centre')}</small></dd></div>
        <div className="c-warranty"><dt>Warranty</dt><dd>{b.warranty == null ? <span className="quiet">Not published</span> : <>{plural(b.warranty, 'year')}<small>{b.warrantyKm || 'Limit not published'}</small></>}</dd></div>
        <div className="c-cars"><dt>Cars and prices</dt><dd>{plural(b.cars, 'car')}<small>{b.from == null ? 'No prices yet' : b.to === b.from ? aedShort(b.from) : `${aedShort(b.from)} to ${aedShort(b.to)!.replace(/^AED\s/, '')}`}</small></dd></div>
        <div className="c-resale"><dt>Resale</dt><dd>{b.resaleWord}<small>{b.resale.toFixed(1)} out of 10</small></dd></div>
      </dl>
    </motion.li>
  );
}

export default function BrandList({ rows, families, emirates }: { rows: BrandRow[]; families: Family[]; emirates: string[] }) {
  const [view, setView] = useState<View>('list'), [sort, setSort] = useState<Sort>('strength'), [dir, setDir] = useState<1 | -1>(-1);
  const [q, setQ] = useState(''), [place, setPlace] = useState('any'), [power, setPower] = useState<'any' | Power>('any'), [risk, setRisk] = useState(0);
  const [still, setStill] = useState(true);
  const find = useDeferredValue(q).trim();

  useEffect(() => {
    const u = new URLSearchParams(location.search);
    if (u.get('view') === 'family') setView('family');
    const s = u.get('sort') as Sort | null;
    if (s && s in FIRST) { setSort(s); setDir(FIRST[s]); }
    setTimeout(() => setStill(matchMedia('(prefers-reduced-motion: reduce)').matches), 60);
  }, []);
  const remember = (k: string, v: string | null) => { const u = new URL(location.href); if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); history.replaceState(null, '', u); };
  const show = (v: View) => { setView(v); remember('view', v === 'family' ? v : null); };
  const by = (k: Sort, d = k === sort ? ((-dir) as 1 | -1) : FIRST[k]) => { setSort(k); setDir(d); remember('sort', k === 'strength' ? null : k); };

  const base = useMemo(() => rows.filter((b) =>
    (!find || rank(`${b.name} ${b.owner} ${b.dealer} ${families.find((f) => f.id === b.family)?.name ?? ''}`, find) > 0)
    && (place === 'any' || b.emirates.includes(place)) && (power === 'any' || b.powers.includes(power))), [rows, families, find, place, power]);
  const list = useMemo(() => base.filter((b) => !risk || b.risk === risk).sort((a, b) => compare(a, b, sort, dir)), [base, risk, sort, dir]);
  const filtered = !!q || place !== 'any' || power !== 'any' || risk > 0;
  const clear = () => { setQ(''); setPlace('any'); setPower('any'); setRisk(0); };

  const head = (c: (typeof COLUMNS)[number]) => {
    const on = sort === c.k, Arrow = dir === 1 ? ArrowUp : ArrowDown;
    return <button key={c.k} type="button" className={c.cls} aria-pressed={on} onClick={() => by(c.k)} aria-label={`Sort by ${c.label.toLowerCase()}`}>{c.label}{on && <Arrow size={16} aria-hidden />}</button>;
  };

  return (
    <div className="b-list">
      <div className="b-risk">
        <p id="b-risk-label">How likely is each brand to leave the UAE? Our estimate, in five steps. Pick one to see only those.</p>
        <div role="group" aria-labelledby="b-risk-label">
          {RISKS.map(({ r, label }) => {
            const n = base.filter((b) => b.risk === r).length;
            return <button key={r} type="button" data-r={r} aria-pressed={risk === r} style={{ '--n': Math.max(n, 0.6) } as React.CSSProperties} onClick={() => setRisk(risk === r ? 0 : r)}><strong>{n}</strong><span>{label}<span className="sr"> risk, {plural(n, 'brand')}</span></span></button>;
          })}
        </div>
      </div>

      <div className="b-bar">
        <label className="b-find"><Search className="icon" aria-hidden /><span className="sr">Find a brand, an owner or a dealer</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Brand, owner or dealer" /></label>
        <Slot label="Sold in" value={place} onChange={setPlace} options={[{ value: 'any', label: 'Sold anywhere' }, ...emirates.map((e) => ({ value: e, label: `Sold in ${e}` }))]} />
        <Slot<'any' | Power> label="Kind of power" value={power} onChange={setPower} options={[{ value: 'any', label: 'Any power' }, { value: 'electric', label: 'Has electric cars' }, { value: 'plug', label: 'Has plug-in hybrids' }, { value: 'petrol', label: 'Has petrol or hybrid' }]} />
        <Slot<Sort> label="Sort" value={sort} onChange={(k) => by(k, FIRST[k])} options={SORTS} />
        <Seg<View> label="View" value={view} onChange={show} options={[{ value: 'list', label: 'List', icon: <List className="icon" aria-hidden /> }, { value: 'family', label: 'Families', icon: <Network className="icon" aria-hidden /> }]} />
      </div>
      <p className="b-count" aria-live="polite">{list.length === rows.length ? `All ${rows.length} brands` : list.length ? `${list.length} of ${rows.length} brands` : 'No brand matches'}{filtered && <button type="button" className="text-btn" onClick={clear}><X className="icon" aria-hidden />Clear</button>}</p>

      {list.length > 0 && <div className="b-head">{COLUMNS.slice(0, 2).map(head)}<div>{COLUMNS.slice(2).map(head)}</div></div>}
      {view === 'list' ? (
        <><h2 className="sr">Every brand</h2><ul className="b-rows">{list.map((b) => <Row key={b.id} b={b} still={still} />)}</ul></>
      ) : (
        families.map((f) => {
          const own = list.filter((b) => b.family === f.id);
          if (!own.length) return null;
          return (
            <section key={f.id} className="b-family" id={`family-${f.id}`}>
              <header><h2>{f.name}</h2><p>{f.about}</p></header>
              <ul className="b-rows">{own.map((b) => <Row key={b.id} b={b.share ? { ...b, owner: b.share } : b} still={still} />)}</ul>
            </section>
          );
        })
      )}
      {!list.length && <div className="b-none"><p>Nothing fits all of that at once.</p><button type="button" className="btn compact" onClick={clear}>Show every brand</button></div>}
    </div>
  );
}
