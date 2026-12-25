/** The sentence at the top of the list: every filter, said the way you would ask a friend. */
import { useStore } from '@nanostores/react';
import { ChevronDown, Link2, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useReady } from '@/components/Actions';
import { Help } from '@/components/Help';
import { Slot, Tick, type Option } from '@/components/Inputs';
import { DEFAULT_ANSWERS } from '@/lib/engine';
import { aed } from '@/lib/format';
import type { Body } from '@/lib/types';
import { $answered, $answers, $saved } from '@/stores';
import { active, bodiesText, cleared, EMPTY, EXTRAS, extraText, FUEL_WORD, fromAnswers, seatsText, without, type Ask, type Fuel } from './ask';
import { $ask, change, startAsk } from './state';

export interface BrandOption { id: string; name: string; n: number }
const BODY_OPTIONS: Body[][] = [[], ['SUV'], ['Off-roader'], ['SUV', 'Off-roader'], ['Sedan'], ['MPV'], ['Pickup'], ['Hatch or wagon']];
const SEATS = [[], [2], [4], [5], [6], [7], [6, 7, 8]];
const PRICES = [75, 100, 125, 150, 200, 250, 300, 400].map((x) => x * 1000);
const RANGES = [50, 100, 200, 300, 400, 500];

/** Adds the current choice to the menu when it came from a link and is not one of ours, such as "6 or 7 seats". */
const withNow = <T extends string>(o: Option<T>[], value: T, label: string) => (o.some((x) => x.value === value) ? o : [...o, { value, label }]);

function CopyLink() {
  const [done, set] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => set(false), 2500); return () => clearTimeout(t); }, [done]);
  const go = async () => {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: document.title, url: location.href }); } catch { /* closed without sharing */ } return; }
    try { await navigator.clipboard.writeText(location.href); set(true); } catch { prompt('Copy this link', location.href); }
  };
  return <button type="button" className="text-btn" onClick={go} title="Share this list with these filters"><Link2 className="icon" aria-hidden /><span aria-live="polite">{done ? 'Link copied' : 'Share'}</span></button>;
}

export default function AskBar({ brands }: { brands: BrandOption[] }) {
  const ready = useReady(), live = useStore($ask), saved = useStore($saved), answered = useStore($answered), answers = useStore($answers);
  useEffect(() => startAsk(brands.map((b) => b.id)), [brands]);
  const a: Ask = ready ? live : EMPTY, set = (p: Partial<Ask>) => change(p);
  const [open, setOpen] = useState(false);
  const nameOf = (id: string) => brands.find((b) => b.id === id)?.name ?? id;
  const on = active(a), extras = on.filter((k) => EXTRAS.includes(k));
  const bodies = a.bodies.join(), seats = a.seats.join(), brand = a.brands.join();
  return (
    <div className="ask" data-live={ready || undefined}>
      <form className="sentence" onSubmit={(e) => e.preventDefault()} aria-label="Filter the cars">
        <span>Show me</span>
        <Slot label="Kind of car" value={bodies} onChange={(v) => set({ bodies: v.split(',').filter(Boolean) as Body[] })} options={withNow(BODY_OPTIONS.map((b) => ({ value: b.join(), label: bodiesText(b) })), bodies, bodiesText(a.bodies))} />
        <span>up to</span>
        <Slot label="Highest price" value={String(a.max ?? '')} onChange={(v) => set({ max: v ? Number(v) : null })} options={withNow([{ value: '', label: 'any price' }, ...PRICES.map((p) => ({ value: String(p), label: aed(p) }))], String(a.max ?? ''), aed(a.max))} />
        <span>with</span>
        <span className="together">
          <Slot label="Number of seats" value={seats} onChange={(v) => set({ seats: v.split(',').filter(Boolean).map(Number) })} options={withNow(SEATS.map((s) => ({ value: s.join(), label: seatsText(s) })), seats, seatsText(a.seats))} />
          <span>seats,</span>
        </span>
        <span>running on</span>
        <Slot<Fuel> label="What it runs on" value={a.fuel} onChange={(v) => set({ fuel: v })} options={(Object.keys(FUEL_WORD) as Fuel[]).map((f) => ({ value: f, label: FUEL_WORD[f] }))} />
      </form>
      <div className="more">
        <div className="more-head">
          <button type="button" className="text-btn more-btn" aria-expanded={open} aria-controls="more-in" onClick={() => setOpen(!open)}>More to ask for<ChevronDown className="icon" aria-hidden /></button>
          {on.length > 0 && <button type="button" className="text-btn" onClick={() => { change(cleared(a)); document.querySelector<HTMLElement>('.ask select')?.focus({ preventScroll: true }); }}><RotateCcw className="icon" aria-hidden />Start again</button>}
          {on.length > 0 && <CopyLink />}
        </div>
        {extras.length > 0 && (
          <ul className="also" aria-label="Also asked for">
            {extras.map((k) => <li key={k}><button type="button" onClick={() => { change(without(a, k)); document.querySelector<HTMLElement>('.more-btn')?.focus({ preventScroll: true }); }} aria-label={`Take away: ${extraText(k, a, nameOf)}`}>{extraText(k, a, nameOf)}<X size={18} aria-hidden /></button></li>)}
          </ul>
        )}
        <div className="more-in" id="more-in" data-open={open} inert={!open}>
          <div>
            <div className="more-grid">
              <div className="field"><label htmlFor="f-brand">Brand</label>
                <Slot label="Brand" value={brand} onChange={(v) => set({ brands: v.split(',').filter(Boolean) })} options={withNow([{ value: '', label: 'Every brand' }, ...brands.map((b) => ({ value: b.id, label: `${b.name} (${b.n})` }))], brand, a.brands.map(nameOf).join(' or '))} />
              </div>
              <div className="field"><span className="label">Range on battery<Help about="range on battery">How far it goes on electricity alone in a UAE summer. We work it out from the official figure, which is always higher.</Help></span>
                <Slot label="Electric range, at least" value={String(a.range ?? '')} onChange={(v) => set({ range: v ? Number(v) : null })} options={withNow([{ value: '', label: 'Any' }, ...RANGES.map((r) => ({ value: String(r), label: `${r} km or more` }))], String(a.range ?? ''), `${a.range} km or more`)} />
              </div>
              <div className="field"><span className="label">Where it is sold</span>
                <Slot label="Where it is sold" value={a.now ? '1' : ''} onChange={(v) => set({ now: v === '1' })} options={[{ value: '', label: 'Announced and imports too' }, { value: '1', label: 'Only what is sold here now' }]} />
              </div>
            </div>
            <div className="ticks">
              <Tick checked={a.phone} onChange={(phone) => set({ phone })}>CarPlay or Android Auto</Tick>
              <Tick checked={a.stars} onChange={(stars) => set({ stars })}>5-star crash test</Tick>
              <Tick checked={a.warranty} onChange={(warranty) => set({ warranty })}>Warranty of 5 years or more</Tick>
              <Tick checked={a.awd} onChange={(awd) => set({ awd })}>Four-wheel drive</Tick>
              <Tick checked={a.fast} onChange={(fast) => set({ fast })}>Fast charging</Tick>
              <Tick checked={a.saved} onChange={(s) => set({ saved: s })}>My saved cars only{ready && saved.length > 0 && ` (${saved.length})`}</Tick>
            </div>
            {ready && answered && <button type="button" className="text-btn" onClick={() => set({ ...EMPTY, sort: a.sort, view: a.view, cols: a.cols, ...fromAnswers({ ...DEFAULT_ANSWERS, ...answers }) })}>Fill in my answers from Find my car</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
