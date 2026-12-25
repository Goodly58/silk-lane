/** A searchable list of every car with a price. Same look as the search in the header. */
import { useStore } from '@nanostores/react';
import { Command } from 'cmdk';
import { ChevronDown, Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useId, useMemo, useState } from 'react';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import '@/components/SearchDialog.css';
import { aed, plural } from '@/lib/format';
import type { Market } from '@/lib/market';
import { rank } from '@/lib/search';
import type { Car } from '@/lib/types';
import { $data, $quotes, $saved, loadCars, loadMarket, type Loaded } from '@/stores';

export function CarPicker({ id, name, onPick }: { id: string; name: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false), key = useId();
  return (
    <div className="field">
      <span className="label" id={key}>Car</span>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className="qc-pick" aria-describedby={key}><span className="sr">Change the car. Now: </span><span>{name}</span><ChevronDown className="icon" aria-hidden /></Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="pop search" aria-describedby={undefined}>
            <Dialog.Title className="sr">Choose a car</Dialog.Title>
            <CarList now={id} onPick={(x) => { setOpen(false); onPick(x); }} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function CarList({ now, onPick }: { now: string; onPick: (id: string) => void }) {
  const data = useStore($data), saved = useStore($saved), quotes = useStore($quotes);
  const [market, setMarket] = useState<Market | null>(null), [failed, setFailed] = useState(false), [q, setQ] = useState('');
  useEffect(() => { Promise.all([loadCars(), loadMarket()]).then(([, m]) => setMarket(m), () => setFailed(true)); }, []);
  const groups = useMemo(() => {
    if (!data || !market) return null;
    const cars = data.cars.filter((c) => c.priceFrom != null && c.status !== 'disc').sort((a, b) => a.name.localeCompare(b.name));
    const pick = (ids: string[]) => ids.map((x) => cars.find((c) => c.id === x)).filter((c): c is Car => !!c);
    const most = Object.entries(market.models).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([x]) => x);
    const brands = [...new Map(cars.map((c) => [c.brand.id, c.brand.name]))].sort((a, b) => a[1].localeCompare(b[1]));
    return {
      top: [
        { title: 'Your quotes', cars: pick(Object.keys(quotes)) },
        { title: 'Your saved cars', cars: pick(saved.filter((x) => !quotes[x])) },
        { title: 'Most advertised on Dubizzle', cars: pick(most) },
      ].filter((g) => g.cars.length),
      brands: brands.map(([b, title]) => ({ title, cars: cars.filter((c) => c.brand.id === b) })),
      ads: (c: Car) => market.models[c.id]?.n ?? 0,
    };
  }, [data, market, quotes, saved]);
  return (
    <Command label="Choose a car" filter={rank} loop>
      <div className="search-box"><Search className="icon" aria-hidden /><Command.Input value={q} onValueChange={setQ} placeholder="Car or brand, such as T2 or BYD" autoFocus /></div>
      <Command.List>
        <Command.Empty>{failed ? 'The list of cars did not load. Check your connection and try again.' : groups ? 'Nothing with that name. Cars without a UAE price are left out.' : 'One moment.'}</Command.Empty>
        {groups && [...(q ? [] : groups.top), ...groups.brands].map((g) => (
          <Command.Group key={g.title} heading={g.title}>
            {g.cars.map((c) => <Item key={c.id} c={c} group={g.title} ads={groups.ads(c)} now={c.id === now} data={data!} onPick={onPick} />)}
          </Command.Group>
        ))}
      </Command.List>
    </Command>
  );
}
function Item({ c, group, ads, now, data, onPick }: { c: Car; group: string; ads: number; now: boolean; data: Loaded; onPick: (id: string) => void }) {
  return (
    <Command.Item className="qc-item" value={`${c.name} ${c.brand.name} ${group}`} onSelect={() => onPick(c.id)}>
      <span className="mini paint" style={picPaint(data.pics[c.id])}><span className="ground" /><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
      <span className="what"><strong>{c.name}</strong><small>{c.trims && c.trims.length > 1 ? `From ${aed(c.priceFrom)}` : aed(c.priceFrom)}{now ? ', chosen now' : ''}</small></span>
      {ads > 0 && <small className="quiet nowrap">{plural(ads, 'ad')}</small>}
    </Command.Item>
  );
}
