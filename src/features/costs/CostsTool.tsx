/** Running costs: up to four cars, one set of sliders, one chart, and the day-one list for the car you choose. */
import { useStore } from '@nanostores/react';
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react';
import { lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useReady } from '@/components/Actions';
import { Seg } from '@/components/Inputs';
import Late from '@/components/Late';
import { CarPic, picPaint } from '@/components/Pictures';
import { ownership } from '@/lib/cost';
import { cap, int, listOf, nb, plural } from '@/lib/format';
import { carUrl, url, type CarPics } from '@/lib/pictures';
import { $compare, $data, $evaluation, $scores, $trims, loadCars, MAX_COMPARE, type Loaded } from '@/stores';
import BreakEven from './BreakEven';
import { partner } from './distance';
import { about, Columns, Legend, share, type Pick, type Unit } from './Columns';
import { aed, biggest, costCar, cover, isPetrol, PARTS, partLabel, spell, ten, type CostCar } from './model';
import OnTheRoad from './OnTheRoad';
import { Assumptions, CostControls, FarNote, insuranceNote, useSettled, years } from './parts';
import { useCostInputs } from './state';
import './costs.css';
import './costs-page.css';

const AddCar = lazy(() => import('./AddCar'));
export interface Start { car: CostCar; pics: CarPics }
const COUNT = ['', 'One', 'Two', 'Three', 'Four'];

/** The link can name the cars: ?cars=byd-seal,jetour-t2, with &trims=1,2 counted from one, as on Compare. */
function fromLink(byId: Loaded['byId']) {
  const q = new URLSearchParams(location.search), ids = (q.get('cars') ?? '').split(',').map((s) => s.trim()), t = (q.get('trims') ?? '').split(',').map(Number);
  const asked = [...new Set(ids)].filter(Boolean), known = asked.filter((id) => byId[id]), cars = known.slice(0, MAX_COMPARE);
  return { cars, missing: asked.length - known.length, trims: Object.fromEntries(cars.map((id) => [id, t[ids.indexOf(id)] - 1] as const).filter(([id, n]) => byId[id].trims?.[n])) };
}

