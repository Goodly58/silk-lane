/** Reads a brand's warranty notes: the years and km for the car and the battery, and what a headline promise really covers. */
import { int, num, plural } from '@/lib/format';
import type { Car, RawBrand, Warranty } from '@/lib/types';

type Term = Warranty | undefined;
const noLimit = (t: Term) => !!t?.unlimited;
export const kmWords = (t: Term) => { const km = num(t?.km); return km ? `${int(km)} km` : noLimit(t) ? 'No km limit' : 'Ask about the km limit'; };
/** "6 years or 150,000 km" */
export function termWords(t: Term): string | null {
  const y = num(t?.years), km = num(t?.km);
  if (!y) return null;
  return `${plural(y, 'year')}${km ? ` or ${int(km)} km` : noLimit(t) ? ' with no km limit' : ''}`;
}
/** One sentence for the score list: the same facts without the small print. */
export function warrantyWords(b: RawBrand, petrolOnly: boolean): string {
  const car = termWords(b.uae?.warranty_vehicle), pack = termWords(b.uae?.warranty_battery);
  return `${car ? `${car} on the car` : 'Cover on the car is not published'}.${petrolOnly ? '' : ` ${pack ? `${pack} on the battery` : 'Cover on the battery is not published'}.`}`;
}

export interface Bar { label: string; years: number; km: string; /** part of the car only: drawn lighter, because it is easy to mistake for the real thing */ partial?: boolean }
export interface Cover { bars: Bar[]; warning: string | null }
export function coverBars(c: Car): Cover {
  const car = c.brand.uae?.warranty_vehicle, pack = c.brand.uae?.warranty_battery, bars: Bar[] = [], packText = pack?.text || '';
  const hasPack = (c.trims ?? [c]).some((t) => t.pt !== 'ICE'), by = num(pack?.years), cy = num(car?.years);
  if (hasPack && by) bars.push({ label: /motor|drive/i.test(packText) ? 'Battery and motor' : 'Battery', years: by, km: kmWords(pack) });
  if (cy) bars.push({ label: 'The car', years: cy, km: kmWords(car) });
  for (const x of car?.extra ?? []) bars.push({ label: x.label, years: x.years, km: x.km ? `${int(x.km)} km` : 'Ask about the km limit' });
  const h = car?.headline, all = c.trims ?? [c];
  const applies = h && cy !== h.years && (!h.only || c.name.includes(h.only)) && !(/range-extender/i.test(h.covers) && !all.some((t) => t.pt === 'EREV')) && !(/engine/i.test(h.covers) && all.every((t) => t.pt === 'BEV'));
  if (!h || !applies) return { bars, warning: null };
  const promise = `${h.years} years${h.km ? ` or ${int(h.km)} km` : ''}`;
  bars.push({ label: `Only ${h.covers}`, years: h.years, km: h.km ? `${int(h.km)} km` : 'No km limit', partial: true });
  return { bars, warning: `You may see "${promise}" in the adverts. That covers ${h.covers} only.${cy ? ` The rest of the car has ${termWords(car)}.` : ' Ask what the rest of the car gets.'}` };
}
