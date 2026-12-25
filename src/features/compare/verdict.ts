/** Who wins on what, said in sentences. Every sentence comes from the same figures as the table below it. */
import { ownership, type CostInputs } from '@/lib/cost';
import { riskWord, strictTest, testName } from '@/lib/engine';
import { aed, cap, int, listOf, nb, num, plural, round10 } from '@/lib/format';
import { bootDoubt, metres } from '@/features/size/measure';
import { withVat } from '@/lib/ontheroad';
import type { Criterion } from '@/lib/types';
import type { Column } from './state';

export type Topic = 'price' | 'own' | 'safety' | 'range' | 'battery' | 'space' | 'brand';
export interface Verdict { k: Topic; title: string; win: Column[]; say: string; more: string }

export const the = (c: Column) => `the ${nb(c.name)}`;
/** Sold here only by importers: no dealer of the brand looks after it. */
export const isImport = (c: Column) => c.m.status === 'grey';
const all = (cols: Column[], and?: string) => listOf(cols.map(the), and);
const say = (s: string) => `${cap(s.trim())}.`;
/** The columns whose figure is as good as the best one, allowing for a difference nobody would notice. */
function winners(cols: Column[], get: (c: Column) => number | null, better: 'high' | 'low', near = 0) {
  const known = cols.map((c) => ({ c, n: get(c) })).filter((x): x is { c: Column; n: number } => x.n != null).sort((a, b) => (better === 'high' ? b.n - a.n : a.n - b.n));
  if (known.length < 2) return { win: known.map((x) => x.c), rest: [], unknown: cols.filter((c) => get(c) == null) };
  const best = known[0].n, close = known.filter((x) => Math.abs(x.n - best) <= Math.abs(best) * near);
  return { win: close.map((x) => x.c), rest: known.filter((x) => !close.includes(x)), unknown: cols.filter((c) => get(c) == null) };
}

