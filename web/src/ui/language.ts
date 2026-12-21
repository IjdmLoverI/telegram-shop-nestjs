import { useSyncExternalStore } from 'react';

export type Language = 'uk' | 'en';
export type Text = Record<Language, string>;

const KEY = 'language';
const listeners = new Set<() => void>();
let current: Language = stored() ?? (navigator.language.startsWith('uk') ? 'uk' : 'en');
document.documentElement.lang = current;

function stored(): Language | null {
  const value = localStorage.getItem(KEY);
  return value === 'uk' || value === 'en' ? value : null;
}

export const languageWasChosen = () => stored() !== null;
export const getLanguage = () => current;

export function setLanguage(language: Language, remember = true): void {
  current = language;
  document.documentElement.lang = language;
  if (remember) localStorage.setItem(KEY, language);
  for (const listener of listeners) listener();
}

export function useLanguage(): Language {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getLanguage);
}
