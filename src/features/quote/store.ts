/** Quotes the visitor typed. $quotes (shared with the other pages) holds the price with VAT for each car, this file holds the details. */
import { $quotes, $quoteTrims } from '@/stores';
import { fields, isRecord, saved } from '@/stores/safe';
import { EMPTY, totalOf, type Draft } from './model';

const draft = (v: unknown): Draft => {
  const d = { ...EMPTY, ...fields(v, EMPTY) };
  return { ...d, parts: Object.fromEntries(Object.entries(d.parts).filter(([, x]) => x === null || typeof x === 'number')) };
};
export const $drafts = saved<Record<string, Draft>>('quote-drafts', {}, (v) => (isRecord(v) ? Object.fromEntries(Object.entries(v).map(([id, d]) => [id, draft(d)])) : undefined));
/** A quote kept for later, so that several dealers can be weighed against each other. */
export interface Kept extends Draft { key: string; car: string; dealer: string }
export const $kept = saved<Kept[]>('quote-kept', [], (v) => (Array.isArray(v) ? v.flatMap((x) => {
  const own = fields(x, { key: '', car: '', dealer: '' });
  return own?.key && own.car ? [{ ...draft(x), key: own.key, car: own.car, dealer: own.dealer ?? '' }] : [];
}) : undefined));
/** the car the price check opens with next time */
export const $lastCar = saved<string>('quote-car', '', (v) => (typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? v : undefined));

/** $quotes wins when the two disagree: another page, or the first version of the site, may have changed it. */
export function draftOf(id: string, drafts: Record<string, Draft>, quotes: Record<string, number>): Draft {
  const d = { ...EMPTY, ...drafts[id] }, q = quotes[id] ?? null;
  return totalOf(d) === q ? d : { ...d, typed: q, plusVat: false, parts: {} };
}
export function editDraft(id: string, patch: Partial<Draft>) {
  const d = { ...draftOf(id, $drafts.get(), $quotes.get()), ...patch }, total = totalOf(d);
  $drafts.set({ ...$drafts.get(), [id]: d });
  const { [id]: _, ...rest } = $quotes.get();
  $quotes.set(total == null ? rest : { ...rest, [id]: total });
  const { [id]: __, ...trims } = $quoteTrims.get();
  $quoteTrims.set(total == null || d.trim == null ? trims : { ...trims, [id]: d.trim });
}
export const sameQuote = (a: Draft, b: Draft) => a.trim === b.trim && a.typed === b.typed && a.plusVat === b.plusVat && a.year === b.year && JSON.stringify(a.parts) === JSON.stringify(b.parts);
export const keepQuote = (car: string, d: Draft, dealer: string) => $kept.set([...$kept.get(), { ...d, car, dealer: dealer.trim(), key: `${car}-${Date.now().toString(36)}` }]);
