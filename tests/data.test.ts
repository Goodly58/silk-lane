import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const cars = readdirSync('data/cars').map((f) => [f, json(`data/cars/${f}`)] as const);
const brands = readdirSync('data/brands').map((f) => [f, json(`data/brands/${f}`)] as const);

const number = z.number().nullish();
const Specs = z.object({
  powertrain: z.enum(['BEV', 'EREV', 'PHEV', 'HEV', 'ICE']).nullish(),
  seats: z.array(z.number().min(2).max(12)).nullish(),
  boot_l: number, ground_mm: number, power_hp: number, torque_nm: number, accel_0_100: number, fuel_tank_l: number, fuel_l100: number,
  dims: z.object({ l: number, w: number, h: number, wb: number }).partial().nullish(),
});
const Car = Specs.extend({
  id: z.string().regex(/^[a-z0-9-]+$/), brand: z.string(), name: z.string().min(2), body: z.string(),
  powertrain: z.enum(['BEV', 'EREV', 'PHEV', 'HEV', 'ICE']),
  uae_status: z.enum(['on sale', 'pre-order', 'announced', 'grey only', 'discontinued']),
  uae_launch: z.string().regex(/^\d{4}(-\d{2})?(-\d{2})?$/).nullish(),
  price_aed: z.object({ from: number, to: number, vat_incl: z.boolean().nullish(), source: z.string().nullish() }),
  sources: z.array(z.url()).min(1),
  variants: z.array(Specs.extend({ name: z.string(), price: number })).nullish(),
});

describe('data files', () => {
  it.each(cars)('%s is complete and well formed', (file, c) => {
    expect(Car.safeParse(c).error?.issues ?? []).toEqual([]);
    expect(`${c.id}.json`).toBe(file);
    expect(brands.some(([, b]) => b.id === c.brand)).toBe(true);
  });
  it.each(brands)('%s has an id that matches its file', (file, b) => expect(`${b.id}.json`).toBe(file));

  it('has believable numbers', () => {
    const odd: string[] = [];
    const range = (id: string, k: string, v: unknown, lo: number, hi: number) => { if (typeof v === 'number' && (v < lo || v > hi)) odd.push(`${id} ${k} ${v}`); };
    for (const [, c] of cars) for (const s of [c, ...(c.variants ?? [])]) {
      const id = s === c ? c.id : `${c.id} / ${s.name}`;
      range(id, 'boot', s.boot_l, 60, 3000); // plug-ins must give the figure with an empty battery, never the weighted one-to-two litre one
      range(id, 'fuel use', s.fuel_l100, 4, 16); range(id, 'tank', s.fuel_tank_l, 30, 110);
      range(id, 'ground', s.ground_mm, 100, 330); range(id, 'acceleration', s.accel_0_100, 1.9, 20); range(id, 'power', s.power_hp, 60, 1600);
      range(id, 'length', s.dims?.l, 3400, 6000); range(id, 'price', s.price, 25000, 1500000);
    }
    expect(odd).toEqual([]);
  });
});

describe('photos', () => {
  const photos = json('data/photos.json') as Record<string, { file: string; angle: string; author: string; license: string; license_url?: string; source: string; cut?: number[] }[]>;
  it('belong to a car, name their author and licence, and exist', () => {
    const wrong: string[] = [];
    for (const [id, list] of Object.entries(photos)) {
      if (!cars.some(([, c]) => c.id === id)) wrong.push(`${id}: no such car`);
      for (const p of list) {
        if (!p.author || !p.license || !/^https:\/\//.test(p.source)) wrong.push(`${id} ${p.file}: credit is incomplete`);
        if (p.license_url && !p.license_url.startsWith('https://creativecommons.org/licenses/')) wrong.push(`${id} ${p.file}: the licence link leads somewhere else`);
        if (/\b(NC|ND)\b/.test(p.license)) wrong.push(`${id} ${p.file}: ${p.license} does not allow this use`);
        for (const f of [`public/photos/${p.file}.avif`, `public/photos/${p.file}-s.avif`, ...(p.cut ? [`public/cut/${p.file}.avif`, `public/cut/${p.file}-s.avif`] : [])]) if (!existsSync(f)) wrong.push(`${f} is missing`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('pictures named by hand', () => {
  it('the welcome film finds its extra angle', () => {
    const file = readFileSync('src/tours/scenes/home.tsx', 'utf8').match(/const REAR: Pic = \{ file: '([^']+)'/)![1];
    expect(existsSync(`public/cut/${file}.avif`)).toBe(true);
  });
});

describe('car texts', () => {
  const written = cars.map(([, c]) => c).filter((c) => c.good);
  it('are complete, short and in plain words', () => {
    const odd: string[] = [];
    const slang = /\b(AWD|FWD|RWD|4WD|HUD|ADAS|AEB|ACC|OTA|V2L|PHEV|BEV|EREV|REEV|HEV|CLTC|WLTP|NEDC|spk)\b/;
    for (const c of written) {
      const first = String(c.summary ?? '').split(/(?<=[.])\s+(?=[A-Z])/)[0].split(' ').length;
      if (!c.summary || first > 20) odd.push(`${c.id}: first sentence has ${first} words`);
      if (c.good.length < 3 || c.good.length > 5 || c.bad.length < 2 || c.bad.length > 5) odd.push(`${c.id}: ${c.good.length} good and ${c.bad.length} bad points`);
      for (const s of [c.summary, c.note, c.price_aed.note, ...c.good, ...c.bad]) if (s && (slang.test(s) || /[!?;]|  /.test(s))) odd.push(`${c.id}: ${s}`);
      if (new Set([...c.good, ...c.bad]).size !== c.good.length + c.bad.length) odd.push(`${c.id}: says something twice`);
    }
    expect(odd).toEqual([]);
  });
  it('are the ones the intro film shows', () => {
    const film = readFileSync('src/tours/scenes/car.tsx', 'utf8'), wrong: string[] = [];
    for (const [, id, good, bad] of film.matchAll(/'([a-z0-9-]+)': \{ good: \[(.*?)\], bad: \[(.*?)\] \}/g)) {
      const c = cars.find(([, x]) => x.id === id)![1];
      for (const [, s] of `${good},${bad}`.matchAll(/'([^']+)'/g)) if (![...c.good, ...c.bad].includes(s)) wrong.push(`${id}: ${s}`);
    }
    expect(wrong).toEqual([]);
  });
});

describe('writing', () => {
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(json|md|mdx|ts|tsx|astro|css)$/.test(f)) files.push(p); } };
  ['data', 'src'].forEach(walk);
  files.push('README.md', 'CONTRIBUTING.md');
  it('uses no middle dots and no long dashes', () => {
    const bad = files.filter((f) => existsSync(f) && /[\u00b7\u2022\u2014\u2015]/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});

describe('the README', () => {
  it('shows only pictures that exist', () => {
    const md = readFileSync('README.md', 'utf8'), own = [...md.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]).filter((p) => !/^https?:/.test(p));
    expect(own.length).toBeGreaterThan(5);
    for (const p of own) expect(existsSync(p), p).toBe(true);
  });
});
