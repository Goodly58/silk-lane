import { Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { plural } from '@/lib/format';
import { url } from '@/lib/pictures';
import type { Section, Word } from './article';

interface Doc { slug: string; title: string; summary: string; sections: Section[] }
export interface SearchData { docs: Doc[]; words: Word[] }
let loading: Promise<SearchData> | null = null;
const load = () => (loading ??= fetch(url('/guide/search.json')).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<SearchData>; }).catch((e) => { loading = null; throw e; }));

const plainText = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function Marked({ text, find }: { text: string; find: string[] }): ReactNode {
  const parts = text.split(new RegExp(`(${find.map(escape).join('|')})`, 'gi'));
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}
/** The sentence around the first hit. */
function snippet(text: string, find: string[]) {
  const t = plainText(text), at = Math.min(...find.map((f) => t.indexOf(f)).filter((i) => i >= 0));
  if (!Number.isFinite(at)) return text.slice(0, 160);
  const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 60))), to = text.indexOf(' ', Math.min(text.length, at + 130));
  return `${from > 0 ? '… ' : ''}${text.slice(from, to < 0 ? undefined : to).trim()}${to < 0 ? '' : ' …'}`;
}
function search(data: SearchData, q: string) {
  const find = [...new Set(plainText(q).split(/\s+/).filter((w) => w.length > 1 || /\d/.test(w)))];
  if (!find.length) return null;
  const words = data.words.filter((w) => plainText(w.word).startsWith(plainText(q).trim()) || find.some((f) => f.length > 2 && plainText(w.word) === f)).slice(0, 3);
  const docs = data.docs.map((d) => {
    const head = plainText(`${d.title} ${d.summary}`), all = plainText(`${head} ${d.sections.map((s) => `${s.title} ${s.text}`).join(' ')}`);
    if (!find.every((f) => all.includes(f))) return null;
    const hits = d.sections.map((s) => { const t = plainText(s.title), b = plainText(s.text); return { s, n: find.reduce((a, f) => a + (t.includes(f) ? 6 : 0) + Math.min(4, b.split(f).length - 1), 0) + (find.every((f) => `${t} ${b}`.includes(f)) ? 5 : 0) }; }).filter((h) => h.n > 0).sort((a, b) => b.n - a.n).slice(0, 2);
    return { d, hits, n: find.reduce((a, f) => a + (plainText(d.title).includes(f) ? 20 : head.includes(f) ? 8 : 0), 0) + (hits[0]?.n ?? 0) };
  }).filter((x) => x != null).sort((a, b) => b.n - a.n);
  return { find, words, docs };
}

/** The box sits in the coloured top. Results take the place of the list of articles below it. */
export default function GuideSearch({ target, instead }: { target: string; instead: string }) {
  const [q, setQ] = useState(''), [data, setData] = useState<SearchData | null>(null), [failed, setFailed] = useState(false), [place, setPlace] = useState<HTMLElement | null>(null);
  const box = useRef<HTMLInputElement>(null), late = useDeferredValue(q);
  const start = () => { if (!data) load().then(setData, () => setFailed(true)); };
  useEffect(() => { setPlace(document.getElementById(target)); const own = new URLSearchParams(location.search).get('q'); if (own) { setQ(own); start(); } }, []);
  const found = useMemo(() => (data ? search(data, late) : null), [data, late]);
  const on = q.trim().length > 1;
  useEffect(() => { const el = document.getElementById(instead); if (el) el.hidden = on; }, [on]);
  return (
    <>
      <label className="g-search"><Search className="icon" aria-hidden /><span className="sr">Search the guide</span>
        <input ref={box} type="search" value={q} onFocus={start} onChange={(e) => { setQ(e.target.value); start(); }} placeholder="Search the guide" autoComplete="off" />
        {q && <button type="button" className="icon-btn" aria-label="Clear the search" onClick={() => { setQ(''); box.current?.focus(); }}><X className="icon" /></button>}
      </label>
      {on && place && createPortal(
        <div className="g-results">
          <h2 aria-live="polite">{failed ? 'The search did not load' : !found ? 'One moment' : found.docs.length + found.words.length === 0 ? 'Nothing about that yet' : `${plural(found.docs.length, 'article')} for “${q.trim()}”`}</h2>
          {failed && <p>Check your connection and try again. All the articles are still listed when you clear the search.</p>}
          {found && !found.docs.length && !found.words.length && <p>Try one word, such as “battery”, “VAT” or “parts”. <button type="button" className="g-plain" onClick={() => setQ('')}>Show all articles</button></p>}
          {found && found.words.length > 0 && <dl className="g-words">{found.words.map((w) => <div key={w.id}><dt><a href={url(`/guide/glossary/#${w.id}`)}>{w.word}</a></dt><dd>{w.meaning}</dd></div>)}</dl>}
          <ul>
            {found?.docs.map(({ d, hits }) => (
              <li key={d.slug}>
                <h3><a href={url(`/guide/${d.slug}/`)}><Marked text={d.title} find={found.find} /></a></h3>
                {hits.length ? hits.map(({ s }) => <p key={s.id}>{s.title && <a href={url(`/guide/${d.slug}/#${s.id}`)}>{s.title}</a>}<span><Marked text={snippet(s.text, found.find)} find={found.find} /></span></p>) : <p><span>{d.summary}</span></p>}
              </li>
            ))}
          </ul>
        </div>, place)}
    </>
  );
}
