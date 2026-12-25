/** What the site does with what visitors type and with what their browser kept, also when that is broken. */
import { setMaxListeners } from 'node:events';
import { globSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { named } from '@/features/cars/pick';
import { brands, cars, photos, rawCars } from '@/lib/data';
import { rank, SPELLED, squash } from '@/lib/search';
import { buildIndex } from '@/lib/slim';

describe('names typed in Arabic or with signs only', () => {
  const best = (q: string) => { const fit = cars.map((c) => named(c, q)), top = Math.max(1, ...fit); return cars.filter((_, i) => fit[i] === top); };
  const brandsOf = (q: string) => [...new Set(best(q).map((c) => c.brand.id))].sort();
  it.each(['!!!', '???', '...', '比亚迪', 'تويوتا', 'كورولا'])('"%s" finds nothing, not every car', (q) => { expect(best(q)).toEqual([]); expect(cars.filter((c) => rank(`${c.name} ${c.brand.name}`, q) > 0)).toEqual([]); });
  it('an empty box still means every car', () => { expect(best('').length).toBe(cars.length); expect(rank('BYD Seal', '')).toBe(1); });
  it.each([
    ['جيتور', 'jetour'], ['بي واي دي', 'byd'], ['بيوايدي', 'byd'], ['شيري', 'chery'], ['جيلي', 'geely'], ['إم جي', 'mg'], ['ام جى', 'mg'], ['هافال', 'gwm'], ['تانك', 'gwm'], ['زيكر', 'zeekr'], ['هونشي', 'hongqi'], ['جاك', 'jac'], ['بايك', 'baic'],
    ['إكسيد', 'exeed'], ['أومودا', 'omoda-jaecoo'], ['جايكو', 'omoda-jaecoo'], ['جي أيه سي', 'gac'], ['جي أي سي', 'gac'], ['شانجان', 'changan'], ['ديبال', 'deepal'], ['نيو', 'nio'], ['إكس بينج', 'xpeng'], ['لينك آند كو', 'lynk'], ['لينك وكو', 'lynk'], ['ليب موتور', 'leapmotor'], ['جريت وول', 'gwm'], ['سوإست', 'soueast'], ['٢١٢', 'baic212'],
  ])('"%s" finds the cars of %s only', (q, id) => expect(brandsOf(q)).toEqual([id]));
  it('knows how every brand is written', () => {
    for (const b of brands.filter((x) => x.id !== 'baic212')) {
      const word = squash(b.name.split(/[^A-Za-z]/)[0]), ways = SPELLED[word];
      expect(ways, b.name).toBeTruthy();
      for (const w of ways.split('،')) expect(best(w).some((c) => c.brand.id === b.id), `${b.name}: ${w}`).toBe(true);
    }
  });
  it.each([['تانك ٣٠٠', 'tank-300'], ['جيتور تي 2', 'jetour-t2'], ['جيتور t2', 'jetour-t2'], ['بي واي دي سيل', 'byd-seal'], ['ام جي زد اس', 'mg-zs'], ['هافال اتش 6', 'haval-h6']])('"%s" finds %s', (q, id) => expect(best(q).map((c) => c.id)).toContain(id));
  it('finds the start of a name while it is being typed', () => expect(brandsOf('جيت')).toContain('jetour'));
  it('makes letters that people mix up equal', () => { expect(squash('أومُودا')).toBe(squash('اومودا')); expect(squash('إم جى')).toBe(squash('ام جي')); expect(squash('فوياه')).toBe(squash('فوياة')); expect(squash('Citroën T۲')).toBe('citroent2'); });
});

describe('what the browser keeps', () => {
  /** A fresh page in a pretend browser. "how" is what its storage does: work, throw at every touch, or refuse to write. */
  async function open(kept: Record<string, string> = {}, how: 'fine' | 'blocked' | 'full' = 'fine') {
    vi.resetModules();
    const box = new Map(Object.entries(kept)), page = new EventTarget(), on = page.addEventListener.bind(page), off = page.removeEventListener.bind(page);
    setMaxListeners(99, page);
    const localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { if (how === 'full') throw new DOMException('full', 'QuotaExceededError'); box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } };
    vi.stubGlobal('window', { addEventListener: on, removeEventListener: off, get localStorage() { if (how === 'blocked') throw new DOMException('denied', 'SecurityError'); return localStorage; } });
    vi.stubGlobal('addEventListener', on); vi.stubGlobal('location', { hash: '', search: '', pathname: '/' });
    const [main, quote, road, columns, tours] = await Promise.all([import('@/stores'), import('@/features/quote/store'), import('@/features/costs/state'), import('@/features/cars/state'), import('@/tours/store')]);
    const all = { answers: main.$answers, answered: main.$answered, weights: main.$customWeights, saved: main.$saved, compare: main.$compare, trims: main.$trims, quotes: main.$quotes, costs: main.$costs, 'quote-drafts': quote.$drafts, 'quote-kept': quote.$kept, 'quote-car': quote.$lastCar, road: road.$road, columns: columns.$columns, tours: tours.$tours };
    /** what another tab does */
    const write = (key: string, newValue: string | null) => { if (newValue === null) box.delete(key); else box.set(key, newValue); page.dispatchEvent(Object.assign(new Event('storage'), { key, newValue })); };
    return { box, all, main, quote, road, write };
  }
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const starts = async () => Object.fromEntries(Object.entries((await open()).all).map(([k, s]) => [k, s.get()]));

  it('only one file talks to the storage library', () => {
    expect(globSync('src/**/*.{ts,tsx,astro}').filter((f) => readFileSync(f, 'utf8').includes('@nanostores/persistent')).map((f) => f.replace(/\\/g, '/'))).toEqual(['src/stores/safe.ts']);
  });
  it.each(['blocked', 'full'] as const)('goes on from memory when storage is %s', async (how) => {
    const { all, main, quote, box } = await open({}, how);
    for (const s of Object.values(all)) s.listen(() => {});
    main.$answers.set({ ...main.$answers.get(), budget: 90000 }); main.toggleSaved('byd-seal'); main.toggleSaved('mg-zs'); main.toggleSaved('mg-zs'); quote.editDraft('byd-seal', { typed: 140000 });
    expect(main.$answers.get().budget).toBe(90000);
    expect(main.$saved.get()).toEqual(['byd-seal']);
    expect(main.$quotes.get()).toEqual({ 'byd-seal': 140000 });
    expect(box.size).toBe(0);
  });
  it.each(['{oops', '["byd', '', 'null', 'true', '5', '"text"', '[]', '{}', '[null,3,{}]', '{"seats":"7","prio":[null,"luck"],"byd-seal":"cheap","extras":[null],"emirate":"Oman","seen":4,"parts":5}'])('begins again when it finds %s', async (text) => {
    const first = await starts(), { all, main } = await open(Object.fromEntries(Object.keys(first).map((k) => [`silk:${k}`, text])));
    const kind = (v: unknown) => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
    for (const [k, s] of Object.entries(all)) if (!(k === 'quote-car' || (k === 'answered' && text === 'true'))) expect(kind(s.get()), k).toBe(kind(first[k]));
    expect(main.$saved.get()).toEqual([]); expect(all['quote-kept'].get()).toEqual([]); expect(all.columns.get()).toBeNull();
    main.$data.set({ checked: '', cars, byId: Object.fromEntries(cars.map((c) => [c.id, c])), pics: {}, guides: [] });
    expect(Object.values(main.$weights.get()).every(Number.isFinite)).toBe(true);
    expect(main.$evaluation.get()!.fits.length).toBeGreaterThan(3);
    expect(main.$evaluation.get()!.fits.every((r) => Number.isFinite(r.total))).toBe(true);
  });
  it('keeps the good parts of a value that is partly wrong', async () => {
    const { all } = await open({ 'silk:answers': '{"budget":180000,"home":7,"seats":[7,"x"],"prio":["safety","luck"]}', 'silk:saved': '["byd-seal",4,"byd-seal","mg-zs"]', 'silk:quotes': '{"byd-seal":140000,"mg-zs":"x"}', 'silk:weights': '{"price":20,"luck":5}', 'silk:columns': '["price","luck"]', 'silk:road': '{"emirate":"Sharjah","loan":"yes"}', 'silk:quote-car': 'byd-seal', 'silk:quote-kept': '[{"key":"a","car":"byd-seal","typed":150000},{"typed":1}]' });
    expect(all.answers.get()).toMatchObject({ budget: 180000, home: 'yes', seats: [7], prio: ['safety'] });
    expect(all.saved.get()).toEqual(['byd-seal', 'mg-zs']); expect(all.quotes.get()).toEqual({ 'byd-seal': 140000 });
    expect(all.weights.get()).toMatchObject({ price: 20, brand: 0 }); expect(all.columns.get()).toEqual(['price']); expect(all.road.get()).toEqual({ emirate: 'Sharjah' });
    expect(all['quote-car'].get()).toBe('byd-seal'); expect(all['quote-kept'].get()).toMatchObject([{ key: 'a', car: 'byd-seal', dealer: '', typed: 150000, parts: {} }]);
  });
  it('carries over what the first version of the site kept, once', async () => {
    const old = { 'evdec:short': '["byd-seal"]', 'evdec:cmp': '["mg-zs","jetour-t2"]', 'evdec:quotes': '{"byd-seal":140000}' };
    const { all, box } = await open(old);
    expect([all.saved.get(), all.compare.get(), all.quotes.get()]).toEqual([['byd-seal'], ['mg-zs', 'jetour-t2'], { 'byd-seal': 140000 }]);
    expect(box.get('silk:moved')).toBe('1');
    expect((await open({ ...old, 'silk:moved': '1', 'silk:saved': '[]' })).all.saved.get()).toEqual([]);
    expect((await open(old, 'full')).all.saved.get()).toEqual(['byd-seal']);
  });
  it('follows other tabs', async () => {
    const { all, main, write } = await open();
    all.saved.listen(() => {}); all.trims.listen(() => {});
    write('silk:saved', '["mg-zs"]'); expect(all.saved.get()).toEqual(['mg-zs']);
    write('silk:trims', '{oops'); expect(all.trims.get()).toEqual({});
    write('silk:saved', null); expect(all.saved.get()).toEqual([]);
    main.toggleSaved('byd-seal'); write('silk:else', 'x'); expect(all.saved.get()).toEqual(['byd-seal']);
  });
  it('forgets saved cars that have left the site', async () => {
    const { all, main, box } = await open({ 'silk:saved': '["byd-seal","gone-car","mg-zs"]', 'silk:compare': '["gone-car","jetour-t2"]' });
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => buildIndex('', rawCars, brands, photos) }));
    const d = await main.loadCars();
    expect(all.saved.get()).toEqual(['byd-seal', 'mg-zs']); expect(all.compare.get()).toEqual(['jetour-t2']); expect(box.get('silk:saved')).toBe('["byd-seal","mg-zs"]');
    expect(d.byId['constructor']).toBeUndefined();
  });
});
