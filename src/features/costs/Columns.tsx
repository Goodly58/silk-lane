/** Up to four cars, each standing on its own column of costs. The taller the column, the more it costs. */
import { ChevronDown, Plus, X } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Tooltip } from 'radix-ui';
import { CarPic, picPaint } from '@/components/Pictures';
import type { CostInputs, Ownership } from '@/lib/cost';
import { int, nb } from '@/lib/format';
import { carUrl, type CarPics } from '@/lib/pictures';
import { aed, PARTS, partLabel, type CostCar, type PartKey } from './model';

export interface Pick { car: CostCar; pics?: CarPics; o: Ownership | null }
export type Unit = 'month' | 'year' | 'all';
export const share = (u: Unit, a: CostInputs) => (u === 'all' ? 1 : u === 'year' ? 1 / a.years : 1 / a.years / 12);
/** Rounded, because every figure here is an estimate. */
export const about = (x: number, u: Unit) => { const step = u === 'all' ? 100 : 10; return Math.round(x / step) * step; };

export function Legend({ cars }: { cars: CostCar[] }) {
  return <ul className="stack-key">{PARTS.map((k) => <li key={k}><i className={`shade ${k}`} aria-hidden />{partLabel(k, cars)}</li>)}</ul>;
}

export function Columns({ picks, unit, a, best, onRemove, onTrim, onAdd }: { picks: Pick[]; unit: Unit; a: CostInputs; best?: string; onRemove: (id: string) => void; onTrim: (id: string, trim: number) => void; onAdd?: () => void }) {
  const most = Math.max(1, ...picks.map((p) => p.o?.total ?? 0)), by = share(unit, a), slots = picks.length + (onAdd ? 1 : 0);
  return (
    <Tooltip.Provider delayDuration={120}><MotionConfig reducedMotion="user">
      <ul className={`stacks${picks.some((p) => p.o) ? '' : ' bare'}`} style={{ '--n': slots } as React.CSSProperties}>
        <AnimatePresence initial={false} mode="popLayout">
          {picks.map(({ car, pics, o }) => {
            const amount = (k: PartKey) => aed(about((o?.[k] ?? 0) * by, unit));
            const spoken = o ? PARTS.map((k) => `${partLabel(k, [car])} ${amount(k)}`).join(', ') : '';
            return (
              <motion.li key={car.id} layout="position" className="stack paint" style={picPaint(pics)} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.35, ease: [0.3, 0.75, 0.25, 1] }}>
                <div className="stack-plot">
                  <p className="stack-sum">{o ? aed(about(o.total * by, unit)) : 'No price yet'}</p>
                  <div className="stack-car"><CarPic pics={pics} name={car.name} shape={car.shape} sameSize decorative /></div>
                  {o && (
                    <Tooltip.Root>
                      <Tooltip.Trigger asChild>
                        <div className="tower" role="img" tabIndex={0} aria-label={`${car.name}: ${spoken}`} style={{ '--t': o.total / most } as React.CSSProperties}>
                          {PARTS.map((k) => <span key={k} className={`shade ${k}`} style={{ flexGrow: Math.max(o[k], most * 0.002) }}><span className="stack-in"><em>{partLabel(k, [car])}</em><b>{int(about(o[k] * by, unit))}</b></span></span>)}
                        </div>
                      </Tooltip.Trigger>
                      <Tooltip.Portal>
                        <Tooltip.Content className="tip stack-tip" sideOffset={8} collisionPadding={12} side="top">
                          <strong>{nb(car.name)}</strong>
                          <dl>{PARTS.map((k) => <div key={k}><dt>{partLabel(k, [car])}</dt><dd><b>{amount(k)}</b> {Math.round((o[k] / o.total) * 100)}%</dd></div>)}</dl>
                          <Tooltip.Arrow fill="var(--accent)" />
                        </Tooltip.Content>
                      </Tooltip.Portal>
                    </Tooltip.Root>
                  )}
                </div>
                <div className="stack-foot">
                  <h3><a href={carUrl(car.id, car.trimIndex)}>{nb(car.name)}</a></h3>
                  {car.trims.length > 1 ? (
                    <span className="stack-trim"><span aria-hidden>{car.trimName}</span><select aria-label={`Trim of ${car.name}`} value={car.trimIndex} onChange={(e) => onTrim(car.id, Number(e.target.value))}>{car.trims.map((t, n) => <option key={t.name + n} value={n}>{t.name}{t.price ? `, ${aed(t.price)}` : ', no price yet'}</option>)}</select><ChevronDown size={16} aria-hidden /></span>
                  ) : car.trimName ? <p className="small quiet stack-one">{car.trimName}</p> : null}
                  {best === car.id && <p className="stack-best"><span className="wide">Costs the least</span><span className="slim">Lowest</span></p>}
                  {picks.length > 1 && <button type="button" className="stack-x" data-car={car.id} onClick={() => onRemove(car.id)} aria-label={`Take ${car.name} out`}><X size={18} aria-hidden /></button>}
                </div>
              </motion.li>
            );
          })}
          {onAdd && (
            <motion.li key="add" layout="position" className="stack add"><button type="button" onClick={onAdd}><Plus className="icon" aria-hidden /><span>Add a car</span></button></motion.li>
          )}
        </AnimatePresence>
      </ul>
    </MotionConfig></Tooltip.Provider>
  );
}
