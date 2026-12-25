import { useStore } from '@nanostores/react';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useMemo, useRef, useState } from 'react';
import { priceText } from '@/components/CarCard';
import { useFocusBack } from '@/components/focus';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { Pot } from '@/components/Score';
import { rank } from '@/components/SearchDialog';
import { DEFAULT_ANSWERS } from '@/lib/engine';
import { rivals } from '@/lib/rivals';
import type { Car } from '@/lib/types';
import { $answers, $compare, $data, $evaluation, $saved, $scores, $weights } from '@/stores';
import { $picker, nameOf, pickCar } from './state';
import '@/components/SearchDialog.css';

/** The window to add a car: closest rivals first, then the highest scores, then anything you type. */
export default function Picker() {
  const { replace } = useStore($picker) ?? {}, data = useStore($data), scores = useStore($scores), ev = useStore($evaluation);
  const here = useStore($compare), saved = useStore($saved), answers = useStore($answers), weights = useStore($weights);
  const [q, setQ] = useState(''), picked = useRef<string>(undefined), focusBack = useFocusBack(() => nameOf(picked.current));
  const cars = useMemo(() => (data ? [...data.cars].sort((a, b) => (scores[b.id]?.total ?? 0) - (scores[a.id]?.total ?? 0)) : []), [data, scores]);
  const out = replace ? data?.byId[replace] : undefined, first = data?.byId[here[0]];
  const free = (list: Car[]) => list.filter((c) => !here.includes(c.id));
  const near = useMemo(() => (first && ev ? rivals(first, cars, ev, { ...DEFAULT_ANSWERS, ...answers }, weights, 6).map((r) => r.car.base ?? r.car) : []), [first, ev, cars, answers, weights]);
  if (!data) return null;
  const mine = free(saved.map((id) => data.byId[id]).filter(Boolean)).slice(0, 4), close = free(near).filter((c) => !mine.includes(c)).slice(0, 4);
  const top = free(cars).filter((c) => !close.includes(c) && !mine.includes(c)).slice(0, close.length ? 4 : 6);
  const item = (c: Car) => (
    <Command.Item key={c.id} value={`${c.name} ${c.brand.name}`} keywords={[c.id]} onSelect={() => { picked.current = c.id; pickCar(c.id); }}>
      <span className="mini paint" style={picPaint(data.pics[c.id])}><span className="ground" /><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
      <span className="what"><strong>{c.name}</strong><small>{priceText(c)}</small></span>
      {scores[c.id] && <Pot v={scores[c.id].total} small />}
    </Command.Item>
  );
  const title = out ? `Change the ${out.name} for another car` : 'Add a car to compare';
  return (
    <Dialog.Root open onOpenChange={(o) => !o && $picker.set(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="pop search" aria-describedby={undefined} onCloseAutoFocus={focusBack}>
          <Dialog.Title className="cmp-pick-title">{title}</Dialog.Title>
          <Command label={title} filter={rank} loop>
            <div className="search-box"><Search className="icon" aria-hidden /><Command.Input value={q} onValueChange={setQ} placeholder="Type a name, such as Tank 300" autoFocus /></div>
            <Command.List>
              <Command.Empty>No other car with that name. Try a brand, such as BYD.</Command.Empty>
              {q ? <Command.Group heading="Cars">{free(cars).map(item)}</Command.Group> : (
                <>
                  {mine.length > 0 && <Command.Group heading="Cars you saved">{mine.map(item)}</Command.Group>}
                  {close.length > 0 && <Command.Group heading={`Closest rivals of the ${first!.name}`}>{close.map(item)}</Command.Group>}
                  <Command.Group heading="Highest scores">{top.map(item)}</Command.Group>
                </>
              )}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
