import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'auto';
const KEY = 'silk:theme';
const device = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const listeners = new Set<() => void>();
export function themeChoice(): ThemeChoice {
  try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; }
}
export function setTheme(t: ThemeChoice) {
  try { if (t === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, t); } catch { /* storage is off: the choice lasts for this page */ }
  const go = () => { document.documentElement.dataset.theme = t === 'auto' ? device() : t; listeners.forEach((f) => f()); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('startViewTransition' in document && !calm) document.startViewTransition(go); else go();
}
export const useTheme = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, themeChoice, () => 'auto' as ThemeChoice);
/** Runs before the page is drawn, so the wrong colours never flash. */
export const THEME_SCRIPT = `(()=>{const m=matchMedia('(prefers-color-scheme:dark)'),d=document.documentElement,s=()=>{let t=null;try{t=localStorage.getItem('${KEY}')}catch{}d.dataset.theme=t==='light'||t==='dark'?t:m.matches?'dark':'light'};s();m.addEventListener('change',s);addEventListener('storage',e=>{if(e.key==='${KEY}')s()})})()`;
