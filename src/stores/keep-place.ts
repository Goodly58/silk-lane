/**
 * Links to a section keep their promise. Parts of a page get their real height when they come into view, so a link that jumps past them would stop too early.
 * For a moment after such a jump, the section is put back at the top each time the page grows, until the visitor scrolls, taps or types.
 */
const WAIT = 20_000;
let hold: AbortController | null = null;

export function keepPlace(id: string) {
  hold?.abort();
  const stop = (hold = new AbortController()), { signal } = stop;
  let tall = document.body.offsetHeight, scrolled = performance.now();
  const watch = new ResizeObserver(() => {
    // it always reports once at the beginning, and by then the page may have grown already
    if (document.body.offsetHeight === tall) return;
    tall = document.body.offsetHeight;
    const el = document.getElementById(id);
    // still on the way: glide to the new place. Already there: put it back at once, so nothing seems to move.
    el?.scrollIntoView(performance.now() - scrolled < 150 ? undefined : { behavior: 'instant' });
  });
  watch.observe(document.body);
  addEventListener('scroll', () => { scrolled = performance.now(); }, { signal, passive: true });
  for (const k of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(k, () => stop.abort(), { signal, passive: true });
  // the back button leaves this section. Browsers send the same event for the link itself, so look at where the address is now
  addEventListener('popstate', () => { if (idOf(location.hash) !== id) stop.abort(); }, { signal });
  const end = setTimeout(() => stop.abort(), WAIT);
  signal.addEventListener('abort', () => { clearTimeout(end); watch.disconnect(); });
}

const idOf = (hash: string) => { try { return decodeURIComponent(hash.slice(1)); } catch { return ''; } };
/** Starts with every link to a place on the same page, and with the place in the address the page was opened with. */
export function watchLinks() {
  addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a');
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // opens somewhere else
    if (a && a.hash.length > 1 && a.pathname === location.pathname && a.search === location.search && !e.defaultPrevented) keepPlace(idOf(a.hash));
  });
  const id = idOf(location.hash), visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  // after a reload or the back button the browser goes to where the visitor was
  if (!id || visit?.type !== 'navigate') return;
  const el = document.getElementById(id);
  // a section that is only drawn once the cars are here, such as the list of quotes
  if (!el) { if (scrollY < 1) keepPlace(id); return; }
  const far = () => Math.abs(el.getBoundingClientRect().top), was = far();
  if (scrollY < 1 || was < 300) keepPlace(el.id);
  // on the way there, or a visitor who has already scrolled somewhere else and is left alone
  else setTimeout(() => { if (far() < was) keepPlace(el.id); }, 80);
}
