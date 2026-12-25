/** Finding cars and brands by what people type. "ti7", "Ti 7" and "byd ti" all find the BYD Ti 7, and so does "بي واي دي تي آي 7". */

/** Arabic letters that people use for one another, and the extra ones some keyboards have. */
const SAME: Record<string, string> = { ة: 'ه', ى: 'ي', ی: 'ي', ک: 'ك', گ: 'ج', چ: 'تش', پ: 'ب', ڤ: 'ف' };
/** Letters and digits only. Latin letters lose their accents, Arabic ones their hamza and vowel marks, and Arabic digits become 0 to 9. */
export const squash = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[ةىیکگچپڤ]/g, (c) => SAME[c]).replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15)).replace(/[^a-z0-9ا-غف-ي]/g, '');
const ARABIC = /[ا-غف-ي]/;

/** How names are written in Arabic, the most common way first. Brands first, then the models people ask for by name. */
export const SPELLED: Record<string, string> = {
  aito: 'أيتو، آيتو', arcfox: 'أرك فوكس', avatr: 'أفاتار، أفاتر', baic: 'بايك، بيك', bestune: 'بيستون، بستون، بيستيون', byd: 'بي واي دي', changan: 'شانجان، تشانجان، شانغان، تشانغان', chery: 'شيري، تشيري',
  deepal: 'ديبال، ديب آل', denza: 'دينزا، دنزا', dfsk: 'دي إف إس كي، دي إف إس كاي', dongfeng: 'دونغ فنغ، دونج فينج، دونغ فينغ، دونج فنج', exeed: 'إكسيد', forthing: 'فورثينج، فورثينغ، فورتينج، فورتينغ', gac: 'جي أيه سي، جي أي سي',
  geely: 'جيلي', gwm: 'جي دبليو إم، جريت وول، غريت وول، جريت وال', haval: 'هافال', tank: 'تانك', wey: 'واي، وي', hongqi: 'هونشي، هونغ تشي، هونج تشي، هونغكي', icaur: 'آي كار، آي كاور', im: 'آي إم', jac: 'جاك، جيه أيه سي', jetour: 'جيتور، جتور',
  kaiyi: 'كايي، كاي يي', leapmotor: 'ليب موتور', lepas: 'ليباس', li: 'لي', auto: 'أوتو', livan: 'ليفان', lynk: 'لينك', co: 'كو، وكو، آند كو', maxus: 'ماكسوس، ماكسيس، ماكساس', mg: 'إم جي', mhero: 'إم هيرو', nio: 'نيو',
  omoda: 'أومودا، أمودا', jaecoo: 'جايكو، جيكو', rely: 'ريلاي، ريلي', roewe: 'روي، رويوي', rox: 'روكس', skywell: 'سكاي ويل', smart: 'سمارت', soueast: 'سوإست، ساوايست، ساوث إيست', vgv: 'في جي في', voyah: 'فويا، فوياه', xiaomi: 'شاومي',
  xpeng: 'إكس بينج، إكس بينغ، إكس بنج، إكس بنغ', yangwang: 'يانج وانج، يانغ وانغ', zeekr: 'زيكر', aion: 'أيون', hyptec: 'هايبتك', riddara: 'ريدارا', great: 'جريت، غريت', wall: 'وول، وال', sinotruk: 'سينوتراك',
  alsvin: 'السفن', arrizo: 'أريزو', atto: 'أتو', coolray: 'كولراي', cityray: 'سيتي راي', cyberster: 'سايبرستر', dashing: 'داشينج، داشينغ', dream: 'دريم', eado: 'إيدو', emgrand: 'إمجراند', empow: 'إمباو، إمباور', emzoom: 'إمزوم', free: 'فري', friday: 'فرايدي',
  han: 'هان', hybrid: 'هايبرد، هجين', jolion: 'جوليون', mage: 'ميج', max: 'ماكس', monjaro: 'مونجارو', okavango: 'أوكافانجو، أوكافانغو', plus: 'بلس', poer: 'باور', preface: 'بريفيس', pro: 'برو', seal: 'سيل', sealion: 'سيليون، سي ليون', shark: 'شارك', song: 'سونج، سونغ',
  starray: 'ستاراي', tiggo: 'تيجو، تيغو', traveller: 'ترافلر', uni: 'يوني', wingle: 'وينجل',
};
/** The letters of names such as T2, HS5 and ZS, the way they are said. */
const LETTERS: Record<string, string> = { a: 'اي', b: 'بي', c: 'سي', d: 'دي', e: 'اي', f: 'اف', g: 'جي', h: 'اتش', i: 'اي', j: 'جي', k: 'كي', l: 'ال', m: 'ام', n: 'ان', o: 'او', p: 'بي', q: 'كيو', r: 'ار', s: 'اس', t: 'تي', u: 'يو', v: 'في', w: 'دبليو', x: 'اكس', y: 'واي', z: 'زد' };
/** Each way to say one word, cut into its parts: "hs5" is said as three. */
const said = (word: string): string[][] =>
  SPELLED[word]?.split('،').map((w) => w.trim().split(' ').map(squash)) ?? (/^([a-z]{0,3}\d+[a-z]?|[a-z]{1,3})$/.test(word) ? [word.match(/[a-z]|\d+/g)!.map((x) => LETTERS[x] ?? x)] : []);

