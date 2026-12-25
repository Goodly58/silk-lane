/**
 * Is the dealer's price fair?
 * car: on a car page, follows the trim chosen there. picker: lets people choose the car. teaser: the short version for the home page.
 * seed: the first car as plain JSON (see toQuoteCar), so that the page is complete before anything is downloaded. trim: which of its trims a car page shows first.
 */
import { useStore } from '@nanostores/react';
import { ArrowRight, BookmarkPlus, Check, ExternalLink, RotateCcw, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReady } from '@/components/Actions';
import { Help } from '@/components/Help';
import { Money, Seg, Slot, Tick } from '@/components/Inputs';
import { CarPic, picPaint } from '@/components/Pictures';
import { $pageTrim, pickTrim as showTrim } from '@/features/car/state';
import { VAT } from '@/lib/engine';
import { aed, plural } from '@/lib/format';
import type { Market } from '@/lib/market';
import { url } from '@/lib/pictures';
import { $data, $quotes, $trims, loadCars, loadMarket } from '@/stores';
import { AdsTable } from './AdsTable';
import { CarPicker } from './CarPicker';
import { Parts, Sum, useEstimates } from './InQuote';
import { Message } from './Message';
import { aimFor, aloneOf, assess, basisFor, dealerMessage, DUBIZZLE, EMPTY, FIRST_CAR, isWhole, newestYear, partsSum, readDate, toQuoteCar, usualTrim, withOwn, type Draft, type QuoteCar } from './model';
import { SavedQuotes, VERDICT_ICON } from './SavedQuotes';
import { Scale } from './Scale';
import { $drafts, $kept, $lastCar, draftOf, editDraft, keepQuote, sameQuote } from './store';
import './quote.css';

/** For buttons that disappear when they are pressed: the keyboard moves on to what took their place. */
const toFocus = (at: string) => setTimeout(() => document.querySelector<HTMLElement>(at)?.focus({ preventScroll: true }), 60);

interface Props { car?: string; teaser?: boolean; picker?: boolean; seed?: QuoteCar; trim?: number }

