// Opens every source page the facts rest on, and asks Wikimedia Commons whether our photos are still there: node tools/check-sources.mjs
// A page counts as gone only when it says so twice (404 or 410), or when its whole site has disappeared. Many sites turn robots away, which says nothing about the page.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const AGENT = { 'user-agent': 'Mozilla/5.0 (compatible; source-check/1.0)' }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p.replaceAll('\\', '/')]; });

/** address -> the files that use it */
const used = new Map();
for (const f of [...files('data'), ...files('src/content')]) {
  if (f.endsWith('photos.json')) continue;
  for (const [u] of readFileSync(f, 'utf8').matchAll(/https?:\/\/[^\s"\\<>]+/g)) used.set(u, (used.get(u) ?? new Set()).add(f));
}

async function look(url) {
  try {
    const r = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(20_000) });
    await r.body?.cancel();
    return r.status === 404 || r.status === 410 ? 'gone' : r.ok ? 'fine' : 'unsure';
  } catch (e) { return e.cause?.code === 'ENOTFOUND' ? 'gone' : 'unsure'; }
}

const sites = Map.groupBy(used.keys(), (u) => new URL(u).host), found = { fine: [], gone: [], unsure: [] };
const queue = [...sites.values()].sort((a, b) => b.length - a.length);
/** One page at a time from each site, forty sites at once. A site that refuses five pages in a row is left alone. */
await Promise.all(Array.from({ length: 40 }, async () => {
  for (let list; (list = queue.shift());) {
    let refused = 0;
    for (const url of list) {
      if (refused === 5) { found.unsure.push(url); continue; }
      let is = await look(url);
      if (is === 'gone') { await wait(5000); is = await look(url); }
      found[is].push(url);
      refused = is === 'unsure' ? refused + 1 : 0;
      await wait(500);
    }
  }
}));
console.log(`## Sources\n\n${used.size} pages: ${found.fine.length} open, ${found.gone.length} gone, ${found.unsure.length} did not let us look.\n`);
const byFile = Map.groupBy(found.gone.flatMap((u) => [...used.get(u)].map((f) => ({ f, u }))), (x) => x.f);
for (const [f, list] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) console.log(`- \`${f}\`\n${list.map(({ u }) => `  - ${u}`).join('\n')}`);

/** Commons answers for fifty photos at a time. When it says "too many requests", it also says how long to wait. */
async function commons(titles) {
  for (let i = 0; i < 6; i++) {
    const r = await fetch('https://commons.wikimedia.org/w/api.php', { method: 'POST', headers: AGENT, signal: AbortSignal.timeout(60_000), body: new URLSearchParams({ action: 'query', titles: titles.join('|'), format: 'json', formatversion: '2' }) });
    if (r.ok) return (await r.json()).query;
    await wait(1000 * (Number(r.headers.get('retry-after')) || 15) + 1000);
  }
  throw new Error('Wikimedia Commons did not answer');
}
const photos = Object.entries(JSON.parse(readFileSync('data/photos.json', 'utf8'))).flatMap(([car, list]) => list.map((p) => ({ car, ...p }))).filter((p) => p.source.includes('/wiki/File:'));
const title = (p) => decodeURIComponent(p.source.split('/wiki/')[1]).replaceAll('_', ' '), missing = new Set();
for (let i = 0; i < photos.length; i += 50) {
  const { pages, normalized = [] } = await commons(photos.slice(i, i + 50).map(title)), was = new Map(normalized.map((n) => [n.to, n.from]));
  for (const p of pages) if (p.missing) missing.add(p.title).add(was.get(p.title));
  await wait(2000);
}
const lost = photos.filter((p) => missing.has(title(p)));
console.log(`\n## Photos\n\n${photos.length} photos: ${lost.length} no longer on Wikimedia Commons.\n`);
for (const p of lost) console.log(`- \`${p.file}\` (${p.car}): ${p.source}`);
