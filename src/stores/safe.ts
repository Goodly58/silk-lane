/**
 * The one way the site remembers things. Reading or writing localStorage can throw, because it may be blocked, full or missing,
 * and what is in it may be cut off or from an older version. Then the page works from memory, and choices last until it closes.
 */
import { persistentAtom, setPersistentEngine, windowPersistentEvents } from '@nanostores/persistent';

/** What this page could not write (undefined: could not delete). It wins over the older value that is still in the browser. */
const memory = new Map<string, string | undefined>();
export const storage = {
  get(k: string): string | undefined {
    if (memory.has(k)) return memory.get(k);
    try { return window.localStorage.getItem(k) ?? undefined; } catch { return undefined; }
  },
  set(k: string, v: string | undefined) {
    try { if (v === undefined) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); memory.delete(k); } catch { memory.set(k, v); }
  },
};
const engine = new Proxy<Record<string, string>>({}, {
  get: (_, k) => storage.get(String(k)),
  has: (_, k) => storage.get(String(k)) !== undefined,
  set: (_, k, v: string) => { storage.set(String(k), v); return true; },
  deleteProperty: (_, k) => { storage.set(String(k), undefined); return true; },
});
if (typeof window === 'undefined') setPersistentEngine(engine, { addEventListener() {}, removeEventListener() {} });
else {
  // another tab managed to write it, so its value is the newer one
  addEventListener('storage', (e) => { if (e.key === null) memory.clear(); else memory.delete(e.key); });
  setPersistentEngine(engine, windowPersistentEvents);
}

/**
 * A choice that is kept between visits and shared between tabs.
 * "clean" gets whatever was stored and returns the part that can be used, or undefined to begin again with "start".
 */
export function saved<T>(key: string, start: T, clean: (v: unknown) => T | undefined) {
  const decode = (s: string): T => {
    let v: unknown = s;
    try { v = JSON.parse(s); } catch { /* cut off, or plain text */ }
    return clean(v) ?? start;
  };
  return persistentAtom<T>(`silk:${key}`, start, { encode: JSON.stringify, decode });
}

/* ---------- what may come out of the browser ---------- */
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const flag = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
export const texts = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : undefined);
/** A number for each car, or for each setting. */
export const numbers = (v: unknown, ok: (n: number) => boolean = () => true): Record<string, number> | undefined =>
  isRecord(v) ? Object.fromEntries(Object.entries(v).filter((x): x is [string, number] => typeof x[1] === 'number' && Number.isFinite(x[1]) && ok(x[1]))) : undefined;
const alike = (v: unknown, like: unknown) =>
  like === null ? v === null || typeof v === 'number' : Array.isArray(like) ? Array.isArray(v) : isRecord(like) ? isRecord(v) : typeof v === typeof like;
/** The fields of "like" that hold the same kind of value. Where "like" has null, a number is fine too. */
export const fields = <T extends object>(v: unknown, like: T): Partial<T> | undefined =>
  isRecord(v) ? (Object.fromEntries(Object.entries(like).filter(([k, x]) => k in v && alike(v[k], x)).map(([k]) => [k, v[k]])) as Partial<T>) : undefined;
