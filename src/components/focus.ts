import { useState } from 'react';

/**
 * Gives the keyboard back to whatever had it before a window opened. Pass the result to onCloseAutoFocus.
 * Radix only does this for windows with a Dialog.Trigger. Ours are opened from many places, so without this the focus drops to the top of the page.
 * "instead" can name a better place, such as the car that was just added, because the button that opened the window may be gone by then.
 */
export function useFocusBack(instead?: () => HTMLElement | null | undefined) {
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  return (e: Event) => {
    e.preventDefault();
    const next = instead?.();
    (next ?? opener)?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: 'nearest', inline: 'start' }); // on a phone the cars are a strip that slides sideways
  };
}
