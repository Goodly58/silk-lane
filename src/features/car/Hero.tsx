/** The top of a car page: name, score, version, three plain answers and the picture. */
import { useStore } from '@nanostores/react';
import { ArrowLeft, ArrowRight, Check, Plus, Share2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CompareButton, SaveButton } from '@/components/Actions';
import { shapeOf } from '@/components/Pictures';
import { Score } from '@/components/Score';
import { ownership } from '@/lib/cost';
import { STATUS_LABEL } from '@/lib/engine';
import { aed, int, num, round10, nb } from '@/lib/format';
import type { Yardstick } from '@/lib/market';
import { withVat } from '@/lib/ontheroad';
import { url } from '@/lib/pictures';
import type { Photo } from '@/lib/photos';
import type { Car } from '@/lib/types';
import { glue, seatWords, TEST_WORDS, tripWords } from '@/lib/words';
import { $costs, costInputs } from '@/stores';
import { usePageScore, type ScoreBoard } from './score';
import { Stage, type Maker } from './Stage';
import { startTrim, usePageCar, type CarData } from './state';
import { TrimSwitch } from './TrimSwitch';
import './car.css';

export interface HeroProps { data: CarData; board: ScoreBoard; photos: Photo[]; lead: string; marks: (Yardstick | null)[]; rates: Record<string, number>; maker: Maker | null; priceNote: string }
interface Line { k: string; say: string; more: ReactNode }

function Share({ name }: { name: string }) {
  const [done, setDone] = useState(false);
  const go = async () => {
    const link = { title: `${name} on Silk Lane`, url: location.href };
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share(link);
      else { await navigator.clipboard.writeText(link.url); setDone(true); setTimeout(() => setDone(false), 2200); }
    } catch { /* closed without sharing, or the browser does not allow copying */ }
  };
  return <button type="button" className="btn compact square" onClick={go} aria-label={done ? 'Link copied' : `Share ${name}`} title={done ? 'Link copied' : 'Share this page'}>{done ? <Check className="icon" /> : <Share2 className="icon" />}</button>;
}
const Go = ({ href, children }: { href: string; children: ReactNode }) => <p><a className="link" href={href}>{children}<ArrowRight className="icon" aria-hidden /></a></p>;

/** Three questions everybody asks: does my family fit, what does it cost me, what should I pay. */
function answers(car: Car, t: Car, k: Yardstick | null, rates: Record<string, number>, own: Parameters<typeof costInputs>[1], priceNote: string): Line[] {
  const out: Line[] = [], seats = seatWords(t), more = car.trims?.filter((x) => (x.seatsMax ?? 0) > (t.seatsMax ?? 0)).sort((a, b) => (a.priceFrom ?? 1e9) - (b.priceFrom ?? 1e9))[0];
  out.push({
    k: 'seats', say: seats ? `Seats ${seats}.` : 'Seats not published yet.',
    more: <>
      <p>{t.boot ? `The boot holds ${int(t.boot)} litres${(t.seatsMax ?? 0) >= 6 ? (t.bootThird ? ' with the back row folded' : ', probably with the back row folded') : ''}${t.bootThird ? `, and ${int(t.bootThird)} with every seat in use` : ''}.` : t.bootThird ? `The boot holds ${int(t.bootThird)} litres with every seat in use.` : 'The boot size is not published.'}{(t.seatsMax ?? 0) >= 6 ? ' Take the whole family to the showroom and sit in the last row.' : ''}{more ? ` Need more seats? The ${more.trimName} has ${more.seatsMax}${more.priceFrom ? `, from ${aed(more.priceFrom)}` : ''}.` : ''}</p>
      {(t.seatsMax ?? 0) >= 6 ? <Go href={url('/guide/seven-seats/')}>What to check in a seven-seater</Go> : <Go href="#size">See how big it is</Go>}
    </>,
  });
  const inputs = costInputs(rates, own), c = ownership(t, inputs);
  if (c) {
    const m = (x: number) => aed(round10(x / inputs.years / 12));
    out.push({
      k: 'cost', say: `Costs about ${m(c.total)} a month.`,
      more: <>
        <p>Over {inputs.years} years at {int(inputs.km)} km a year. Registration, tolls, parking, tyres and loan interest come on top.</p>
        <dl className="mini-sum"><dt>Lost value</dt><dd>{m(c.loss)}</dd><dt>Insurance</dt><dd>{m(c.insurance)}</dd><dt>{t.pt === 'BEV' ? 'Charging' : t.plug ? 'Charging and petrol' : 'Fuel'}</dt><dd>{m(c.energy)}</dd><dt>Servicing</dt><dd>{m(c.service)}</dd></dl>
        <Go href="#costs">Change these numbers</Go>
      </>,
    });
  } else out.push({ k: 'cost', say: 'No price here yet.', more: <><p>{priceNote || 'The seller has not published one. We add it as soon as it is out.'}</p><Go href={url('/new/')}>See what is new</Go></> });

  if (k?.good) {
    out.push({
      k: 'aim', say: `Pay ${aed(k.good)} or less.`,
      more: <>
        <p>{k.basis === 'b' ? `The list price is ${aed(k.list)}. We found no adverts for this car. Going by other ${t.brand.id === 'jetour' ? 'Jetours' : 'cars from the BYD group'}, a nearly new one should cost about ${aed(k.nearlyNew)}.` : k.scarce ? `Nearly new ones cost about as much as new ones (around ${aed(k.nearlyNew)}), so there is little room to bargain.` : `The list price is ${aed(k.list)}. Nearly new ones are already advertised for about ${aed(k.nearlyNew)} on Dubizzle.`}{k.basis !== 'b' && (k.ads < 4 || k.basis === 's') ? ' There are few ads to go by, so treat this as a rough guide.' : ''}</p>
        <Go href="#quote">Check the price you were given</Go>
      </>,
    });
  } else if (t.real && (t.pt === 'BEV' || t.plug)) {
    out.push({ k: 'range', say: `Goes about ${int(round10(t.real)!)} km on ${t.pt === 'BEV' ? 'a charge' : 'battery'}.`, more: <><p>That is our estimate for summer{t.plug ? ', before it needs petrol' : ''}. Officially it is {int((t.pt === 'BEV' ? t.rangeOfficial : t.evOfficial)!)} km {TEST_WORDS[t.cycle]}.</p>{t.pt === 'BEV' && <p>{tripWords(t.real)}</p>}<Go href="#numbers">More numbers</Go></> });
  } else if (t.totalReal) out.push({ k: 'range', say: `Goes about ${int(round10(t.totalReal)!)} km on a tank.`, more: <><p>{tripWords(t.totalReal)}</p><Go href="#numbers">More numbers</Go></> });
  else {
    const stars = num(t.ncap.stars);
    out.push({ k: 'safety', say: stars ? `Got ${stars} crash test stars.` : 'No crash test found.', more: <p>{stars ? `From ${String(t.ncap.body).replace(/\s*NCAP/i, ' NCAP').trim()}${t.ncap.year ? ` in ${t.ncap.year}` : ''}.${t.ncap.tested ? ` ${t.ncap.tested}` : ''}` : t.ncap.tested ?? 'We found no result from Euro NCAP, ANCAP or a similar body. Ask how many airbags your trim has.'}</p> });
  }
  return out;
}
/** What the price on the list includes. */
export function VatLine({ t }: { t: Car }) {
  if (t.priceFrom == null) return null;
  const top = withVat(t);
  return <p className="vat">{t.vatAdded ? 'Includes the 5% VAT we added. The source shows it without.' : top ? `The source does not say if VAT is included. If not, it is ${aed(top)}.` : 'Includes VAT.'}</p>;
}

