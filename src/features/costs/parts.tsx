/** Controls and notes shared by the car page and the Running costs page. */
import { Plus, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode, type RefObject } from 'react';
import { Range, Seg } from '@/components/Inputs';
import type { CostInputs } from '@/lib/cost';
import { cap, int } from '@/lib/format';
import { url } from '@/lib/pictures';
import { aed, ASSUMPTIONS, brandWord, cover, HOME_OPTIONS, homeOption, KM, spell, type Cover, type CostCar } from './model';
import { DEFAULTS, resetCosts, setCost } from './state';

export const years = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`;
const tariff = (x: number) => `AED ${x.toFixed(2)}`;
/** What we say about insurance, next to every place it is counted. */
export const insuranceNote = (pct: number) => (pct >= 4 ? 'That is near the top of what brokers quote for Chinese cars, and many people pay less.' : 'Insurers ask 1.25% to 4.5% for Chinese cars, so check it against a real quote.');

/** Waits until the visitor stops moving a slider, so a screen reader is not flooded. */
export function useSettled<T>(value: T, ms = 700) {
  const [v, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => set(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** A price box small enough to sit between other fields. */
export function SmallMoney({ label, value, onChange, placeholder, note, hideLabel, inputRef }: { label: string; value: number | null; onChange: (v: number | null) => void; placeholder?: string; note?: ReactNode; hideLabel?: boolean; inputRef?: RefObject<HTMLInputElement | null> }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr' : undefined}>{label}</label>
      <span className="cost-money"><span aria-hidden>AED</span><input ref={inputRef} id={id} inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value == null ? '' : int(value)} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 7); onChange(d ? Number(d) : null); }} /></span>
      {note && <p className="small quiet">{note}</p>}
    </div>
  );
}

/** Distance, years and charging: the three things that change the result most. */
export function CostControls({ a, plugs }: { a: CostInputs; plugs: boolean }) {
  return (
    <div className="cost-controls">
      <Range label="How far do you drive in a year?" value={a.km} {...KM} onChange={(km) => setCost({ km })} show={`${int(a.km)} km`} note={`About ${int(a.km / 365)} km a day.`} />
      <Range label="How long will you keep it?" value={a.years} min={1} max={10} onChange={(n) => setCost({ years: n })} show={years(a.years)} />
      {plugs && <div className="cost-home"><p className="label">Will you charge at home?</p><Seg label="Will you charge at home?" value={homeOption(a.home)} options={HOME_OPTIONS} onChange={(home) => setCost({ home })} /></div>}
    </div>
  );
}

export function Fold({ title, open, onToggle, children, className = '' }: { title: ReactNode; open: boolean; onToggle: (v: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <details className={`cost-fold ${className}`} open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary>{title}<Plus className="icon" aria-hidden /></summary>
      <div className="cost-fold-in">{children}</div>
    </details>
  );
}

/** Every number behind the sums, with where it comes from. */
export function Assumptions({ a, cars, price, open, onToggle, insuranceRef }: { a: CostInputs; cars: Pick<CostCar, 'pt' | 'plug' | 'diesel'>[]; price?: number | null; open: boolean; onToggle: (v: boolean) => void; insuranceRef?: RefObject<HTMLDivElement | null> }) {
  const plugs = cars.some((c) => c.pt === 'BEV' || c.plug), burns = cars.filter((c) => c.pt !== 'BEV');
  const changed = ASSUMPTIONS.some((k) => a[k] !== (DEFAULTS as Record<string, unknown>)[k]);
  const quoted = price ? Math.round((price * a.insPct) / 100) : null;
  const [quote, setQuote] = useState<number | null>(null);
  const typed = (v: number | null) => { setQuote(v); if (v && price) setCost({ insPct: Math.round(Math.min(10, Math.max(0.5, (v / price) * 100)) * 100) / 100 }); };
  return (
    <Fold title="Change the assumptions" open={open} onToggle={onToggle} className="cost-assume">
      <div ref={insuranceRef} className="cost-ins">
        <Range label={'Insurance, share of the car\u2019s value a year'} value={a.insPct} min={1} max={7} step={0.05} onChange={(insPct) => { setQuote(null); setCost({ insPct }); }} show={`${a.insPct}%`} note={DEFAULTS.insNote} />
        {price ? <SmallMoney label="Got an insurance quote? Type it here" value={quote} placeholder={quoted ? int(quoted) : undefined} onChange={typed} /> : null}
      </div>
      {plugs && <Range label="Electricity at home, one unit" value={a.homeTariff} min={0.2} max={0.6} step={0.01} onChange={(homeTariff) => setCost({ homeTariff })} show={tariff(a.homeTariff)} note={DEFAULTS.homeTariffNote} />}
      {plugs && <Range label="Public fast charging, one unit" value={a.publicTariff} min={0.7} max={2.5} step={0.01} onChange={(publicTariff) => setCost({ publicTariff })} show={tariff(a.publicTariff)} note={DEFAULTS.publicTariffNote} />}
      {burns.some((c) => !c.diesel) && <Range label="Petrol, one litre" value={a.petrol} min={2} max={5.5} step={0.01} onChange={(petrol) => setCost({ petrol })} show={tariff(a.petrol)} note={DEFAULTS.petrolNote} />}
      {burns.some((c) => c.diesel) && <Range label="Diesel, one litre" value={a.diesel} min={2} max={6.5} step={0.01} onChange={(diesel) => setCost({ diesel })} show={tariff(a.diesel)} note={DEFAULTS.dieselNote} />}
      {plugs && <p className="small quiet">A unit is 1 kWh, the same unit as on your home electricity bill.</p>}
      <button type="button" className="text-btn" disabled={!changed} onClick={() => { setQuote(null); resetCosts(ASSUMPTIONS); }}><RotateCcw className="icon" aria-hidden />{changed ? 'Back to our numbers' : 'These are our numbers'}</button>
    </Fold>
  );
}

export function coverText(c: Cover & { kind: 'limit' }, km: number, what = 'warranty') {
  return c.early
    ? `At ${int(km)} km a year the ${int(c.limit)} km ${what} ends after ${spell(c.months)}, not ${years(c.years)}.`
    : `At ${int(km)} km a year the ${what} runs its full ${years(c.years)}. You would have driven ${int(c.years * km)} of the ${int(c.limit)} km.`;
}
/** Says when the warranty runs out by distance. Bars show how much of the promised years you really get. */
export function WarrantyNote({ car, a }: { car: CostCar; a: CostInputs }) {
  const u = car.brand.uae, whole = cover(u?.warranty_vehicle, a.km), battery = car.pt === 'BEV' || car.plug ? cover(u?.warranty_battery, a.km) : null;
  if (car.status === 'grey') return (
    <aside className="cost-cover early"><ShieldAlert className="icon" aria-hidden /><div><h3>No {brandWord(car)} warranty to count on</h3><p>This car is only sold here as an import. Ask the seller, in writing, who pays when something breaks. <a href={url('/guide/imports/')}>What to check on an import</a></p></div></aside>
  );
  const rows = [{ label: 'Whole car', c: whole }, ...(battery ? [{ label: 'Battery', c: battery }] : [])].filter((r): r is { label: string; c: Cover & { kind: 'limit' } } => r.c.kind === 'limit');
  const early = rows.some((r) => r.c.early), most = Math.max(...rows.map((r) => r.c.years), 1);
  const gap = whole.kind === 'limit' && whole.early ? a.years * 12 - whole.months : 0;
  const title = whole.kind === 'limit' ? (whole.early ? `The warranty ends after ${spell(whole.months)}` : early ? 'The battery cover ends early' : 'The warranty lasts its full time')
    : whole.kind === 'nolimit' ? 'The warranty has no distance limit' : 'Ask how long the warranty lasts';
  const text = whole.kind === 'limit' ? coverText(whole, a.km)
    : whole.kind === 'nolimit' ? `${brandWord(car)} advertises ${years(whole.years)} with no km limit, so driving far does not shorten it.`
      : `We found no clear warranty terms for the ${car.name} in the UAE. Get the years and the km in writing before you sign.`;
  return (
    <aside className={`cost-cover${early ? ' early' : ''}`} aria-label="Warranty and distance">
      {early || whole.kind === 'unknown' ? <ShieldAlert className="icon" aria-hidden /> : <ShieldCheck className="icon" aria-hidden />}
      <div>
        <h3>{title}</h3>
        <p>{text}{gap > 0 && ` You plan to keep the car for ${years(a.years)}, so the last ${spell(gap)} would have no cover.`}</p>
        {battery?.kind === 'limit' && battery.early && <p>{cap(coverText(battery, a.km, 'battery cover'))}</p>}
        {early && rows.length > 0 && (
          <ul className="cost-spans">
            {rows.map(({ label, c }) => (
              <li key={label} style={{ '--w': (c.years / most) * 100, '--v': (c.months / (c.years * 12)) * 100 } as React.CSSProperties}>
                <span>{label}</span><span className="small">{c.early ? `${(c.months / 12).toFixed(1).replace(/\.0$/, '')} of ${c.years} years` : years(c.years)}</span><i aria-hidden><b /></i>
              </li>
            ))}
          </ul>
        )}
        <p className="small quiet">{whole.kind !== 'unknown' && `The usual ${brandWord(car)} cover. It can differ by trim, so check yours. `}<a href={url(a.km >= 30000 ? '/guide/high-mileage/' : '/guide/warranty/')}>{a.km >= 30000 ? 'Buying for long distances' : 'How warranties work here'}</a></p>
      </div>
    </aside>
  );
}
/** Shown when someone drives much further than usual. The sums do not count it, so we say so. */
export const FarNote = ({ km }: { km: number }) => (km > 25000 ? <p className="small quiet">Cars with many km sell for less. Allow 1% to 3% off the value for each 10,000 km you drive beyond the usual 25,000 a year. That is not in the total.</p> : null);
export const priceNote = (c: CostCar, perYearWithVat?: number | null) => (c.vatUnknown && c.priceFrom ? `The source does not say if VAT is included.${perYearWithVat ? ` If it is not, a year costs about ${aed(perYearWithVat)}.` : ''}` : '');
