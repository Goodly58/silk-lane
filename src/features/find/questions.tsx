/** The controls of each question. Every one reads the answers and sends back only what changed. */
import { BadgeCheck, BatteryCharging, CircleHelp, Gauge, HandCoins, Landmark, Mountain, Package, ShieldCheck, Smartphone, Thermometer, TrendingUp, Undo2, Wrench, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Money, Range, Seg, Tick } from '@/components/Inputs';
import { CarPic, picPaint } from '@/components/Pictures';
import { CRITERIA, criterion } from '@/lib/engine';
import { aed, aedShort, int, plural } from '@/lib/format';
import { url } from '@/lib/pictures';
import type { Answers, Criterion } from '@/lib/types';
import { Pick } from './Pick';
import type { Seed } from './seed';
import { STOPS } from './steps';

export interface Asked {
  q: Answers;
  km: number;
  seed: Seed;
  change: (patch: Partial<Answers>) => void;
  setKm: (km: number) => void;
  /** how many cars would fit with this change. null until the cars have loaded */
  count: (patch: Partial<Answers>) => number | null;
}
const cars = (n: number | null) => (n == null ? '\u00a0' : n === 0 ? 'No cars' : plural(n, 'car'));
const round = (n: number, to: number) => Math.round(n / to) * to;

/* ---------- 1. budget ---------- */
const LEAST = 40000;
const AXIS = [50000, 100000, 150000, 200000, 300000, 500000, 1000000];
const at = (i: number) => `calc(17px + (100% - 34px) * ${(i / (STOPS.length - 1)).toFixed(4)})`;
export function Budget({ q, seed, change }: Asked) {
  // what is being typed, until it is a price we can use
  const [typed, setTyped] = useState<number | null | undefined>(undefined);
  const stop = Math.max(0, STOPS.findLastIndex((s) => s <= q.budget)), place = q.nolimit ? STOPS.length - 1 : stop;
  const bars = useMemo(() => STOPS.map((s, i) => seed.prices.filter((p) => p <= s && (i === 0 || p > STOPS[i - 1])).length), [seed.prices]);
  const top = Math.max(...bars), cheapest = seed.prices[0], down = round(q.budget * 0.2, 1000);
  // "150" means 150,000 here, and a small amount still counts: then nothing fits, and the line-up says what helps
  const thousands = typed != null && typed >= 40 && typed <= 1500;
  const settle = () => { if (typed != null && typed < LEAST && typed >= 40) change({ budget: thousands ? typed * 1000 : typed, nolimit: false }); setTyped(undefined); };
  return (
    <div className="budget">
      <div className="budget-type" onBlur={settle} onKeyDown={(e) => { if (e.key === 'Enter') settle(); }}>
        <Money label="The most I can pay" placeholder="No limit" value={typed !== undefined ? typed : q.nolimit ? null : q.budget}
          onChange={(v) => { setTyped(v); if (v != null && v >= LEAST) change({ budget: v, nolimit: false }); }} />
        <Tick checked={q.nolimit} onChange={(v) => { setTyped(undefined); change({ nolimit: v }); }}>No limit</Tick>
        {typed != null && typed < LEAST && <p className="budget-hint small" role="status">{thousands ? <>We read that as {aed(typed * 1000)}.</> : <>The cheapest new Chinese car we list costs {aed(cheapest)}.</>}</p>}
      </div>
      <div className="budget-slide">
        <div className="budget-bars" aria-hidden style={{ '--n': STOPS.length } as React.CSSProperties}>
          {bars.map((n, i) => <i key={STOPS[i]} data-on={i <= place || undefined} style={{ height: n ? `${8 + (n / top) * 92}%` : 3 }} />)}
        </div>
        <input type="range" aria-label="Budget slider" min={0} max={STOPS.length - 1} value={place} aria-valuetext={q.nolimit ? 'No limit' : aed(q.budget)} style={{ '--p': `${(place / (STOPS.length - 1)) * 100}%` } as React.CSSProperties}
          onChange={(e) => { setTyped(undefined); change({ budget: STOPS[Number(e.target.value)], nolimit: false }); }} />
        <div className="budget-axis" aria-hidden>{AXIS.map((v) => <span key={v} style={{ left: at(STOPS.indexOf(v)) }}>{aedShort(v).replace(/^AED\s/, '')}</span>)}</div>
      </div>
      <p className="ask-note">
        {q.nolimit ? <>The cars in our list go from {aed(cheapest)} to {aed(seed.prices[seed.prices.length - 1])}.</>
          : <>Plan for about AED {int(round((q.budget * seed.costs.insPct) / 100, 100))} of insurance a year on top. With a loan, banks lend up to 80%, so you need at least AED {int(down)} yourself. <a href={url('/guide/on-the-road/')}>What else you pay</a></>}
      </p>
    </div>
  );
}

