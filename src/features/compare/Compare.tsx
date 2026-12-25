import { useStore } from '@nanostores/react';
import { ArrowRight, Plus } from 'lucide-react';
import { lazy, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { CarCard } from '@/components/CarCard';
import { Tick } from '@/components/Inputs';
import Late from '@/components/Late';
import { CarPic, shapeOf } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { DEFAULT_ANSWERS } from '@/lib/engine';
import { aed, cap, listOf, nb } from '@/lib/format';
import type { Market } from '@/lib/market';
import { url } from '@/lib/pictures';
import { rivals } from '@/lib/rivals';
import { $answered, $answers, $costs, $customWeights, $data, $evaluation, $quotes, $quoteTrims, $weights, costInputs, loadMarket } from '@/stores';
import { MatchUps, type MatchUp } from './MatchUps';
import { Presets } from './Presets';
import { $onlyDiff, pickCar, useColumns, useSideScroll, type Column } from './state';
import { CompareTable } from './Table';
import { headline, isImport, reasons, the, verdicts } from './verdict';
import type { Context } from './rows';

const SizeStage = lazy(() => import('@/features/size/SizeStage'));
const Mini = ({ c }: { c: Column }) => <span className="cmp-mini paint" style={c.paint}><span className="ground" /><CarPic pics={c.pics} name={c.car.name} shape={shapeOf(c.m)} sameSize decorative /></span>;

/** The slim bar that stays at the top while you scroll, in line with the columns of the table. */
function Bar({ cols }: { cols: Column[] }) {
  const [on, setOn] = useState(false), strip = useSideScroll(), onlyDiff = useStore($onlyDiff);
  useEffect(() => {
    // between the line-up and the match-ups at the end of the page
    const check = () => {
      const top = document.querySelector('.hero'), end = document.querySelector('.cmp-match');
      if (top && end) setOn(top.getBoundingClientRect().bottom < 80 && end.getBoundingClientRect().top > 160);
    };
    check();
    addEventListener('scroll', check, { passive: true }); addEventListener('resize', check);
    return () => { removeEventListener('scroll', check); removeEventListener('resize', check); };
  }, []);
  return (
    <div className="cmp-bar no-print" data-on={on} role="group" aria-label="The cars you are comparing" inert={!on}>
      <div className="wrap" style={{ '--n': cols.length } as CSSProperties}>
        <div className="cmp-bar-tool"><Tick checked={onlyDiff} onChange={(v) => $onlyDiff.set(v)}>Only differences</Tick></div>
        <div className="cmp-strip cmp-bar-cars" ref={strip} tabIndex={cols.length > 2 ? 0 : undefined} role="group" aria-label="Car names and prices">
          {cols.map((c) => <div key={c.id}><Mini c={c} /><span><strong>{nb(c.name)}</strong><small>{c.m.priceFrom == null ? 'No price yet' : aed(c.m.priceFrom)}</small></span><span className="paint" style={c.paint}><Pot v={c.total} small /></span></div>)}
        </div>
      </div>
    </div>
  );
}

function Summary({ cols, context }: { cols: Column[]; context: Context }) {
  const answered = useStore($answered), own = useStore($customWeights);
  const list = useMemo(() => verdicts(cols, context.costs), [cols, context.costs]);
  const top = headline(cols), why = reasons(cols, list);
  return (
    <section className="cmp-summary" aria-labelledby="cmp-short">
      <div className="cmp-say">
        <h2 id="cmp-short">{top.title}</h2>
        <p className="quiet">{own || answered ? 'Scored on what matters to you.' : 'Scored with our usual mix, because you have not told us what matters to you.'} <a href={own || answered ? url('/scores/') : url('/find/')}>{own || answered ? 'Change what counts' : 'Answer a few questions'}</a></p>
        <ul className="cmp-for" aria-live="polite">
          {why.map(({ c, points }) => (
            <li key={c.id}><Mini c={c} /><p>{points.length ? <>Pick <strong>{the(c)}</strong> for {listOf(points)}.</> : <><strong>{cap(the(c))}</strong> does not lead on any of these. Choose it if you like it best, or if you get a very good price.</>}{isImport(c) && <> It is an import: no dealer here looks after it, and it has no maker&rsquo;s warranty. <a href={url('/guide/imports/')}>Read this first</a></>}</p></li>
          ))}
        </ul>
      </div>
      <ul className="cmp-wins">
        {list.map((v) => (
          <li key={v.k}>
            <h3>{v.title}</h3>
            <p><strong>{v.say}</strong> {v.more}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** With one car picked: the cars people cross-shop with it, one tap away. */
function Suggest({ c }: { c: Column }) {
  const data = useStore($data)!, ev = useStore($evaluation)!, answers = useStore($answers), weights = useStore($weights);
  const near = rivals(c.car, data.cars, ev, { ...DEFAULT_ANSWERS, ...answers }, weights, 3);
  if (!near.length) return null;
  return (
    <section className="section wrap" aria-labelledby="cmp-near">
      <div className="section-head"><h2 id="cmp-near">Closest rivals of {the(c)}</h2><p>Similar in price, size and type. Add one, or all three.</p></div>
      <div className="cards">
        {near.map((r) => { const m = r.car.base ?? r.car; return <CarCard key={m.id} car={m} pics={data.pics[m.id]} total={r.total}><div className="card-acts"><button type="button" className="btn plain compact" onClick={() => { pickCar(m.id); scrollTo({ top: 0 }); }}><Plus className="icon" aria-hidden />Compare with this</button></div></CarCard>; })}
      </div>
    </section>
  );
}

/** Everything under the line-up. "costs" are the site's default prices for petrol and electricity. */
export default function Compare({ matchUps, costs }: { matchUps: MatchUp[]; costs: Record<string, unknown> }) {
  const cols = useColumns(), mine = useStore($costs), quotes = useStore($quotes), quoteTrims = useStore($quoteTrims), answered = useStore($answered), answers = useStore($answers);
  // someone who told the car finder that they cannot charge at home pays the public price
  const noHome = answered && answers.home === 'no';
  const [market, setMarket] = useState<Market | null>(null), n = cols?.length ?? 0;
  useEffect(() => { if (n > 1) loadMarket().then(setMarket).catch(() => { /* the table works without second-hand prices */ }); }, [n > 1]);
  const context = useMemo<Context>(() => ({ costs: costInputs(costs, { ...(noHome ? { home: 0 } : {}), ...mine }), market, quotes, quoteTrims }), [costs, mine, market, quotes, quoteTrims, noHome]);
  const here = cols?.map((c) => c.id).join() ?? '', ids = useMemo(() => here.split(','), [here]);
  const others = matchUps.filter((m) => m.cars.map((c) => c.id).join() !== here);
  return (
    <div className={cols ? undefined : 'cmp-waiting'}>
      {cols && n > 1 && (
        <>
          <div className="wrap cmp-body">
            <Bar cols={cols} />
            <Summary cols={cols} context={context} />
            <CompareTable cols={cols} context={context} />
          </div>
          <p className="wrap print-only">Prices change. Ask the dealer before you decide.</p>
          <div className="no-print"><Late wait={<div className="cmp-size-wait" />}><SizeStage cars={ids} /></Late></div>
          <section className="section wrap no-print" aria-labelledby="cmp-next">
            <div className="section-head"><h2 id="cmp-next">Before you go to the showroom</h2></div>
            <ul className="cmp-next">
              {[[`/price-check/?car=${ids[0]}`, 'Check the price you were given', 'Hold a quote against the list price and second-hand ads.'], [`/costs/?cars=${here}`, 'Work out the monthly cost', 'With your own distance, charging and insurance.'], ['/guide/test-drive/', 'Take a test drive that tells you something', 'What to try in the car, and in which order.']].map(([to, a, b]) => <li key={to}><a href={url(to)}><span><strong>{a}</strong><small>{b}</small></span><ArrowRight className="icon" aria-hidden /></a></li>)}
            </ul>
          </section>
        </>
      )}
      {cols && n === 1 && <Suggest c={cols[0]} />}
      <section className="section wrap no-print cmp-match" aria-labelledby="cmp-pop">
        <div className="section-head"><h2 id="cmp-pop">{n ? 'Start another comparison' : 'Or start from a popular match-up'}</h2>{!n && <p>Tap one. You can swap any car afterwards.</p>}</div>
        {n > 0 && <Presets rivalsOf={cols![0].id} />}
        <MatchUps list={n > 1 ? others.slice(0, 3) : others} />
      </section>
    </div>
  );
}
