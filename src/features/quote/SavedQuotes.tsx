/** Every quote the visitor typed or kept, side by side, so that dealers can be weighed against each other. */
import { useStore } from '@nanostores/react';
import { CircleAlert, CircleCheck, TriangleAlert, Trash2, Undo2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { CarPic, picPaint } from '@/components/Pictures';
import { aed } from '@/lib/format';
import type { Market } from '@/lib/market';
import { $quotes, type Loaded } from '@/stores';
import { aimFor, aloneOf, assess, isWhole, partsSum, toQuoteCar, totalOf, usualTrim, withOwn, type Cls, type Draft, type QuoteCar } from './model';
import { $drafts, $kept, draftOf, sameQuote, type Kept } from './store';

export const VERDICT_ICON = { good: CircleCheck, warn: TriangleAlert, bad: CircleAlert } satisfies Record<Cls, unknown>;
interface Row { key: string; d: Draft; dealer: string; kept: boolean; car: QuoteCar }

export function SavedQuotes({ data, market, onOpen }: { data: Loaded; market: Market; onOpen: (car: string, d: Draft) => void }) {
  const quotes = useStore($quotes), drafts = useStore($drafts), kept = useStore($kept);
  const [undo, setUndo] = useState<{ text: string; run: () => void } | null>(null);
  const rows = useMemo(() => {
    const cars: Record<string, QuoteCar> = {}, get = (id: string) => (cars[id] ??= toQuoteCar(data.byId[id], market, data.pics[id]));
    const out: Row[] = kept.filter((x) => data.byId[x.car]).map((x) => ({ key: x.key, d: x, dealer: x.dealer, kept: true, car: get(x.car) }));
    for (const id of Object.keys(quotes)) {
      if (!data.byId[id]) continue;
      const d = draftOf(id, drafts, quotes);
      if (d.typed != null && !out.some((r) => r.kept && r.car.id === id && sameQuote(r.d, { ...d, trim: d.trim ?? r.d.trim }))) out.push({ key: `last-${id}`, d, dealer: '', kept: false, car: get(id) });
    }
    return out.map((r) => {
      const t = r.car.trims.find((x) => x.i === (r.d.trim ?? usualTrim(r.car))) ?? r.car.trims[0], k = t.yard && withOwn(t.yard, r.d.near), alone = aloneOf(r.d);
      return { ...r, t, alone, v: k && isWhole(alone, k) ? assess(alone, k, t, r.d.year, r.car.read) : null, gap: k && isWhole(alone, k) ? alone - aimFor(k).price : null };
    }).sort((a, b) => a.car.name.localeCompare(b.car.name) || a.t.i - b.t.i || (a.alone ?? 0) - (b.alone ?? 0));
  }, [data, market, quotes, drafts, kept]);
  if (!rows.length && !undo) return null;
  const snap = () => { const a = $kept.get(), b = $quotes.get(), c = $drafts.get(); return () => { $kept.set(a); $quotes.set(b); $drafts.set(c); setUndo(null); setTimeout(() => document.querySelector<HTMLElement>('.qc-saved .acts button')?.focus({ preventScroll: true }), 60); }; };
  // the button that was pressed is gone, so the keyboard moves to the one that brings the quote back
  const toUndo = () => setTimeout(() => document.querySelector<HTMLElement>('.qc-undo button')?.focus({ preventScroll: true }), 60);
  const drop = (r: (typeof rows)[number]) => {
    const run = snap();
    if (r.kept) $kept.set($kept.get().filter((x: Kept) => x.key !== r.key));
    else { const { [r.car.id]: _, ...rest } = $quotes.get(); $quotes.set(rest); }
    setUndo({ text: `The quote for the ${r.car.name} is gone.`, run });
    toUndo();
  };
  const clear = () => { const run = snap(); $kept.set([]); $quotes.set({}); $drafts.set({}); setUndo({ text: 'All quotes are gone.', run }); toUndo(); };
  return (
    <div className="qc-saved" id="quotes">
      <div className="qc-saved-head">
        <div><h3>Your quotes</h3><p className="quiet">{!rows.length ? '' : rows.length > 1 ? 'Lowest first for each car. Every price is for the car alone, with VAT.' : 'Keep a second quote and you can weigh them against each other.'} They stay in this browser.</p></div>
        {rows.length > 1 && <button type="button" className="text-btn" onClick={clear}><Trash2 className="icon" aria-hidden />Clear all</button>}
      </div>
      <p className="qc-undo" role="status">{undo && <>{undo.text}<button type="button" className="text-btn" onClick={undo.run}><Undo2 className="icon" aria-hidden />Bring back</button></>}</p>
      <ul>
        <AnimatePresence initial={false}>
          {rows.map((r) => {
            const Icon = r.v && VERDICT_ICON[r.v.cls], same = rows.filter((x) => x.car.id === r.car.id && x.t.i === r.t.i), best = same.length > 1 && same[0].key === r.key, extras = partsSum(r.d);
            return (
              <motion.li key={r.key} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: [0.3, 0.75, 0.25, 1] }}>
                <span className="mini paint" style={picPaint(r.car.pics)}><span className="ground" /><CarPic pics={r.car.pics} name={r.car.name} shape={r.car.shape} sameSize decorative /></span>
                <div className="who"><strong>{r.dealer || (r.kept ? 'Dealer not named' : 'Last price you typed')}</strong><p>{r.car.name}{r.t.name && `, ${r.t.name}`}{r.d.year ? `, ${r.d.year}` : ''}</p></div>
                <div className="cost"><strong>{aed(r.alone)}</strong><p className="small quiet">{extras > 0 ? `${aed(totalOf(r.d))} with extras` : r.d.plusVat ? 'With 5% VAT added' : ''}</p></div>
                <div className="how">{r.v && Icon ? <><span className={`qc-tag ${r.v.cls}`}><Icon className="icon" aria-hidden />{r.v.title}</span><p className="small quiet">{r.gap! > 0 ? `${aed(r.gap)} above the price to aim for` : 'At or under the price to aim for'}{best && `. The lowest of your ${same.length}.`}</p></> : <p className="small quiet">Not enough to judge this one</p>}</div>
                <div className="acts">
                  <button type="button" className="text-btn" onClick={() => onOpen(r.car.id, r.d)} aria-label={`Open the quote for the ${r.car.name}${r.dealer ? ` from ${r.dealer}` : ''}`}>Open</button>
                  <button type="button" className="icon-btn" onClick={() => drop(r)} aria-label={`Remove the quote for the ${r.car.name}${r.dealer ? ` from ${r.dealer}` : ''}`} title="Remove"><Trash2 className="icon" aria-hidden /></button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
