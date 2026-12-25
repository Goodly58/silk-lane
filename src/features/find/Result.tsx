import { ArrowRight, Check, Columns2, Link2, Pencil, RotateCcw } from 'lucide-react';
import { LayoutGroup, motion } from 'motion/react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { SaveButton } from '@/components/Actions';
import { SHOWS } from '@/components/CarCard';
import { CarPic, pickPic, picPaint, shapeOf } from '@/components/Pictures';
import { Score } from '@/components/Score';
import type { CostInputs } from '@/lib/cost';
import { ownership } from '@/lib/cost';
import { CRITERIA, partWord, type Evaluation } from '@/lib/engine';
import { EMPTY, fromAnswers, writeAsk } from '@/features/cars/ask';
import { aed, int, nb, plural } from '@/lib/format';
import { withVat } from '@/lib/ontheroad';
import { carUrl, compareUrl, url } from '@/lib/pictures';
import type { Answers, Car, Scored, Weights } from '@/lib/types';
import { $compare, type Loaded } from '@/stores';
import { loosen, nearMisses, otherBudgets, type Fix, type Miss, type OtherBudget } from './near';
import { gains, listing, watchOut, whyThese } from './reasons';
import { FineTune } from './FineTune';
import { standOf } from './seed';
import { STEPS } from './steps';

const main = (c: Car) => c.base ?? c;
const linkOf = (c: Car) => carUrl(main(c).id, c.base ? c.trimIndex : undefined);
export interface ResultProps {
  data: Loaded;
  ev: Evaluation;
  q: Answers;
  w: Weights;
  own: boolean;
  costs: CostInputs;
  /** the part of the address that holds these answers */
  query: string;
  change: (patch: Partial<Answers>) => void;
  again: () => void;
  /** opens a question again, to change its answer */
  go: (step: number) => void;
  headRef: React.Ref<HTMLHeadingElement>;
}

/** The top of the result: a sentence that names the winner, and the three cars on their stands. */
export const Podium = memo(function Podium({ data, ev, q, w, own, costs, query, change, again, go, headRef }: ResultProps) {
  const three = ev.fits.slice(0, 3), n = ev.fits.length, first = three[0];
  const few = useMemo(() => (n <= 5 ? loosen(data.cars, q, w) : []), [n, data.cars, q, w]);
  const why = useMemo(() => whyThese(ev.fits.slice(0, 3), ev.fits, q, w), [ev, q, w]);
  if (!first) {
    return (
      <div className="podium-none">
        <h2 ref={headRef} tabIndex={-1}>No car fits all of that</h2>
        <p className="lead">We looked at {int(data.cars.length)} cars and none has everything you asked for. Change one answer and you get this back:</p>
        <Fixes list={few} change={change} />
        <button type="button" className="text-btn" onClick={again}><RotateCcw className="icon" aria-hidden />Start again</button>
      </div>
    );
  }
  const win = main(first.car), close = three[1] && first.total - three[1].total < 1;
  return (
    <>
      <div className="podium-head">
        <h2 ref={headRef} tabIndex={-1}>{close ? `The ${nb(win.name)} fits you best, just` : `The ${nb(win.name)} fits you best`}</h2>
        <p className="lead">
          {n === 1 ? 'It is the only car that fits everything you asked for.' : `${int(n)} of ${int(data.cars.length)} cars fit what you asked for. ${n <= 3 ? 'Here they are.' : 'These three come out on top.'}`}
          {Math.round(first.total) < 55 && ' Even the best one scores low, so think it over before you buy.'}
          {close && ` The ${main(three[1].car).name} is less than one point behind, so look at both.`}
        </p>
        {n <= 5 && few.length > 0 && <div className="few"><p><b>{n === 1 ? 'One car is not much of a choice.' : `Only ${plural(n, 'car')} to choose from.`}</b> One changed answer brings more back:</p><Fixes list={few} change={change} /></div>}
      </div>
      <LayoutGroup>
        <ol className={`podium of-${three.length}`}>
          {three.map((r, i) => <Place key={main(r.car).id} r={r} i={i} three={three} why={why[i]} q={q} w={w} data={data} costs={costs} />)}
        </ol>
      </LayoutGroup>
      <Next three={three} n={n} list={writeAsk({ ...EMPTY, ...fromAnswers(q) })} query={query} own={own} again={again} />
      <div className="answers">
        <h3>Change an answer</h3>
        <ul>{STEPS.map((s, i) => <li key={s.id}><button type="button" onClick={() => go(i)}><b>{s.label}</b><span>{s.said(q, costs.km)}</span><Pencil className="icon" aria-hidden /></button></li>)}</ul>
      </div>
    </>
  );
});
function Fixes({ list, change }: { list: ReturnType<typeof loosen>; change: (p: Partial<Answers>) => void }) {
  return <div className="fixes">{list.map((f) => <button key={f.label} type="button" className="btn compact fix" onClick={() => change(f.patch)}>{f.label}<span>{plural(f.count, 'car')}</span></button>)}</div>;
}

