/** Paint colours for pages and panels that are not about one car: [hue, chroma] in OKLCH. */
export type Paint = [h: number, c: number];
export const PAINT = {
  mist: [227, 0.024],
  sand: [82, 0.034],
  leaf: [158, 0.028],
  sky: [252, 0.032],
  clay: [48, 0.036],
  lilac: [300, 0.022],
  stone: [100, 0.012],
} satisfies Record<string, Paint>;
export const paintStyle = (p?: Paint | null) => (p ? ({ '--h': p[0], '--c': p[1] } as React.CSSProperties) : undefined);
export const paintCss = (p: Paint) => `--h:${p[0]};--c:${p[1]}`;
