/** "What you pay on day one": the price, and everything that is added before the car is on the road. */
import { useStore } from '@nanostores/react';
import { Check, Copy, ExternalLink, MessageCircle, Plus, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReady } from '@/components/Actions';
import { Range, Seg, Slot, Tick } from '@/components/Inputs';
import { date, int } from '@/lib/format';
import type { Market } from '@/lib/market';
import { EMIRATES, feesDate, LOAN, loan, renewal, roadLines, roadText, sourceOf, type RoadInputs, type Source } from '@/lib/ontheroad';
import { carUrl, url } from '@/lib/pictures';
import { $quotes, $quoteTrims, loadMarket } from '@/stores';
import { aed, ten, type CostCar } from './model';
import { Fold, insuranceNote, SmallMoney, useSettled } from './parts';
import { pricesChecked, setCost, setRoad, useCostInputs, useRoad } from './state';
import './costs.css';

const IDEAS = ['Window tint', 'Paint film', 'Floor mats', 'Dash camera'];
const percent = (x: number) => `${x.toFixed(2).replace(/\.?0+$/, '')}%`;
const From = ({ s }: { s?: Source }) => (s ? <> <a className="road-from" href={s.url} target="_blank" rel="noopener">{s.name}<ExternalLink size={13} aria-hidden /><span className="sr"> (opens in a new tab)</span></a></> : null);

function Row({ label, value, note, source, tick, off, children }: { label: string; value: ReactNode; note?: ReactNode; source?: Source; tick?: { on: boolean; set: (v: boolean) => void }; off?: boolean; children?: ReactNode }) {
  return (
    <li className={`road-row${off ? ' off' : ''}`}>
      <div className="road-what">
        {tick ? <Tick checked={tick.on} onChange={tick.set}><strong>{label}</strong></Tick> : <strong>{label}</strong>}
        {(note || source) && <p className="small quiet">{note}<From s={source} /></p>}
        {children}
      </div>
      <b className="road-aed">{value}</b>
    </li>
  );
}

/** Middle asking price on Dubizzle, for people who look at used ones. */
function usedPrice(market: Market | null, id: string) {
  const ads = market?.models[id]?.ads.map((x) => x.p).filter(Boolean).sort((x, y) => x - y) ?? [];
  return ads.length ? { price: ads[Math.floor(ads.length / 2)], n: ads.length, read: market!.read } : null;
}

