/** Why a car came out on top, what you gain by picking it, and what to watch out for, in sentences. */
import { keptAfter3 } from '@/lib/cost';
import { CRITERIA, criterion, feature, FEATURES, strictTest, testName, warnings } from '@/lib/engine';
import { aed, clamp, int, listOf, num, plural, round10 } from '@/lib/format';
import { withVat } from '@/lib/ontheroad';
import type { Answers, Car, Criterion, Scored, Weights } from '@/lib/types';

const km = (x: number) => int(round10(x)!);
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/** "GWM (Haval / Tank / WEY)" reads better as "GWM" in a sentence. */
const brandName = (m: Car) => m.brand.name.replace(/\s*\(.*\)/, '');
/** A list whose items contain "and" themselves needs the extra comma to stay readable. */
export const listing = (items: string[]) => (items.length > 1 && items.some((x) => x.includes(' and ')) ? `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}` : listOf(items));
const EXTRAS = ['vent_seats', 'cam360', 'hud', 'massage', 'fridge', 'pano_roof', 'noa', 'rear_screen', 'air_susp', 'v2l'];
const FEATURE_WORDS: Record<string, string> = {
  vent_seats: 'cooled seats', cam360: 'a 360 degree camera', hud: 'a head-up display', massage: 'massage seats', fridge: 'a fridge', pano_roof: 'a panoramic roof',
  noa: 'highway assist', rear_screen: 'a rear screen', air_susp: 'air suspension', v2l: 'a power outlet',
};
const extras = (m: Car) => EXTRAS.filter((k) => FEATURES.some((f) => f.k === k) && feature(m.f[k]) === 'yes');

/** One strong point as a clause that can follow "because". null when there is nothing solid to say. */
function because(k: Criterion, r: Scored, q: Answers): string | null {
  const m = r.car, s = r.parts[k].s, u = m.brand.uae || {};
  switch (k) {
    case 'brand': {
      const c = num(u.service_centres);
      return s >= 6.5 ? `${brandName(m)} is likely to stay in the UAE${c && c > 1 ? ` and has ${plural(c, 'service centre')}` : ''}` : null;
    }
    case 'price': {
      if (m.priceFrom == null) return null;
      const left = q.budget - m.priceFrom;
      return q.nolimit ? (s >= 5 ? 'it costs less than most cars that fit' : null) : left >= 5000 ? `it costs AED ${int(left)} less than your limit` : null;
    }
    case 'safety': {
      const st = num(m.ncap.stars);
      return st && st >= 4 ? `it has ${st} stars ${strictTest(m) ? `from ${testName(m)}` : 'in a regional crash test'}` : null;
    }
    case 'resale': return s >= 5.5 ? `it should keep about ${Math.round(keptAfter3(m) * 100)}% of its price after three years` : null;
    case 'reliability': return s >= 6 ? 'we found fewer reports of problems than for most brands here' : null;
    case 'warranty': { const y = num(u.warranty_vehicle?.years); return y && y >= 5 && s >= 6 ? `the car is covered for ${y} years` : null; }
    case 'range':
      if (m.pt === 'BEV') return m.real && s >= 5 ? `it does about ${km(m.real)} km on a charge, even in summer` : null;
      if (m.plug) return m.real && s >= 5 ? `it does about ${km(m.real)} km on electricity and then switches to petrol` : null;
      return m.totalReal && s >= 5 ? `it does about ${km(m.totalReal)} km on a tank` : null;
    case 'software': return feature(m.f.carplay) === 'yes' && s >= 5.5 ? `CarPlay works${u.ota_updates === 'yes' ? ' and updates arrive over the air' : ''}` : null;
    case 'space': return s >= 6 && m.L ? `it is roomy, at ${(m.L / 1000).toFixed(2)} m long${m.boot ? ` with a ${int(m.boot)} litre boot` : ''}` : null;
    case 'tech': { const x = extras(m); return x.length >= 3 ? `it comes with ${listOf(x.slice(0, 3).map((e) => FEATURE_WORDS[e]))}` : null; }
    case 'perf': return m.acc && m.acc < 7 ? `it reaches 100 km/h in ${m.acc} seconds` : null;
    case 'offroad': return m.awd && s >= 5 ? `it has four-wheel drive${m.ground ? ` and sits ${int(m.ground)} mm off the ground` : ''}` : null;
  }
}
/** The points that lifted this car most above the other cars that fit, weighted by what the visitor cares about. */
export function lifts(r: Scored, fits: Scored[], w: Weights): Criterion[] {
  const mean = (k: Criterion) => fits.reduce((a, x) => a + clamp(x.parts[k].s, 0, 10), 0) / (fits.length || 1);
  return CRITERIA.map((c) => ({ k: c.k, d: (w[c.k] || 0) * (r.parts[c.k].s - mean(c.k)) })).filter((x) => x.d > 0).sort((a, b) => b.d - a.d).map((x) => x.k);
}
const PLACE = ['It won because', 'It came second because', 'It came third because'];
/** Three sentences that start differently: a reason already given for a better car is only used again when there is nothing else to say. */
export function whyThese(three: Scored[], fits: Scored[], q: Answers, w: Weights): string[] {
  const used = new Set<Criterion>();
  return three.map((r, place) => {
    const all = lifts(r, fits, w).map((k) => ({ k, t: because(k, r, q) })).filter((x): x is { k: Criterion; t: string } => !!x.t);
    const fresh = all.filter((x) => !used.has(x.k)), said = [...fresh, ...all.filter((x) => used.has(x.k))].slice(0, place ? Math.max(2, Math.min(3, fresh.length)) : 3);
    said.forEach((x) => used.add(x.k));
    const t = said.map((x) => x.t);
    if (!t.length) return place === 0 ? 'It won because it has no big weak spot among the things you asked for.' : `${PLACE[place]} it is decent at most things and great at none.`;
    return `${PLACE[place]} ${listing(t)}.`;
  });
}

