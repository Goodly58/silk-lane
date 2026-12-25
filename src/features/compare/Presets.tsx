import { useStore } from '@nanostores/react';
import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { DEFAULT_ANSWERS, carId } from '@/lib/engine';
import { listOf } from '@/lib/format';
import { rivals } from '@/lib/rivals';
import { $answered, $answers, $compare, $data, $evaluation, $saved, $weights, MAX_COMPARE } from '@/stores';
import { compareUrl } from '@/lib/pictures';
import { setCars } from './state';

const BEST = 'The three highest scores';
/** The first of them, drawn before the cars have been downloaded. It is a plain link, so it works at once. */
export const FirstPreset = ({ best }: { best: { id: string; name: string }[] }) => (
  <ul className="presets"><li><a href={compareUrl(best.map((c) => c.id))}><span><strong>{BEST}</strong><small>{listOf(best.map((c) => c.name))}</small></span><ArrowRight className="icon" aria-hidden /></a></li></ul>
);

/** One-tap comparisons made from what we know about this visitor. */
export function Presets({ rivalsOf }: { rivalsOf?: string }) {
  const data = useStore($data), ev = useStore($evaluation), answered = useStore($answered), saved = useStore($saved), here = useStore($compare), answers = useStore($answers), weights = useStore($weights);
  const list = useMemo(() => {
    if (!data || !ev) return [];
    const out: { k: string; label: string; ids: string[] }[] = [];
    const best = ev.fits.slice(0, 3).map((r) => carId(r.car));
    if (best.length > 1) out.push({ k: 'best', label: answered ? 'Your best three' : BEST, ids: best });
    const base = rivalsOf ? data.byId[rivalsOf] : undefined;
    if (base) {
      const near = rivals(base, data.cars, ev, { ...DEFAULT_ANSWERS, ...answers }, weights, 3).map((r) => carId(r.car));
      if (near.length) out.push({ k: 'rivals', label: `The ${base.name} and its closest rivals`, ids: [base.id, ...near] });
    }
    const mine = saved.filter((id) => data.byId[id]).slice(0, MAX_COMPARE);
    if (mine.length > 1) out.push({ k: 'saved', label: saved.length > MAX_COMPARE ? 'The first four cars you saved' : 'The cars you saved', ids: mine });
    return out.filter((p) => p.ids.join() !== here.join());
  }, [data, ev, answered, saved, here, answers, weights, rivalsOf]);
  if (!list.length || !data) return null;
  return (
    <ul className="presets">
      {list.map((p) => (
        <li key={p.k}><button type="button" onClick={() => { setCars(p.ids, p.ids[0]); scrollTo({ top: 0 }); }}><span><strong>{p.label}</strong><small>{listOf(p.ids.map((id) => data.byId[id].name))}</small></span><ArrowRight className="icon" aria-hidden /></button></li>
      ))}
    </ul>
  );
}
