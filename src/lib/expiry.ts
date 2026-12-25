/** Offers and dates run out after the site is built, so the page itself checks them against today. */

/** Today in the UAE, as "2026-12-31". */
export const uaeToday = () => new Date(Date.now() + 4 * 3600_000).toISOString().slice(0, 10);
export const isOver = (until: string | undefined, today: string) => !!until && today > until;

/** Every element with data-until goes away after that day, or says what data-after tells it to say. data-from does the opposite: it stays hidden until that day. */
export function expire(today = uaeToday()) {
  for (const el of document.querySelectorAll<HTMLElement>('[data-until]')) if (isOver(el.dataset.until, today)) { if (el.dataset.after) el.textContent = el.dataset.after; else el.remove(); }
  for (const el of document.querySelectorAll<HTMLElement>('[data-from]')) el.hidden = today < el.dataset.from!;
}