/* ---------- 2. seats and shape ---------- */
const SEATS: { label: string; seats: number[] }[] = [{ label: 'Up to 4', seats: [2, 4] }, { label: '5', seats: [5] }, { label: '6', seats: [6] }, { label: '7', seats: [7] }, { label: '8+', seats: [8, 9] }];
export function Shape({ q, seed, change, count }: Asked) {
  const seatCounts = useMemo(() => SEATS.map((s) => count({ seats: s.seats })), [count]);
  const bodyCounts = useMemo(() => seed.bodies.map((b) => count({ bodies: [b.body] })), [count, seed.bodies]);
  return (
    <div className="shape">
      <fieldset>
        <legend className="label">Seats</legend>
        <div className="picks five">
          {SEATS.map((s, i) => { const on = s.seats.every((n) => q.seats.includes(n)); return <Pick key={s.label} look="short" kind="many" name="seats" on={on} title={s.label} fact={cars(seatCounts[i])} onPick={(v) => change({ seats: v ? [...new Set([...q.seats, ...s.seats])].sort((a, b) => a - b) : q.seats.filter((n) => !s.seats.includes(n)) })} />; })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Shape</legend>
        <div className="picks three">
          {seed.bodies.map((b, i) => (
            <Pick key={b.body} look="tile" kind="many" name="shape" on={q.bodies.includes(b.body)} title={b.body} aside={cars(bodyCounts[i])}
              onPick={(v) => change({ bodies: v ? [...q.bodies, b.body] : q.bodies.filter((x) => x !== b.body) })}
              picture={<span className="pick-car paint" style={picPaint(b.pics, 'side')}><CarPic pics={b.pics} name={b.body} shape={b.shape} view="side" decorative /></span>} />
          ))}
        </div>
      </fieldset>
      {(q.seats.some((n) => n >= 6) || q.bodies.includes('MPV')) && <p className="ask-note">Sit in the third row before you buy. In many of these cars it only suits children. <a href={url('/guide/seven-seats/')}>What to check</a></p>}
    </div>
  );
}

/* ---------- 3. fuel ---------- */
type Fuel = 'bev' | 'plug' | 'petrol' | 'withPlug' | 'any';
interface FuelAnswer { power: Answers['power']; ice: boolean }
const FUEL: Record<Fuel, FuelAnswer> = { bev: { power: 'bev', ice: true }, plug: { power: 'plug', ice: true }, petrol: { power: 'petrol', ice: true }, withPlug: { power: 'any', ice: false }, any: { power: 'any', ice: true } };
const fuelOf = (q: Answers): Fuel => (q.power !== 'any' ? q.power : q.ice ? 'any' : 'withPlug');
export function Fuel(p: Asked) {
  const { q, seed, change, count } = p, [help, setHelp] = useState(false), now = fuelOf(q), t = seed.typical;
  const per100 = (use: number, price: number) => Math.round(use * price);
  const home = per100(t.kwh, seed.costs.homeTariff), hybrid = per100(t.hybrid, seed.costs.petrol), petrol = per100(t.petrol, seed.costs.petrol);
  const options: { v: Fuel; title: string; text?: string; fact?: string }[] = [
    { v: 'bev', title: 'Electric', text: 'A battery and no engine. You charge it overnight, like a phone.', fact: `About AED ${home} for 100 km at home` },
    { v: 'plug', title: 'Plug-in hybrid', text: 'Electric for daily trips, petrol for long ones. Includes range extenders.', fact: `About AED ${home} for 100 km on the battery` },
    { v: 'petrol', title: 'Petrol or hybrid', text: 'You never plug it in. A hybrid charges itself and burns less.', fact: `About AED ${hybrid} to ${petrol} for 100 km` },
    { v: 'withPlug', title: 'Electric or plug-in', text: 'Anything you can charge. The score decides between the two.' },
    { v: 'any', title: 'I don’t mind' },
  ];
  const counts = useMemo(() => Object.fromEntries((Object.keys(FUEL) as Fuel[]).map((k) => [k, count(FUEL[k])])) as Record<Fuel, number | null>, [count]);
  // The button that was pressed goes away, so the keyboard moves to the answer that is ticked now.
  const box = useRef<HTMLDivElement>(null), before = useRef(help);
  useEffect(() => { if (before.current !== help) box.current?.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true }); before.current = help; }, [help]);
  if (help) return <div ref={box}><FuelHelp {...p} costs={{ home, hybrid, open: per100(t.kwh, seed.costs.publicTariff) }} close={() => setHelp(false)} /></div>;
  return (
    <div className="fuel" ref={box}>
      <div className="picks two" role="radiogroup" aria-label="What it runs on">
        {options.map((o) => <Pick key={o.v} kind="one" name="fuel" on={now === o.v} title={o.title} text={o.text} fact={o.fact} aside={cars(counts[o.v])} onPick={() => change(FUEL[o.v])} />)}
      </div>
      <button type="button" className="text-btn" onClick={() => setHelp(true)}><CircleHelp className="icon" aria-hidden />Not sure? Two quick questions</button>
    </div>
  );
}
type Day = 35 | 75 | 130;
function FuelHelp({ q, seed, change, setKm, costs, close }: Asked & { costs: { home: number; hybrid: number; open: number }; close: () => void }) {
  const [home, setHome] = useState(q.home), [day, setDay] = useState<Day>(35), t = seed.typical, reach = int(round(t.electricKm, 10)), plug = int(round(t.plugKm, 10));
  const pick: { v: Fuel; title: string; why: string } = home === 'no'
    ? { v: 'petrol', title: 'Petrol or hybrid', why: `Public fast chargers cost about AED ${costs.open} for 100 km. A hybrid does the same trip on about AED ${costs.hybrid} of petrol, with no waiting. Electric is only cheap when you charge at home.` }
    : day === 130
      ? { v: 'bev', title: 'Electric', why: `The more you drive, the more home charging saves: about AED ${costs.home} for 100 km. A typical electric car here does about ${reach} km in summer, so one night covers your day. A plug-in hybrid would run out after about ${plug} km and burn petrol.` }
      : { v: 'withPlug', title: 'Electric or plug-in', why: `At home you pay about AED ${costs.home} for 100 km, a third of what a hybrid uses in petrol. Both kinds cover your day. Go for a plug-in hybrid if you often leave the city without planning a stop.` };
  return (
    <div className="fuel-help">
      <div className="driving-two">
      <div className="field"><span className="label">Can you charge at home?</span><Seg label="Can you charge at home?" value={home} onChange={setHome} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No, or not sure' }]} /></div>
      <div className="field"><span className="label">How far do you drive on a normal day?</span><Seg<Day> label="How far do you drive on a normal day?" value={day} onChange={setDay} options={[{ value: 35, label: 'Under 50 km' }, { value: 75, label: '50 to 100' }, { value: 130, label: 'More' }]} /></div>
      </div>
      <div className="advice" aria-live="polite">
        <h3>{pick.title}</h3>
        <p>{pick.why}</p>
        <div className="advice-acts">
          <button type="button" className="btn compact" onClick={() => { setKm(Math.min(60000, round(day * 365, 1000))); change({ ...FUEL[pick.v], home }); close(); }}>Use this answer</button>
          <button type="button" className="text-btn" onClick={close}><Undo2 className="icon" aria-hidden />Let me choose</button>
        </div>
      </div>
      <p className="ask-note">In a flat, ask the building’s management first. You need their written permission for a charger. <a href={url('/guide/which-power/')}>More about the types</a></p>
    </div>
  );
}

