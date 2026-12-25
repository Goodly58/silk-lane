import { useStore } from '@nanostores/react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReady } from '@/components/Actions';
import { pickPic } from '@/components/Pictures';
import { DEFAULT_ANSWERS, evaluate, weightsFor } from '@/lib/engine';
import { listOf, plural } from '@/lib/format';
import { PAINT } from '@/lib/paint';
import type { Answers, Weights } from '@/lib/types';
import { $answered, $answers, $costs, $customWeights, $data, $evaluation, $weights, costInputs, loadCars } from '@/stores';
import { LineUp } from './LineUp';
import { loosen } from './near';
import { Budget, Driving, First, Fuel, Must, Sand, Shape, Years, type Asked } from './questions';
import { strongest } from './reasons';
import { Deeper, Podium } from './Result';
import { standOf, type Seed } from './seed';
import { fromQuery, toQuery, withoutAnswers } from './share';
import { hashOf, RESULT, stepOf, STEPS, WEIGHTY, YEARS, type StepId } from './steps';

const CONTROLS: Record<StepId, (p: Asked & { own?: boolean }) => ReactNode> = { budget: Budget, shape: Shape, fuel: Fuel, driving: Driving, sand: Sand, years: Years, must: Must, first: First };
/** Everything the visitor chose here, so that a shared link or "Start again" can be undone. */
interface Kept { answers: Answers; costs: Record<string, unknown>; weights: Weights | null; why: 'link' | 'again' }
const ease = [0.3, 0.75, 0.25, 1] as const;

