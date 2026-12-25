import { useStore } from '@nanostores/react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Heart, CalendarClock, CarFront, CircleSlash, Fuel, Store, Tag, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useReady } from '@/components/Actions';
import { CarPic, picPaint } from '@/components/Pictures';
import { isOver, uaeToday } from '@/lib/expiry';
import { nb, plural } from '@/lib/format';
import { $saved } from '@/stores';
import { isRecord, storage } from '@/stores/safe';
import type { FeedItem, Kind } from './items';
import './news.css';

export const KINDS: Record<Kind, { label: string; many: string; icon: LucideIcon }> = {
  arrival: { label: 'Arrival', many: 'Arrivals', icon: CarFront }, price: { label: 'Price', many: 'Prices', icon: Tag }, gone: { label: 'No longer sold', many: 'No longer sold', icon: CircleSlash },
  brand: { label: 'Brand', many: 'Brands', icon: Store }, risk: { label: 'Risk', many: 'Risks', icon: TriangleAlert }, market: { label: 'Rules and fuel', many: 'Rules and fuel', icon: Fuel }, soon: { label: 'Coming soon', many: 'Coming soon', icon: CalendarClock },
};
const ORDER: Kind[] = ['arrival', 'price', 'gone', 'brand', 'risk', 'market'];
const KEY = 'silk:news-seen', PAUSE = 30 * 60 * 1000;
interface Visit { at: number; keys: string[] }
interface Memory { last: Visit; before?: Visit }
const visit = (v: unknown) => (isRecord(v) && typeof v.at === 'number' && Array.isArray(v.keys) ? (v as unknown as Visit) : undefined);
const read = (): Memory | null => { try { const m = JSON.parse(storage.get(KEY) ?? 'null'), last = visit(m?.last); return last ? { last, before: visit(m.before) } : null; } catch { return null; } };

/** What was on the page the last time. Reloading within half an hour still counts as the same visit. */
function useLastVisit(keys: string[]): Visit | null | undefined {
  const [before, set] = useState<Visit | null | undefined>(undefined);
  useEffect(() => {
    const m = read(), now: Visit = { at: Date.now(), keys }, same = !!m && now.at - m.last.at < PAUSE;
    const old = same ? m.before : m?.last;
    set(old ?? null);
    storage.set(KEY, JSON.stringify({ last: now, before: old } satisfies Memory));
  }, []);
  return before;
}
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

export default function NewsFeed({ items: all, built }: { items: FeedItem[]; /** the day the news was last checked */ built: string }) {
  const [kind, setKind] = useState<'all' | 'new' | 'mine' | Kind>('all');
  const ready = useReady(), saved = useStore($saved), today = ready ? uaeToday() : built;
  const items = useMemo(() => all.filter((i) => !isOver(i.until, today) && !(i.from && today < i.from)), [all, today]);
  const last = useLastVisit(items.map((i) => i.key));
  const isNew = (i: FeedItem) => !!last && !last.keys.includes(i.key);
  const isMine = (i: FeedItem) => ready && !!i.car && saved.includes(i.car);
  const fresh = items.filter(isNew).length, mine = items.filter(isMine).length;
  const list = useMemo(() => items.filter((i) => (kind === 'all' ? true : kind === 'new' ? isNew(i) : kind === 'mine' ? isMine(i) : i.kind === kind)), [items, kind, last, saved, ready]);
  const months = [...new Set(list.map((i) => i.month))];
  const chip = (k: typeof kind, label: string, n: number, Icon?: LucideIcon) => (
    <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? 'all' : k)}>{Icon && <Icon className="icon" aria-hidden />}{label}<span>{n}</span></button>
  );
  return (
    <MotionConfig reducedMotion="user">
    <div className="n-feed">
      <p className="n-since" aria-live="polite">
        {last === undefined ? 'Newest first.' : last === null ? 'Newest first. Come back later and we will mark what is new since today.' : fresh ? <><strong>{plural(fresh, 'thing')} new</strong> since your last visit on {day(last.at)}.</> : `Nothing new since your last visit on ${day(last.at)}.`}
      </p>
      <div className="n-chips" role="group" aria-label="Show">
        {chip('all', 'Everything', items.length)}
        {fresh > 0 && fresh < items.length && chip('new', 'New to you', fresh)}
        {mine > 0 && chip('mine', 'Your saved cars', mine, Heart)}
        {ORDER.map((k) => { const n = items.filter((i) => i.kind === k).length; return n > 0 && chip(k, KINDS[k].many, n, KINDS[k].icon); })}
      </div>
      <p className="sr" aria-live="polite">{plural(list.length, 'line')}</p>
      {months.map((m) => {
        const own = list.filter((i) => i.month === m);
        return (
          <section key={m} className="n-month">
            <h3>{own[0].monthName}</h3>
            <ul>
              <AnimatePresence initial={false} mode="popLayout">
                {own.map((i) => {
                  const K = KINDS[i.kind];
                  return (
                    <motion.li key={i.key} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="n-line paint" style={i.pics ? picPaint(i.pics) : undefined}>
                      <span className="n-pic" aria-hidden><span className="ground" />{i.shape ? <CarPic pics={i.pics} name="" shape={i.shape} sameSize decorative /> : <K.icon />}</span>
                      <div>
                        <p className="n-kind"><K.icon className="icon" aria-hidden />{K.label}<time>{i.when}</time>{isNew(i) && <b>New to you</b>}{isMine(i) && <b className="own">Saved</b>}</p>
                        <h4><a href={i.href}>{nb(i.title)}</a></h4>
                        {i.text && <p>{i.text}</p>}
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </section>
        );
      })}
    </div>
    </MotionConfig>
  );
}