/* ---------- 4. driving ---------- */
export function Driving({ q, km, seed, change, setKm }: Asked) {
  const t = seed.typical, c = seed.costs, year = (use: number, price: number) => round((km / 100) * use * price, 100);
  const lines = [
    { k: 'home', label: 'Electric, charged at home', v: year(t.kwh, c.homeTariff), off: q.home === 'no' },
    { k: 'open', label: 'Electric, public fast chargers', v: year(t.kwh, c.publicTariff) },
    { k: 'hybrid', label: 'Hybrid', v: year(t.hybrid, c.petrol) },
    { k: 'petrol', label: 'Petrol', v: year(t.petrol, c.petrol) },
  ], most = Math.max(...lines.map((l) => l.v));
  return (
    <div className="driving">
      <div className="driving-two">
        <div className="field"><span className="label">Can you charge at home?</span><Seg label="Can you charge at home?" value={q.home} onChange={(v) => change({ home: v })} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} /></div>
        <div className="field"><span className="label">Do you drive 300 km or more in a day?</span><Seg label="Do you drive 300 km or more in a day?" value={q.trips} onChange={(v) => change({ trips: v })} options={[{ value: 'rare', label: 'Rarely' }, { value: 'some', label: 'Sometimes' }, { value: 'often', label: 'Often' }]} /></div>
      </div>
      <Range label="How much do you drive in a year?" value={km} min={5000} max={60000} step={1000} show={`${int(km)} km, about ${int(km / 365)} a day`} onChange={setKm} />
      <div className="power-year">
        <p className="label">What that costs you in power or petrol each year</p>
        <dl>{lines.map((l) => <div key={l.k} data-off={l.off || undefined}><dt>{l.label}</dt><dd><span className="track" aria-hidden><i style={{ '--v': (l.v / most) * 100 } as React.CSSProperties} /></span><b>{l.off ? 'Not for you' : `AED ${int(l.v)}`}</b></dd></div>)}</dl>
        <p className="ask-note">Our estimate for a typical car. It changes your monthly cost, not the scores.</p>
      </div>
    </div>
  );
}

