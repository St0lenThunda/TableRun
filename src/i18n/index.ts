/**
 * @file index.ts
 * @description Singleton `vue-i18n` v11 instance (Composition API, offline-bundled JSON),
 * safe SSR-compatible `useAppI18n()` composable, and shared cue-sports formatting helpers.
 */

import type { WritableComputedRef } from 'vue';
import { createI18n, useI18n } from 'vue-i18n';
import en from '../locales/en.json';
import es from '../locales/es.json';
import {
  DEFAULT_LOCALE,
  SCHEMA_PARITY_OK,
  type MessageKey,
  type MessageSchema,
  type SupportedLocale,
} from './schema';

/**
 * Ensures `SCHEMA_PARITY_OK` remains verified at build time.
 */
export const IS_I18N_SCHEMA_VERIFIED: true = SCHEMA_PARITY_OK;

/**
 * Global `vue-i18n` instance with static offline-bundled English and Spanish catalogs.
 */
export const i18n = createI18n<[MessageSchema], SupportedLocale, false>({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: { en, es },
  missingWarn: import.meta.env?.DEV ?? true,
  fallbackWarn: false,
});

/**
 * Strict compile-time translation signature rejecting any key outside `MessageKey`.
 */
export interface StrictTranslate {
  (key: MessageKey): string;
  (key: MessageKey, named: Record<string, unknown>): string;
  (key: MessageKey, plural: number): string;
  (key: MessageKey, plural: number, named: Record<string, unknown>): string;
}

/**
 * Unified strict composer type backed by `MessageSchema` (`en.json` / `es.json`).
 */
export interface AppI18nComposer {
  /** Reactive active locale (`'en'` or `'es'`) */
  locale: WritableComputedRef<SupportedLocale>;
  /** Reactive fallback locale */
  fallbackLocale: WritableComputedRef<SupportedLocale>;
  /** Available bundled locales */
  availableLocales: readonly SupportedLocale[];
  /** Strictly typed translation function rejecting unknown keys at compile time */
  t: StrictTranslate;
}

/**
 * Returns the active `vue-i18n` global composer inside `.vue` `<script setup>` blocks,
 * gracefully falling back to `i18n.global` when legacy SSR component tests mount a
 * standalone `createSSRApp(Component)` without `app.use(i18n)`.
 *
 * @returns Strictly typed `AppI18nComposer` with reactive `locale` and typed `t`
 */
export function useAppI18n(): AppI18nComposer {
  try {
    return useI18n<{ message: MessageSchema }, SupportedLocale>({
      useScope: 'global',
    }) as unknown as AppI18nComposer;
  } catch {
    return i18n.global as unknown as AppI18nComposer;
  }
}

/**
 * Strictly typed translation helper for non-component TypeScript modules (Pinia stores,
 * engines, formatters).
 */
export const t: StrictTranslate = ((...args: [MessageKey, ...unknown[]]) =>
  (i18n.global.t as (...inner: unknown[]) => string)(...args)) as StrictTranslate;

/**
 * Synchronizes the active `vue-i18n` global locale and `<html lang="...">` attribute.
 *
 * @param locale - Target locale (`'en'` or `'es'`)
 */
export function syncI18nLocale(locale: SupportedLocale): void {
  if (i18n.global.locale.value !== locale) {
    i18n.global.locale.value = locale;
  }
  if (typeof document !== 'undefined' && Boolean(document.documentElement)) {
    document.documentElement.lang = locale;
  }
}

/**
 * Discipline translation keys routed through the shared cue-sports glossary and disciplines catalog.
 */
export type DisciplineMessageKey =
  | 'glossary.eightBall'
  | 'glossary.nineBall'
  | 'glossary.tenBall'
  | 'disciplines.straightPool'
  | 'disciplines.onePocket';

/**
 * Translates raw tournament discipline codes (`'8-BALL'`, `'9-BALL'`, `'10-BALL'`,
 * `'STRAIGHT_POOL'`, `'ONE_POCKET'`) via the shared `glossary.*` / `disciplines.*` keys.
 *
 * @param discipline - Raw tournament discipline identifier
 * @param translate - Optional reactive `t` function from `useAppI18n()`
 * @returns Localized human-readable discipline label
 */
export function formatDisciplineLabel(
  discipline: string,
  translate: (key: DisciplineMessageKey) => string = (key) => t(key),
): string {
  switch (discipline) {
    case '8-BALL':
      return translate('glossary.eightBall');
    case '9-BALL':
      return translate('glossary.nineBall');
    case '10-BALL':
      return translate('glossary.tenBall');
    case 'STRAIGHT_POOL':
      return translate('disciplines.straightPool');
    case 'ONE_POCKET':
      return translate('disciplines.onePocket');
    default:
      return discipline;
  }
}

/**
 * Translates generated bracket round names (`'Round 1'`, `'Winners Round 2'`,
 * `'Losers Finals'`, `'Grand Finals Reset'`, `'Semifinals'`, etc.) without mutating
 * underlying bracket engine state.
 *
 * @param rawName - Raw English round name produced by bracket generators
 * @param translate - Optional reactive `t` function from `useAppI18n()`
 * @returns Localized round label or `rawName` if unrecognized
 */
