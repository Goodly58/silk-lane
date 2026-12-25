import { useStore } from '@nanostores/react';
import { useEffect } from 'react';
import { useReady } from '@/components/Actions';
import type { CostInputs } from '@/lib/cost';
import { EMIRATES, LOAN, type Emirate, type Extra, type RateKind, type RoadInputs } from '@/lib/ontheroad';
import { $answered, $answers, $costs, costInputs } from '@/stores';
import { fields, isRecord, saved } from '@/stores/safe';
import settings from '../../../data/settings.json';

export const DEFAULTS = settings.costs;
export const pricesChecked = settings.checked;
/** The inputs every cost figure on the site shares. The server and the first paint use our own numbers, then the visitor's take over. */
export function useCostInputs(): CostInputs {
  const own = useStore($costs), answered = useStore($answered), home = useStore($answers).home, ready = useReady();
  // Someone who told the car finder that they cannot charge at home should not have to say it twice.
  useEffect(() => { if (answered && home === 'no' && $costs.get().home == null) setCost({ home: 0 }); }, [answered, home]);
  return costInputs(DEFAULTS, ready ? own : {});
}
export const setCost = (v: Partial<CostInputs>) => $costs.set({ ...$costs.get(), ...v });
export function resetCosts(keys: (keyof CostInputs)[]) {
  const next = { ...$costs.get() };
  for (const k of keys) delete next[k];
  $costs.set(next);
}

export interface RoadChoices {
  emirate: Emirate;
  plates: RoadInputs['plates'];
  on: Record<string, boolean>;
  loan: boolean;
  down: number;
  months: number;
  kind: RateKind;
  flat: number;
  reducing: number;
  contract: number | null;
  extras: Extra[];
}
const mid = ([a, b]: number[]) => Math.round(((a + b) / 2) * 20) / 20;
export const ROAD: RoadChoices = { emirate: 'Dubai', plates: 'long', on: {}, loan: false, down: 20, months: 60, kind: 'flat', flat: mid(LOAN.bank.flat), reducing: mid(LOAN.bank.reducing), contract: null, extras: [] };
/** Choices for the day-one list. Kept in this browser, like everything else. */
export const $road = saved<Partial<RoadChoices>>('road', {}, (v) => {
  const r = fields(v, ROAD);
  if (r?.emirate && !EMIRATES.includes(r.emirate)) delete r.emirate;
  if (r?.plates && !['long', 'short', 'luxury'].includes(r.plates)) delete r.plates;
  if (r?.extras) r.extras = r.extras.flatMap((x) => (isRecord(x) ? [{ name: '', aed: null, ...fields(x, { name: '', aed: null }) }] : []));
  return r;
});
export const setRoad = (v: Partial<RoadChoices>) => $road.set({ ...$road.get(), ...v });
export function useRoad(): RoadChoices {
  const own = useStore($road), ready = useReady();
  return ready ? { ...ROAD, ...own } : ROAD;
}
