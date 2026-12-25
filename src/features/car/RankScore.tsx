import { ordinal } from '@/lib/words';
import { Score } from '@/components/Score';
import { usePageScore, type ScoreBoard } from './score';
import { usePageCar, type CarData } from './state';

/** The big score next to the verdict, with its place among the cars on sale. */
export default function RankScore({ data, board }: { data: CarData; board: ScoreBoard }) {
  const { trim, ready } = usePageCar(data), s = usePageScore(trim, board, ready);
  const place = s.rank == null ? 'With your own answers' : board.onSale ? `${ordinal(s.rank)} of the ${s.of} cars on sale now${s.mine ? ', with your answers' : ''}` : `It would be ${ordinal(s.rank)} of the ${s.of} cars on sale now`;
  return <Score v={s.total} big note={place} />;
}