export default function Hero({ data, board, photos, lead, marks, rates, maker, priceNote }: HeroProps) {
  const { car, trim, index, ready } = usePageCar(data), own = useStore($costs), s = usePageScore(trim, board, ready), trims = car.trims;
  useEffect(() => startTrim(car.id, trims?.length ?? 0, data.start), [car.id, trims?.length, data.start]);
  // the picture keeps its size while the answers next to it open and close
  const hero = useRef<HTMLDivElement>(null), [height, setHeight] = useState<number>();
  const openOnes = () => hero.current?.querySelectorAll('.answer[open]').length ?? 0;
  useEffect(() => { const free = () => setHeight(undefined); addEventListener('resize', free); return () => removeEventListener('resize', free); }, []);
  const long = car.name.length > 21 ? ' longest' : car.name.length > 13 ? ' long' : '';
  return (
    <div className="car-hero" ref={hero}>
      <div className="car-id">
        <a className="link back" href={url('/cars/')}><ArrowLeft className="icon" aria-hidden />All cars</a>
        <div className="car-name"><h1 className={`name${long}`}>{nb(car.name)}</h1><Score v={s.total} /></div>
        <p className="lead">{lead}</p>
      </div>
      <Stage id={car.id} name={car.name} shape={shapeOf(trim)} photos={photos} thirdRow={(car.seatsMax ?? 0) >= 6 || !!trims?.some((t) => (t.seatsMax ?? 0) >= 6)} maker={maker} height={height}>
        <div className="car-acts"><SaveButton id={car.id} name={car.name} look="btn compact" /><CompareButton id={car.id} name={car.name} look="btn compact" /><Share name={car.name} /></div>
      </Stage>
      <div className="car-say">
        {car.status !== 'sale' && <p className="status">{STATUS_LABEL[car.status]}</p>}
        {trims && trims.length > 1
          ? <TrimSwitch id={car.id} trims={trims} index={index} />
          : <p className="one-price">{trim.priceFrom == null ? 'Price not out yet' : aed(trim.priceFrom)}{trim.trimName && <small>{trim.trimName}, the only trim</small>}</p>}
        <VatLine t={trim} />
        <div className="answers" aria-live="polite" onClickCapture={() => { if (!openOnes()) setHeight(hero.current?.querySelector<HTMLElement>('.car-view')?.offsetHeight); }}>
          {answers(car, trim, marks[index] ?? null, rates, ready ? own : {}, priceNote).map((a) => (
            <details key={a.k} className="answer" onToggle={() => { if (!openOnes()) setHeight(undefined); }}><summary><span>{glue(a.say)}</span><Plus className="icon" aria-hidden /></summary><div>{a.more}</div></details>
          ))}
        </div>
      </div>
    </div>
  );
}
