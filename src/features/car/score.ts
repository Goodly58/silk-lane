import { useStore } from '@nanostores/react';
import { useEffect } from 'react';
import { CRITERIA, DEFAULT_ANSWERS, score, weightsFor } from '@/lib/engine';
import type { Answers, Car, Criterion, PriceSpan, Scored, Weights } from '@/lib/types';
import { $answers, $customWeights, $data, $evaluation, $scores, $weights, loadCars } from '@/stores';

export interface ScoreBoard {
  id: string;
  onSale: boolean;
  span: PriceSpan;
  /** marks of the average car on sale, out of 10 */
  average: Record<Criterion, number>;
  /** scores of all the other cars on sale, best first */
  others: number[];
}
const START = weightsFor(DEFAULT_ANSWERS);
const same = (a: Answers) => JSON.stringify({ ...DEFAULT_ANSWERS, ...a }) === JSON.stringify(DEFAULT_ANSWERS);

export interface PageScore { scored: Scored; total: number; weights: Weights; /** null when the visitor has no limit */ budget: number | null; rank: number | null; of: number; /** true when it uses the visitor's own answers or weights */ mine: boolean; average: Record<Criterion, number> }
/**
 * The score of the trim on show. A first-time visitor sees the standard one straight away.
 * Someone who answered questions or set their own weights gets their own, and only then is the list of all cars downloaded, for the rank.
 */
export function usePageScore(trim: Car, board: ScoreBoard, ready: boolean): PageScore {
  const answers = useStore($answers), custom = useStore($customWeights), w = useStore($weights), data = useStore($data), ev = useStore($evaluation), scores = useStore($scores);
  const mine = ready && (custom != null || !same(answers));
  useEffect(() => { if (mine && !data) void loadCars().catch(() => undefined); }, [mine, data]);
  const q = mine ? { ...DEFAULT_ANSWERS, ...answers } : DEFAULT_ANSWERS, weights = mine ? w : START;
  const scored = score(trim, q, weights, mine && ev ? ev.span : board.span), total = scored.total;
  let others: number[] | null = board.others, average = board.average;
  if (mine) {
    const list = data ? data.cars.filter((c) => c.status === 'sale' && c.id !== board.id).map((c) => scores[c.id]) : null;
    others = list && list.map((s) => s.total);
    if (list?.length) average = Object.fromEntries(CRITERIA.map(({ k }) => [k, list.reduce((a, s) => a + s.parts[k].s, 0) / list.length])) as Record<Criterion, number>;
  }
  return { scored, total, weights, budget: q.nolimit ? null : q.budget, mine, average, of: (others ?? board.others).length + 1, rank: others ? 1 + others.filter((x) => Math.round(x * 10) > Math.round(total * 10)).length : null };
}