/* ---------- 5. sand ---------- */
export function Sand({ q, change, count }: Asked) {
  const dunes = useMemo(() => count({ offroad: 'dunes' }), [count]);
  return (
    <div className="picks" role="radiogroup" aria-label="Sand">
      <Pick kind="one" name="sand" on={q.offroad === 'none'} title="No" text="Roads, car parks and the school run." onPick={() => change({ offroad: 'none' })} />
      <Pick kind="one" name="sand" on={q.offroad === 'light'} title="Now and then" text="Gravel, beaches and camping spots. Cars that handle it move up, and nothing drops out." onPick={() => change({ offroad: 'light' })} />
      <Pick kind="one" name="sand" on={q.offroad === 'dunes'} title="Yes, real dunes" text="Only cars with four-wheel drive stay. Height off the ground and a locking differential count for a lot." fact={dunes == null ? undefined : `${cars(dunes)} with four-wheel drive`} onPick={() => change({ offroad: 'dunes' })} />
    </div>
  );
}

/* ---------- 6. years ---------- */
export function Years({ q, seed, change }: Asked) {
  return (
    <div className="picks" role="radiogroup" aria-label="How long you will keep it">
      <Pick kind="one" name="years" on={q.keep === 'short'} title="Under 3 years" text={`Resale value counts more. We estimate that a typical car in our list keeps about ${Math.round(seed.typical.kept * 100)}% of its price after three years.`} onPick={() => change({ keep: 'short' })} />
      <Pick kind="one" name="years" on={q.keep === 'mid'} title="3 to 6 years" text="Everything counts as usual. Most warranties cover you for most of this time." onPick={() => change({ keep: 'mid' })} />
      <Pick kind="one" name="years" on={q.keep === 'long'} title="7 years or more" text="Reliability, warranty and a brand that stays in the UAE count more. Resale value counts less." onPick={() => change({ keep: 'long' })} />
    </div>
  );
}

