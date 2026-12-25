import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { brands, photos, rawCars, settings } from '@/lib/data';
import { buildIndex } from '@/lib/slim';

export const GET: APIRoute = async () => {
  const guides = (await getCollection('guide')).sort((a, b) => a.data.order - b.data.order).map((g) => ({ slug: g.id, title: g.data.title }));
  return new Response(JSON.stringify(buildIndex(settings.checked, rawCars, brands, photos, guides)), { headers: { 'Content-Type': 'application/json' } });
};
