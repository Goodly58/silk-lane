import { CircleHelp } from 'lucide-react';
import { Popover } from 'radix-ui';
import type { ReactNode } from 'react';

/** A small question mark that explains a word. Opens on tap as well as on click, unlike a hover hint. */
export function Help({ about, children }: { about: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="help" aria-label={`What is ${about}?`}><CircleHelp size={18} aria-hidden /></Popover.Trigger>
      <Popover.Portal><Popover.Content className="tip" side="top" sideOffset={6} collisionPadding={12}>{children}<Popover.Arrow fill="var(--accent)" /></Popover.Content></Popover.Portal>
    </Popover.Root>
  );
}
