import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { bestCar } from '@/features/brands/rows';
import { GROUP_PAINT } from '@/features/guide/tools';
import { brands, carById, cars, defaultEvaluation, defaultScores, photos } from '@/lib/data';
import { aed, plural } from '@/lib/format';
import { PAINT, type Paint } from '@/lib/paint';
import { carPics } from '@/lib/pictures';
import { shareImage, type Share } from '@/lib/share';
import { SITE } from '@/site.config';

const cut = (id?: string) => { const p = id ? carPics(photos[id]).hero : undefined; return p && { file: p.file, w: p.w, h: p.h }; };
const paintOf = (id: string): Paint | undefined => carPics(photos[id]).hero?.paint ?? carPics(photos[id]).photo?.paint;
/** The best scoring car with a clean cut-out leads the pictures of the general pages, a different one for each. */
const stars = [...new Set(defaultEvaluation.fits.map((r) => r.car.base?.id ?? r.car.id))].filter((id) => cut(id));
const page = (i: number, title: string, line: string, paint?: Paint): Share => ({ title, line, paint: paint ?? paintOf(stars[i]) ?? PAINT.mist, car: cut(stars[i]) });
const PAGES: Record<string, Share> = {
  home: page(0, 'Which Chinese car should you buy?', `${cars.length} cars sold in the UAE, scored and priced in AED.`),
  find: page(1, 'Find my car', 'Eight short questions, then the cars that fit you.'),
  cars: page(2, 'Every Chinese car', `${cars.length} cars with photos, prices and scores.`),
  compare: page(3, 'Compare cars', 'Up to four cars, side by side and to scale.'),
  'price-check': page(4, 'Is it a good price?', 'Check a dealer or used price against real ads.'),
  costs: page(5, 'What a car really costs', 'Everything you pay, from the first day to the last.'),
  brands: page(6, 'Chinese car brands', 'Who sells them here, and how safe a bet each one is.'),
  guide: page(7, 'The buying guide', 'Warranty, charging, resale and more, in plain words.'),
  new: page(8, 'What is new', 'New cars, new prices and cars that are gone.'),
  scores: page(9, 'How the scores work', 'What counts, how much, and how to change it.'),
};
for (const b of brands) {
  const n = cars.filter((c) => c.brand.id === b.id).length, best = bestCar(b.id).id;
  PAGES[`brand-${b.id}`] = { title: b.name.replace(/\s*\(.*\)$/, ''), line: `${plural(n, 'car')}, the dealer, the warranty and how likely it is to stay in the UAE.`, paint: paintOf(best), car: cut(best) };
}
export const getStaticPaths = (async () => {
  (await getCollection('guide')).forEach((e, i) => { PAGES[`guide-${e.id}`] = { title: e.data.title, line: e.data.summary, paint: GROUP_PAINT[e.data.group], car: cut(stars[i % stars.length]) }; });
  return [...Object.keys(PAGES), ...cars.map((c) => c.id)].map((id) => ({ params: { id } }));
}) satisfies GetStaticPaths;
export const GET: APIRoute = async ({ params }) => {
  const id = params.id!, c = carById[id];
  const share: Share = PAGES[id] ?? { title: c.name, line: c.priceFrom ? `From ${aed(c.priceFrom)} in the UAE` : `No UAE price yet. ${SITE.name} follows it.`, score: Math.round(defaultScores[id].total), paint: paintOf(id), car: cut(id) };
  return new Response(new Uint8Array(await shareImage(share)), { headers: { 'content-type': 'image/jpeg' } });
};
