/** Turns the HTML that Markdown makes into the HTML this site shows. Runs at build time only. */
import type { CollectionEntry } from 'astro:content';
import { url } from '@/lib/pictures';

export type Entry = CollectionEntry<'guide'>;
export const slugify = (s: string) => s.toLowerCase().replace(/<[^>]+>|&[a-z#\d]+;/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const FIGURE = /^(about |up to |over |almost )?(AED )?[\d.,]+( ?(km|%|mm|kWh|litres?|years?|months?))?$/i;

/** Scrolls inside its own box on a phone, reads out what it is, and lines up columns of figures. */
function table(html: string, title: string) {
  const rows = [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<(t[hd])[^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => c[2]));
  const [head, ...body] = rows, share = head.map((_, i) => (i ? body.filter((r) => FIGURE.test(text(r[i] ?? ''))).length / body.length : 1));
  // columns that belong together, such as two quotes, are lined up the same way
  const together = share.every((s) => s >= 0.4), figures = share.map((s, i) => i > 0 && (together || s >= 0.7));
  const cls = (i: number) => (figures[i] ? ' class="n"' : '');
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="Table: ${esc(title)}"><table><thead><tr>${head.map((c, i) => (text(c) ? `<th scope="col"${cls(i)}>${c}</th>` : '<td></td>')).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c, i) => (i ? `<td${cls(i)}>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
/** Pages of this site that the articles mention by name. The first mention becomes a link. */
const MENTIONS: [RegExp, string][] = [[/\bPrice check page\b/, '/price-check/'], [/\brunning costs calculator\b/, '/costs/'], [/\beach brand(?:'|\u2019)s page\b/, '/brands/'], [/\bour standard score\b/, '/scores/']];
const linked = (html: string) => MENTIONS.reduce((h, [find, path]) => h.replace(find, (m) => `<a href="${url(path)}">${m}</a>`), html);
export interface Article { html: string; tasks: number; words: number; minutes: number; toc: { id: string; text: string }[] }
export function article(e: Entry): Article {
  let html = e.rendered?.html ?? '', tasks = 0, last = e.data.title;
  const headings = (e.rendered?.metadata?.headings ?? []) as { depth: number; slug: string; text: string }[];
  const words = text(html).split(' ').length, used = new Set<string>();
  html = html.replace(/<h2[^>]*>([\s\S]*?)<\/h2>|<table>[\s\S]*?<\/table>|<ul class="contains-task-list">[\s\S]*?<\/ul>/g, (m, h2: string | undefined) => {
    if (h2 != null) { last = text(h2); return m; }
    if (m.startsWith('<table')) return table(m, last);
    const items = [...m.matchAll(/<li class="task-list-item"><input[^>]*>([\s\S]*?)<\/li>/g)].map((x) => {
      let id = slugify(x[1]).slice(0, 48);
      while (used.has(id)) id += '-2';
      used.add(id);
      tasks++;
      return `<li><label class="tick"><input type="checkbox" data-task="${id}"><span>${x[1].trim()}</span></label></li>`;
    });
    return `<div class="g-check" data-check><ul>${items.join('')}</ul><p class="g-check-bar no-print"><span data-count aria-live="polite">${items.length} to tick</span><button type="button" class="text-btn" data-print>Print</button><button type="button" class="text-btn" data-clear hidden>Untick all</button></p></div>`;
  });
  // a price never breaks across two lines
  html = html.replace(/\bAED (?=\d)/g, 'AED&nbsp;');
  // "Minutes 4 to 7: sit in the back." is a small heading inside a list
  html = html.replace(/<li>(Minutes \d+ to \d+: [^.<]+\.)/g, '<li><strong>$1</strong>');
  return { html: linked(html), tasks, words, minutes: Math.max(1, Math.round(words / 200)), toc: headings.filter((h) => h.depth === 2).map((h) => ({ id: h.slug, text: h.text })) };
}

export interface Section { id: string; title: string; text: string }
/** The article in pieces, for the search box. */
export function sections(e: Entry): Section[] {
  const parts = (e.rendered?.html ?? '').split(/(?=<h2)/);
  return parts.map((p) => { const h = p.match(/<h2 id="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/); return { id: h?.[1] ?? '', title: h ? text(h[2]) : '', text: text(p.replace(/<h2[\s\S]*?<\/h2>/, '').replace(/<\/(td|th|li|p)>/g, ' ')) }; }).filter((s) => s.text);
}

export interface Word { id: string; word: string; meaning: string; more?: { slug: string; label: string } }
const MORE: Record<string, [string, string]> = {
  'real-range': ['CLTC|NEDC|WLTP|WLTC', 'Why the poster range is too high'], charging: ['CCS2|GB/T|Type 2|Wallbox|DC fast charging|800V|kWh', 'Charging at home and on the road'], imports: ['GCC spec|Grey import|VIN', 'China-spec imports'],
  'summer-heat': ['LFP|NMC|SOH', 'Batteries in the heat'], insurance: ['Agency repair', 'Insuring a Chinese car'], resale: ['Depreciation|Residual value', 'Which cars hold their value'], software: ['OTA|NOA|Apple CarPlay|Android Auto|ADAS|Lidar', 'Screens, CarPlay and updates'],
  'seven-seats': ['ISOFIX|Wheelbase', 'Seven seats: who really fits'], space: ['Frunk', 'Boot litres, explained'], warranty: ['Warranty|Wear and tear', 'What a warranty really covers'], 'which-power': ['HEV|PHEV|EREV|BEV|ICE', 'Choosing the kind of power'],
};
const moreOf = (w: string) => { const hit = Object.entries(MORE).find(([, [list]]) => list.split('|').includes(w)); return hit && { slug: hit[0], label: hit[1][1] }; };
export const wordsOf = (e: Entry): Word[] => [...(e.body ?? '').matchAll(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm)].map((m) => ({ word: m[1], meaning: m[2] })).filter((w) => w.word !== 'Word' && !/^-+$/.test(w.word)).map((w) => ({ id: slugify(w.word), word: w.word, meaning: w.meaning.replace(/'/g, '\u2019'), more: moreOf(w.word) }));

export const GROUPS = ['Before you buy', 'Money', 'Electric and hybrid', 'After you buy'] as const;
/** In reading order: by group, then by the order inside it. The glossary comes last. */
export const inOrder = (all: Entry[]) => [...all].sort((a, b) => (a.id === 'glossary' ? 1 : b.id === 'glossary' ? -1 : 0) || GROUPS.indexOf(a.data.group) - GROUPS.indexOf(b.data.group) || a.data.order - b.data.order);
