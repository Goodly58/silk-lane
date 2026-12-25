import { useStore } from '@nanostores/react';
import { Heart, CirclePlay, Menu, Moon, Search, Sun } from 'lucide-react';
import { Popover } from 'radix-ui';
import { lazy, useEffect, useState } from 'react';
import { NAV, type PageId } from '@/lib/nav';
import { url } from '@/lib/pictures';
import { setTheme, useTheme, type ThemeChoice } from '@/lib/theme';
import { $saved } from '@/stores';
import { openTour } from '@/tours/store';
import TourHost from '@/tours/TourHost';
import type { TourId } from '@/tours/types';
import { useReady } from './Actions';
import { Seg } from './Inputs';
import Late from './Late';

const SearchDialog = lazy(() => import('./SearchDialog'));

export default function HeaderTools({ page, tour }: { page?: PageId; tour?: TourId }) {
  const ready = useReady(), saved = useStore($saved), theme = useTheme();
  const [search, setSearch] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); setSearch(true); }
    };
    const ask = () => setSearch(true);
    addEventListener('keydown', key);
    addEventListener('silk:search', ask);
    return () => { removeEventListener('keydown', key); removeEventListener('silk:search', ask); };
  }, []);
  const n = ready ? saved.length : 0;
  return (
    <div className="head-tools">
      {tour && <button type="button" className="icon-btn" onClick={() => openTour(tour)} aria-label="Watch the intro to this page" title="Watch the intro"><CirclePlay className="icon" /></button>}
      <button type="button" className="icon-btn" onClick={() => setSearch(true)} aria-label="Search cars, brands and guides" title="Search"><Search className="icon" /></button>
      <a className="icon-btn" href={url('/cars/?saved=1')} aria-label={n ? `Saved cars, ${n}` : 'Saved cars'} title="Saved cars"><Heart className="icon" />{n > 0 && <span className="count">{n}</span>}</a>
      <button type="button" className="icon-btn" onClick={() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')} aria-label="Switch between light and dark" title="Light or dark"><Moon className="icon when-light" /><Sun className="icon when-dark" /></button>
      <Popover.Root>
        <Popover.Trigger className="icon-btn" aria-label="All pages" title="All pages"><Menu className="icon" /></Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop menu" align="end" sideOffset={8} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
            <nav aria-label="All pages">
              {NAV.map((x) => <a key={x.id} href={url(x.path)} aria-current={x.id === page ? 'page' : undefined}>{x.label}<small>{x.help}</small></a>)}
            </nav>
            <div className="menu-theme"><span className="label">Colours</span>
              <Seg<ThemeChoice> label="Colours" value={theme} onChange={setTheme} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Auto' }]} />
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {search && <Late onClose={() => setSearch(false)}><SearchDialog onClose={() => setSearch(false)} /></Late>}
      <TourHost id={tour} />
    </div>
  );
}
