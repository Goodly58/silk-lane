/** Small readings of a brand record that the brand page shows in words. */
import { news } from '@/lib/data';
import { feature } from '@/lib/engine';
import { num } from '@/lib/format';
import type { Car, RawBrand } from '@/lib/types';
import { isOfficial } from './rows';
import { plain, sentence } from './plain';

export const RISK_TEXT: Record<number, { title: string; text: string }> = {
  1: { title: 'Very low risk of leaving', text: 'It is large, well backed and well looked after here. We see little reason for it to go.' },
  2: { title: 'Low risk of leaving', text: 'It has solid backing. A few things are still worth watching.' },
  3: { title: 'Medium risk of leaving', text: 'It could do well or struggle. Ask the dealer what happens to parts and warranty if things change.' },
  4: { title: 'High risk of leaving', text: 'There are real warning signs. Buy only if the price makes up for the risk.' },
  5: { title: 'Very high risk of leaving', text: 'There are several warning signs at once. Think hard about parts and resale before you buy.' },
};
const known = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && !/^(null|unknown|n\/a)$/i.test(v.trim());
export interface Fact { label: string; value: string; missing?: boolean; /** last day it is true, and what to say after it */ until?: string; after?: string }
const yesNo = (v: string | undefined, yes: string, some: string, no: string): Fact['value'] | null => (v === 'yes' ? yes : v === 'some' || v === 'partial' ? some : v === 'no' ? no : null);
export function serviceFacts(b: RawBrand): Fact[] {
  const u = b.uae, row = (label: string, value: string | null | undefined): Fact => (known(value) ? { label, value: sentence(value) } : { label, value: 'We could not find this. Ask the dealer.', missing: true });
  return [
    row('Service plan', u.service_plan), row('Roadside help', u.roadside), row('Home charger', u.home_charger),
    { ...row('Offers', u.offers), ...(u.offers_until ? { until: u.offers_until, after: `The offer we knew of ended on ${longDate(u.offers_until)}. Ask the dealer what runs now.` } : {}) }, row('Phone app', /^(no|none|none found.*)$/i.test(u.app ?? '') ? 'None that we could find' : u.app),
    row('CarPlay', yesNo(u.carplay, 'Yes', 'On some cars', 'No')), row('Android Auto', yesNo(u.android_auto, 'Yes', 'On some cars', 'No')), row('Arabic menus', yesNo(u.arabic_ui, 'Yes', 'Partly', 'No')),
    row('Software updates', [yesNo(u.ota_updates, 'Yes, over the air.', 'Some, over the air.', 'Not over the air.') ?? 'Not confirmed.', known(u.ota_note) ? sentence(u.ota_note) : ''].join(' ').trim()),
  ];
}
/** Questions made from the gaps in our own data, so a visit to the dealer fills them. */
export function questions(b: RawBrand, cars: Car[]): string[] {
  const u = b.uae, q: string[] = [], electric = cars.some((c) => c.pt === 'BEV' || c.plug);
  if (!isOfficial(b)) q.push('Who pays for warranty repairs, and where are they done?');
  if (num(u.service_centres) == null) q.push('How many service centres do you have, and where are they?');
  if (num(u.warranty_vehicle?.years) == null) q.push('How many years and km cover the whole car? Can I see the booklet?');
  if (electric && num(u.warranty_battery?.years) == null) q.push('How long is the battery covered, and at what health can I claim?');
  if (!known(u.carplay) || !known(u.android_auto) || cars.some((c) => feature(c.f.carplay) === 'unknown' && u.carplay !== 'yes')) q.push('Do CarPlay and Android Auto work on this exact trim?');
  if (!known(u.arabic_ui)) q.push('Can the menus and the voice control be switched to Arabic?');
  if (!known(u.ota_updates) || u.ota_updates === 'partial') q.push('Do UAE cars get software updates over the air? When was the last one?');
  if (!known(u.service_plan)) q.push('What do the first three services cost?');
  if ((num(u.service_centres) ?? 0) <= 1) q.push('If your workshop is full, where else can the car be repaired?');
  q.push('How long do a bumper and a headlight take to arrive?');
  if ((num(b.exit_risk) ?? 3) >= 3) q.push('If the brand changes its dealer here, who takes over my warranty? Can I have that in writing?');
  // asked of every dealer, to fill up a short list
  for (const x of ['Which parts of the warranty cover only the engine or the battery?', 'Does the warranty pass to the next owner in full?', 'Which insurers pay for repairs at your own workshop?']) if (q.length < 4) q.push(x);
  return q.slice(0, 6);
}
/** "2023-03" becomes "March 2023", "2026-11-28" becomes "28 November 2026". */
export function longDate(iso: string) {
  const [y, m, d] = iso.replace(/[^\d-]/g, '').split('-');
  return m ? new Date(`${y}-${m}-${d ?? '01'}T00:00:00`).toLocaleDateString('en-GB', { day: d ? 'numeric' : undefined, month: 'long', year: 'numeric' }) : y;
}
export interface NewsItem { date: string; kind: string; title: string; text?: string; car?: string; brand?: string; noted?: boolean; /** the last day it is true */ until?: string }
export const newsOf = (id: string, cars: Car[]) => (news.items as NewsItem[]).filter((n) => n.brand === id || cars.some((c) => c.id === n.car)).sort((a, b) => b.date.localeCompare(a.date));

export interface Source { label: string; detail: string; url: string | null }
/** changan.ae was taken over and serves spam, so it is named but not linked. */
const BLOCKED = /(^|\.)changan\.ae$/i;
export function source(u: string): Source {
  try {
    const x = new URL(u), host = x.hostname.replace(/^www\d?\./, '');
    let path = '';
    try { path = decodeURIComponent(x.pathname); } catch { path = x.pathname; }
    const last = path.replace(/\/$/, '').split('/').filter((s) => s && !/^(en|ar|uae|ae|amp|index\.\w+|html?)$/i.test(s)).pop() ?? '';
    const detail = last.replace(/\.(s?html?|aspx|php|pdf)$/i, '').replace(/[-_+]+/g, ' ').replace(/\s+\d{5,}.*$/, '').replace(/\s+(?=\S*\d)(?=\S*[a-z])(?=\S*[A-Z])\S{8,}$/, '').trim(), code = /\d{6,}|^watch$/i.test(detail);
    return { label: host, detail: !code && /[a-z]{3}/i.test(detail) && detail.length > 3 ? detail.slice(0, 90) : '', url: BLOCKED.test(host) ? null : u };
  } catch { return { label: u, detail: '', url: null }; }
}
/** One line for each page with a name, and one line for all the others of the same site. */
export function sourceList(urls: string[]): Source[] {
  const all = urls.map(source), out: Source[] = [];
  for (const s of all) {
    if (s.detail) { out.push(s); continue; }
    const same = all.filter((x) => x.label === s.label && !x.detail);
    if (same[0] === s) out.push(same.length > 1 ? { ...s, detail: `${same.length} pages` } : s);
  }
  return out;
}
export const summary = (b: RawBrand) => sentence(b.calib?.bottom_line);
export const salesText = (b: RawBrand) => [b.global_sales_2025 != null ? `${num(b.global_sales_2025)!.toLocaleString('en-US')} cars sold worldwide in 2025.` : '', b.sales_2026_ytd ? sentence(b.sales_2026_ytd) : ''].filter(Boolean).join(' ');
export { plain };
