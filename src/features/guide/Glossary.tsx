import { ArrowRight, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { plural } from '@/lib/format';
import { url } from '@/lib/pictures';
import { squash } from '@/lib/search';
import type { Word } from './article';

const letterOf = (w: string) => (/^\d/.test(w) ? '0 to 9' : w[0].toUpperCase());
const LETTERS = ['0 to 9', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const anchor = (l: string) => (l === '0 to 9' ? 'letter-0' : `letter-${l.toLowerCase()}`);

export default function Glossary({ words }: { words: Word[] }) {
  const [q, setQ] = useState(''), late = useDeferredValue(q), key = squash(late);
  const list = useMemo(() => (key ? words.filter((w) => squash(w.word).includes(key) || w.meaning.toLowerCase().includes(late.trim().toLowerCase())).sort((a, b) => Number(squash(b.word).startsWith(key)) - Number(squash(a.word).startsWith(key))) : words), [words, key, late]);
  const has = new Set(list.map((w) => letterOf(w.word)));
  const groups = key ? [{ l: '', items: list }] : LETTERS.filter((l) => has.has(l)).map((l) => ({ l, items: list.filter((w) => letterOf(w.word) === l) }));
  return (
    <div className="g-gloss">
      <div className="g-gloss-bar no-print">
        <label className="g-search"><Search className="icon" aria-hidden /><span className="sr">Find a word</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a word" autoComplete="off" /></label>
        <nav aria-label="Jump to a letter" hidden={!!key}>{LETTERS.map((l) => (has.has(l) ? <a key={l} href={`#${anchor(l)}`}>{l}</a> : <span key={l} aria-hidden>{l}</span>))}</nav>
      </div>
      <p className="sr" aria-live="polite">{key && plural(list.length, 'word')}</p>
      {groups.map(({ l, items }) => (
        <section key={l || 'found'} id={l ? anchor(l) : undefined}>
          {l ? <h2>{l}</h2> : <h2 className="g-found">{items.length ? plural(items.length, 'word') : 'No such word here'}</h2>}
          <dl>
            {items.map((w) => (
              <div key={w.id} id={w.id}>
                <dt>{w.word}</dt>
                <dd>{w.meaning}{w.more && <a className="link" href={url(`/guide/${w.more.slug}/`)}>{w.more.label} <ArrowRight className="icon" aria-hidden /></a>}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {!list.length && <p>Try the first letters only. If a word is missing, tell us on GitHub and we will add it.</p>}
    </div>
  );
}
