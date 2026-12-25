/** Turns data/news.json into lines for the page, each with a date, a picture and somewhere to go. */
import { shapeOf, type Shape } from '@/components/Pictures';
import { bestCar } from '@/features/brands/rows';
import { longDate } from '@/features/brands/facts';
import { brandById, carById, cars, news, photos, settings } from '@/lib/data';
import { brandUrl, carPics, carUrl, url, type CarPics } from '@/lib/pictures';
import type { Car } from '@/lib/types';

export type Kind = 'arrival' | 'price' | 'gone' | 'brand' | 'risk' | 'market' | 'soon';
interface Raw { date: string; kind: Kind; title: string; text?: string; car?: string; brand?: string; noted?: boolean; /** last day it is true */ until?: string; /** first day it is true, for things announced ahead */ from?: string }
export interface FeedItem {
  /** stays the same between visits, so we can tell what somebody has already seen */
  key: string; month: string; monthName: string; when: string; kind: Kind; title: string; text: string; href: string; go: string;
  car?: string; name?: string; pics?: CarPics; shape?: Shape; until?: string; from?: string;
}
const monthName = (iso: string) => longDate(iso.slice(0, 7));
function toItem(n: Raw): FeedItem {
  const brand = n.brand ? brandById[n.brand] : undefined, car: Car | undefined = n.car ? carById[n.car] : brand && bestCar(brand.id);
  const p = car && carPics(photos[car.id]);
  const [href, go] = n.car && car ? [carUrl(car.id), `See the ${car.name}`] : brand ? [brandUrl(brand.id), `See ${brand.name}`] : /petrol|electricity|fuel/i.test(n.title) ? [url('/costs/'), 'What it does to running costs'] : [url('/guide/on-the-road/'), 'What you pay to put a car on the road'];
  const exact = n.date.length > 7, day = exact ? longDate(n.date).replace(/ \d{4}$/, '') : '';
  return {
    key: `${n.kind}:${n.car ?? n.brand ?? ''}:${n.title}`.toLowerCase().replace(/[^a-z0-9:]+/g, '-').slice(0, 90),
    month: n.date.slice(0, 7), monthName: monthName(n.date), kind: n.kind, title: n.title, text: n.text ?? '', href, go,
    when: n.noted ? (exact ? `Noticed on ${day}` : `Noticed in ${monthName(n.date).replace(/ \d{4}$/, '')}`) : exact ? day : monthName(n.date),
    car: n.car, name: car?.name, pics: p && { hero: p.hero ?? p.side, photo: p.hero || p.side ? undefined : p.photo }, shape: car && shapeOf(car), until: n.until, from: n.from,
  };
}
const raw = news.items as Raw[], today = (news.checked ?? settings.checked).slice(0, 10);
const ahead = (n: Raw) => n.kind === 'soon' || (n.date.length > 7 ? n.date > today : n.date > today.slice(0, 7));
/** Rules with a known first day are in both lists: the page moves them from "Coming soon" to the news on that day. */
export const feed: FeedItem[] = raw.filter((n) => !ahead(n) || n.from).sort((a, b) => b.date.padEnd(10, '-99').localeCompare(a.date.padEnd(10, '-99'))).map(toItem);
export const soon: FeedItem[] = raw.filter(ahead).sort((a, b) => (a.date > today ? a.date : '9').localeCompare(b.date > today ? b.date : '9')).map((n) => ({ ...toItem(n), when: n.date > today.slice(0, 7) ? monthName(n.date) : 'No date yet' }));
/** Cars that were shown or can be ordered, but that no news line mentions. */
export const waiting: Car[] = cars.filter((c) => (c.status === 'ann' || c.status === 'pre') && !raw.some((n) => n.car === c.id && ahead(n)));

/** Cars you can only order stand under "Coming soon". */
const launched = cars.filter((c) => c.raw.uae_launch && c.status === 'sale').sort((a, b) => b.raw.uae_launch!.localeCompare(a.raw.uae_launch!) || a.name.localeCompare(b.name));
const seen = (c: Car) => { const p = carPics(photos[c.id]); return !!(p.hero || p.photo); };
/** Newest first, and only cars we can show a real picture of, unless there are very few. */
export const newest: Car[] = (() => { const l = launched.filter(seen); return (l.length >= 4 ? l : launched).slice(0, 10); })();
export const byMonth: { month: string; name: string; cars: Car[] }[] = [...new Set(launched.map((c) => c.raw.uae_launch!.slice(0, 7)))].map((m) => ({ month: m, name: m.length > 4 ? longDate(m) : `${m}, month not known`, cars: launched.filter((c) => c.raw.uae_launch!.slice(0, 7) === m) }));
export const checked = today;
