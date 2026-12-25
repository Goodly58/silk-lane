import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { inOrder, sections, wordsOf } from '@/features/guide/article';

/** Everything the search box on the guide page looks through. It is downloaded when somebody starts to search. */
export const GET: APIRoute = async () => {
  const all = inOrder(await getCollection('guide'));
  const docs = all.filter((e) => e.id !== 'glossary').map((e) => ({ slug: e.id, title: e.data.title, summary: e.data.summary, sections: sections(e) }));
  return new Response(JSON.stringify({ docs, words: all.filter((e) => e.id === 'glossary').flatMap(wordsOf) }), { headers: { 'Content-Type': 'application/json' } });
};
