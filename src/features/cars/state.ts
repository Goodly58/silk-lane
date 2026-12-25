/** The question the visitor is asking, shared by the sentence at the top and the list below it. The address bar always holds the same thing. */
import { atom } from 'nanostores';
import { url } from '@/lib/pictures';
import { saved, texts } from '@/stores/safe';
import { EMPTY, OLD_VIEW, readAsk, writeAsk, type Ask } from './ask';
import { COLUMNS, type ColKey } from './columns';

export const $ask = atom<Ask>(EMPTY);
/** Remembered between visits, because nobody wants to pick columns twice. */
export const $columns = saved<ColKey[] | null>('columns', null, (v) => {
  const keys = texts(v)?.filter((k): k is ColKey => k !== 'name' && COLUMNS.some((c) => c.k === k));
  return keys?.length ? keys : undefined;
});

/** "back" when the browser's own buttons changed the list: the page must not scroll by itself then. */
export let moved: 'start' | 'here' | 'back' = 'start';
let started = false, typing = false;
const withColumns = (a: Ask): Ask => (a.view === 'table' && !a.cols && $columns.get() ? { ...a, cols: $columns.get() } : a);
const show = (a: Ask) => location.pathname + writeAsk(a) + location.hash;

export function startAsk(brandIds: string[]) {
  if (started) return;
  started = true;
  const old = OLD_VIEW[new URLSearchParams(location.search).get('view') ?? ''];
  if (old) { location.replace(url(old) + location.search); return; }
  const ids = new Set(brandIds), read = () => withColumns(readAsk(location.search, ids));
  $ask.set(read());
  addEventListener('popstate', () => { moved = 'back'; typing = false; $ask.set(read()); });
}
/** Each change is a step the back button can undo. Typing a name counts as one step, not one per letter. */
export function change(patch: Partial<Ask>, letter = false) {
  const next = withColumns({ ...$ask.get(), ...patch });
  moved = 'here';
  if (show(next) !== location.pathname + location.search + location.hash) history[letter && typing ? 'replaceState' : 'pushState'](history.state, '', show(next));
  typing = letter;
  $ask.set(next);
}
export function pickColumns(cols: ColKey[] | null) {
  $columns.set(cols);
  change({ cols });
}
