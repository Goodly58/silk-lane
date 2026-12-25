import { useStore } from '@nanostores/react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { ArrowLeftRight, Camera, Check, Link2, Plus, Printer, Search, X } from 'lucide-react';
import { lazy, useEffect, useId, useState, type CSSProperties } from 'react';
import { Outline, type Shape } from '@/components/Pictures';
import { Slot } from '@/components/Inputs';
import Late from '@/components/Late';
import { Score } from '@/components/Score';
import { aed, date, listOf, nb, plural } from '@/lib/format';
import { ANGLES, type Angle } from '@/lib/photos';
import { carUrl, compareUrl, url } from '@/lib/pictures';
import { $compare, $trims, MAX_COMPARE } from '@/stores';
import { loadAngles, type AngleIndex } from './angles';
import { AnglePic } from './AnglePic';
import { FirstPreset, Presets } from './Presets';
import { $angle, $failed, $missing, $picker, $settled, removeCar, setCars, start, useColumns, useSideScroll, type Column } from './state';
import { isImport } from './verdict';
import './compare.css';

const Picker = lazy(() => import('./Picker'));
const EASE = [0.3, 0.75, 0.25, 1] as const;
const GHOSTS: Shape[] = [
  { L: 4700, H: 1700, WB: 2750, body: 'SUV', ground: 190 }, { L: 4850, H: 1460, WB: 2850, body: 'Sedan', ground: 150 },
  { L: 4800, H: 1920, WB: 2800, body: 'Off-roader', ground: 230 }, { L: 5300, H: 1850, WB: 3150, body: 'Pickup', ground: 220 },
];

/** Outlines that stand where the cars will be. Before the page has loaded they are only a drawing. */
function Ghosts({ live }: { live: boolean }) {
  return (
    <ul className="ghosts" aria-label={live ? 'Empty places' : undefined} aria-hidden={live ? undefined : true}>
      {GHOSTS.map((g, i) => (
        <li key={i} style={{ '--len': g.L! / 5450 } as CSSProperties}>
          {live ? <button type="button" onClick={() => $picker.set({})} aria-label={`Add car ${i + 1}`}><Outline s={g} /><i><Plus className="icon" aria-hidden /></i></button> : <span><Outline s={g} /><i><Plus className="icon" /></i></span>}
        </li>
      ))}
    </ul>
  );
}
const Title = ({ children }: { children?: React.ReactNode }) => (
  <div className="cmp-title">
    <h1>Compare cars</h1>
    <p className="lead">Put up to four cars side by side. See which one wins on price, safety, space and what it costs to own.</p>
    {children}
  </div>
);

/** The full address of what is on the screen, trims included. */
const link = (cols: Column[]) => new URL(compareUrl(cols.map((c) => c.id), cols.map((c) => c.m.trimIndex)), location.origin).href;

function CopyLink({ cols }: { cols: Column[] }) {
  const [done, setDone] = useState<'' | 'yes' | 'no'>('');
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(''), 2600); return () => clearTimeout(t); }, [done]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link(cols)); setDone('yes'); } catch { setDone('no'); }
  };
  return (
    <button type="button" className="text-btn" onClick={copy}>
      {done === 'yes' ? <Check className="icon" aria-hidden /> : <Link2 className="icon" aria-hidden />}
      <span aria-live="polite">{done === 'yes' ? 'Link copied' : done === 'no' ? 'Copy it from the address bar' : 'Copy a link'}</span>
    </button>
  );
}

function CarColumn({ c, angle, shots }: { c: Column; angle: Angle; shots: AngleIndex | null }) {
  const trims = c.car.trims ?? [];
  const setTrim = (i: number) => $trims.set({ ...$trims.get(), [c.id]: i });
  return (
    <motion.li layout="position" className="cmp-col paint" style={c.paint} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.4, ease: EASE }}>
      <div className="cmp-pic" data-hero-car={c.id}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={angle + (shots ? '' : '-')} className="cmp-shot" initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.28, ease: EASE }}>
            <AnglePic c={c} angle={angle} shot={shots?.[c.id]?.[angle]} known={!!shots} />
          </motion.div>
        </AnimatePresence>
        <div className="cmp-col-acts no-print">
          <button type="button" className="icon-btn" onClick={() => $picker.set({ replace: c.id })} aria-label={`Change the ${c.car.name} for another car`} title="Change this car"><ArrowLeftRight className="icon" /></button>
          <button type="button" className="icon-btn" onClick={() => removeCar(c.id)} aria-label={`Take the ${c.car.name} out`} title="Take it out"><X className="icon" /></button>
        </div>
      </div>
      <h2><a href={carUrl(c.id, c.car.trims ? c.m.trimIndex : undefined)}>{nb(c.car.name)}</a></h2>
      <div className="cmp-trim">
        {trims.length > 1
          ? <Slot label={`Trim of the ${c.car.name}`} value={c.m.trimIndex} onChange={setTrim} options={trims.map((t) => ({ value: t.trimIndex, label: t.trimName }))} />
          : <p>{c.m.trimName || 'One trim'}</p>}
      </div>
      <div className="cmp-score"><Score v={c.total} /></div>
      <p className="cmp-price">{c.m.priceFrom == null ? 'Price not out yet' : aed(c.m.priceFrom)}{c.m.vatUnknown && c.m.priceFrom != null && <small>VAT not mentioned</small>}{isImport(c) && <small>Import only</small>}</p>
      {shots?.[c.id]?.[angle]?.note && <p className="cmp-photo-note"><Camera className="icon" aria-hidden /><span><span className="sr">About the photo: </span>{shots[c.id]![angle]!.note}</span></p>}
    </motion.li>
  );
}

