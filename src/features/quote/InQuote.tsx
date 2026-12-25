/** What the quoted price covers besides the car, so that two quotes can be compared on the car alone. */
import { useEffect, useState } from 'react';
import { Tick } from '@/components/Inputs';
import { aed, int } from '@/lib/format';
import type { Fee } from '@/lib/ontheroad';
import { url } from '@/lib/pictures';
import { aloneOf, partsSum, totalOf, type Draft } from './model';

export interface Estimates { reg: number; ins: number; rate: number }
/** Our own figures for the parts that have a known price. The fees are downloaded only where they are shown. */
export function useEstimates(list: number | null, wanted: boolean): Estimates | null {
  const [fees, setFees] = useState<Fee[] | null>(null);
  useEffect(() => { if (wanted) void import('../../../data/fees.json').then((m) => setFees(m.default.items as Fee[]), () => {}); }, [wanted]);
  if (!fees || !list) return null;
  const f = (k: string) => fees.find((x) => x.k === k), aedOf = (k: string) => f(k)?.aed ?? 0;
  const rate = ((f('ins_rate_chinese_low')?.pct ?? 0) + (f('ins_rate_chinese_high')?.pct ?? 0)) / 2, vat = f('ins_vat')?.pct ?? 0;
  return {
    reg: Math.round(aedOf('reg_new_dubai') + aedOf('knowledge_innovation_dubai') * 2 + aedOf('plate_short_dubai') * 2 + aedOf('dealer_sale_dubai')),
    ins: Math.round((list * rate * (1 + vat / 100)) / 100 / 10) * 10,
    rate,
  };
}
interface Row { k: string; label: string; note: string; est?: number }
const rowsFor = (e: Estimates | null, plugs: boolean): Row[] => [
  { k: 'reg', label: 'Registration and plates', est: e?.reg, note: e ? `About ${aed(e.reg)} in Dubai for a new car with two short plates.` : 'Dubai\u2019s fees for a new car and two plates.' },
  { k: 'ins', label: 'Insurance, first year', est: e?.ins, note: e ? `We estimate ${aed(e.ins)}: ${e.rate}% of the list price, plus VAT. A real quote may be lower.` : 'Ask an insurer for a real quote.' },
  { k: 'service', label: 'Service contract', note: 'Ask what the dealer charges for it on its own.' },
  { k: 'warranty', label: 'Longer warranty', note: 'Only the extra years. The normal warranty is part of the car.' },
  ...(plugs ? [{ k: 'charger', label: 'Home charger, fitted', note: 'ZigWheels puts one at AED 2,000 to 5,000 in a normal villa.' }] : []),
  { k: 'tint', label: 'Window tint', note: 'Use the price a tint shop would ask for the same film.' },
  { k: 'film', label: 'Paint film or ceramic coating', note: 'You can always say no to this one and pay less.' },
  { k: 'other', label: 'Something else', note: 'Mats, roof bars, a dash camera and so on.' },
];

export function Parts({ draft, est, plugs, onEdit }: { draft: Draft; est: Estimates | null; plugs: boolean; onEdit: (p: Partial<Draft>) => void }) {
  const { parts } = draft;
  const set = (k: string, v: number | null | undefined) => { const { [k]: _, ...rest } = parts; onEdit({ parts: v === undefined ? rest : { ...rest, [k]: v } }); };
  return (
    <div className="qc-block">
      <h3>What is in the quote?</h3>
      <p>Tick what the price already covers, even if the dealer calls it free, and fill in what it is worth. We take it off, so you compare two dealers on the car alone.</p>
      <ul className="qc-parts">
        {rowsFor(est, plugs).map((r) => (
          <li key={r.k}>
            <Tick checked={r.k in parts} onChange={(on) => set(r.k, on ? r.est ?? null : undefined)}>{r.label}</Tick>
            {r.k in parts && (
              <span className="qc-amt"><span aria-hidden>AED</span><input inputMode="numeric" autoComplete="off" aria-label={`What this is worth in dirhams: ${r.label}`} placeholder="How much?" value={parts[r.k] == null ? '' : int(parts[r.k]!)}
                onChange={(ev) => { const d = ev.target.value.replace(/\D/g, '').slice(0, 6); set(r.k, d ? Number(d) : null); }} /></span>
            )}
            <p className="small quiet">{r.note}</p>
          </li>
        ))}
      </ul>
      <p className="small quiet">Leave a dealer, admin or delivery fee in the price. It buys you nothing, so it is part of what the car costs.</p>
    </div>
  );
}

export function Sum({ draft, est }: { draft: Draft; est: Estimates | null }) {
  const total = totalOf(draft), sum = partsSum(draft), unknown = rowsFor(est, true).filter((r) => r.k in draft.parts && !draft.parts[r.k]);
  const toPay = est ? (['reg', 'ins'] as const).filter((k) => !(k in draft.parts)) : [], onTop = toPay.reduce((s, k) => s + est![k], 0);
  return (
    <div className="qc-block">
      <h3>The car alone, and on the road</h3>
      {total == null ? <p className="qc-hint">Type a price above and the sum appears here.</p> : (
        <dl className="qc-sum">
          <div><dt>The quote{draft.plusVat ? ', with 5% VAT added' : ''}</dt><dd>{aed(total)}</dd></div>
          {sum > 0 && <div><dt>Extras in it</dt><dd>minus {aed(sum)}</dd></div>}
          <div className="big"><dt>The car alone</dt><dd>{aed(aloneOf(draft))}</dd></div>
          {onTop > 0 && <div><dt>Still to pay for {toPay.map((k) => (k === 'reg' ? 'registration' : 'insurance')).join(' and ')}, by our estimate</dt><dd>{aed(onTop)}</dd></div>}
          {est && <div><dt>On the road, about</dt><dd>{aed(total + onTop)}</dd></div>}
        </dl>
      )}
      {unknown.length > 0 && total != null && <p className="small" role="status">No amount yet for: {unknown.map((r) => r.label.toLowerCase()).join(', ')}. Ask the dealer to put a price on {unknown.length === 1 ? 'it' : 'each'}.</p>}
      <p className="small"><a href={url('/guide/on-the-road/')}>What an on-the-road price should cover</a></p>
    </div>
  );
}
