import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { read } from '../lib/storage';
import { en, type Strings } from './en';
import { es } from './es';

export type Language = 'en' | 'es';

export const strings: Record<Language, Strings> = { en, es };

export function initialLanguage(): Language {
  const saved = read('trainle:language');
  if (saved === 'en' || saved === 'es') return saved;
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const LanguageContext = createContext<Language>('en');

export function useText(): { t: Strings; language: Language } {
  const language = useContext(LanguageContext);
  return { t: strings[language], language };
}