/** "Same angle": one switch that turns every car the same way. */
function AngleSwitch({ cols, shots }: { cols: Column[]; shots: AngleIndex | null }) {
  const angle = useStore($angle), name = useId();
  const count = (a: Angle) => cols.filter((c) => shots?.[c.id]?.[a]).length;
  const group = (g: 'outside' | 'inside') => ANGLES.filter((a) => a.group === g).map((a) => {
    const none = !!shots && a.k !== 'front34' && !count(a.k);
    return <label key={a.k} title={none ? 'No photo of any of these cars yet' : undefined}><input type="radio" name={name} checked={angle === a.k} disabled={none} onChange={() => $angle.set(a.k)} />{a.label}</label>;
  });
  const have = count(angle), missing = shots ? cols.length - have : 0;
  return (
    <div className="cmp-angles no-print">
      <div role="radiogroup" aria-label="See every car from the same angle">
        <div className="seg"><span>Outside</span>{group('outside')}</div>
        <div className="seg"><span>Inside</span>{group('inside')}</div>
      </div>
      <p className="small" aria-live="polite">Same angle for every car.{angle !== 'front34' && missing > 0 && have > 0 ? ` ${plural(have, 'car')} of ${cols.length} ${have === 1 ? 'has' : 'have'} this photo so far.` : ''} <a href={url('/credits/')}>Who took the photos</a></p>
    </div>
  );
}

/** The top of the page: the cars next to each other, or a good way to start. */
export default function LineUp({ best }: { best: { id: string; name: string }[] }) {
  const cols = useColumns(), settled = useStore($settled), failed = useStore($failed), missing = useStore($missing), picker = useStore($picker);
  const ids = useStore($compare), trims = useStore($trims), angle = useStore($angle), strip = useSideScroll();
  const [shots, setShots] = useState<AngleIndex | null>(null);
  useEffect(() => { void start(); }, []);
  const n = cols?.length ?? 0;
  useEffect(() => { if (n) loadAngles().then(setShots).catch(() => setShots({})); }, [n > 0]);
  // The address always shows what is on the screen, so it can be bookmarked or sent.
  useEffect(() => {
    if (!settled) return;
    history.replaceState(history.state, '', compareUrl(ids, ids.map((id) => trims[id])) + location.hash);
    document.documentElement.dataset.cmp = String(ids.length);
  }, [settled, ids, trims]);
  const names = cols?.map((c) => c.car.name).join('|') ?? '';
  useEffect(() => { document.title = names ? `${listOf(names.split('|'))}${names.includes('|') ? ' compared' : ''} | Silk Lane` : 'Compare cars | Silk Lane'; }, [names]);

  if (!cols) {
    return (
      <div className="cmp-top is-start is-waiting">
        <Title>
          <span className="cmp-find"><Search className="icon" aria-hidden />Type a car name</span>
          {failed && <p className="cmp-note" role="alert">The cars did not load. Check your connection. <button type="button" className="btn compact" onClick={() => void start()}>Try again</button></p>}
          <FirstPreset best={best} />
        </Title>
        <Ghosts live={false} />
      </div>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      {n === 0 ? (
        <div className="cmp-top is-start">
          <Title>
            <button type="button" className="cmp-find" onClick={() => $picker.set({})}><Search className="icon" aria-hidden />Type a car name</button>
            {missing > 0 && <p className="cmp-note">The cars in that link are not on the site any more. Pick others here.</p>}
            <Presets />
          </Title>
          <Ghosts live />
        </div>
      ) : (
        <div className="cmp-top" style={{ '--n': n === 1 ? 2 : n } as CSSProperties} id="line-up">
          <div className="cmp-title">
            <h1>Compare cars</h1>
            {missing > 0 && <p className="cmp-note">{plural(missing, 'car')} in that link {missing === 1 ? 'is' : 'are'} not on the site any more.</p>}
            <p className="print-only">Silk Lane, the Chinese car decider. Printed on {date(new Date().toISOString().slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' })}. {link(cols)}</p>
            <div className="cmp-tools no-print">
              {n < MAX_COMPARE ? <button type="button" className="btn compact cmp-add" onClick={() => $picker.set({})}><Plus className="icon" aria-hidden />Add a car</button> : <p className="small">Four cars is the most. Take one out to add another.</p>}
              <CopyLink cols={cols} />
              {n > 1 && <button type="button" className="text-btn cmp-print" onClick={() => print()}><Printer className="icon" aria-hidden />Print</button>}
              <button type="button" className="text-btn" onClick={() => setCars([])}><X className="icon" aria-hidden />Start again</button>
            </div>
          </div>
          <ul className="cmp-cols cmp-strip" ref={strip} tabIndex={n > 2 ? 0 : undefined} aria-label="Cars in this comparison" data-n={n}>
            <AnimatePresence initial={false} mode="popLayout">
              {cols.map((c) => <CarColumn key={c.id} c={c} angle={angle} shots={shots} />)}
              {n === 1 && (
                <motion.li key="ghost" layout="position" className="cmp-col cmp-more" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <button type="button" onClick={() => $picker.set({})}><span className="cmp-pic"><span className="car outline" style={{ '--len': 0.86 } as CSSProperties}><Outline s={GHOSTS[0]} /></span></span><strong><Plus className="icon" aria-hidden />Add a second car</strong></button>
                </motion.li>
              )}
            </AnimatePresence>
          </ul>
          <AngleSwitch cols={cols} shots={shots} />
        </div>
      )}
      {picker && <Late onClose={() => $picker.set(null)}><Picker /></Late>}
    </MotionConfig>
  );
}
