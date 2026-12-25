import './mark.css';

/** Something scored from 0 to 10, with its word: brand strength, reliability or resale. */
export function StrengthMark({ v, word, what = 'brand strength' }: { v: number; word: string; what?: string }) {
  return (
    <span className="b-mark">
      <span className="pot" style={{ '--v': v * 10 } as React.CSSProperties}>{v.toFixed(1)}</span>
      <span className="word">{word}</span><span className="sr"> {what}, {v.toFixed(1)} out of 10</span>
    </span>
  );
}
