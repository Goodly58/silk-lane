/** Decides when an intro opens, and only then downloads the player. */
import { useStore } from '@nanostores/react';
import { lazy, useEffect, useRef } from 'react';
import Late from '@/components/Late';
import { TOUR_OF } from '@/lib/nav';
import { $openTour, $tours, openTour } from './store';
import type { TourId } from './types';

const TourDialog = lazy(() => import('./TourDialog'));
const FILMS: string[] = ['car', ...Object.values(TOUR_OF)];

export default function TourHost({ id }: { id?: TourId }) {
  const open = useStore($openTour), byItself = useRef(false);
  useEffect(() => {
    $openTour.set(null);
    // ?intro=off keeps it quiet, ?intro=on plays this page's film, ?intro=compare plays that one, and any other word means nothing
    // Read from the address the page was opened with, because Compare and other tools tidy the address while they load.
    const opened = performance.getEntriesByType('navigation')[0]?.name || location.href;
    const wants = new URL(opened).searchParams.get('intro');
    if (wants === 'off') return;
    if (wants && FILMS.includes(wants)) { openTour(wants as TourId); return; }
    if (!id) return;
    if (wants === 'on') { openTour(id); return; }
    const t = $tours.get();
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (t.off || t.seen.includes(id) || saveData || navigator.webdriver) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible' && !document.querySelector('[role=dialog]') && !$openTour.get()) { byItself.current = true; openTour(id); }
    }, 900);
    return () => clearTimeout(timer);
  }, [id]);
  if (!open) return null;
  const close = () => { byItself.current = false; $openTour.set(null); };
  return <Late key={open} quiet={byItself.current} onClose={close}><TourDialog id={open} onClose={close} /></Late>;
}