export function verdicts(cols: Column[], costs: CostInputs): Verdict[] {
  const out: Verdict[] = [];
  const add = (k: Topic, title: string, win: Column[], first: string, ...more: string[]) => out.push({ k, title, win, say: say(first), more: more.filter(Boolean).map((x) => (/[.?]$/.test(x) ? cap(x) : say(x))).join(' ') });
  const both = (list: Column[]) => (list.length === cols.length ? (list.length === 2 ? 'both' : 'all') : '');

  { // price
    const { win, rest, unknown } = winners(cols, (c) => c.m.priceFrom, 'low', 0.01);
    const none = unknown.length ? `no price has been published for ${all(unknown, 'or')}` : '';
    if (win.length === 1 && rest.length) {
      const w = win[0], p = w.m.priceFrom!, next = rest[0], v = withVat(w.m);
      add('price', 'Price', win, `${the(w)} is the cheapest, at ${aed(p)}`, `${the(next.c)} costs ${aed(next.n - p)} more`, v ? `the source for ${aed(p)} does not say if VAT is included. With VAT it would be ${aed(v)}` : '', none);
    } else if (win.length === 1) add('price', 'Price', [], `only ${the(win[0])} has a published price, ${aed(win[0].m.priceFrom)}`);
    else if (win.length > 1) add('price', 'Price', win, `${all(win)} cost about the same, near ${aed(win[0].m.priceFrom)}`, rest[0] ? `${the(rest[0].c)} costs ${aed(rest[0].n - win[0].m.priceFrom!)} more` : '', none);
  }
  { // cost to own
    const month = (c: Column) => { const o = ownership(c.m, costs); return o ? Math.round(o.perMonth / 10) * 10 : null; };
    const { win, rest } = winners(cols, month, 'low', 0.02);
    const years = plural(costs.years, 'year');
    if (win.length === 1 && rest.length) add('own', 'Cost to own', win, `${the(win[0])} is the cheapest to own, at about ${aed(month(win[0]))} a month`, `that is ${aed((rest[0].n - month(win[0])!) * 12)} a year less than ${the(rest[0].c)}, over ${years} and ${int(costs.km)} km a year`);
    else if (win.length > 1) add('own', 'Cost to own', win, `${all(win)} cost about the same to own, near ${aed(month(win[0]))} a month`, rest[0] ? `${the(rest[0].c)} costs about ${aed(rest[0].n)} a month` : `that is over ${years} and ${int(costs.km)} km a year`);
  }
  { // safety
    const tested = (c: Column) => (num(c.m.ncap.stars) ? c.m.parts.safety.s : null);
    const { win, rest, unknown } = winners(cols, tested, 'high');
    const test = (c: Column) => `${int(num(c.m.ncap.stars)!)} stars from ${testName(c.m)}${c.m.ncap.year ? ` in ${c.m.ncap.year}` : ''}`;
    const easy = (c: Column) => (strictTest(c.m) ? '' : 'that test is easier than the European one');
    const none = unknown.length ? `we found no crash test for ${all(unknown, 'or')}` : '';
    if (!win.length) add('safety', 'Safety', [], `nobody has published a crash test for ${cols.length === 2 ? 'either car' : 'any of them'}`, 'if safety comes first for you, wait for one before you sign');
    else if (win.length === 1) add('safety', 'Safety', win, `${the(win[0])} has ${rest.length ? 'the best crash test result' : 'the only crash test result'}, ${test(win[0])}`, rest[0] ? `${the(rest[0].c)} has ${test(rest[0].c)}` : '', easy(win[0]), none);
    else add('safety', 'Safety', win, `${all(win)} did equally well in crash tests`, ...(win.length > 2 && new Set(win.map((c) => num(c.m.ncap.stars))).size === 1 ? [`each one has ${int(num(win[0].m.ncap.stars)!)} stars from ${listOf([...new Set(win.map((c) => testName(c.m)))], 'or')}`] : win.map((c) => `${the(c)} has ${test(c)}`)), none);
  }
  { // range
    const far = (c: Column) => round10(c.m.totalReal), on = (c: Column) => (c.m.pt === 'BEV' ? 'on a full battery in summer' : c.m.plug ? 'on a full battery and a full tank' : 'on a full tank');
    const { win, rest, unknown } = winners(cols, far, 'high', 0.03);
    const none = unknown.length ? `the range of ${all(unknown)} is not published` : '';
    if (win.length === 1 && rest.length) add('range', 'Range', win, `${the(win[0])} goes furthest without a stop, about ${int(far(win[0])!)} km`, `that is ${on(win[0])}. ${cap(the(rest[0].c))} does about ${int(rest[0].n)} km ${on(rest[0].c) === on(win[0]) ? '' : on(rest[0].c)}`, none);
    else if (win.length > 1) add('range', 'Range', win, `${all(win)} go about as far, near ${int(far(win[0])!)} km`, rest[0] ? `${the(rest[0].c)} does about ${int(rest[0].n)} km` : '', none);
    else if (win.length === 1) add('range', 'Range', [], `the range is published for ${the(win[0])} only, about ${int(far(win[0])!)} km ${on(win[0])}`);
    const plugs = cols.filter((c) => c.m.pt === 'BEV' || c.m.plug), ev = (c: Column) => round10(c.m.real);
    if (plugs.length && !cols.every((c) => c.m.pt === 'BEV')) {
      const e = winners(plugs, ev, 'high', 0.05), petrol = cols.filter((c) => !plugs.includes(c));
      const no = [petrol.length ? `${all(petrol)} cannot be plugged in` : '', e.unknown.length ? `the battery range of ${all(e.unknown)} is not published` : ''];
      if (e.win.length === 1) add('battery', 'Without petrol', e.win, `${the(e.win[0])} ${e.rest.length ? 'drives furthest' : 'can drive'} on battery alone, about ${int(ev(e.win[0])!)} km in summer`, e.rest[0] ? `${the(e.rest[0].c)} does about ${int(e.rest[0].n)} km` : '', ...no);
      else if (e.win.length > 1) add('battery', 'Without petrol', e.win, `${all(e.win)} drive about as far on battery alone, near ${int(ev(e.win[0])!)} km in summer`, ...no);
    }
  }
  { // space
    const sized = (c: Column) => (c.m.L ? c.m.parts.space.s : null);
    const { win, rest } = winners(cols, sized, 'high', 0.03);
    const boots = cols.filter((c) => c.m.boot != null && !bootDoubt(c.m)), big = [...boots].sort((a, b) => b.m.boot! - a.m.boot!)[0];
    const boot = boots.length > 1 ? (win.length === 1 && win[0] === big ? `it also has the biggest boot, ${int(big.m.boot!)} litres` : `${the(big)} has the biggest boot, ${int(big.m.boot!)} litres`) : boots.length === 1 ? `only ${the(big)} has a boot size ${cols.some((c) => c !== big && c.m.boot != null) ? 'that we can compare' : 'that is published'}, ${int(big.m.boot!)} litres` : '';
    if (win.length === 1 && rest.length) add('space', 'Space', win, `${the(win[0])} is the roomiest`, `it is ${metres(win[0].m.L!)} m long${win[0].m.WB ? `, with ${metres(win[0].m.WB)} m between the wheels` : ''}`, boot);
    else if (win.length > 1) add('space', 'Space', win, `${all(win)} have about the same room`, boot);
  }
  { // brand
    const groups = new Set(cols.map((c) => c.car.brand.id));
    if (groups.size === 1) add('brand', 'Brand', [], `${both(cols)} are from ${cols[0].car.brand.name}, so the brand does not decide this`);
    else {
      const { win, rest } = winners(cols, (c) => c.m.parts.brand.s, 'high', 0.02);
      const maker = (c: Column) => c.car.brand.name.replace(/\s*\(.*\)/, '');
      const facts = (c: Column) => { if (isImport(c)) return `no dealer in the UAE looks after ${the(c)}, and the maker gives no warranty here`; const n = num(c.car.brand.uae?.service_centres); return `the risk of ${maker(c)} leaving the UAE is ${riskWord(c.car.brand.exit_risk).toLowerCase()}${n ? `, and it has ${plural(n, 'service centre')} here` : ''}`; };
      const others = cols.filter((c) => isImport(c) && !win.includes(c) && rest[rest.length - 1]?.c !== c).map(facts);
      const oneBrand = new Set(win.map((c) => c.car.brand.id)).size === 1;
      if (oneBrand) add('brand', 'Brand', win, `${all(win)} ${win.length > 1 ? 'have' : 'has'} the strongest brand behind ${win.length > 1 ? 'them' : 'it'}`, facts(win[0]), rest.length ? facts(rest[rest.length - 1].c) : '', ...others);
      else add('brand', 'Brand', win, `${all(win)} come from equally strong brands`, ...win.map(facts), ...others);
    }
  }
  return out;
}

