/**
 * @file schema.ts
 * @description Compile-time i18n message schema and bidirectional key parity check
 * between English (`en.json`) and Spanish (`es.json`) message catalogs.
 */

import en from '../locales/en.json';
import es from '../locales/es.json';

/**
 * Canonical typed message catalog schema derived from `src/locales/en.json`.
 */
export type MessageSchema = typeof en;

/**
 * Recursive dot-delimited leaf key union derived from `MessageSchema`.
 */
type LeafKeyPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends Record<string, unknown>
    ? LeafKeyPaths<T[K], Prefix extends '' ? K : `${Prefix}.${K}`>
    : Prefix extends ''
      ? K
      : `${Prefix}.${K}`;
}[keyof T & string];

/**
 * Union of all valid dot-delimited translation keys in `MessageSchema`.
 */
export type MessageKey = LeafKeyPaths<MessageSchema>;

/**
 * Supported application locales (`'en'` = English, `'es'` = Spanish).
 */
export type SupportedLocale = 'en' | 'es';

/**
 * Ordered list of supported locales rendered in language selectors.
 */
export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['en', 'es'] as const;

/**
 * Default fallback locale when no explicit preference or browser hint matches.
 */
export const DEFAULT_LOCALE: SupportedLocale = 'en';

type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;

/**
 * Compile-time bidirectional key parity guard.
 * Fails `vue-tsc -b` and `tsc --noEmit` immediately if `en.json` and `es.json` diverge.
 */
export const SCHEMA_PARITY_OK: AssertEqual<typeof en, typeof es> = true;