function Place({ r, i, three, why, q, w, data, costs }: { r: Scored; i: number; three: Scored[]; why: string; q: Answers; w: Weights; data: Loaded; costs: CostInputs }) {
  const c = r.car, m = main(c), pics = data.pics[m.id], vat = withVat(c), cost = ownership(c, costs);
  const shows = (pickPic(pics) ?? pics?.photo)?.shows;
  const rival = i === 0 ? three[1] : three[0], more = rival ? gains(r, rival) : [];
  return (
    <motion.li layout="position" transition={{ type: 'spring', stiffness: 260, damping: 32 }} className="place paint" style={picPaint(pics)}>
      <div className="place-car"><CarPic pics={pics} name={m.name} shape={shapeOf(m)} eager large={i === 0} decorative /></div>
      <div className="place-card">
        <div className="place-top">
          <div>
            <p className="place-n">{['Best match', 'Second', 'Third'][i]}</p>
            <h3><a href={linkOf(c)} data-morph={m.id}>{nb(m.name)}</a></h3>
          </div>
          <Score v={r.total} big={i === 0} wordless={i > 0} />
        </div>
        <p className="place-price">{c.priceFrom == null ? 'Price not out yet' : aed(c.priceFrom)}{c.trimName && <span>{c.trimName}</span>}</p>
        <p className="small quiet">
          {vat ? <>The source does not say if VAT is included. If it is not, the price is {aed(vat)}. </> : null}
          {!pics?.hero && !pics?.side && !pics?.photo && <>We have no photo yet, so this outline is drawn from its measurements. </>}
          {shows && <>{SHOWS[shows]}. </>}
          {cost && <>About AED {int(Math.round(cost.perMonth / 10) * 10)} a month to own over {costs.years} years, our estimate.</>}
        </p>
        <div className="place-why">
          <p>{why}</p>
          {rival && (more.length ? <p>{i === 0 ? `Next to the ${main(rival.car).name}, you gain ${listing(more)}.` : `Pick it over the ${main(rival.car).name} and you gain ${listing(more)}.`}</p> : <p>{i === 0 ? `The ${main(rival.car).name} is very close, with no big gap on any point.` : `It does nothing clearly better than the ${main(rival.car).name}, but it is close.`}</p>)}
          <p>{watchOut(r, q, w)}</p>
        </div>
        {i === 0 && <Weighed r={r} w={w} />}
        <div className="place-acts"><a className="link" href={linkOf(c)} aria-label={`See the ${m.name}`}>See the car<ArrowRight className="icon" aria-hidden /></a><SaveButton id={m.id} name={m.name} /></div>
      </div>
    </motion.li>
  );
}

/** The six things that count most for this visitor, and how the winner does on each. */
function Weighed({ r, w }: { r: Scored; w: Weights }) {
  const top = CRITERIA.filter((c) => w[c.k] > 0).sort((a, b) => w[b.k] - w[a.k]).slice(0, 6);
  return (
    <div className="weighed">
      <h4>On what counts most for you</h4>
      <dl>{top.map((c) => <div key={c.k}><dt>{c.k === 'brand' ? 'Brand strength' : c.label}</dt><dd>{partWord(r.parts[c.k].s)}<span className="track" aria-hidden><i style={{ '--v': r.parts[c.k].s * 10 } as React.CSSProperties} /></span></dd></div>)}</dl>
    </div>
  );
}

