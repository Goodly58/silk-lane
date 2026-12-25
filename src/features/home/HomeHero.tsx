/** The first thing on the site: a sentence with three choices, and the car that fits it best standing next to it. */
import { useStore } from '@nanostores/react';
import { ArrowRight, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Slot } from '@/components/Inputs';
import { SHOWS } from '@/components/CarCard';
import { CarPic, pickPic, picPaint } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { DEFAULT_ANSWERS, leadTrims, misfits, score, weightsFor } from '@/lib/engine';
import { aed, cap, plural } from '@/lib/format';
import { carUrl, cutSrc, photoSrc, url } from '@/lib/pictures';
import { $answered, $answers, $customWeights, $data, loadCars } from '@/stores';
import { answersOf, BUDGETS, budgetOptions, carsUrl, choiceOf, fitting, hasOtherAnswers, POWERS, seatOptions, START, type Choice } from './sentence';
import { money, shownOf, type Shown } from './shown';

const TOP = 5;
interface Result { count: number; top: Shown[]; /** nothing fits the budget: the first car is the cheapest one that fits the rest */ over?: number }

/** Loads the picture before the car drives in, but never waits long for it. */
function ready(car: Shown) {
  const p = pickPic(car.pics), src = p ? cutSrc(p.file, 'l') : car.pics.photo ? photoSrc(car.pics.photo.file, 'l') : null;
  if (!src) return Promise.resolve();
  const img = new Image();
  img.src = src;
  return Promise.race([img.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 1500))]);
}

