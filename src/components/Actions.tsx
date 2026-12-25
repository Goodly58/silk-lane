/** Save and compare buttons. They share one memory with every other button on the site. */
import { useStore } from '@nanostores/react';
import { Check, Heart, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { $compare, $saved, MAX_COMPARE, toggleCompare, toggleSaved } from '@/stores';

/** false while the page is still the plain version from the server, so both versions match */
export function useReady() {
  const [ready, set] = useState(false);
  useEffect(() => set(true), []);
  return ready;
}
export function SaveButton({ id, name, look = 'text-btn' }: { id: string; name: string; look?: string }) {
  const list = useStore($saved), ready = useReady(), on = list.includes(id) && ready;
  return <button type="button" className={look} aria-pressed={on} aria-label={`${on ? 'Saved' : 'Save'} ${name}`} onClick={() => toggleSaved(id)}><Heart className="icon fills" aria-hidden />{on ? 'Saved' : 'Save'}</button>;
}
export function CompareButton({ id, name, look = 'text-btn' }: { id: string; name: string; look?: string }) {
  const list = useStore($compare), ready = useReady(), on = list.includes(id) && ready, full = !on && list.length >= MAX_COMPARE && ready;
  return (
    <button type="button" className={look} aria-pressed={on} aria-label={`${on ? 'Comparing' : 'Compare'} ${name}`} title={full ? `You are comparing ${MAX_COMPARE} cars. Take one out first.` : undefined} aria-disabled={full || undefined} onClick={() => toggleCompare(id)}>
      {on ? <Check className="icon" aria-hidden /> : <Plus className="icon" aria-hidden />}{on ? 'Comparing' : 'Compare'}
    </button>
  );
}
export const CardActions = ({ id, name }: { id: string; name: string }) => <div className="card-acts"><SaveButton id={id} name={name} /><CompareButton id={id} name={name} /></div>;