export default function OnTheRoad({ car, level = 2, pick, guess }: { car: CostCar; level?: 2 | 3; /** a price the visitor is trying out, for cars without one */ guess?: number | null; /** choice of car, when the page has more than one */ pick?: ReactNode }) {
  const H = `h${level}` as 'h2', ready = useReady();
  const a = useCostInputs(), r = useRoad(), quotes = useStore($quotes), quoteTrims = useStore($quoteTrims);
  const [used, setUsed] = useState(car.status === 'disc');
  const [typed, setTyped] = useState<number | null>(null), [vat, setVat] = useState<RoadInputs['vat'] | null>(null);
  const [market, setMarket] = useState<Market | null>(null), [more, setMore] = useState(false), [copied, setCopied] = useState(false);
  const added = useRef<HTMLInputElement>(null), justAdded = useRef(false);
  useEffect(() => { if (used && !market) loadMarket().then(setMarket).catch(() => { /* the price can still be typed */ }); }, [used, market]);
  useEffect(() => { if (justAdded.current) { justAdded.current = false; added.current?.focus(); } }, [r.extras.length]);
  const set = useRef<HTMLDivElement>(null);
  // The controls stay in view next to the long list. When they are taller than the window, their lower end sticks instead of their top.
  useEffect(() => {
    const el = set.current!, watch = new ResizeObserver(() => el.style.setProperty('--tall', `${el.offsetHeight}px`));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const second = useMemo(() => usedPrice(market, car.id), [market, car.id]);

  // 1. The price, and whether VAT is in it. Dealers quote it both ways.
  const listed = used ? second?.price ?? null : car.listed && car.priceFrom ? car.listed : guess ?? null;
  const price = typed ?? listed, known: RoadInputs['vat'] = car.vatAdded ? 'out' : car.vatUnknown ? 'unknown' : 'in';
  const vatNow: RoadInputs['vat'] = used ? 'in' : vat ?? (typed || !car.priceFrom ? 'unknown' : known);
  const inputs: RoadInputs = { used, emirate: r.emirate, price: price ?? 0, vat: vatNow, plates: r.plates, insPct: a.insPct, homeCharging: a.home > 0, on: r.on, contract: r.contract, extras: r.extras };
  const bill = roadLines(car, inputs);
  const lines = price ? bill.lines : bill.lines.filter((l) => l.k !== 'insurance');
  const extra = bill.total - bill.price, feesOnly = lines.reduce((s, l) => s + (l.on ? l.aed ?? 0 : 0), 0);

  // 2. The loan, if there is one
  const kind = r.kind, bounds = kind === 'flat' ? (used ? LOAN.market.used : LOAN.market.new) : [LOAN.bank.reducing[0], used ? 12 : 8];
  const rate = Math.min(bounds[1], Math.max(bounds[0], kind === 'flat' ? r.flat : r.reducing));
  const lent = r.loan && price ? bill.price * (1 - r.down / 100) : 0, fee = (lent * LOAN.feePct) / 100, l = loan(lent, r.months, rate, kind);
  const cash = bill.total - lent + fee, next = renewal(r.emirate);

  const quote = ready && (quoteTrims[car.id] == null || quoteTrims[car.id] === car.trimIndex) ? quotes[car.id] : undefined, name = car.trimName ? `${car.name} ${car.trimName}` : car.name;
  const text = roadText(name, bill, inputs);
  const said = useSettled(price ? (r.loan ? `${aed(cash)} on day one, then ${aed(l.monthly)} a month.` : `${aed(bill.total)} on day one.`) : '');
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* no clipboard: the WhatsApp link still works */ } };
  const setExtra = (n: number, v: { name?: string; aed?: number | null }) => setRoad({ extras: r.extras.map((x, i) => (i === n ? { ...x, ...v } : x)) });
  const addExtra = (label: string) => { justAdded.current = true; setRoad({ extras: [...r.extras, { name: label, aed: null }] }); };

  const priceNote = typed || (!used && !car.priceFrom) ? 'The price you typed.'
    : used ? (second ? <>The middle asking price of {second.n === 1 ? 'one ad' : `${second.n} ads`} on Dubizzle, read on {date(second.read)}. Any year and distance.</> : null)
      : <>The list price of this trim, last checked on {date(pricesChecked)}. {level === 2 ? <a href={carUrl(car.id, car.trimIndex)}>See its page</a> : null}</>;

  return (
    <div className="road" id="day-one">
      <div className="road-head">
        <H>What you pay on day one</H>
        <p className="quiet">The price is not the whole bill. Take away the lines you do not need. Fees were checked on {feesDate}.</p>
      </div>
      {pick}
      <div className="road-grid">
        <div className="road-set" ref={set}>
          <Seg label="New or used" value={used ? 'used' : 'new'} options={[{ value: 'new', label: 'New' }, { value: 'used', label: 'Used' }]} onChange={(v) => { setUsed(v === 'used'); setTyped(null); setVat(null); }} />
          <div className="field"><span className="label" id="road-em">Where will you register it?</span><Slot label="Where will you register it?" value={r.emirate} options={EMIRATES.map((e) => ({ value: e, label: e }))} onChange={(emirate) => setRoad({ emirate })} /></div>
          <div className="road-price">
            <SmallMoney label={used ? 'The price you agreed' : 'The price you were quoted'} value={typed} onChange={setTyped} placeholder={listed ? int(listed) : 'Type a price'} note={typed ? undefined : listed ? (used ? 'Empty means the usual asking price.' : car.priceFrom ? 'Empty means the list price.' : 'Empty means the price you are trying above.') : used ? 'We have no ads for this car, so type a price.' : 'There is no list price yet, so type one.'} />
            {!used && quote && quote !== typed && <button type="button" className="text-btn" onClick={() => setTyped(quote)}>Use your quote of {aed(quote)}</button>}
          </div>
          <Range label="Insurance rate" value={a.insPct} min={1} max={7} step={0.05} onChange={(insPct) => setCost({ insPct })} show={`${a.insPct}%`} note={insuranceNote(a.insPct)} />
          <Fold title="Service contract and extras" open={more || r.extras.length > 0 || !!r.contract} onToggle={setMore}>
            <SmallMoney label="Service contract" value={r.contract} onChange={(contract) => setRoad({ contract })} placeholder="0" note={<a href={url('/guide/service-contract/')}>When a service contract pays off</a>} />
            <ul className="road-extras">
              <MotionConfig reducedMotion="user"><AnimatePresence initial={false}>
                {r.extras.map((x, n) => (
                  <motion.li key={n} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
                    <input className="road-name" value={x.name} aria-label={`Name of extra ${n + 1}`} placeholder="Name" maxLength={40} onChange={(e) => setExtra(n, { name: e.target.value })} />
                    <SmallMoney hideLabel label={`Price of ${x.name || `extra ${n + 1}`}`} value={x.aed} placeholder="0" onChange={(v) => setExtra(n, { aed: v })} inputRef={n === r.extras.length - 1 ? added : undefined} />
                    <button type="button" className="icon-btn" aria-label={`Remove ${x.name || `extra ${n + 1}`}`} onClick={() => setRoad({ extras: r.extras.filter((_, i) => i !== n) })}><X className="icon" aria-hidden /></button>
                  </motion.li>
                ))}
              </AnimatePresence></MotionConfig>
            </ul>
            <div className="road-ideas">{IDEAS.filter((i) => !r.extras.some((x) => x.name === i)).concat('Something else').map((i) => <button key={i} type="button" onClick={() => addExtra(i === 'Something else' ? '' : i)}><Plus size={16} aria-hidden />{i}</button>)}</div>
          </Fold>
          <Fold title={r.loan ? 'With a bank loan' : 'Paying with a bank loan?'} open={r.loan} onToggle={(v) => { if (v !== r.loan) setRoad({ loan: v }); }}>
            <Range label="You pay first" value={r.down} min={LOAN.downMin} max={80} step={5} onChange={(down) => setRoad({ down })} show={`${r.down}%${price ? `, ${aed((bill.price * r.down) / 100)}` : ''}`} note={<>Banks may lend {100 - LOAN.downMin}% of the car&rsquo;s value at most.<From s={sourceOf('loan_down_min')} /></>} />
            <Range label="Paid back over" value={r.months} min={12} max={LOAN.monthsMax} step={6} onChange={(months) => setRoad({ months })} show={`${r.months} months`} note={`${LOAN.monthsMax} months is the longest the law allows.`} />
            <div className="cost-home"><p className="label">How does the bank quote its rate?</p><Seg label="How does the bank quote its rate?" value={kind} options={[{ value: 'flat', label: 'Flat rate' }, { value: 'reducing', label: 'Reducing rate' }]} onChange={(k) => setRoad({ kind: k })} /></div>
            <Range label="Rate a year" value={rate} min={bounds[0]} max={bounds[1]} step={0.01} onChange={(v) => setRoad(kind === 'flat' ? { flat: v } : { reducing: v })} show={percent(rate)}
              note={<>{kind === 'flat' ? `FAB lists ${LOAN.bank.flat[0]}% to ${LOAN.bank.flat[1]}% for new cars. Used cars cost more, about 3% to 7%.` : `FAB lists ${LOAN.bank.reducing[0]}% to ${LOAN.bank.reducing[1]}%.`}<From s={sourceOf('loan_flat_low')} /></>} />
          </Fold>
        </div>

        <div className="road-bill">
          <div className="road-top">
            {price ? (
              <>
                <p>{r.loan ? 'You pay on day one, about' : 'Ready to drive for about'}</p>
                <p className="cost-sum">{aed(ten(r.loan ? cash : bill.total))}</p>
                <p className="quiet">{r.loan ? <>Then {aed(l.monthly)} a month for {r.months} months.</> : <>{aed(extra)} on top of the price{bill.price ? `, or ${((extra / bill.price) * 100).toFixed(1).replace(/\.0$/, '')}% more` : ''}.</>}{bill.vatMaybe > 0 && <> Add {aed(bill.vatMaybe)} if VAT is not in the price.</>}</p>
              </>
            ) : <><p>Fees alone</p><p className="cost-sum">{aed(feesOnly)}</p><p className="quiet">Type a price to see the total, with insurance.</p></>}
          </div>
          <ul className="road-lines">
            {price ? <Row label={used ? 'The car, used' : 'The car'} value={aed(price)} note={priceNote} /> : null}
            {price && !used ? (
              <Row label="VAT, 5%" source={sourceOf('vat')} value={vatNow === 'in' ? 'Included' : vatNow === 'out' ? aed(bill.vat) : 'Ask'}
                note={vatNow === 'in' ? `${aed(price - price / 1.05)} of the price is VAT.` : vatNow === 'out' ? 'The dealer\u2019s price leaves it out.' : typed || !car.priceFrom ? 'Ask if the price you get includes it.' : `The source does not say if VAT is included. If not, add ${aed(price * 0.05)}.`}>
                {(typed || !car.priceFrom || known === 'unknown') && <div className="road-vat"><span id="road-vat">Is it in the price?</span><Seg label="Is VAT in the price?" value={vatNow} options={[{ value: 'in', label: 'Yes' }, { value: 'out', label: 'No' }, { value: 'unknown', label: 'Not sure' }]} onChange={setVat} /></div>}
              </Row>
            ) : null}
            {lines.map((x) => (
              <Row key={x.k} label={x.label} off={!x.on} note={x.note} source={x.source} value={x.aed == null ? 'Ask' : aed(x.aed)} tick={x.optional ? { on: x.on, set: (v) => setRoad({ on: { ...r.on, [x.k]: v } }) } : undefined}>
                {x.k === 'plates' && x.on && r.emirate === 'Dubai' && <div className="road-vat"><Seg label="Kind of plate" value={r.plates} options={[{ value: 'long', label: 'Long' }, { value: 'short', label: 'Short' }, { value: 'luxury', label: 'Luxury' }]} onChange={(plates) => setRoad({ plates })} /></div>}
              </Row>
            ))}
            {price && r.loan ? (
              <>
                <Row label="Paid by the bank" value={<>&minus;{aed(lent)}</>} note={`${100 - r.down}% of the price.`} />
                <Row label="Bank fee" value={aed(fee)} note={`${LOAN.feePct}% of the loan at FAB. Other banks differ.`} source={sourceOf('loan_fee')} />
              </>
            ) : null}
          </ul>
          <div className="road-total"><strong>{r.loan && price ? 'On day one' : price ? 'Total' : 'Fees'}</strong><b>{aed(price ? (r.loan ? cash : bill.total) : feesOnly)}</b></div>
          {price && r.loan ? <div className="road-loan"><p><strong>{aed(l.monthly)} a month, {r.months} times</strong></p><p className="small">Interest adds {aed(l.interest)} in all. {kind === 'flat' ? `A flat rate of ${percent(rate)} costs the same as ${percent(Math.round(l.reducing * 10) / 10)} on a reducing rate, so compare banks on the reducing one.` : `That is like a flat rate of ${percent(Math.round(l.flat * 10) / 10)}.`} This is our estimate, not an offer.</p></div> : null}
          <p className="small quiet road-after">From the second year, renewing costs {aed(next.aed)} a year in {r.emirate}.<From s={next.source} />{next.test ? ` ${used ? 'The' : 'After three years the'} yearly test adds ${aed(next.test)}.` : ''}</p>
          {car.status === 'grey' && <p className="small road-after"><strong>This car is only sold here as an import.</strong> Ask for a price with registration done, because extra tests can apply. <a href={url('/guide/imports/')}>Read about imports</a></p>}
          {price ? (
            <div className="road-send no-print">
              <button type="button" className="btn plain compact" onClick={copy}>{copied ? <Check className="icon" aria-hidden /> : <Copy className="icon" aria-hidden />}{copied ? 'Copied' : 'Copy the list'}</button>
              <a className="btn plain compact" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener"><MessageCircle className="icon" aria-hidden />Send on WhatsApp</a>
              <p className="small quiet">Ask the dealer to confirm each line in writing.</p>
            </div>
          ) : null}
        </div>
      </div>
      <p className="sr" aria-live="polite">{copied ? 'Copied' : said}</p>
    </div>
  );
}
