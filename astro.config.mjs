import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { SITE } from './src/site.config.ts';

// SITE_URL and BASE_PATH let a fork publish under its own address without touching the code.
export default defineConfig({
  site: process.env.SITE_URL || SITE.url,
  base: process.env.BASE_PATH || SITE.base,
  trailingSlash: 'always',
  output: 'static',
  integrations: [react(), sitemap()],
  vite: { server: { watch: { ignored: ['**/work/**', '**/dist/**', '**/.git/**'] } } },
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  build: { inlineStylesheets: 'auto' },
});
