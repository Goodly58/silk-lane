/** Every car is shown from the same set of angles, in the same order. */
export type Angle =
  | 'front34' | 'front' | 'side' | 'rear34' | 'rear'
  | 'dash' | 'front-seats' | 'rear-seats' | 'third-row' | 'boot'
  | 'screen' | 'wheel' | 'light' | 'charge-port' | 'engine' | 'detail';

export const ANGLES: { k: Angle; label: string; short: string; group: 'outside' | 'inside' }[] = [
  { k: 'front34', label: 'Front corner', short: 'Front corner', group: 'outside' },
  { k: 'front', label: 'Front', short: 'Front', group: 'outside' },
  { k: 'side', label: 'Side', short: 'Side', group: 'outside' },
  { k: 'rear34', label: 'Rear corner', short: 'Rear corner', group: 'outside' },
  { k: 'rear', label: 'Rear', short: 'Rear', group: 'outside' },
  { k: 'dash', label: 'Dashboard', short: 'Dashboard', group: 'inside' },
  { k: 'front-seats', label: 'Front seats', short: 'Front seats', group: 'inside' },
  { k: 'rear-seats', label: 'Back seats', short: 'Back seats', group: 'inside' },
  { k: 'third-row', label: 'Third row', short: 'Third row', group: 'inside' },
  { k: 'boot', label: 'Boot', short: 'Boot', group: 'inside' },
];
export const DETAIL_LABEL: Partial<Record<Angle, string>> = {
  screen: 'Screen', wheel: 'Wheel', light: 'Lights', 'charge-port': 'Charging port', engine: 'Under the bonnet', detail: 'Detail',
};
export const angleLabel = (a: Angle) => ANGLES.find((x) => x.k === a)?.label ?? DETAIL_LABEL[a] ?? 'Detail';

export interface Photo {
  /** file name in public/photos, without size or extension */
  file: string;
  angle: Angle;
  /** which way the nose points in the picture */
  facing?: 'left' | 'right' | null;
  w: number;
  h: number;
  /** where the car is in the picture: left, top, right, bottom, as shares of the width and height */
  box?: [number, number, number, number];
  /** colour of the paint, as [hue, chroma], which tints the page */
  paint?: [number, number];
  /** size of the cut-out (background removed), if there is one in public/cut */
  cut?: [number, number];
  author: string;
  license: string;
  license_url?: string;
  source: string;
  /** what is different from the car sold here now, in one sentence */
  note?: string;
  /** set when a buyer would see the difference at a glance: another front, grille or badge */
  shows?: 'older' | 'newer' | 'sister' | 'trim';
}