const cache = new Map<string, string[][]>();
/** A name the way it is said in Arabic. Each way is a list: the whole name, then the rest of it from its second part on, and so on, because a search has to begin where a word begins. A short letter inside a word is no beginning, or "كيا" (Kia) would find the last letter of DFSK. */
function spoken(text: string): string[][] {
  let out = cache.get(text);
  if (!out) {
    const words = text.toLowerCase().normalize('NFKD').split(/[^a-z0-9]+/).map(said).filter((w) => w.length);
    out = Array.from({ length: Math.max(0, ...words.map((w) => w.length)) }, (_, i) => { const parts = words.flatMap((w) => w[Math.min(i, w.length - 1)].map((x, n) => ({ x, begins: !n || x.length > 2 || /\d/.test(x) }))); return parts.flatMap((p, n) => (p.begins ? [parts.slice(n).map((q) => q.x).join('')] : [])); });
    cache.set(text, out);
  }
  return out;
}
/** Where the typed letters turn up in a name: 2 at the start, 1 further on, 0 nowhere. */
function place(text: string, typed: string): 0 | 1 | 2 {
  const s = squash(typed), plain = squash(text);
  if (plain.startsWith(s)) return 2;
  if (plain.includes(s)) return 1;
  if (!ARABIC.test(s)) return 0;
  const at = spoken(text).reduce<0 | 1 | 2>((best, way) => (way[0].startsWith(s) ? 2 : best || (way.some((x) => x.startsWith(s)) ? 1 : 0)), 0);
  // "the Jetour"
  return at || (s.startsWith('ال') && s.length > 4 ? place(text, s.slice(2)) : 0);
}
const everyWord = (text: string, typed: string) => typed.split(/\s+/).every((w) => place(text, w) > 0);

/** How well a car's name fits what was typed: 3 in the name, 2 with the brand, 1 all the words somewhere, 0 not at all. Signs alone fit nothing. */
export function nameFit(name: string, brand: string, typed: string): 0 | 1 | 2 | 3 {
  if (!squash(typed)) return typed.trim() ? 0 : 3;
  const all = `${name} ${brand}`;
  return place(name, typed) ? 3 : place(all, typed) ? 2 : everyWord(all, typed) ? 1 : 0;
}
/** The same for the search windows, where a higher number is shown first: 1 at the start, 0.8 further on, 0.6 all the words somewhere, 0 not at all. */
export function rank(value: string, typed: string): number {
  if (!squash(typed)) return typed.trim() ? 0 : 1;
  const at = place(value, typed);
  return at === 2 ? 1 : at ? 0.8 : everyWord(value, typed) ? 0.6 : 0;
}
