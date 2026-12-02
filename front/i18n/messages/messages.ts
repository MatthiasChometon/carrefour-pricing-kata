import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import type { Locale } from '../routing';

/** English is the reference catalogue: every other locale must have exactly its shape. */
export type Messages = typeof en;

/** Statically imported catalogues: no dynamic key, no runtime file lookup. */
export const messages: Record<Locale, Messages> = { en, fr };
