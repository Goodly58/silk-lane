/** Why somebody would pick a rival instead, and what they give up for it. Everything comes from the two records. */
import { strictTest } from '@/lib/engine';
import { aed, int, num, round10 } from '@/lib/format';
import type { Car, Scored } from '@/lib/types';
import { glue } from '@/lib/words';

interface Point { k: string; weight: number; head: string; text: string; /** the same thing said about the car that loses */ but: string }
const from = (c: Car) => (c.base ?? c).priceFrom ?? c.priceFrom;
const seats = (c: Car) => (c.base ?? c).seatsMax ?? c.seatsMax ?? 0;
const five = (c: Car) => strictTest(c) && (num(c.ncap.stars) ?? 0) >= 5;
const years = (c: Car) => num(c.brand.uae?.warranty_vehicle?.years) ?? 0;

/** Everything b does better than a, biggest difference first. */
function better(b: Scored, a: Scored): Point[] {
  const x = b.car, y = a.car, out: Point[] = [], pb = from(x), pa = from(y);
  const add = (k: string, weight: number, head: string, text: string, but: string) => out.push({ k, weight, head, text, but });
  if (pb && pa && pa - pb > pa * 0.04) add('price', 2 + ((pa - pb) / pa) * 22, `Pay ${aed(round10(pa - pb))} less`, `It starts at ${aed(pb)}.`, `it costs ${aed(round10(pa - pb))} more`);
  if (seats(x) >= 6 && seats(y) < 6) add('seats', 6.5, 'Get a third row', `It seats up to ${seats(x)}.`, 'it has no third row');
  if (five(x) && !five(y)) add('safety', 5.5, 'Get a better crash rating', `Five stars from ${/ancap/i.test(String(x.ncap.body)) ? 'ANCAP' : 'Euro NCAP'}.`, 'it has no five-star crash rating');
  if (x.pt === 'BEV' && y.pt === 'BEV' && x.real && y.real && x.real > y.real * 1.12) add('range', 3 + ((x.real - y.real) / y.real) * 12, `Go ${int(round10(x.real - y.real)!)} km further`, `About ${int(round10(x.real)!)} km on a summer charge.`, 'it goes less far on a charge');
  if (x.plug && y.plug && x.real && y.real && x.real > y.real * 1.2) add('range', 3 + ((x.real - y.real) / y.real) * 4, `Drive ${int(x.real)} km on battery`, `That is in summer, against ${int(y.real)} km.`, 'it goes less far on battery');
  if (x.pt === 'BEV' && y.pt !== 'BEV') add('fuel', 4.6, 'Stop buying petrol', 'It is fully electric, so you need a charger at home.', 'it still needs petrol');
  if (x.plug && y.pt === 'BEV') add('fuel', 4.4, 'Skip the charging stops', 'It switches to petrol on long trips.', 'it needs petrol on long trips');
  if ((x.plug || x.pt === 'HEV') && y.pt === 'ICE') add('fuel', 4.5, 'Use less petrol', x.plug ? `It drives${x.real ? ` about ${int(x.real)} km` : ''} on battery first.` : 'It is a hybrid that charges itself.', 'it uses more petrol');
  if (x.pt === 'ICE' && y.plug) add('fuel', 1.5, 'Never plug in', 'It runs on petrol only.', 'you have to plug it in to save money');
  const wide = a.parts.space.s, room = b.parts.space.s - wide;
  if (room > 1.2) add('space', 2.5 + room, 'Get more room', x.boot && y.boot && x.boot > y.boot + 40 && x.boot < 950 ? `The boot holds ${int(x.boot)} litres, against ${int(y.boot)}.` : x.L && y.L && x.L > y.L ? `It is ${int((x.L - y.L) / 10)} cm longer.` : 'There is more space inside.', 'it has less room');
  if (years(x) > years(y) && years(y) > 0) add('warranty', 2.4 + (years(x) - years(y)), 'Get a longer warranty', `${years(x)} years on the car, against ${years(y)}.`, 'its warranty is shorter');
  if (b.parts.resale.s - a.parts.resale.s > 1.2) add('resale', 2 + (b.parts.resale.s - a.parts.resale.s), 'Lose less when you sell', 'Used ones hold their price better.', 'it loses value faster');
  if (b.parts.brand.s - a.parts.brand.s > 1.8) add('brand', 2 + (b.parts.brand.s - a.parts.brand.s) * 0.8, 'Pick a safer brand', `${x.brand.name.replace(/ \(.*/, '')} is less likely to leave, and easier to get serviced here.`, 'the brand is less settled here');
  if (b.parts.offroad.s - a.parts.offroad.s > 2.5 && b.parts.offroad.s >= 5 && x.awd && (x.ground ?? 0) >= 200) add('offroad', 1.8 + (b.parts.offroad.s - a.parts.offroad.s) * 0.7, 'Go deeper into the desert', `It sits ${int(x.ground! / 10)} cm off the ground and has four-wheel drive.`, 'it is less able on sand');
  if (x.acc && y.acc && y.acc - x.acc > 1.5) add('speed', 1.6 + (y.acc - x.acc) * 0.5, 'Get more speed', `0 to 100 km/h in ${x.acc} seconds, against ${y.acc}.`, 'it is slower');
  if (b.total - a.total > 2) add('score', 1.5 + (b.total - a.total) * 0.3, 'Get a better all-rounder', `It scores ${Math.round(b.total)}, against ${Math.round(a.total)}.`, 'it scores lower');
  return out.sort((p, q) => q.weight - p.weight);
}
/** Smaller differences, for cars that are close in every way. All of them are facts from the two records. */
function small(b: Scored, a: Scored): Point[] {
  const x = b.car, y = a.car, out: Point[] = [], pb = from(x), pa = from(y), cx = num(x.brand.uae?.service_centres), cy = num(y.brand.uae?.service_centres);
  const add = (k: string, head: string, text: string) => out.push({ k, weight: 1, head, text, but: '' });
  if (pb && pa && pa - pb >= 500) add('price', `Pay ${aed(pa - pb)} less`, `It starts at ${aed(pb)}.`);
  if (cx != null && cy != null && cx > cy) add('centres', 'Have more workshops', `${cx} service centres, against ${cy}.`);
  if (x.hp && y.hp && x.hp > y.hp * 1.08) add('hp', 'Get more power', `${int(x.hp)} hp, against ${int(y.hp)}.`);
  if (x.boot && y.boot && x.boot < 950 && y.boot < 950 && x.boot - y.boot >= 15) add('boot', 'Get a bigger boot', `${int(x.boot)} litres, against ${int(y.boot)}.`);
  if (x.L && y.L && y.L - x.L >= 50) add('park', 'Park more easily', `It is ${int((y.L - x.L) / 10)} cm shorter.`);
  if (x.L && y.L && x.L - y.L >= 50) add('long', 'Get a longer car', `It is ${int((x.L - y.L) / 10)} cm longer.`);
  if (x.ground && y.ground && x.ground - y.ground >= 10) add('ground', 'Sit a little higher', `${int(x.ground)} mm off the ground, against ${int(y.ground)}.`);
  if (x.l100 && y.l100 && x.pt !== 'BEV' && y.pt !== 'BEV' && y.l100 - x.l100 >= 0.3) add('l100', 'Burn a little less', `${x.l100} litres for 100 km, against ${y.l100}.`);
  if (Math.round(b.total) > Math.round(a.total)) add('score', 'Score a little higher', `${Math.round(b.total)} out of 100, against ${Math.round(a.total)}.`);
  return out;
}
/** One reason per rival, and a different one for each. */
export function reasons(me: Scored, list: Scored[]): { head: string; text: string }[] {
  const options = list.map((r) => [...better(r, me), ...small(r, me)]), used = new Set<string>(), out: { head: string; text: string }[] = [];
  // the rival with the fewest reasons chooses first, so that nobody takes its only one
  for (const i of list.map((_, n) => n).sort((a, b) => options[a].length - options[b].length || a - b)) {
    const pick = options[i].find((p) => !used.has(p.k)), cost = better(me, list[i])[0];
    if (!pick) {
      out[i] = { head: used.has('close') ? 'Nearly the same on paper' : 'Close in every way', text: cost ? `Very similar, but ${cost.but}.` : 'We found no real difference. Drive both.' };
      used.add('close');
      continue;
    }
    used.add(pick.k);
    out[i] = { head: pick.head, text: glue(`${pick.text}${cost ? ` But ${cost.but}.` : ''}`) };
  }
  return out;
}
