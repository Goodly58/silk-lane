/** Which brands belong together. Read from the "group" line in data/brands, so a new brand finds its own family. */
import type { RawBrand } from '@/lib/types';

export interface Family { id: string; name: string; about: string }
const FAMILIES: (Family & { test: RegExp; not?: RegExp })[] = [
  { id: 'seres', name: 'Seres', test: /\bSeres\b/i, about: 'Seres Group is listed in Shanghai and Hong Kong. It builds AITO cars with Huawei, and owns the older DFSK.' },
  { id: 'chery', name: 'Chery family', test: /\bChery\b/i, about: 'Chery is listed in Hong Kong and backed by the city of Wuhu and Anhui province. The group sold 2.8 million cars in 2025. Its brands often share engines and batteries.' },
  { id: 'geely', name: 'Geely family', test: /\bGeely\b/i, about: 'Geely Holding is private and profitable, and sold over 3 million cars in 2025. It owns some of these brands fully and shares others with a partner.' },
  { id: 'byd', name: 'BYD family', test: /\bBYD\b/, about: 'BYD is the largest maker of plug-in cars in the world. Denza and Yangwang are its more expensive brands. Al-Futtaim looks after all three here.' },
  { id: 'saic', name: 'SAIC family', test: /\bSAIC\b/, about: 'SAIC belongs to the city of Shanghai. The group sold 4.5 million cars in 2025. Each of its brands has a different dealer here.' },
  { id: 'changan', name: 'Changan family', test: /\bChangan\b/i, about: 'Changan belongs to the central government of China. It holds a smaller share of Avatr than of Deepal.' },
  { id: 'dongfeng', name: 'Dongfeng family', test: /\bDongfeng\b/i, about: 'Dongfeng belongs to the central government of China. Its brands have different dealers here, so service differs a lot.' },
  { id: 'gwm', name: 'GWM family', test: /\bGreat Wall\b/i, about: 'Great Wall Motor is private and profitable. Haval and Tank are sold here by one dealer and WEY by another. They share engines and parts, so we list them together.' },
  { id: 'baic', name: 'BAIC family', test: /\bBAIC\b/, not: /no current equity link/i, about: 'BAIC belongs to the city of Beijing. Arcfox is its electric brand.' },
  { id: 'faw', name: 'FAW family', test: /\bFAW Group\b/, about: 'FAW is the oldest state carmaker in China and belongs to the central government. Hongqi is its luxury brand.' },
  { id: 'gac', name: 'GAC family', test: /\bGAC\b/, about: 'GAC belongs to the city of Guangzhou. Aion and Hyptec are its electric brands. One dealer sells all of them, so we list them together.' },
];
export const ALONE: Family = { id: 'own', name: 'On their own', about: 'These have no sister brand here. Look closely at the company behind each one, and at its dealer.' };
export const familyList: Family[] = [...FAMILIES.map(({ id, name, about }) => ({ id, name, about })), ALONE];
export function familyOf(b: RawBrand): Family {
  const g = b.group ?? '';
  return FAMILIES.find((f) => f.test.test(g) && !f.not?.test(g)) ?? ALONE;
}
/** Brands of which the family owns only a part. Worth saying, because a part-owner can walk away. */
export function shareNote(id: string): string | undefined {
  return { kaiyi: 'Chery owns 18%', livan: 'Geely owns 45%', smart: 'Half Geely, half Mercedes-Benz', avatr: 'Changan owns about 41%', deepal: 'Changan owns 51%', im: 'SAIC owns 54%', lynk: 'Zeekr owns 51%, Geely Auto 49%' }[id];
}
