/** What the chosen version has, what it does not have, and what nobody has published. */
import { Check, Minus } from 'lucide-react';
import { Help } from '@/components/Help';
import { FEATURES, feature } from '@/lib/engine';
import { aed, plural } from '@/lib/format';
import type { Car, Tri } from '@/lib/types';
import { usePageCar, type CarData } from './state';

const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Phone and screens', keys: ['carplay', 'aa', 'hud', 'rear_screen', 'audio'] },
  { title: 'Comfort', keys: ['vent_seats', 'massage', 'fridge', 'pano_roof', 'air_susp'] },
  { title: 'Help with driving', keys: ['cam360', 'noa', 'lidar'] },
  { title: 'Power and grip', keys: ['awd', 'v2l', 'heat_pump', 'diff_lock', 'offroad_modes'] },
];
const EXTRA: Record<string, { label: string; help: string }> = {
  audio: { label: 'Sound system', help: '' },
  awd: { label: 'Four-wheel drive', help: 'All four wheels pull. It helps on sand and in rain. It uses a little more energy.' },
};
const ORDER: Record<Tri, number> = { yes: 0, some: 1, no: 2, unknown: 3 };
const labelOf = (k: string) => EXTRA[k] ?? FEATURES.find((f) => f.k === k)!;
interface Row { k: string; label: string; help: string; state: Tri; note: string }

function rowOf(k: string, t: Car, car: Car): Row | null {
  const { label, help } = labelOf(k), v = t.f[k];
  const state: Tri = k === 'awd' ? (/some/i.test(String(v)) ? 'some' : t.awd == null ? 'unknown' : t.awd ? 'yes' : 'no') : feature(v);
  if ((k === 'v2l' || k === 'heat_pump') && !t.plug && t.pt !== 'BEV' && state !== 'yes') return null;
  let note = '';
  if (k === 'audio') { if (state === 'unknown' || state === 'no') return null; note = typeof v === 'string' ? v : ''; }
  else if ((k === 'carplay' || k === 'aa') && state === 'yes') note = /wireless/i.test(String(v)) ? `Works without a cable${/china spec/i.test(String(v)) ? ' on cars made for China' : ''}` : /listed/i.test(String(v)) ? 'Listed by the dealer' : '';
  else if (k === 'fridge' && typeof v === 'string' && /hot/i.test(v)) note = 'A box that cools and heats';
  if (state === 'some') note = 'On some trims, or as an option';
  if (state !== 'yes' && car.trims) {
    const other = car.trims.filter((x) => x !== t && (k === 'awd' ? x.awd === true : feature(x.f[k]) === 'yes')).sort((a, b) => (a.priceFrom ?? 1e9) - (b.priceFrom ?? 1e9))[0];
    if (other) { const d = other.priceFrom != null && t.priceFrom != null ? other.priceFrom - t.priceFrom : null; note = `The ${other.trimName} has it${d && d > 0 ? `, for ${aed(d)} more` : ''}`; }
  }
  return { k, label, help, state, note };
}
const SAY: Record<Tri, string> = { yes: 'Has', some: 'Sometimes has', no: 'Does not have', unknown: 'Not published' };

export default function Equipment({ data }: { data: CarData }) {
  const { car, trim } = usePageCar(data);
  const groups = GROUPS.map((g) => ({ title: g.title, rows: g.keys.map((k) => rowOf(k, trim, car)).filter((r): r is Row => !!r).sort((a, b) => ORDER[a.state] - ORDER[b.state]) }));
  const all = groups.flatMap((g) => g.rows), has = all.filter((r) => r.state === 'yes').length, unknown = all.filter((r) => r.state === 'unknown').length;
  return (
    <>
      <div className="section-head">
        <h2 id="equipment-h">What it comes with</h2>
        <p aria-live="polite">The {car.trims && car.trims.length > 1 ? trim.trimName : car.name} has {has} of the {all.length} things we check.{unknown ? ` ${plural(unknown, 'is', 'are').replace(/^1 is/, 'One is')} not published, so ask before you sign.` : ''}</p>
      </div>
      <div className="kit">
        {groups.map((g) => (
          <div key={g.title}>
            <h3>{g.title}</h3>
            <ul>
              {g.rows.map((r) => {
                const I = r.state === 'no' ? Minus : Check;
                return (
                  <li key={r.k} className={r.state}>
                    {r.state === 'unknown' ? <span className="icon" aria-hidden>?</span> : <I className="icon" aria-hidden />}
                    <div><span className="sr">{SAY[r.state]}: </span><span>{r.label}{r.help && <Help about={r.label.toLowerCase()}>{r.help}</Help>}</span>{(r.note || r.state === 'unknown') && <small>{r.note || 'Not published'}</small>}</div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
