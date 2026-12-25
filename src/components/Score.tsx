import type { ReactNode } from 'react';
import { scoreWord } from '@/lib/engine';

export const Pot = ({ v, small }: { v: number; small?: boolean }) => <span className={`pot${small ? ' small' : ''}`} style={{ '--v': Math.round(v) } as React.CSSProperties}>{Math.round(v)}</span>;
export function Score({ v, big, note, wordless }: { v: number; big?: boolean; note?: ReactNode; wordless?: boolean }) {
  const n = Math.round(v), word = scoreWord(n);
  return (
    <span className={`score${big ? ' big' : ''}`}>
      <span className="sr">Score: </span>
      <Pot v={n} />
      <span className="sr"> out of 100. </span>
      {!wordless && <span className="word">{word}{note && <small>{note}</small>}</span>}
    </span>
  );
}