/* ---------- 7. must-haves ---------- */
export function Must({ q, change, count }: Asked) {
  const n = useMemo(() => ({ carplay: count({ mustCarplay: true }), ncap: count({ mustNcap: true }), warranty: count({ mustWarranty: true }), sale: count({ onSale: true }) }), [count]);
  const left = (x: number | null) => (x == null ? '\u00a0' : x === 0 ? 'No car would be left' : `${plural(x, 'car')} would be left`), still = (on: boolean, x: number | null) => (on && x ? `${plural(x, 'car')} left` : left(x));
  return (
    <div className="picks two">
      <Pick kind="many" name="must" on={q.mustCarplay} title="CarPlay or Android Auto" text="Your phone’s maps and music on the car screen. Cars where we could not confirm it drop out too." fact={still(q.mustCarplay, n.carplay)} onPick={(v) => change({ mustCarplay: v })} />
      <Pick kind="many" name="must" on={q.mustNcap} title="5 stars in a crash test" text="Any official test counts. Many good cars have simply not been tested yet." fact={still(q.mustNcap, n.ncap)} onPick={(v) => change({ mustNcap: v })} />
      <Pick kind="many" name="must" on={q.mustWarranty} title="5 years of warranty" text="On the whole car, not only the battery." fact={still(q.mustWarranty, n.warranty)} onPick={(v) => change({ mustWarranty: v })} />
      <Pick kind="many" name="must" on={q.onSale} title="In showrooms now" text="Leaves out cars that are announced or on pre-order." fact={still(q.onSale, n.sale)} onPick={(v) => change({ onSale: v })} />
    </div>
  );
}

/* ---------- 8. what matters most ---------- */
export const ICON: Record<Criterion, LucideIcon> = { brand: Landmark, price: HandCoins, safety: ShieldCheck, resale: TrendingUp, reliability: Wrench, warranty: BadgeCheck, range: BatteryCharging, software: Smartphone, space: Package, tech: Thermometer, perf: Gauge, offroad: Mountain };
export function First({ q, change, own }: Asked & { own?: boolean }) {
  const full = q.prio.length >= 3;
  return (
    <div className="first">
      <div className="picks three" role="group" aria-label="What matters most, up to three">
        {CRITERIA.map((c) => { const on = q.prio.includes(c.k), I = ICON[c.k]; return <Pick key={c.k} look="short" kind="many" name="first" on={on} title={c.k === 'brand' ? 'A brand that stays' : c.label} picture={<I className="icon" aria-hidden />} locked={full && !on ? 'That is three. Take one out first.' : undefined} onPick={(v) => change({ prio: v ? [...q.prio, c.k] : q.prio.filter((x) => x !== c.k) })} />; })}
      </div>
      <div className="first-why" aria-live="polite">
        {q.prio.length === 0 ? <p>{own ? 'You set your own weights with the sliders. Picking here replaces them.' : 'Pick nothing and we use our usual mix, where the brand, the price and crash safety count most.'}</p>
          : <ul>{q.prio.map((k) => <li key={k}><b>{criterion[k].label}.</b> {criterion[k].why}</li>)}</ul>}
        {full && <p className="quiet">That is three. Take one out to pick another.</p>}
      </div>
    </div>
  );
}
