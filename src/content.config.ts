import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';

const guide = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/guide' }),
  schema: z.object({
    title: z.string().max(70),
    summary: z.string().max(170),
    group: z.enum(['Before you buy', 'Money', 'Electric and hybrid', 'After you buy']),
    order: z.number(),
    updated: z.coerce.date(),
    sources: z.array(z.object({ title: z.string(), url: z.url() })),
  }),
});
export const collections = { guide };