const FOR: Record<Topic, string> = { price: 'the lowest price', own: 'the lowest cost to own', safety: 'the best crash test', range: 'the longest range', battery: 'the longest drives without petrol', space: 'the most room', brand: 'the strongest brand' };
const NEXT: [Criterion, string][] = [['resale', 'the best resale value'], ['reliability', 'the best reliability record'], ['warranty', 'the best warranty'], ['offroad', 'the most off-road ability'], ['software', 'the best phone and software features'], ['tech', 'the most comfort features'], ['perf', 'the strongest performance']];
/** What each car is the right one for. An empty list means that it leads on nothing here. */
export function reasons(cols: Column[], list: Verdict[]): { c: Column; points: string[] }[] {
  return cols.map((c) => {
    const points = list.filter((v) => v.win.length === 1 && v.win[0] === c).map((v) => FOR[v.k]);
    if (points.length < 2) {
      for (const [k, text] of NEXT) {
        const mine = c.m.parts[k].s;
        if (mine >= 5 && cols.every((o) => o === c || mine - o.m.parts[k].s >= 0.7)) points.push(text);
        if (points.length >= 2) break;
      }
    }
    return { c, points };
  });
}
/** The headline: who scores highest, and by how much. */
export function headline(cols: Column[]) {
  const s = [...cols].sort((a, b) => b.total - a.total), top = Math.round(s[0].total), lead = s.filter((c) => top - Math.round(c.total) <= 1);
  if (lead.length > 1) return { lead, title: `It is close: ${all(lead)} score ${lead.every((c) => Math.round(c.total) === top) ? top : listOf([...new Set(lead.map((c) => String(Math.round(c.total))))], 'and')}` };
  const gap = top - Math.round(s[1].total);
  return { lead, title: `${cap(the(s[0]))} scores highest, by ${plural(gap, 'point')}` };
}