function Next({ three, n, list, query, own, again }: { three: Scored[]; n: number; list: string; query: string; own: boolean; again: () => void }) {
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>(''), box = useRef<HTMLInputElement>(null), ids = three.map((r) => main(r.car).id);
  const link = typeof location === 'undefined' ? '' : `${location.origin}${url('/find/')}${query}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied('yes'); setTimeout(() => setCopied(''), 4000); }
    catch { setCopied('no'); requestAnimationFrame(() => { box.current?.focus(); box.current?.select(); }); }
  };
  return (
    <div className="next">
      {three.length > 1 && <a className="btn" href={compareUrl(ids)} onClick={() => $compare.set(ids)}><Columns2 className="icon" aria-hidden />Compare the {three.length === 3 ? 'three' : 'two'}</a>}
      <a className="btn plain" href={url(`/cars/${list}`)}>{n === 1 ? 'See it in the list' : 'See all that fit'}</a>
      <button type="button" className="btn plain" onClick={copy}>{copied === 'yes' ? <Check className="icon" aria-hidden /> : <Link2 className="icon" aria-hidden />}{copied === 'yes' ? 'Link copied' : 'Copy a link'}</button>
      <button type="button" className="text-btn" onClick={again}><RotateCcw className="icon" aria-hidden />Start again</button>
      <p className="sr" role="status">{copied === 'yes' ? 'Link copied' : ''}</p>
      {copied === 'no' && <label className="next-link"><span>Your browser did not let us copy. Here is the link:</span><input ref={box} readOnly value={link} /></label>}
      {copied === 'yes' && <p className="small quiet next-note">The link holds your answers{own ? ' and your weights' : ''}, nothing else. Whoever opens it sees this same list.</p>}
    </div>
  );
}

const SAME = { less: 'AED 20,000 less changes nothing', more: 'AED 20,000 more changes nothing', limit: '' };
function Other({ o, first: won, q, data, change }: { o: OtherBudget; first: Scored; q: Answers; data: Loaded; change: (p: Partial<Answers>) => void }) {
  const c = o.best?.car, m = c && main(c), same = !!m && m.id === main(won.car).id, pics = m && data.pics[m.id], name = main(won.car).name;
  // a lower price is only worth saying when the budget went down
  const plus = o.best && !same ? gains(o.best, won).filter((x) => o.way !== 'more' || !x.startsWith('a price')).slice(0, 2) : [];
  const label = o.further != null ? SAME[o.way] : o.way === 'limit' ? `With a limit of ${aed(o.budget)}` : `If you spend AED 20,000 ${o.way}`;
  return (
    <article className="other paint" style={picPaint(pics)}>
      <span className="ground" />
      <div className="other-text">
        <p className="label">{label}</p>
        {!m || !c ? <><h3>No car would fit</h3><p>Nothing at that price has everything you asked for.</p></>
          : same ? <><h3>Still the {m.name}</h3><p>{o.way === 'more' ? 'Spending a bit more does not get you a better match for what you asked.' : 'You could set a lower limit and lose nothing.'}</p></>
          : <><h3>{o.further ? `At ${aed(o.budget)}, the ` : 'The '}<a href={linkOf(c)}>{m.name}</a> {o.further ? 'wins' : 'would win'}</h3>
            <p>{c.priceFrom == null ? 'Its price is not out yet.' : `It costs ${aed(c.priceFrom)}${o.way === 'more' && c.priceFrom <= q.budget ? ', which you can already afford. With a higher limit, price simply counts for less' : ''}.`} {plus.length ? `Next to the ${name}, you gain ${listing(plus)}.` : `Point by point it is close to the ${name}.`}</p></>}
        {!(same && o.way === 'more') && <button type="button" className="btn plain compact" onClick={() => change({ budget: o.budget, nolimit: false })}>Set my limit to {aed(o.budget)}</button>}
      </div>
      {m && <CarPic pics={pics} name={m.name} shape={shapeOf(m)} decorative />}
    </article>
  );
}

/** Below the podium: other budgets, near misses and the sliders. */
export function Deeper({ data, ev, q, w, change }: ResultProps) {
  const three = ev.fits.slice(0, 3), first = three[0];
  // These take a few dozen rounds of scoring, so they wait until a slider has come to rest.
  const [more, setMore] = useState<{ other: OtherBudget[]; miss: Miss[]; first?: Scored; q: Answers } | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setMore({ other: ev.fits[0] ? otherBudgets(data.cars, q, w) : [], miss: nearMisses(ev, q, w), first: ev.fits[0], q }), more ? 300 : 0);
    return () => clearTimeout(t);
  }, [data.cars, ev, q, w]);
  return (
    <div className="wrap deeper">
      {first && more?.first && more.other.length > 0 && <Others other={more.other} first={more.first} q={more.q} data={data} change={change} />}
      {!!more?.miss.length && <Misses miss={more.miss} data={data} change={change} />}
      {first && <FineTune three={three.map((r) => standOf(r, data.pics[main(r.car).id]))} />}
    </div>
  );
}
const Others = memo(function Others({ other, first, q, data, change }: { other: OtherBudget[]; first: Scored; q: Answers; data: Loaded; change: (p: Partial<Answers>) => void }) {
  return (
    <section className="section" aria-labelledby="other-title">
      <div className="section-head"><h2 id="other-title">{q.nolimit ? 'What if you had a limit?' : 'What if you spent a bit more, or less?'}</h2></div>
      <div className="others">{other.map((o) => <Other key={o.way + o.budget} o={o} first={first} q={q} data={data} change={change} />)}</div>
    </section>
  );
});
const Misses = memo(function Misses({ miss, data, change }: { miss: Miss[]; data: Loaded; change: (p: Partial<Answers>) => void }) {
  return (
    <section className="section" aria-labelledby="miss-title">
      <div className="section-head"><h2 id="miss-title">Nearly made it</h2><p>Good cars that dropped out for one reason only. If you can live with it, let them back in.</p></div>
      <ul className="misses">
        {miss.map((x) => { const m = main(x.car), pics = data.pics[m.id]; return (
          <li key={m.id}>
            <span className="miss-car paint" style={picPaint(pics)}><span className="ground" /><CarPic pics={pics} name={m.name} shape={shapeOf(m)} sameSize decorative /></span>
            <span className="miss-name"><a href={linkOf(x.car)}>{m.name}</a><small>{x.car.priceFrom == null ? 'Price not out yet' : aed(x.car.priceFrom)}, score {Math.round(x.total)}</small></span>
            <strong>{x.reason}</strong>
            <FixButton fix={x.fix} change={change} />
          </li>
        ); })}
      </ul>
    </section>
  );
});
const FixButton = ({ fix, change }: { fix: Fix; change: (p: Partial<Answers>) => void }) => <button type="button" className="btn plain compact" onClick={() => change(fix.patch)}>{fix.label}</button>;