/** What this car does better than another one, as things you gain. */
export function gains(a: Scored, b: Scored): string[] {
  const m = a.car, o = b.car, out: { d: number; t: string }[] = [];
  const d = (k: Criterion) => a.parts[k].s - b.parts[k].s, add = (size: number, t: string) => out.push({ d: size, t });
  if (m.priceFrom != null && o.priceFrom != null && o.priceFrom - m.priceFrom >= 3000) add(1 + (o.priceFrom - m.priceFrom) / 12000, `a price that is AED ${int(o.priceFrom - m.priceFrom)} lower`);
  if (d('safety') >= 1) add(d('safety'), num(o.ncap.stars) ? 'a better crash test result' : 'a crash test result');
  if (d('brand') >= 1) add(d('brand'), 'a brand that is more likely to stay');
  if (d('resale') >= 1) add(d('resale'), 'slower loss of value');
  if (d('reliability') >= 1) add(d('reliability'), 'a better record for reliability');
  const y = num(m.brand.uae?.warranty_vehicle?.years), oy = num(o.brand.uae?.warranty_vehicle?.years);
  if (y && oy && y > oy) add((y - oy) * 1.2, `${y} years of warranty instead of ${oy}`);
  if (m.pt === 'BEV' && o.pt === 'BEV' && m.real && o.real && m.real - o.real >= 30) add((m.real - o.real) / 30, `about ${km(m.real - o.real)} km more on a charge`);
  else if (m.pt !== 'BEV' && o.pt === 'BEV') add(2.2, 'petrol for long trips');
  else if (m.pt === 'BEV' && o.pt !== 'BEV') add(2.2, 'no petrol to buy');
  else if (m.plug && !o.plug && o.pt !== 'BEV' && m.real) add(2, `about ${km(m.real)} km a day without petrol`);
  if (d('software') >= 1.2) add(d('software') * 0.8, 'better phone and software support');
  if (m.boot && o.boot && m.boot - o.boot >= 60) add((m.boot - o.boot) / 90, `a boot that is ${int(m.boot - o.boot)} litres bigger`);
  else if (d('space') >= 1.2) add(d('space') * 0.9, 'more room inside');
  if ((m.seatsMax ?? 0) >= 6 && (o.seatsMax ?? 5) < 6) add(2.5, `room for ${m.seatsMax} people`);
  if (m.awd && o.awd === false) add(1.6, 'four-wheel drive');
  const more = extras(m).filter((k) => feature(o.f[k]) === 'no');
  if (more.length) add(0.7 + more.length * 0.4, listOf(more.slice(0, 2).map((k) => FEATURE_WORDS[k])));
  if (m.acc && o.acc && o.acc - m.acc >= 1.5) add((o.acc - m.acc) / 3, 'quicker acceleration');
  return out.sort((x, z) => z.d - x.d).slice(0, 3).map((x) => x.t);
}

