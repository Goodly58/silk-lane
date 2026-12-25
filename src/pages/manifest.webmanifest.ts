import type { APIRoute } from 'astro';
import { url } from '@/lib/pictures';
import { SITE } from '@/site.config';

export const GET: APIRoute = () =>
  new Response(
    JSON.stringify({
      name: `${SITE.name}: ${SITE.tagline}`, short_name: SITE.name, description: SITE.description, lang: 'en', start_url: url('/'), scope: url('/'), display: 'standalone', background_color: '#f3f6f7', theme_color: '#d9e3e7',
      icons: [
        { src: url('/icon-192.png'), sizes: '192x192', type: 'image/png' }, { src: url('/icon-512.png'), sizes: '512x512', type: 'image/png' },
        { src: url('/icon-512-full.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: url('/favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
      ],
      shortcuts: [['Find my car', '/find/'], ['Price check', '/price-check/'], ['Compare', '/compare/']].map(([name, path]) => ({ name, url: url(path) })),
    }),
    { headers: { 'content-type': 'application/manifest+json' } },
  );
