import type { Num } from './types';

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ramp = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);

/** First number in a value: "~350 kW" gives 350, null gives null. */
export function num(x: Num | unknown): number | null {
  if (x == null || x === '') return null;
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  const m = String(x).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}
export function maxOf(a: unknown): number | null {
  if (Array.isArray(a)) {
    const v = a.map(num).filter((x): x is number => x != null);
    return v.length ? Math.max(...v) : null;
  }
  return num(a);
}
export const round10 = (x: number | null) => (x == null ? null : Math.round(x / 10) * 10);

const en = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const int = (x: number) => en.format(Math.round(x));
export const aed = (p: number | null | undefined) => (p == null ? 'Price not out yet' : `AED\u00a0${int(p)}`);
export const aedShort = (p: number | null | undefined) => {
  if (p == null) return 'Not out yet';
  if (p >= 1e6) return `AED\u00a0${(p / 1e6).toFixed(2).replace(/\.?0+$/, '')}m`;
  return `AED\u00a0${Math.round(p / 1000)}k`;
};
export const pct = (x: number, digits = 0) => `${(x * 100).toFixed(digits).replace(/\.0+$/, '')}%`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many = `${one}s`) => `${int(n)} ${n === 1 ? one : many}`;
export function listOf(items: string[], and = 'and') {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}
export function date(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  if (/^\d{4}$/.test(iso)) return iso;
  const full = /^\d{4}-\d{2}$/.test(iso) ? `${iso}-01` : iso;
  const o = /^\d{4}-\d{2}$/.test(iso) ? ({ month: 'short', year: 'numeric' } as const) : opts;
  return new Date(`${full}T00:00:00`).toLocaleDateString('en-GB', o);
}
/** Keeps names such as EM-i and words such as plug-in on one line: a word joiner on both sides of the hyphen forbids the break and cannot be seen. */
export const nb = (s: string) => s.replace(/\b(EM|DM|i|plug|Plug)-(i|DM|in)\b/g, '$1\u2060-\u2060$2');
