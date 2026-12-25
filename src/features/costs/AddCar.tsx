/** The window that adds a car to Running costs. Loaded when someone opens it. */
import { useStore } from '@nanostores/react';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useMemo, useRef, useState } from 'react';
import { factsText, priceText } from '@/components/CarCard';
import { useFocusBack } from '@/components/focus';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { rank } from '@/components/SearchDialog';
import '@/components/SearchDialog.css';
import type { Car } from '@/lib/types';
import { $data, $saved, $scores } from '@/stores';
import { isPetrol } from './model';

export default function AddCar({ here, onPick, onClose }: { here: string[]; onPick: (id: string) => void; onClose: () => void }) {
  const data = useStore($data), scores = useStore($scores), saved = useStore($saved);
  // The "Add a car" button goes away with the fourth car, so after a choice the keyboard goes on at the name of the new car.
  const picked = useRef<string>(undefined), focusBack = useFocusBack(() => picked.current && document.querySelector<HTMLElement>(`.stack h3 a[href*="/cars/${picked.current}/"]`) || null);
  const [q, setQ] = useState('');
  const free = useMemo(() => (data ? data.cars.filter((c) => c.priceFrom != null && !here.includes(c.id)).sort((a, b) => (scores[b.id]?.total ?? 0) - (scores[a.id]?.total ?? 0)) : []), [data, scores, here]);
  if (!data) return null;
  const mine = free.filter((c) => saved.includes(c.id)).slice(0, 5), rest = free.filter((c) => c.status === 'sale' && !mine.includes(c));
  const title = 'Add a car';
  const groups: [string, Car[]][] = q ? [['Cars', free]] : [['Cars you saved', mine], ['Electric, highest scores', rest.filter((c) => c.pt === 'BEV').slice(0, 3)], ['Plug-in hybrid, highest scores', rest.filter((c) => c.plug).slice(0, 3)], ['Petrol and hybrid, highest scores', rest.filter(isPetrol).slice(0, 3)]];
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="pop search" aria-describedby={undefined} onCloseAutoFocus={focusBack}>
          <Dialog.Title className="costs-add-title">{title}</Dialog.Title>
          <Command label={title} filter={rank} loop>
            <div className="search-box"><Search className="icon" aria-hidden /><Command.Input value={q} onValueChange={setQ} placeholder="Type a name, such as Tank 300" autoFocus /></div>
            <Command.List>
              <Command.Empty>No car with that name and a price. Try a brand, such as BYD.</Command.Empty>
              {groups.filter(([, list]) => list.length).map(([heading, list]) => (
                <Command.Group key={heading} heading={heading}>
                  {list.map((c) => (
                    <Command.Item key={c.id} value={`${c.name} ${c.brand.name}`} keywords={[c.id]} onSelect={() => { picked.current = c.id; onPick(c.id); }}>
                      <span className="mini paint" style={picPaint(data.pics[c.id])}><span className="ground" /><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
                      <span className="what"><strong>{c.name}</strong><small>{priceText(c)}. {factsText(c)}</small></span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