export default function QuoteCheck({ car, teaser = false, picker = teaser, seed, trim: start }: Props) {
  const ready = useReady(), data = useStore($data), drafts = useStore($drafts), quotes = useStore($quotes), kept = useStore($kept), trims = useStore($trims), pageTrim = useStore($pageTrim);
  const [market, setMarket] = useState<Market | null>(null), [failed, setFailed] = useState(false);
  const [id, setId] = useState(car ?? seed?.id ?? FIRST_CAR), [dealer, setDealer] = useState(''), [gone, setGone] = useState(false);
  const link = useRef<{ car: string; says: Partial<Draft> } | null>(null);

  const load = useCallback(() => { setFailed(false); Promise.all([loadCars(), loadMarket()]).then(([, m]) => setMarket(m), () => setFailed(true)); }, []);
  // a car page has all it needs in its seed
  useEffect(() => { if (picker || !seed) load(); }, [load, picker, seed]);
  // an address such as ?car=byd-ti7&trim=2&quote=165000 wins over what we remember
  useEffect(() => {
    if (teaser) return;
    const q = new URLSearchParams(location.search), asked = picker ? q.get('car') || $lastCar.get() : car;
    if (picker && asked) setId(asked);
    const price = Number(q.get('quote')?.replace(/\D/g, '')), trim = Number(q.get('trim')), which = trim >= 1 ? { trim: trim - 1 } : {};
    if (price >= 10000 && price < 1e8) link.current = { car: asked || id, says: { typed: price, plusVat: false, parts: {}, ...which } };
    else if (picker && trim >= 1) link.current = { car: asked || id, says: which };
    // only once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const known = seed?.id === id || !!data?.byId[id], lost = !!data && !known;
  // the price in the address is only written down once we know the car
  useEffect(() => {
    if (!known || link.current?.car !== id) return;
    const { trim, ...says } = link.current.says, n = seed?.id === id ? seed.trims.length : data?.byId[id]?.trims?.length ?? 1;
    editDraft(id, trim != null && Number.isInteger(trim) && trim < n ? { ...says, trim } : says); // a trim the car no longer has is left out, or no other page would show the price
    link.current = null;
  }, [known, id]);
  useEffect(() => {
    if (!lost || !picker) return;
    const u = new URL(location.href);
    if (!teaser && u.searchParams.has('car')) {
      for (const k of ['car', 'trim', 'quote']) u.searchParams.delete(k);
      history.replaceState(history.state, '', u);
      setGone(true);
    }
    link.current = null;
    if ($lastCar.get() === id) $lastCar.set('');
    setId(seed?.id ?? FIRST_CAR);
  }, [lost, picker, teaser, id, seed]);
  const c = useMemo(() => (seed?.id === id ? seed : data?.byId[id] && market ? toQuoteCar(data.byId[id], market, data.pics[id]) : null), [seed, id, data, market]);

  const stored: Draft = ready ? draftOf(id, drafts, quotes) : EMPTY;
  const wanted = picker ? stored.trim ?? (ready ? trims[id] : undefined) : (ready ? pageTrim : null) ?? start;
  const t = c && (c.trims.find((x) => x.i === (wanted ?? (picker ? usualTrim(c) : 0))) ?? c.trims[0]);
  // On a car page the trim is chosen at the top of the page. A price typed for another trim is never judged against this one.
  const other = !picker && c && t && stored.typed != null && stored.trim != null && stored.trim !== t.i ? c.trims.find((x) => x.i === stored.trim) : undefined;
  const draft: Draft = other ? { ...EMPTY, year: stored.year } : stored;
  const k = t?.yard ? withOwn(t.yard, draft.near) : null, aim = k && aimFor(k);
  // the car, or this trim of it, has no UAE price yet
  const priceless = !!t && !k;
  const est = useEstimates(k?.list ?? null, !teaser);
  const alone = aloneOf(draft), whole = isWhole(alone, k), extras = partsSum(draft);
  const v = c && t && k && whole ? assess(alone, k, t, draft.year, c.read) : null;
  const edit = (patch: Partial<Draft>) => {
    editDraft(id, { ...(other ? draft : {}), trim: t?.i ?? null, ...patch });
    // the other pages start from the trim this price is for
    if (patch.typed != null && t && trims[id] !== t.i) $trims.set({ ...trims, [id]: t.i });
  };
  const pick = (next: string, trim?: number) => {
    setId(next); setGone(false);
    $lastCar.set(next);
    if (picker && !teaser) history.replaceState(history.state, '', `${location.pathname}?car=${next}${trim != null ? `&trim=${trim + 1}` : ''}${location.hash}`);
  };
  const pickTrim = (i: number) => { if (picker) { editDraft(id, { trim: i }); pick(id, i); } else { if (stored.typed != null && !other) editDraft(id, { trim: i }); showTrim(id, i); } };
  const drag = (price: number) => edit({ typed: draft.plusVat ? Math.round((price + extras) / VAT / 100) * 100 : price + extras });

  // spoken a moment after the last change, not on every key
  const said = v ? `${v.title}. ${v.text}` : '';
  const [heard, hear] = useState('');
  useEffect(() => { const w = setTimeout(() => hear(said), 900); return () => clearTimeout(w); }, [said]);

  const title = teaser ? 'Did a dealer give you a price?' : picker ? 'Check your quote' : 'Is your quote fair?';
  const lead = teaser ? 'Type it in. We compare it with the list price and, for some brands, with used ones for sale.' : picker ? 'Choose the car and type the price. Use the total for the car with VAT, before a loan.' : 'Type the total you were given, with VAT and before a loan.';
  const paint = picker ? picPaint(c?.pics, 'side') : undefined;
  const newest = c ? newestYear(c.read) : 0, isKept = kept.some((x) => x.car === id && sameQuote(x, { ...draft, trim: t?.i ?? null }));

  return (
    <MotionConfig reducedMotion="user">
    <section className={`section wrap qc${teaser ? ' teaser' : ''}`} id="quote" aria-labelledby="quote-title">
      <div className={picker ? 'paint' : undefined} style={paint}>
        <div className="qc-panel">
          <div className="ground" />
          <div className="qc-top">
            <div className="qc-form">
              <div className="qc-title"><h2 id="quote-title">{title}</h2>{(picker || !priceless) && <p>{lead}</p>}</div>
              {gone && <p className="qc-gone" role="status">The car in that link is not on the site any more, so this shows the {c?.name ?? 'most advertised one'}. Choose another car here.</p>}
              {picker && <CarPicker id={id} name={c?.name ?? 'One moment'} onPick={pick} />}
              {c && c.trims.length > 1 && (
                <div className="field"><span className="label" aria-hidden>Trim</span>
                  <Slot label="Trim" value={t!.i} onChange={pickTrim}>{c.trims.map((x) => <option key={x.i} value={x.i}>{x.name}, {x.yard ? aed(x.yard.list) : 'price not out yet'}</option>)}</Slot>
                </div>
              )}
              {!priceless && <div className="qc-price">
                <Money label="The price you were given" value={draft.typed} onChange={(typed) => edit({ typed })} placeholder="Type it here" />
                {!teaser && <Tick checked={draft.plusVat} onChange={(plusVat) => edit({ plusVat })}>VAT is not in this price, so add 5%</Tick>}
              </div>}
              {other && <p className="qc-other">You typed {aed(stored.typed!)} for the {other.name}. <button type="button" className="text-btn" onClick={() => showTrim(id, other.i)}>Show that trim</button></p>}
              {!teaser && c && !priceless && (
                <div className="field qc-year">
                  <span className="label">Model year<Help about="the model year">The year the maker gives the car. It is on the quote and on the registration card, and it can differ from the year the car was built.</Help></span>
                  <Seg<number> label="Model year of the car you were quoted" value={draft.year} onChange={(year) => edit({ year })} options={[{ value: newest, label: String(newest) }, { value: newest - 1, label: String(newest - 1) }, { value: newest - 2, label: 'Older' }, { value: 0, label: 'Not sure' }]} />
                </div>
              )}
            </div>

            <div className="qc-out">
              {picker && <div className="qc-pic">{c && <CarPic key={c.id} pics={c.pics} name={c.name} shape={c.shape} view="side" large />}</div>}
              <div className="qc-verdict">
                <p className="sr" role="status">{heard}</p>
                {failed && !c ? (
                  <div className="qc-hint"><p>The prices did not load. Check your connection.</p><button type="button" className="btn compact" onClick={load}><RotateCcw className="icon" aria-hidden />Try again</button></div>
                ) : !c || !t ? <p className="qc-hint">One moment, we are getting the prices.</p>
                : !k || !aim ? <div className="qc-hint"><p>{t.name && c.trims.some((x) => x.yard) ? `The ${t.name} has no UAE price yet, so there is nothing to hold your quote against. Choose another trim.` : `The ${c.name} has no UAE price yet, so there is nothing to hold your quote against. Come back when the dealer has published one.`}</p>{!picker && <a className="link" href={url('/price-check/')}>Check another car<ArrowRight className="icon" aria-hidden /></a>}</div>
                : (
                  <>
                    <AnimatePresence mode="popLayout" initial={false}>
                      {v ? (
                        <motion.div key={v.title} className="qc-say" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: [0.3, 0.75, 0.25, 1] }}>
                          <Word cls={v.cls} title={v.title} />
                          <p>{v.text}</p>
                          {(extras > 0 || draft.plusVat) && <p className="small">Judged on {aed(alone)}, the car alone{draft.plusVat ? ' with 5% VAT added' : ''}.</p>}
                        </motion.div>
                      ) : (
                        <motion.p key="ask" className="qc-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                          {alone != null && draft.typed! >= k.list * 0.2 ? 'The extras come to more than the price. Check the amounts.' : `The list price is ${aed(k.list)}${t.vatUnknown ? '' : t.vatAdded ? ' with 5% VAT added' : ' with VAT'}. Type your price to see how it compares.`}
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <div className="qc-aim">
                      <p className="label">{aim.ruleOfThumb ? 'A good discount would be' : 'Price to aim for'}</p>
                      <p className="big">{aed(aim.price)}<span>{k.scarce ? '' : ' or less'}</span></p>
                      <p>{v && alone! <= aim.price && v.cls === 'good' ? (alone! < aim.price ? `Your quote is ${aed(aim.price - alone!)} under it. Now ask what they can add for free, such as tint or a service contract.` : 'Your quote is right on it. Now ask what they can add for free, such as tint or a service contract.') : v && alone! > aim.price && v.title !== 'Hard to judge' ? `${aed(alone! - aim.price)} less than your quote. ${aim.why}` : aim.why}</p>
                      {!teaser && draft.year > 0 && draft.year === newest - 1 && <p>A {newest - 1} car should cost less than a {newest} one, because it already counts as a year older when you sell it. Take this price as the most to pay.</p>}
                    </div>
                    {teaser && <a className="link" href={url(`/price-check/?car=${id}&trim=${t.i + 1}${whole ? `&quote=${draft.typed}` : ''}`)}>{c.ads.length > 0 ? 'See the ads behind this' : 'See the full check'}<ArrowRight className="icon" aria-hidden /></a>}
                  </>
                )}
              </div>
            </div>
          </div>

          {!teaser && c && t && k && (
            <div className="qc-market">
              <div className="qc-market-head">
                <h3>{c.ads.length > 0 ? 'What others are asking' : 'Where your quote sits'}</h3>
                <a className="link" href={c.link ?? DUBIZZLE} target="_blank" rel="noopener">{c.link ? 'See live ads on Dubizzle' : 'Search Dubizzle yourself'}<ExternalLink className="icon" aria-hidden /></a>
              </div>
              <Scale car={c} trim={t} k={k} quote={whole ? alone : null} verdict={v} onQuote={drag} />
              <div className="qc-basis">
                <p>{basisFor(c, t, k)}{c.ads.length > 0 || k.basis ? <> Asking prices on Dubizzle, read on {readDate(c.read)}. The final price can be lower.<Help about="nearly new">Nearly new here means a {newest - 1} model or later, under 20,000 km, and built for the UAE. We take the middle price.</Help></> : null}</p>
                {t.vatUnknown && <p>The source of the list price does not say if VAT is included. If it is not, the car would cost {aed(k.list * VAT)} with VAT.</p>}
                {c.status === 'grey' && <p>Independent traders bring this car in, so there is no official list price. We use the price traders ask for a new one.</p>}
                {k.basis == null && c.ads.length === 0 && (
                  <div className="qc-own">
                    <p>You can do better than that in five minutes. Look for a few nearly new ones: {newest - 1} or later, under 20,000 km, GCC specs. Type their middle price and we use it here.</p>
                    <Money label="Nearly new ones ask about" value={draft.near} onChange={(near) => edit({ near })} placeholder="Type it here" />
                  </div>
                )}
              </div>
              {c.ads.length > 0 && <details className="qc-ads"><summary><ArrowRight className="icon" aria-hidden />Show the {plural(c.ads.length, 'ad')}</summary><AdsTable car={c} trim={t} /></details>}
              {c.cn && (
                <aside className="qc-cn" aria-label="China-spec imports">
                  <TriangleAlert className="icon" aria-hidden />
                  <div><h4>China-spec imports are cheaper for a reason</h4>
                    <p>{plural(c.cn.n, 'unused car')} built for China{c.cn.as ? `, where this model is called the ${c.cn.as},` : ''} {c.cn.n === 1 ? 'asks' : 'ask'} about {aed(c.cn.p)}{c.cn.from ? `, and the cheapest ${aed(c.cn.from)}` : ''}. {c.brand}&rsquo;s UAE dealer does not normally honour their warranty, and insurance can cost more. We leave them off the scale. <a href={url('/guide/imports/')}>What to check before you buy one</a></p>
                  </div>
                </aside>
              )}
            </div>
          )}
        </div>

        {!teaser && c && t && k && (
          <>
            <div className="qc-keep">
              {isKept && ready ? <p role="status"><Check className="icon good" aria-hidden />This quote is kept. <a href={picker ? '#quotes' : url('/price-check/#quotes')}>See all your quotes</a></p> : (
                <form onSubmit={(e) => { e.preventDefault(); if (whole) { keepQuote(id, { ...draft, trim: t.i }, dealer); setDealer(''); toFocus('.qc-keep a'); } }}>
                  <label htmlFor="qc-dealer">Getting more than one quote? Keep this one, and type the next.</label>
                  <input id="qc-dealer" className="qc-line" value={dealer} maxLength={60} autoComplete="off" onChange={(e) => setDealer(e.target.value)} placeholder="Dealer or branch, if you like" />
                  <button type="submit" className="btn compact plain" disabled={!whole}><BookmarkPlus className="icon" aria-hidden />Keep this quote</button>
                  {draft.typed != null && <button type="button" className="text-btn" onClick={() => { edit({ ...EMPTY, trim: t.i }); toFocus('#quote .qc-price input'); }}>Clear it</button>}
                </form>
              )}
            </div>
            <div className="qc-more">
              <Parts draft={draft} est={est} plugs={c.plugs} onEdit={edit} />
              <div><Sum draft={draft} est={est} /><Message text={dealerMessage(c, t, k, draft, v)} /></div>
            </div>
          </>
        )}
      </div>
      {picker && !teaser && ready && data && market && (
        <SavedQuotes data={data} market={market} onOpen={(car, d) => { const { trim, typed, plusVat, year, parts, near } = d; editDraft(car, { trim, typed, plusVat, year, parts, near }); pick(car, trim ?? undefined); document.getElementById('quote')?.scrollIntoView(); }} />
      )}
    </section>
    </MotionConfig>
  );
}

export function Word({ cls, title }: { cls: 'good' | 'warn' | 'bad'; title: string }) {
  const Icon = VERDICT_ICON[cls];
  return <p className={`qc-word ${cls}`}><Icon className="icon" aria-hidden />{title}</p>;
}
