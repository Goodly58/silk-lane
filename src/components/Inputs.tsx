import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

export interface Option<T extends string | number = string> { value: T; label: string }
/** A drop-down that reads as part of a sentence. */
export function Slot<T extends string | number>({ value, options, onChange, label, children }: { value: T; options?: Option<T>[]; onChange: (v: T) => void; label: string; children?: ReactNode }) {
  return (
    <span className="slot">
      <select aria-label={label} value={value} onChange={(e) => onChange((typeof value === 'number' ? Number(e.target.value) : e.target.value) as T)}>
        {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        {children}
      </select>
      <ChevronDown className="icon" aria-hidden />
    </span>
  );
}
export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: (Option<T> & { icon?: ReactNode })[]; onChange: (v: T) => void; label: string }) {
  const name = useId();
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value}><input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />{o.icon}{o.label}</label>
      ))}
    </div>
  );
}
export function Range({ label, value, min, max, step = 1, onChange, show, note }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show: string; note?: ReactNode }) {
  const id = useId();
  return (
    <div className="range">
      <div><label htmlFor={id}>{label}</label><output htmlFor={id}>{show}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(Number(e.target.value))} style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
      {note && <p className="small quiet">{note}</p>}
    </div>
  );
}
export function Tick({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return <label className="tick"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;
}
const ARABIC = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669', PERSIAN = '\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9';
/** Reads a price as people type or paste it: 157,900 or 157.900 or 157900.50 or 157k, in Arabic digits too. Fils are dropped, and `rest` keeps them on screen while they are typed. */
export function readMoney(text: string): { value: number | null; rest: string } {
  let t = text.replace(/[\u0660-\u0669]/g, (d) => String(ARABIC.indexOf(d))).replace(/[\u06f0-\u06f9]/g, (d) => String(PERSIAN.indexOf(d))).replace(/\u066b/g, '.').replace(/\u066c/g, ',').trim(), rest = '';
  const fils = /^(.*\d)(\.\d{0,2})$/.exec(t), k = /\d\s*k$/i.test(t);
  if (fils) [, t, rest] = fils;
  const d = t.replace(/\D/g, '').slice(0, 8);
  return { value: d ? Number(k && d.length < 6 ? `${d}000` : d) : null, rest };
}
/** A price box that writes 157,900 while you type 157900. */
export function Money({ value, onChange, placeholder, label, id }: { value: number | null; onChange: (v: number | null) => void; placeholder?: string; label: string; id?: string }) {
  const own = useId(), key = id ?? own, [rest, setRest] = useState('');
  return (
    <div className="field">
      <label htmlFor={key}>{label}</label>
      <div className="money">
        <span aria-hidden>AED</span>
        <input id={key} inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value == null ? '' : value.toLocaleString('en-US') + rest} onBlur={() => setRest('')}
          onChange={(e) => { const got = readMoney(e.target.value); setRest(got.rest); onChange(got.value); }} />
      </div>
    </div>
  );
}
