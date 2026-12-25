// Looks through the built site for links, pictures and anchors that lead nowhere. Run after "npm run build": node tools/check-links.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'dist', BASE = readFileSync('src/site.config.ts', 'utf8').match(/base: '([^']+)'/)[1];
const pages = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.html')) pages.push(p); });
walk(ROOT);
const text = Object.fromEntries(pages.map((p) => [p, readFileSync(p, 'utf8')]));
const ids = Object.fromEntries(pages.map((p) => [p, new Set([...text[p].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const urls = (html) => [
  ...[...html.matchAll(/\s(?:href|src|poster|data-src)="([^"]+)"/g)].map((m) => m[1]),
  ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' ')[0])),
  ...[...html.matchAll(/property="og:image" content="([^"]+)"/g)].map((m) => m[1].replace(/^https:\/\/[^/]+/, '')),
].map((u) => u.replaceAll('&amp;', '&'));

const bad = new Map(), note = (page, why) => bad.set(why, [...(bad.get(why) ?? []), page]);
for (const p of pages) {
  for (const u of new Set(urls(text[p]))) {
    if (/^(https?:|mailto:|tel:|data:|blob:|#$)/.test(u)) { continue; }
    const [path, hash] = u.split('#'), clean = decodeURIComponent(path.split('?')[0]);
    if (clean && !clean.startsWith(`${BASE}/`)) { note(p, `leaves the site folder: ${u}`); continue; }
    let file = clean ? join(ROOT, clean.slice(BASE.length)) : p;
    if (clean.endsWith('/')) file = join(file, 'index.html');
    if (!existsSync(file)) note(p, `missing: ${u}`);
    else if (hash && file.endsWith('.html') && !ids[file]?.has(decodeURIComponent(hash))) note(p, `no such place on the page: ${u}`);
  }
}
for (const [why, on] of bad) console.log(`${why}   (${on.length} page${on.length > 1 ? 's' : ''}, for example ${on[0]})`);
console.log(`${pages.length} pages, ${bad.size} problems`);
process.exit(bad.size ? 1 : 0);
