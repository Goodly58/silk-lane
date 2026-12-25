/** Remembers which boxes of a checklist are ticked, in this browser only. */
import { isRecord, storage, texts } from '@/stores/safe';

const KEY = 'silk:ticks';
export type Ticks = Record<string, string[]>;
export function readTicks(): Ticks {
  let v: unknown;
  try { v = JSON.parse(storage.get(KEY) ?? '{}'); } catch { /* cut off: begin again */ }
  return isRecord(v) ? Object.fromEntries(Object.entries(v).flatMap(([k, x]) => { const ids = texts(x); return ids?.length ? [[k, ids]] : []; })) : {};
}
export function writeTicks(slug: string, ids: string[]) {
  const all = readTicks();
  if (ids.length) all[slug] = ids; else delete all[slug];
  storage.set(KEY, JSON.stringify(all));
}
/** Makes the checklists of one article work. */
export function startChecklists(root: HTMLElement, slug: string) {
  const boxes = [...root.querySelectorAll<HTMLInputElement>('[data-task]')], ids = () => boxes.filter((b) => b.checked).map((b) => b.dataset.task!);
  const lists = [...root.querySelectorAll<HTMLElement>('[data-check]')], totals = [...document.querySelectorAll<HTMLElement>('[data-ticked]')];
  const draw = () => {
    for (const l of lists) {
      const own = [...l.querySelectorAll<HTMLInputElement>('[data-task]')], n = own.filter((b) => b.checked).length;
      l.querySelector('[data-count]')!.textContent = n === own.length ? 'All done' : n ? `${n} of ${own.length} done` : `${own.length} to tick`;
      l.querySelector<HTMLElement>('[data-clear]')!.hidden = !n;
    }
    for (const t of totals) { const n = ids().length; t.textContent = n ? `${n} of ${boxes.length} ticked` : `${boxes.length} things to tick`; t.closest<HTMLElement>('.g-progress')?.querySelector<HTMLElement>('.track')?.style.setProperty('--v', `${(n / boxes.length) * 100}`); }
  };
  const was = new Set(readTicks()[slug] ?? []);
  for (const b of boxes) b.checked = was.has(b.dataset.task!);
  root.addEventListener('change', (e) => { if ((e.target as HTMLElement).matches('[data-task]')) { writeTicks(slug, ids()); draw(); } });
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-clear]')) { for (const b of t.closest('[data-check]')!.querySelectorAll<HTMLInputElement>('[data-task]')) b.checked = false; writeTicks(slug, ids()); draw(); }
  });
  for (const p of document.querySelectorAll('[data-print]')) p.addEventListener('click', () => { document.documentElement.classList.add('print-lists'); print(); });
  addEventListener('afterprint', () => document.documentElement.classList.remove('print-lists'));
  draw();
}
