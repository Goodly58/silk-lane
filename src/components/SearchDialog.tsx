import { useStore } from '@nanostores/react';
import { Command } from 'cmdk';
import { BookOpen, Search, Store } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useMemo, useState } from 'react';
import { NAV } from '@/lib/nav';
import { brandUrl, carUrl, url } from '@/lib/pictures';
import { rank } from '@/lib/search';
import { $data, $scores, loadCars } from '@/stores';
import { priceText } from './CarCard';
import { useFocusBack } from './focus';
import { CarPic, picPaint, shapeOf } from './Pictures';
import { Pot } from './Score';
import './SearchDialog.css';

export { rank };

export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const data = useStore($data), scores = useStore($scores), focusBack = useFocusBack();
  const [q, setQ] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => { loadCars().catch(() => setFailed(true)); }, []);
  const cars = useMemo(() => (data ? [...data.cars].sort((a, b) => (scores[b.id]?.total ?? 0) - (scores[a.id]?.total ?? 0)) : []), [data, scores]);
  const brands = useMemo(() => [...new Map(cars.map((c) => [c.brand.id, c.brand])).values()].sort((a, b) => a.name.localeCompare(b.name)), [cars]);
  const go = (to: string) => { onClose(); location.href = to; };
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="pop search" aria-describedby={undefined} onCloseAutoFocus={focusBack}>
          <Dialog.Title className="sr">Search</Dialog.Title>
          <Command label="Search" filter={rank} loop>
            <div className="search-box"><Search className="icon" aria-hidden /><Command.Input value={q} onValueChange={setQ} placeholder="Car, brand or question" autoFocus /></div>
            <Command.List>
              <Command.Empty>{failed ? 'The list of cars did not load. Check your connection and try again.' : data ? 'Nothing with that name. Try a brand, such as BYD.' : 'One moment.'}</Command.Empty>
              {data && (
                <Command.Group heading={q ? 'Cars' : 'Highest scores'}>
                  {(q ? cars : cars.slice(0, 5)).map((c) => (
                    <Command.Item key={c.id} value={`${c.name} ${c.brand.name}`} keywords={[c.id]} onSelect={() => go(carUrl(c.id))}>
                      <span className="mini paint" style={picPaint(data.pics[c.id])}><span className="ground" /><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
                      <span className="what"><strong>{c.name}</strong><small>{priceText(c)}</small></span>
                      {scores[c.id] && <Pot v={scores[c.id].total} small />}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {q && brands.length > 0 && (
                <Command.Group heading="Brands">
                  {brands.map((b) => <Command.Item key={b.id} value={`${b.name} brand`} onSelect={() => go(brandUrl(b.id))}><Store className="icon" aria-hidden /><span className="what"><strong>{b.name}</strong></span></Command.Item>)}
                </Command.Group>
              )}
              <Command.Group heading={q ? 'Guide and pages' : 'Go to'}>
                {(q ? data?.guides ?? [] : []).map((g) => <Command.Item key={g.slug} value={g.title} onSelect={() => go(url(`/guide/${g.slug}/`))}><BookOpen className="icon" aria-hidden /><span className="what"><strong>{g.title}</strong></span></Command.Item>)}
                {NAV.map((n) => <Command.Item key={n.id} value={`${n.label} page`} onSelect={() => go(url(n.path))}><span className="what"><strong>{n.label}</strong><small>{n.help}</small></span></Command.Item>)}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
