import { createContext, use } from 'react';
import { en } from './en.ts';
import { th } from './th.ts';
import type { Text } from './th.ts';

export type { Text };
export type Lang = 'th' | 'en';

export const TEXTS: Record<Lang, Text> = { th, en };

export interface Language {
  lang: Lang;
  t: Text;
  setLang: (lang: Lang) => void;
}

export const LanguageContext = createContext<Language>({ lang: 'th', t: th, setLang: () => {} });
export const useLanguage = (): Language => use(LanguageContext);

/** Thai for phones that are set to Thai or that are in Thailand. */
export function guessLang(): Lang {
  const inThai = navigator.languages.some((language) => language.startsWith('th'));
  return inThai || Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Bangkok' ? 'th' : 'en';
}

export const formatPoints = (points: number): string => points.toLocaleString('en-US');