export const WATCH: Record<string, (m: Car) => string> = {
  brand: (m) => ((num(m.brand.exit_risk) ?? 0) >= 4 ? `${brandName(m)} itself, which may not last here` : `${brandName(m)} itself, which is still proving itself here`),
  service: (m) => (num(m.brand.uae?.service_centres) === 1 ? 'only one service centre in the UAE' : 'service, because no service centre is listed'),
  carplay: (m) => (feature(m.f.carplay) === 'no' ? 'no CarPlay' : 'CarPlay, which we could not confirm'),
  safety: () => 'safety, because we found no crash test',
  tested: () => 'the crash test, which was done on a different car',
  range: () => 'the range on the brochure, which comes from the generous Chinese test',
  status: (m) => (m.status === 'pre' ? 'the wait, because it is pre-order only' : 'the wait, because it is not on sale yet'),
  dc: (m) => (m.dc === 0 ? 'charging, because it has no fast charging' : 'fast charging, which is not confirmed'),
  ota: () => 'software, because updates do not arrive over the air here',
  arabic: () => 'no Arabic menus',
  warranty: (m) => `a short warranty of ${num(m.brand.uae?.warranty_vehicle?.years)} years`,
  resale: () => 'fast loss of value',
  price: () => 'the price, which is not published yet',
};
/** The one or two things that matter most: the budget first when the price is tight, then what the visitor picked, then our own warnings. */
export function watchOut(r: Scored, q: Answers, w: Weights): string {
  const m = r.car, said: string[] = [], vat = withVat(m);
  if (!q.nolimit && m.priceFrom != null && m.priceFrom > q.budget) said.push(`the price, which is AED ${int(m.priceFrom - q.budget)} over your limit`);
  else if (!q.nolimit && vat && vat > q.budget) said.push(`VAT, which could take the price to ${aed(vat)}, over your limit`);
  const lower = (k: Criterion) => { const l = criterion[k].label; return l.charAt(0).toLowerCase() + l.slice(1); };
  const missed = q.prio.filter((k) => r.parts[k].s < 4.5 && !(k === 'safety' && !num(m.ncap.stars)) && k !== 'price')[0];
  if (missed) said.push(`${lower(missed)}, which you picked and where it is weak`);
  for (const x of warnings(m)) { if (said.length === 2) break; if (x.k !== missed) said.push(WATCH[x.k]?.(m) ?? low(x.text)); }
  if (said.length) return `Watch out for ${said.join(', and for ')}.`;
  const weak = CRITERIA.filter((c) => w[c.k] >= 5).sort((a, b) => r.parts[a.k].s - r.parts[b.k].s)[0];
  return `We found nothing serious to watch out for.${weak ? ` Its weakest point for you is ${lower(weak.k)}.` : ''}`;
}
/** "Strongest on safety and price." for the leader of the line-up. */
export function strongest(r: Scored, fits: Scored[], w: Weights): string {
  const l = lifts(r, fits, w).slice(0, 2).map((k) => CRITERIA.find((c) => c.k === k)!.short.toLowerCase());
  return l.length ? `Ahead on ${listOf(l)}` : '';
}
