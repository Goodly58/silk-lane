/** Dates in our notes are written as "2026-10". This writes them out for reading, with a capital at the start. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const QUARTER = ['first', 'second', 'third', 'fourth'];
export function plain(text: string | null | undefined): string {
  const t = (text ?? '').trim()
    .replace(/\b(20\d\d)-(0[1-9]|1[0-2])-(\d\d)\b/g, (_, y, m, d) => `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`)
    .replace(/\b(20\d\d)-(0[1-9]|1[0-2])(?![\d-])/g, (_, y, m) => `${MONTHS[Number(m) - 1]} ${y}`);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** The same, as a full sentence. */
export const sentence = (text: string | null | undefined) => { const t = plain(text); return !t || /[.!?]$/.test(t) ? t : `${t}.`; };
/** A short phrase for lists of good and bad points. */
export const phrase = (text: string) => plain(text).replace(/\.$/, '');

export interface Dated { /** "October 2026", or "" when the note has no date */ when: string; /** sorts newest first */ key: string; text: string }
/** Splits "2026-10: something" into the date and the note. */
export function dated(note: string): Dated {
  const m = note.match(/^(20\d\d)-(0[1-9]|1[0-2])(?:-(\d\d))?(?![\d/])\s*:?\s*/);
  if (m) return { when: `${m[3] ? `${Number(m[3])} ` : ''}${MONTHS[Number(m[2]) - 1]} ${m[1]}`, key: `${m[1]}-${m[2]}-${m[3] ?? '15'}`, text: sentence(note.slice(m[0].length)) };
  const y = note.match(/^(20\d\d)(?:[ -]?(H[12]|Q[1-4]|FY))?\s*:\s*/);
  if (y) return { when: y[2] && y[2] !== 'FY' ? `${y[2] === 'H1' ? 'First half' : y[2] === 'H2' ? 'Second half' : `${QUARTER[Number(y[2][1]) - 1].replace(/^./, (c) => c.toUpperCase())} quarter`} of ${y[1]}` : y[1], key: `${y[1]}-${y[2] === 'H1' ? '06' : '12'}-31`, text: sentence(note.slice(y[0].length)) };
  const r = note.match(/^(20\d\d)[-\u2013](\d\d)\s*:\s*/);
  if (r) return { when: `${r[1]} to 20${r[2]}`, key: `20${r[2]}-12-31`, text: sentence(note.slice(r[0].length)) };
  return { when: '', key: '', text: sentence(note) };
}
export const timeline = (notes: string[] = []) => notes.map(dated).sort((a, b) => b.key.localeCompare(a.key));
