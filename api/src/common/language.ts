import type { Language } from '../db/schema.js';

/** Telegram's language code to one of ours. */
export function languageOf(code: string | undefined): Language {
  return code === undefined || code.startsWith('uk') ? 'uk' : 'en';
}