export default function HomeHero({ count, top }: Result) {
  const data = useStore($data), custom = useStore($customWeights), stored = useStore($answers);
  const [choice, setChoice] = useState<Choice>(START);
  const [others, setOthers] = useState(false);
  const [failed, setFailed] = useState(false);
  /** 0 is the best match, 1 the next best, and so on */
  const [at, setAt] = useState(0);
  const [touched, setTouched] = useState(false);

  // Somebody who has answered before gets their own sentence back.
  useEffect(() => {
    if ($answered.get()) {
      const a = { ...DEFAULT_ANSWERS, ...$answers.get() };
      setChoice(choiceOf(a));
      setOthers(hasOtherAnswers(a));
    }
    loadCars().catch(() => setFailed(true));
  }, []);

  const result = useMemo<Result | null>(() => {
    if (!data) return JSON.stringify(choice) === JSON.stringify(START) && !others ? { count, top } : null;
    const q = answersOf(choice, others ? { ...DEFAULT_ANSWERS, ...stored } : DEFAULT_ANSWERS), w = custom ?? weightsFor(q);
    const fits = fitting(data.cars, q, w);
    if (fits.length) return { count: fits.length, top: fits.slice(0, TOP).map((r) => shownOf(r, data.pics)) };
    const free = { ...q, nolimit: true };
    const cheap = data.cars.flatMap(leadTrims).filter((c) => c.priceFrom != null && !misfits(c, free).length).sort((a, b) => a.priceFrom! - b.priceFrom!)[0];
    return { count: 0, top: cheap ? [shownOf(score(cheap, q, w, { pmin: 1, pmax: 1 }), data.pics)] : [], over: cheap?.priceFrom ?? undefined };
  }, [data, choice, others, stored, custom, count, top]);

  // The car on the floor changes only when the next one is ready to drive in.
  const [car, setCar] = useState<Shown>(top[0]);
  const [moves, setMoves] = useState(0);
  const next = result?.top[Math.min(at, result.top.length - 1)];
  useEffect(() => {
    if (!next) return;
    if (next.id === car.id) { setCar(next); return; }
    let live = true;
    void ready(next).then(() => {
      if (!live) return;
      setCar(next);
      setMoves((m) => m + 1);
      const paint = picPaint(next.pics) as Record<string, number> | undefined;
      if (paint) for (const k of ['--h', '--c']) document.documentElement.style.setProperty(k, String(paint[k]));
    });
    return () => { live = false; };
  }, [next, car.id]);

  const keep = (c: Choice, more = others) => {
    $answers.set(answersOf(c, more ? { ...DEFAULT_ANSWERS, ...$answers.get() } : DEFAULT_ANSWERS));
    $answered.set(true);
  };
  const pick = (part: Partial<Choice>) => { const c = { ...choice, ...part }; setChoice(c); setAt(0); setTouched(true); keep(c); };
  const forget = () => { setOthers(false); setAt(0); setTouched(true); keep(choice, false); };

  const n = result?.count, over = result?.over, raise = over ? BUDGETS.find((b) => b >= over) ?? 0 : undefined;
  const label = !result ? '' : over ? 'The cheapest' : at > 0 && n ? `Number ${at + 1}` : 'Best match';
  const many = n ? Math.min(n, TOP) : 0, shows = (pickPic(car.pics) ?? car.pics?.photo)?.shows;
  return (
    <div className="home-hero">
      <div className="home-text">
        <h1>Which Chinese car should you buy?</h1>
        <p className="lead">Tell us three things. We put every Chinese car in the UAE in order for you, with real prices and a score out of 100.</p>
        <div className="sentence" role="group" aria-label="What you need">
          <span>I can spend</span> <Slot label="Budget" value={choice.budget} options={budgetOptions(choice.budget)} onChange={(budget) => pick({ budget })} />{' '}
          <span>and need</span> <Slot label="Seats" value={choice.seats} options={seatOptions(choice.seats)} onChange={(seats) => pick({ seats })} /> <span>seats.</span>{' '}
          <span>It runs on</span> <Slot label="Fuel" value={choice.power} options={POWERS} onChange={(power) => pick({ power })} />
        </div>
        {others && <p className="home-more small">Your other answers from Find my car still count. <button type="button" onClick={forget}>Forget them</button></p>}
        <div className="home-go">
          {n === 0 && raise !== undefined
            ? <button type="button" className="btn" onClick={() => pick({ budget: raise })}>{raise ? `Try ${aed(raise)}` : 'Try any amount'} <ArrowRight className="icon" aria-hidden /></button>
            : <a className="btn" href={n === 0 ? url('/cars/') : carsUrl(answersOf(choice, others ? { ...DEFAULT_ANSWERS, ...stored } : DEFAULT_ANSWERS))} onClick={() => n !== 0 && keep(choice)}>{n == null ? 'See the cars that fit' : n === 0 ? 'See all cars' : n === 1 ? 'See the car that fits' : `See the ${n} cars that fit`} <ArrowRight className="icon" aria-hidden /></a>}
          <button type="button" className="home-search" onClick={() => dispatchEvent(new Event('silk:search'))}><Search className="icon" aria-hidden />Or search by name</button>
        </div>
        {failed && !data && <p className="home-more small">The cars did not load, so we cannot count them here. Check your connection and open the page again.</p>}
        {n === 0
          ? <p className="home-find home-none">{over ? `Nothing fits. The cheapest with these choices is ${money(over)}.` : 'Nothing fits all of that. Change one of your choices.'}</p>
          : <a className="link home-find" href={url('/find/')} onClick={() => keep(choice)}>Not sure? Answer a few questions <ArrowRight className="icon" aria-hidden /></a>}
      </div>
      <div className="home-car">
        <div className="home-stand" key={moves} data-hero-car={car.id} data-moved={moves > 0 || undefined}>
          <CarPic pics={car.pics} name={car.name} shape={car.shape} large eager />
        </div>
        <div className="home-foot">
          {many > 1 && <button type="button" className="text-btn" onClick={() => { setTouched(true); setAt((at + 1) % many); }}>{at === 0 ? 'Show the next best' : at + 1 < many ? `Show number ${at + 2}` : 'Back to the best'}</button>}
          <a className="home-pick" href={carUrl(car.id)} onClick={() => keep(choice)}>
            <Pot v={car.total} />
            <span><strong>{car.name}</strong>{label ? `${label}, ${car.priceText}` : cap(car.priceText)}{shows && <small>{SHOWS[shows]}</small>}</span>
            <ArrowRight className="icon" aria-hidden />
          </a>
        </div>
        <p className="sr" aria-live="polite">{!touched ? '' : `${n == null ? '' : `${plural(n, 'car')} ${n === 1 ? 'fits' : 'fit'}. `}${label}: ${car.name}, ${Math.round(car.total)} out of 100.`}</p>
      </div>
    </div>
  );
}