export default function Find({ seed }: { seed: Seed }) {
  const ready = useReady();
  const stored = useStore($answers), answered = useStore($answered), data = useStore($data), own = useStore($customWeights), costs = useStore($costs), w = useStore($weights), ev = useStore($evaluation);
  // The first render has to match the page from the server, so it uses the starting answers.
  const q = useMemo<Answers>(() => (ready ? { ...DEFAULT_ANSWERS, ...stored } : DEFAULT_ANSWERS), [ready, stored]);
  const inputs = useMemo(() => costInputs(seed.costs, ready ? costs : {}), [seed.costs, ready, costs]), km = inputs.km;
  const [step, setStep] = useState(0), [seen, setSeen] = useState<number[]>([0]), [failed, setFailed] = useState(false), [kept, setKept] = useState<Kept | null>(null);
  const head = useRef<HTMLHeadingElement>(null), moved = useRef(false), root = useRef<HTMLDivElement>(null);

  /* ----- moving between questions ----- */
  const show = useCallback((n: number) => {
    moved.current = true;
    setStep(n);
    setSeen((s) => (n === RESULT ? STEPS.map((_, i) => i) : s.includes(n) ? s : [...s, n]));
    if (n === RESULT) $answered.set(true);
  }, []);
  const go = useCallback((n: number) => { history.pushState(null, '', `${location.pathname}${withoutAnswers(location.search)}${hashOf(n)}`); show(n); }, [show]);
  useEffect(() => {
    const load = () => loadCars().then(() => setFailed(false), () => setFailed(true));
    void load();
    const shared = fromQuery(location.search);
    if (shared) {
      const mine = toQuery({ ...DEFAULT_ANSWERS, ...$answers.get() }, $costs.get().km, $customWeights.get());
      if ($answered.get() && mine !== toQuery(shared.answers, shared.km ?? undefined, shared.weights)) setKept({ answers: { ...DEFAULT_ANSWERS, ...$answers.get() }, costs: $costs.get(), weights: $customWeights.get(), why: 'link' });
      $answers.set(shared.answers);
      $customWeights.set(shared.weights);
      $costs.set({ ...$costs.get(), ...(shared.km ? { km: shared.km } : {}), home: shared.answers.home === 'no' ? 0 : 80, years: YEARS[shared.answers.keep] });
      history.replaceState(null, '', `${location.pathname}${withoutAnswers(location.search)}#result`);
      show(RESULT);
    } else {
      if ($answered.get()) setSeen(STEPS.map((_, i) => i));
      const n = stepOf(location.hash);
      if (n) show(n);
    }
    // the plain first question was hidden while we worked out where to start
    delete document.documentElement.dataset.findLater;
    const back = () => show(stepOf(location.hash));
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, [show]);
  /** A new question starts at the top, and the keyboard and the screen reader start at its heading. */
  const arrived = useCallback((el: HTMLHeadingElement | null) => {
    (head as React.RefObject<HTMLHeadingElement | null>).current = el;
    if (!el || !moved.current) return;
    if (scrollY > 60) window.scrollTo({ top: 0, behavior: 'instant' });
    el.focus({ preventScroll: true });
  }, []);

  /* ----- changing answers ----- */
  const change = useCallback((patch: Partial<Answers>) => {
    const next = { ...DEFAULT_ANSWERS, ...$answers.get(), ...patch };
    $answers.set(next);
    $answered.set(true);
    if ($customWeights.get() && Object.keys(patch).some((k) => WEIGHTY.includes(k as keyof Answers))) $customWeights.set(null);
    if (patch.home) $costs.set({ ...$costs.get(), home: patch.home === 'no' ? 0 : 80 });
    if (patch.keep) $costs.set({ ...$costs.get(), years: YEARS[patch.keep] });
  }, []);
  /** On the result, a change can move everything, so go back up to the podium. */
  const changeResult = useCallback((patch: Partial<Answers>) => { change(patch); window.scrollTo({ top: 0 }); requestAnimationFrame(() => head.current?.focus({ preventScroll: true })); }, [change]);
  const setKm = useCallback((n: number) => { $costs.set({ ...$costs.get(), km: n }); $answered.set(true); }, []);
  const again = useCallback(() => {
    setKept({ answers: { ...DEFAULT_ANSWERS, ...$answers.get() }, costs: $costs.get(), weights: $customWeights.get(), why: 'again' });
    $answers.set(DEFAULT_ANSWERS); $customWeights.set(null); $answered.set(false);
    const { km: _km, home: _home, years: _years, ...rest } = $costs.get();
    $costs.set(rest);
    go(0);
    setSeen([0]);
  }, [go]);
  const putBack = () => {
    if (!kept) return;
    $answers.set(kept.answers); $costs.set(kept.costs); $customWeights.set(kept.weights); $answered.set(true); setKept(null);
    if (kept.why === 'again') go(RESULT);
  };

  /* ----- the line-up ----- */
  const slow = useDeferredValue(q);
  const count = useCallback((patch: Partial<Answers>) => (data ? evaluate(data.cars, { ...slow, ...patch }, weightsFor(slow)).fits.length : null), [data, slow]);
  const live = ready && ev && data;
  const rows = useMemo(() => (live ? ev.fits.slice(0, 5).map((r) => standOf(r, data.pics[(r.car.base ?? r.car).id])) : seed.rows), [live, ev, data, seed.rows]);
  const fits = live ? ev.fits.length : seed.count, lead = rows[0];
  const fixes = useMemo(() => (live && ev.fits.length === 0 ? loosen(data.cars, q, w, 1) : []), [live, ev, data, q, w]);

  // The page takes the colour of the car in front.
  const paint = pickPic(lead?.pics)?.paint ?? lead?.pics?.photo?.paint;
  useEffect(() => {
    if (!ready || !lead) return;
    const s = document.documentElement.style, [h, c] = paint ?? PAINT.mist;
    s.setProperty('--h', String(h)); s.setProperty('--c', String(c));
  }, [ready, lead, paint]);

  const s = STEPS[Math.min(step, STEPS.length - 1)], Controls = CONTROLS[s.id], done = seen.length === STEPS.length, result = step === RESULT;
  const news = useSettled(!live ? '' : !fits ? 'No car fits all of that.' : result ? `Your best ${['one', 'two', 'three'][Math.min(3, fits) - 1]}: ${listOf(rows.slice(0, 3).map((r) => r.name))}.` : `${plural(fits, 'car')} ${fits === 1 ? 'fits' : 'fit'}. ${lead.name} is in front.`);
  // While a weight slider moves, the slider and the small cars next to it come first and the big podium follows.
  const calm = useDeferredValue(useMemo(() => ({ ev, q, w, own }), [ev, q, w, own])), query = toQuery(calm.q, ready ? costs.km : undefined, calm.own);

  return (
    <MotionConfig reducedMotion="user">
      <div className="find" ref={root} data-step={result ? 'result' : s.id} data-sand={q.offroad}>
        <div className="find-stage">
          <div className="ground find-ground" aria-hidden><i /><i /></div>
          <div className="wrap">
            <div className="find-head">
              <h1>Find my car</h1>
              <p className="find-at">{result ? 'Your result' : `${step + 1} of ${STEPS.length}`}</p>
              <nav aria-label="Your answers">
                <ol className="find-steps">
                  {STEPS.map((x, i) => { const old = seen.includes(i) && i !== step; return (
                    <li key={x.id}>
                      <button type="button" aria-current={i === step ? 'step' : undefined} data-done={old || undefined} onClick={() => go(i)} title={old ? `${x.label}: ${x.said(q, km)}` : x.ask}>
                        <b>{x.label}</b><small>{old ? x.said(q, km) : '\u00a0'}</small>
                      </button>
                    </li>
                  ); })}
                </ol>
              </nav>
            </div>
            {kept && <p className="find-kept">{kept.why === 'link' ? 'These answers came with the link you opened.' : 'Your answers are cleared.'} <button type="button" className="text-btn" onClick={putBack}><RotateCcw className="icon" aria-hidden />{kept.why === 'link' ? 'Go back to my own' : 'Put them back'}</button></p>}
            {failed && !data && <p className="find-kept" role="alert">We could not load the cars, so the line-up below is not up to date. <button type="button" className="text-btn" onClick={() => loadCars().then(() => setFailed(false), () => setFailed(true))}>Try again</button></p>}

            {result ? (
              live ? <Podium headRef={arrived} data={data} ev={calm.ev ?? ev} q={calm.q} w={calm.w} own={!!calm.own} costs={inputs} query={query} change={changeResult} again={again} go={go} />
                : <p className="lead find-wait" role="status">{failed ? 'The cars did not load.' : 'Lining up the cars.'}</p>
            ) : (
              <form className="find-form" onSubmit={(e) => { e.preventDefault(); go(step + 1); }}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={s.id} className="ask" initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20, transition: { duration: 0.12 } }} transition={{ duration: 0.32, ease }}>
                    <div className="ask-text">
                      <h2 ref={arrived} tabIndex={-1}><span className="sr">Question {step + 1} of {STEPS.length}. </span>{s.ask}</h2>
                      <p className="lead">{s.help}</p>
                    </div>
                    <div className="ask-in"><Controls q={q} km={km} seed={seed} change={change} setKm={setKm} count={count} own={!!own} /></div>
                  </motion.div>
                </AnimatePresence>
                <div className="dock">
                  <div className="ask-acts">
                    {step > 0 && <button type="button" className="btn plain ask-back" aria-label="Back to the question before" onClick={() => go(step - 1)}><ArrowLeft className="icon" aria-hidden /></button>}
                    <button type="submit" className="btn ask-next">{step === STEPS.length - 1 ? 'See my best three' : 'Next'}<ArrowRight className="icon" aria-hidden /></button>
                    {!given(s.id, q, km) && <button type="button" className="text-btn" onClick={() => { change(s.skip); go(step + 1); }}>Skip</button>}
                    {done && step < STEPS.length - 1 && <button type="button" className="text-btn ask-jump" onClick={() => go(RESULT)}>Go to my best three</button>}
                  </div>
                  <LineUp rows={rows} count={fits} all={seed.all} waiting={ready && answered && !data} note={live && ev.fits[0] ? strongest(ev.fits[0], ev.fits, w) : undefined} fixes={fixes} onFix={(f) => change(f.patch)} />
                </div>
              </form>
            )}
          </div>
        </div>
        {result && live && <Deeper headRef={arrived} data={data} ev={ev} q={q} w={w} own={!!own} costs={inputs} query={query} change={changeResult} again={again} go={go} />}
        <p className="sr" role="status">{news}</p>
      </div>
    </MotionConfig>
  );
}
/** Has this question been answered? Then there is nothing to skip: "Next" keeps the answer. */
function given(id: StepId, q: Answers, km: number) {
  const s = STEPS.find((x) => x.id === id)!, keys = [...Object.keys(s.skip), ...(id === 'budget' ? ['budget'] : [])] as (keyof Answers)[];
  return (id === 'driving' && km !== 20000) || keys.some((k) => JSON.stringify(q[k]) !== JSON.stringify(DEFAULT_ANSWERS[k]));
}
/** The text once it has stopped changing, so a screen reader hears one sentence and not every step of the slider. */
function useSettled(text: string, ms = 900) {
  const [out, set] = useState('');
  useEffect(() => { const t = setTimeout(() => set(text), ms); return () => clearTimeout(t); }, [text, ms]);
  return out;
}
