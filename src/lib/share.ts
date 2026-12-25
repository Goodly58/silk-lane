/** Draws the 1200 by 630 picture that shows when someone shares a link. Runs at build time only. */
import { readFileSync } from 'node:fs';
import satori from 'satori';
import sharp, { type OverlayOptions } from 'sharp';
import { PAINT, type Paint } from './paint';
import { SITE } from '@/site.config';

const font = (f: string) => readFileSync(`node_modules/@fontsource/${f}-normal.woff`);
const fonts = [
  { name: 'Gabarito', weight: 700 as const, data: font('gabarito/files/gabarito-latin-700') },
  { name: 'Reddit Sans', weight: 400 as const, data: font('reddit-sans/files/reddit-sans-latin-400') },
  { name: 'Reddit Sans', weight: 600 as const, data: font('reddit-sans/files/reddit-sans-latin-600') },
];

/** The same colour rule as src/styles/tokens.css, light theme, worked out as hex because the picture tools do not know OKLab. */
const hex = ([h, c]: Paint, L: number, k: number) => {
  const a = c * k * Math.cos((h * Math.PI) / 180), b = c * k * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${rgb.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, '0')).join('')}`;
};
type Node = { type: string; props: Record<string, unknown> };
const box = (style: Record<string, unknown>, children?: (Node | false | undefined)[] | string): Node => ({ type: 'div', props: { style: { display: 'flex', ...style }, children: Array.isArray(children) ? children.filter(Boolean) : children } });

export interface Share { title: string; line?: string; score?: number; paint?: Paint; /** path of a cut-out car, and its size */ car?: { file: string; w: number; h: number } }
const W = 1200, H = 630;

export async function shareImage({ title, line, score, paint = PAINT.mist, car }: Share): Promise<Buffer> {
  const c = { ground: hex(paint, 0.885, 1), floor: hex(paint, 0.838, 1.22), ink: hex(paint, 0.255, 0.45), ink2: hex(paint, 0.425, 0.5), accent: hex(paint, 0.345, 1.35), on: hex(paint, 0.985, 0.25), fill: hex(paint, 0.725, 1.75), soft: hex(paint, 0.938, 0.5) };
  const side = !!car, big = title.length > 20 ? 62 : title.length > 14 ? 70 : 88;
  const tree = box({ width: W - 128, height: H - 128, margin: 64, flexDirection: 'column', justifyContent: 'space-between', color: c.ink, fontFamily: 'Reddit Sans' }, [
    box({ alignItems: 'center', gap: 18, fontFamily: 'Gabarito', fontSize: 38, letterSpacing: '-0.02em' }, [
      { type: 'svg', props: { width: 56, height: 56, viewBox: '0 0 36 36', children: [{ type: 'rect', props: { width: 36, height: 36, rx: 12, fill: c.accent } }, { type: 'path', props: { d: 'M12 27c0-6 12-6 12-12 0-3-2-5.5-5-5.5', fill: 'none', stroke: c.on, 'stroke-width': 3.6, 'stroke-linecap': 'round' } }] } },
      box({}, SITE.name),
    ]),
    box({ flexDirection: 'column', gap: 22, width: side ? 500 : 1000 }, [
      box({ fontFamily: 'Gabarito', fontSize: big, lineHeight: 1.02, letterSpacing: '-0.025em', flexWrap: 'wrap', columnGap: big * 0.23 }, title.split(' ').map((w) => box({}, w))),
      !!line && box({ fontSize: 33, lineHeight: 1.3, color: c.ink2 }, line),
      score != null && box({ alignItems: 'center', gap: 20, marginTop: 6 }, [
        box({ width: 92, height: 92, borderRadius: 28, overflow: 'hidden', position: 'relative', background: c.soft }, [
          box({ position: 'absolute', left: 0, bottom: 0, width: 92, height: Math.round((92 * score) / 100), background: c.fill }),
          box({ position: 'absolute', left: 0, top: 0, width: 92, height: 92, alignItems: 'center', justifyContent: 'center', fontFamily: 'Gabarito', fontSize: 44 }, String(score)),
        ]),
        box({ fontSize: 31, fontWeight: 600 }, 'out of 100'),
      ]),
    ]),
  ]);
  const svg = await satori(tree as never, { width: W, height: H, fonts });
  const ground = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="s"><stop offset="0" stop-color="${c.ink}" stop-opacity=".42"/><stop offset="1" stop-color="${c.ink}" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="${c.ground}"/><ellipse cx="${W * 0.62}" cy="${H + 250}" rx="1050" ry="${side ? 500 : 420}" fill="${c.floor}"/>`;
  const layers: OverlayOptions[] = [];
  let shadow = '';
  if (car) {
    const k = Math.min(590 / car.w, 400 / car.h), w = Math.round(car.w * k), h = Math.round(car.h * k), left = W - 36 - w, top = H - 74 - h;
    shadow = `<ellipse cx="${left + w / 2}" cy="${top + h - 8}" rx="${w * 0.54}" ry="${Math.max(18, h * 0.07)}" fill="url(#s)"/>`;
    layers.push({ input: await sharp(`public/cut/${car.file}.avif`).resize(w, h).png().toBuffer(), left, top });
  }
  layers.push({ input: Buffer.from(svg), left: 0, top: 0 });
  return sharp(Buffer.from(`${ground}${shadow}</svg>`)).composite(layers).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}
