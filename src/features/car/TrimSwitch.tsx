/** Picks the version. Up to four sit side by side; more open as a list, so long names stay readable on a phone. */
import { Check, ChevronDown } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState } from 'react';
import { countWord } from '@/lib/words';
import { int } from '@/lib/format';
import type { Car } from '@/lib/types';
import { pickTrim } from './state';

const Price = ({ t }: { t: Car }) => (t.priceFrom == null ? <b className="none">No price yet</b> : <b><span className="sr">AED </span>{int(t.priceFrom)}</b>);
export const trimLook = (names: string[]) => (names.length > 4 ? 'list' : names.length === 3 && Math.max(...names.map((x) => x.length)) > 21 ? 'three long' : ['', 'one', 'two', 'three', 'four'][names.length]);

export function TrimSwitch({ id, trims, index }: { id: string; trims: Car[]; index: number }) {
  const [open, setOpen] = useState(false), now = trims[index];
  const look = trimLook(trims.map((t) => t.trimName));
  if (look !== 'list') {
    return (
      <fieldset className="trim-field">
        <legend className="sr">Which trim?</legend>
        <div className={`versions ${look}`}>
          {trims.map((t, i) => <label key={t.trimName + i}><input type="radio" name="version" checked={i === index} onChange={() => pickTrim(id, i)} />{t.trimName}<Price t={t} /></label>)}
        </div>
      </fieldset>
    );
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="versions list" aria-label={`Trim: ${now.trimName}. Choose another`}>
        <span className="now">{now.trimName}<Price t={now} /></span>
        <span className="rest">{countWord(trims.length - 1)} more<ChevronDown className="icon" aria-hidden /></span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="pop version-list" align="start" sideOffset={8} collisionPadding={12} onOpenAutoFocus={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('.version-list [aria-checked="true"]')?.focus(); }}>
          <div role="radiogroup" aria-label="Which trim?" onKeyDown={(e) => {
            const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const all = [...e.currentTarget.querySelectorAll('button')];
            all[(all.indexOf(document.activeElement as HTMLButtonElement) + d + all.length) % all.length]?.focus();
          }}>
            {trims.map((t, i) => <button key={t.trimName + i} type="button" role="radio" aria-checked={i === index} onClick={() => { pickTrim(id, i); setOpen(false); }}><Check className="icon" aria-hidden /><span>{t.trimName}</span><Price t={t} /></button>)}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
