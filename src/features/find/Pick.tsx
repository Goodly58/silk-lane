import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface PickProps {
  kind: 'one' | 'many';
  name: string;
  on: boolean;
  onPick: (on: boolean) => void;
  title: string;
  text?: ReactNode;
  /** a short fact on its own line */
  fact?: ReactNode;
  /** a few words next to the title, such as how many cars are left */
  aside?: ReactNode;
  /** a small car or an icon */
  picture?: ReactNode;
  look?: 'row' | 'tile' | 'short';
  /** cannot be picked right now. It stays readable and reachable, and "why" is read out */
  locked?: string;
}
/** One answer to choose. A real radio button or checkbox, so arrow keys, space and screen readers all work. */
export function Pick({ kind, name, on, onPick, title, text, fact, aside, picture, look = 'row', locked }: PickProps) {
  return (
    <label className={`pick ${look}`} data-locked={locked ? '' : undefined} title={locked}>
      <input type={kind === 'one' ? 'radio' : 'checkbox'} name={name} checked={on} aria-disabled={locked ? true : undefined} onChange={(e) => { if (!locked) onPick(e.target.checked); }} />
      {picture}
      <span className="pick-text">
        <span className="pick-title"><b>{title}</b>{aside && <small>{aside}</small>}</span>
        {text && <span className="pick-help">{text}</span>}
        {fact && <span className="pick-fact">{fact}</span>}
      </span>
      <span className={`pick-mark ${kind}`} aria-hidden>{kind === 'many' ? <Check size={18} strokeWidth={3} /> : <i />}</span>
    </label>
  );
}
