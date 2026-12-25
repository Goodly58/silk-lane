/**
 * Takes the pictures in the README from the built site.
 *   npm run build && node tools/readme-pictures.mjs            all pictures
 *   node tools/readme-pictures.mjs car phones intro            only these
 * "intro" needs ffmpeg on the PATH.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const OUT = 'docs/pictures', PORT = 4398, BASE = `http://127.0.0.1:${PORT}/silk-lane/`, only = process.argv.slice(2), want = (k) => !only.length || only.includes(k);
mkdirSync(OUT, { recursive: true });
const server = spawn('npx', ['astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], { shell: true, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* not up yet */ } await wait(500); }
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });

const quote = async (p) => {
  const box = p.getByRole('textbox', { name: 'The price you were given' });
  await box.fill('149000'); await box.blur();
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await p.waitForTimeout(900);
};
/** on a phone: the form itself at the top of the picture */
const quoteForm = async (p) => { await quote(p); await p.evaluate(() => scrollTo({ top: document.querySelector('.qc-panel').getBoundingClientRect().top + scrollY - 14, behavior: 'instant' })); await p.waitForTimeout(500); };
/** Scrolls past the heading, so that the picture shows the part that matters. */
const down = (y) => async (p) => { await p.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y); await p.waitForTimeout(900); };
/** name, address, what to do before the picture */
const PAGES = [
  ['home', ''],
  ['car', 'cars/byd-ti7/'],
  ['cars', 'cars/?max=150000&seats=5'],
  ['find', 'find/', async (p) => { while (await p.getByRole('heading', { name: /Question \d of 8/ }).count()) { await p.getByRole('button', { name: /^(Next|Skip|See|Show).*/ }).first().click(); await p.waitForTimeout(700); } await p.waitForTimeout(1500); }],
  ['compare', 'compare/?cars=byd-ti7,jetour-t2,tank-300'],
  ['price-check', 'price-check/?car=byd-ti7', quote],
  ['costs', 'costs/?cars=byd-seal,jetour-dashing,byd-ti7', down(370)],
  ['brands', 'brands/', down(400)],
  ['guide', 'guide/warranty/'],
  ['scores', 'scores/'],
];
async function shot(path, { theme = 'light', width = 1440, height = 900, scale = 1.25, before } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: theme, reducedMotion: 'reduce', hasTouch: width < 700 });
  const p = await c.newPage();
  await p.goto(BASE + path + (path.includes('?') ? '&' : '?') + 'intro=off', { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  await before?.(p);
  await p.waitForTimeout(500);
  const buf = await p.screenshot();
  await c.close();
  return buf;
}
const webp = (buf, name, width) => sharp(buf).resize({ width, withoutEnlargement: true }).webp({ quality: 84 }).toFile(join(OUT, `${name}.webp`));

for (const [name, path, before] of PAGES) {
  if (!want(name)) continue;
  await webp(await shot(path, { before }), name, 1600);
  if (name === 'home' || name === 'car') await webp(await shot(path, { before, theme: 'dark' }), `${name}-dark`, 1600);
  console.log(name);
}
if (want('phones')) {
  const list = [['', 'light'], ['cars/jetour-t2/', 'dark'], ['compare/?cars=byd-seal,mg-7', 'light'], ['price-check/?car=byd-ti7', 'dark', quoteForm]];
  const w = 360, h = 780, gap = 40, round = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="44"/></svg>`), parts = [];
  for (const [i, [path, theme, before]] of list.entries()) {
    const im = await sharp(await shot(path, { theme, before, width: 390, height: 845, scale: 2 })).resize(w, h).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
    parts.push({ input: im, left: gap + i * (w + gap), top: i % 2 ? 70 : 20 });
  }
  await sharp({ create: { width: gap + list.length * (w + gap), height: h + 90, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).webp({ quality: 86 }).toFile(join(OUT, 'phones.webp'));
  console.log('phones');
}
if (want('intro')) {   // the welcome film, drawn frame by frame
  const dir = mkdtempSync(join(tmpdir(), 'silk-')), fps = 12, c = await browser.newContext({ viewport: { width: 1100, height: 860 }, deviceScaleFactor: 1 }), p = await c.newPage();
  await p.goto(`${BASE}?intro=home`, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.__tour && document.querySelector('.film'));
  await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '.tour-big,.tour-sound{display:none!important}' });
  const end = await p.evaluate(() => window.__tour.duration), screen = p.locator('.tour-screen');
  await p.evaluate(() => window.__tour.seek(0));
  for (let i = 0; i < end * fps; i++) {
    await p.evaluate((t) => window.__tour.seek(t), i / fps);
    await screen.screenshot({ path: join(dir, `${String(i).padStart(4, '0')}.png`) });
  }
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, '%04d.png'), '-vf', 'scale=760:-2:flags=lanczos', '-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', '62', '-compression_level', '6', '-loop', '0', join(OUT, 'intro.webp')], { stdio: 'inherit' });
  rmSync(dir, { recursive: true });
  console.log('intro');
}
await browser.close();
if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' }); else server.kill();