export default function CostsTool({ start }: { start: Start[] }) {
  const ready = useReady(), a = useCostInputs();
  const data = useStore($data), compare = useStore($compare), ev = useStore($evaluation), scores = useStore($scores), trims = useStore($trims);
  const [own, setOwn] = useState<string[] | null>(null), [unit, setUnit] = useState<Unit>('month'), [open, setOpen] = useState(false), [adding, setAdding] = useState(false), [failed, setFailed] = useState(false);
  const [gone, setGone] = useState('');
  const [chosen, setChosen] = useState<string | null>(null), set = useRef<HTMLDivElement>(null), ins = useRef<HTMLDivElement>(null);

  // Which cars: the link first, then the ones being compared, then the visitor's best three.
  useEffect(() => {
    loadCars().then((d) => {
      const link = fromLink(d.byId), one = link.missing === 1;
      if (Object.keys(link.trims).length) $trims.set({ ...$trims.get(), ...link.trims });
      if (link.cars.length) setOwn(link.cars);
      if (!link.missing) return;
      setGone(link.cars.length ? `${plural(link.missing, 'car')} in that link ${one ? 'is' : 'are'} not on the site any more.` : `The ${one ? 'car' : 'cars'} in that link ${one ? 'is' : 'are'} not on the site any more, so we show others. Add the ones you want.`);
      const u = new URL(location.href);
      if (!link.cars.length) { u.searchParams.delete('cars'); u.searchParams.delete('trims'); history.replaceState(history.state, '', u); }
    }).catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    const el = set.current!, watch = new ResizeObserver(() => el.style.setProperty('--tall', `${el.offsetHeight}px`));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const picks: Pick[] = useMemo(() => {
    const sums = (car: CostCar, pics?: CarPics): Pick => ({ car, pics, o: ownership(car, a) });
    if (!ready || !data || !ev) return start.map((s) => sums(s.car, s.pics));
    const best = ev.fits.filter((r) => r.car.priceFrom).slice(0, 3).map((r) => r.car.base?.id ?? r.car.id);
    const from = own ?? compare.filter((id) => data.byId[id]), ids = from.length ? from : best;
    return ids.map((id) => {
      const c = costCar(data.byId[id], trims[id] ?? scores[id]?.car.trimIndex);
      return sums(c.priceFrom || trims[id] != null ? c : costCar(data.byId[id]), data.pics[id]);
    });
  }, [ready, data, ev, own, compare, trims, scores, a.km, a.years, a.home, a.homeTariff, a.publicTariff, a.petrol, a.diesel, a.insPct]);
  const cars = picks.map((p) => p.car), ids = cars.map((c) => c.id), link = `cars=${ids.join(',')}${ready && ids.some((id) => trims[id] != null) ? `&trims=${cars.map((c) => c.trimIndex + 1).join(',')}` : ''}`;
  useEffect(() => { if (own) history.replaceState(history.state, '', `${location.pathname}?${link}${location.hash}`); }, [own, link]);
  const change = (next: string[]) => { setOwn(next.slice(0, MAX_COMPARE)); setGone(''); };
  // the button goes away with its car, so the keyboard moves on to the next car, or to the answer
  const takeOut = (id: string) => {
    const next = ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1];
    change(ids.filter((x) => x !== id));
    setTimeout(() => (document.querySelector<HTMLElement>(ids.length > 2 ? `.stack-x[data-car="${next}"]` : '#total-h'))?.focus({ preventScroll: true }));
  };
  const add = (id: string) => { setAdding(false); if (!ids.includes(id)) change([...ids, id]); };

  // What it comes to, in words
  const priced = picks.filter((p) => p.o).sort((x, y) => x.o!.total - y.o!.total), low = priced[0], high = priced[priced.length - 1];
  const gap = low && high ? high.o!.perMonth - low.o!.perMonth : 0, same = priced.length > 1 && gap / high.o!.perMonth < 0.03;
  const title = !low ? 'Pick a car with a price to see what it costs' : priced.length === 1 ? `The ${nb(low.car.name)} costs about ${aed(ten(low.o!.perMonth))} a month` : same ? 'They cost about the same to own' : `The ${nb(low.car.name)} costs the least, about ${aed(ten(low.o!.perMonth))} a month`;
  const tops = new Set(priced.map((p) => biggest(p.o!))), lossTop = tops.size === 1 && tops.has('loss');
  const unknownVat = cars.filter((c) => c.vatUnknown && c.priceFrom), by = share(unit, a), per = { month: 'a month', year: 'a year', all: `over ${years(a.years)}` }[unit];

  // Warranties that run out by distance before their years are up
  const covers = cars.filter((c) => c.status !== 'grey').map((c) => ({ c, w: cover(c.brand.uae?.warranty_vehicle, a.km) }));
  const early = covers.flatMap(({ c, w }) => (w.kind === 'limit' && w.early ? [{ c, w }] : [])).sort((x, y) => x.w.months - y.w.months);
  const noTerms = covers.filter((x) => x.w.kind === 'unknown').map((x) => `the ${x.c.name}`), imports = cars.filter((c) => c.status === 'grey').map((c) => `the ${c.name}`);
  const nextOut = covers.flatMap(({ c, w }) => (w.kind === 'limit' ? [{ c, km: w.limit / w.years }] : [])).sort((x, y) => x.km - y.km)[0];
  const coverCell = (c: CostCar) => { if (c.status === 'grey') return 'Import, ask'; const w = cover(c.brand.uae?.warranty_vehicle, a.km); return w.kind === 'unknown' ? 'Ask' : w.kind === 'nolimit' ? years(w.years) : spell(w.months); };

  const extra = useMemo(() => {
    const withPrice = cars.filter((c) => c.priceFrom);
    if (!ready || !data || !withPrice.length || (withPrice.some(isPetrol) && withPrice.some((c) => !isPetrol(c)))) return null;
    return partner(withPrice, data.cars.map((c) => costCar(c, scores[c.id]?.car.trimIndex)));
  }, [ready, data, scores, ids.join(), cars.map((c) => c.trimIndex).join()]);
  const one = cars.find((c) => c.id === chosen) ?? low?.car ?? cars[0];
  const said = useSettled(title);

  return (
    <>
      <section className="section wrap costs-tool" aria-labelledby="total-h">
        <div className="costs-grid">
          <div className="costs-set" ref={set}>
            <CostControls a={a} plugs={cars.some((c) => !isPetrol(c))} />
            <Assumptions a={a} cars={cars} open={open} onToggle={setOpen} insuranceRef={ins} />
            <p className="small quiet costs-ins">Insurance is counted at {a.insPct}% of the car&rsquo;s value. {insuranceNote(a.insPct)} <button type="button" className="cost-link" onClick={() => { setOpen(true); requestAnimationFrame(() => ins.current?.querySelector('input')?.focus()); }}>Change it</button></p>
          </div>
          <div className="costs-show">
            <div className="costs-say">
              {gone && <p className="warn" role="status">{gone}</p>}
              <h2 id="total-h" tabIndex={-1}>{title}</h2>
              {low && <p className="quiet">{priced.length > 1 && !same && <>That is {aed(ten(gap))} a month less than the {high.car.name}, or {aed(Math.round((high.o!.total - low.o!.total) / 100) * 100)} less over {years(a.years)}. </>}{lossTop ? `Lost value is the biggest part${priced.length > 1 ? ' for every car here' : ''}. It is an estimate, because nobody knows what a car will sell for.` : 'Lost value is an estimate, because nobody knows what a car will sell for.'}</p>}
              {!low && <p className="quiet">{cars.length === 1 ? `The ${cars[0].name} has no price yet, so there is nothing to work out.` : 'None of these cars has a price yet, so there is nothing to work out.'} Add a car that has one, or try your own price on <a href={carUrl(cars[0].id)}>the {cars[0].name} page</a>.</p>}
          {failed && <p className="warn">The full list of cars did not load, so you can only see these. Check your connection and try again.</p>}
            </div>
            {low && <div className="costs-bar"><Legend cars={cars} /><Seg label="Show the cost" value={unit} options={[{ value: 'month', label: 'A month' }, { value: 'year', label: 'A year' }, { value: 'all', label: a.years === 1 ? 'In all' : `All ${a.years} years` }]} onChange={setUnit} /></div>}
            <Columns picks={picks} unit={unit} a={a} best={priced.length > 1 && !same ? low.car.id : undefined} onRemove={takeOut} onTrim={(id, t) => $trims.set({ ...$trims.get(), [id]: t })} onAdd={ids.length < MAX_COMPARE ? () => { if (data) setAdding(true); } : undefined} />

            {early.length > 0 ? (
              <aside className="cost-cover early" aria-label="Warranty and distance">
                <ShieldAlert className="icon" aria-hidden />
                <div>
                  <h3>{early.length === 1 ? `The ${nb(early[0].c.name)} warranty ends early at ${int(a.km)} km a year` : `${COUNT[early.length]} warranties end early at ${int(a.km)} km a year`}</h3>
                  <p>{early.length === 1 ? 'It runs' : 'They run'} out by distance before {early.length === 1 ? 'its' : 'their'} years are up.</p>
                  <ul className="cost-spans">
                    {early.map(({ c, w }) => (
                      <li key={c.id} style={{ '--w': (w.years / Math.max(...early.map((e) => e.w.years))) * 100, '--v': (w.months / (w.years * 12)) * 100 } as React.CSSProperties}>
                        <span>{c.name}</span><span>{spell(w.months)}</span><i aria-hidden><b /></i><span className="small cost-why">Promised for {years(w.years)} or {int(w.limit)} km.{w.months < a.years * 12 && ` Your last ${spell(a.years * 12 - w.months)} would have no cover.`}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="small"><a href={url('/guide/high-mileage/')}>Buying for long distances</a></p>
                </div>
              </aside>
            ) : nextOut && nextOut.km < 60000 ? (
              <p className="costs-ok"><ShieldCheck className="icon" aria-hidden /><span>At {int(a.km)} km a year {noTerms.length || imports.length ? 'none of the warranties we know' : 'no warranty here'} ends early. Above {int(Math.floor(nextOut.km / 100) * 100)} km a year, the {nextOut.c.name} would be the first to run out.{noTerms.length > 0 && ` We found no warranty terms for ${listOf(noTerms)}, so ask the dealer.`}{imports.length > 0 && ` ${cap(listOf(imports))} ${imports.length > 1 ? 'are imports' : 'is an import'} without a maker\u2019s warranty.`}</span></p>
            ) : null}

            {low && <div className="table-wrap costs-table" tabIndex={0} role="region" aria-label="The same numbers in a table">
              <table style={{ '--n': cars.length } as React.CSSProperties}>
                <caption className="sr">What each car costs {per}</caption>
                <thead><tr><th scope="col">Cost {per}</th>{cars.map((c) => <th key={c.id} scope="col" className="n">{c.name}</th>)}</tr></thead>
                <tbody>
                  {PARTS.map((k) => <tr key={k}><th scope="row"><i className={`shade ${k}`} aria-hidden />{partLabel(k, cars)}</th>{picks.map((p) => <td key={p.car.id} className="n">{p.o ? int(about(p.o[k] * by, unit)) : ''}</td>)}</tr>)}
                  <tr className="sum"><th scope="row">Total in AED</th>{picks.map((p) => <td key={p.car.id} className="n">{p.o ? int(about(p.o.total * by, unit)) : 'No price'}</td>)}</tr>
                  <tr><th scope="row">For each km</th>{picks.map((p) => <td key={p.car.id} className="n">{p.o ? p.o.perKm.toFixed(2) : ''}</td>)}</tr>
                  <tr><th scope="row">Price to buy</th>{picks.map((p) => <td key={p.car.id} className="n">{p.o ? int(p.o.price) : ''}</td>)}</tr>
                  <tr><th scope="row">Worth after {years(a.years)}</th>{picks.map((p) => <td key={p.car.id} className="n">{p.o ? int(Math.round(p.o.resale / 100) * 100) : ''}</td>)}</tr>
                  <tr className="words"><th scope="row">Car warranty lasts</th>{cars.map((c) => { const late = early.some((e) => e.c.id === c.id); return <td key={c.id} className={`n${late ? ' warn' : ''}`}>{coverCell(c)}</td>; })}</tr>
                </tbody>
              </table>
            </div>}
            <div className="costs-notes">
              {unknownVat.length > 0 && <p className="small quiet">{unknownVat.length === cars.length && cars.length > 1 ? 'The sources for these prices do not say if VAT is included.' : `The source for the ${listOf(unknownVat.map((c) => c.name))} price does not say if VAT is included.`} If it is not, lost value and insurance go up by 5%.</p>}
              {low && <p className="small quiet">Not counted: registration, tolls, parking, tyres and loan interest.{picks.some((p) => p.o?.fuelGuessed) ? ` Fuel use is our guess for the ${listOf(picks.filter((p) => p.o?.fuelGuessed).map((p) => p.car.name))}, because it is not published.` : ''}</p>}
              <FarNote km={a.km} />
              {ids.length > 1 && <p><a className="link" href={url(`/compare/?${link}`)}>Compare everything else about them<ArrowRight className="icon" aria-hidden /></a></p>}
            </div>
          </div>
        </div>
        <p className="sr" aria-live="polite">{said}</p>
      </section>

      <div className="wrap">{low && <BreakEven cars={cars.filter((c) => c.priceFrom)} extra={extra} a={a} onAdd={ids.length < MAX_COMPARE ? add : undefined} />}</div>

      <section className="section wrap" aria-label="What you pay on day one">
        <OnTheRoad key={`${one.id}-${one.trimIndex}`} car={one} pick={cars.length > 1 ? (
          <div className="costs-tabs" role="radiogroup" aria-label="Which car?">
            {picks.map((p) => (
              <label key={p.car.id}><input type="radio" name="day-one-car" checked={p.car.id === one.id} onChange={() => setChosen(p.car.id)} />
                <span className="mini paint" style={picPaint(p.pics)}><span className="ground" /><CarPic pics={p.pics} name={p.car.name} shape={p.car.shape} sameSize decorative /></span><span>{p.car.name}</span></label>
            ))}
          </div>
        ) : undefined} />
      </section>
      {adding && <Late onClose={() => setAdding(false)}><AddCar here={ids} onPick={add} onClose={() => setAdding(false)} /></Late>}
    </>
  );
}