export function formatRoundName(rawName: string, translate: StrictTranslate = t): string {
  const normalized = rawName.trim();
  const lower = normalized.toLowerCase();

  switch (lower) {
    case 'winners finals':
      return translate('bracket.rounds.winnersFinals');
    case 'winners semifinals':
      return translate('bracket.rounds.winnersSemifinals');
    case 'losers finals':
      return translate('bracket.rounds.losersFinals');
    case 'losers semifinals':
      return translate('bracket.rounds.losersSemifinals');
    case 'grand finals reset (sudden death)':
      return translate('bracket.rounds.grandFinalsResetSudden');
    case 'grand finals reset':
      return translate('bracket.rounds.grandFinalsReset');
    case 'grand finals (championship)':
      return translate('bracket.rounds.grandFinalsChamp');
    case 'grand finals':
      return translate('bracket.rounds.grandFinals');
    case 'finals':
      return translate('bracket.rounds.finals');
    case 'championship':
      return translate('bracket.rounds.championship');
    case 'semifinals':
      return translate('bracket.rounds.semifinals');
    case 'quarterfinals':
      return translate('bracket.rounds.quarterfinals');
    case 'round of 16':
      return translate('bracket.rounds.roundOf16');
    case 'round of 32':
      return translate('bracket.rounds.roundOf32');
    default:
      break;
  }

  const winnersMatch = /^winners\s+round\s+(\d+)$/i.exec(normalized);
  if (winnersMatch) {
    return translate('bracket.rounds.winnersRoundN', { n: winnersMatch[1] });
  }

  const losersMatch = /^losers\s+round\s+(\d+)$/i.exec(normalized);
  if (losersMatch) {
    return translate('bracket.rounds.losersRoundN', { n: losersMatch[1] });
  }

  const roundMatch = /^round\s+(\d+)$/i.exec(normalized);
  if (roundMatch) {
    return translate('bracket.rounds.roundN', { n: roundMatch[1] });
  }

  return rawName;
}

/**
 * Translates raw tournament format codes (`'DOUBLE_ELIMINATION'`, `'SINGLE_ELIMINATION'`)
 * into localized display labels.
 *
 * @param format - Raw bracket format identifier
 * @param translate - Optional reactive `t` function from `useAppI18n()`
 * @returns Localized format label or `format` if unrecognized
 */
export function formatMatchFormatLabel(format: string, translate: StrictTranslate = t): string {
  switch (format) {
    case 'DOUBLE_ELIMINATION':
      return translate('display.doubleElimination');
    case 'SINGLE_ELIMINATION':
      return translate('display.knockout');
    default:
      return format;
  }
}

/**
 * Translates payout and Calcutta placement tier labels (`'1st Place'`, `'5th-6th Place'`,
 * `'Winners Round 2'`, `'Losers Round 1'`, etc.) while keeping payout engine data intact.
 *
 * @param label - Raw placement or round label from payout/Calcutta engines
 * @param translate - Optional reactive `t` function from `useAppI18n()`
 * @returns Localized placement label or `label` if unrecognized
 */
export function formatPlacementLabel(label: string, translate: StrictTranslate = t): string {
  const normalized = label.trim();
  const lower = normalized.toLowerCase();

  switch (lower) {
    case '1st place':
      return translate('payout.placeFormat.firstPlace');
    case '2nd place':
      return translate('payout.placeFormat.secondPlace');
    case '3rd place':
      return translate('payout.placeFormat.thirdPlace');
    case '4th place':
      return translate('payout.placeFormat.fourthPlace');
    case '5th place':
      return translate('payout.placeFormat.fifthPlace');
    case '5th / 6th place':
    case '5th-6th place':
      return translate('payout.placeFormat.fifthSixthPlace');
    case '7th / 8th place':
    case '7th-8th place':
      return translate('payout.placeFormat.seventhEighthPlace');
    case '9th – 12th place':
    case '9th - 12th place':
    case '9th-12th place':
      return translate('payout.placeFormat.ninthTwelfthPlace');
    default:
      break;
  }

  const nthMatch = /^(\d+(?:st|nd|rd|th))\s+place$/i.exec(normalized);
  if (nthMatch) {
    return translate('payout.placeFormat.nthPlace', { place: nthMatch[1] });
  }

  const formattedRound = formatRoundName(normalized, translate);
  return formattedRound !== normalized ? formattedRound : label;
}

export type { MessageKey, MessageSchema, SupportedLocale } from './schema';
export { SUPPORTED_LOCALES, DEFAULT_LOCALE, SCHEMA_PARITY_OK } from './schema';
export {
  DEVICE_LOCALE_STORAGE_KEY,
  TV_DISPLAY_LOCALE_STORAGE_KEY,
  normalizeLocale,
  readUrlLangParam,
  resolveDeviceLocale,
  resolveDisplayLocale,
  resolveEffectiveLocale,
} from './localeResolution';
export type { EffectiveLocaleState } from './localeResolution';
