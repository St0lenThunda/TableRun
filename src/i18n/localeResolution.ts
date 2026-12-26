/**
 * @file localeResolution.ts
 * @description Pure locale normalization and precedence rules separating personal
 * device language from shared venue `#display` Bar TV signage language.
 */

import { DEFAULT_LOCALE, type SupportedLocale } from './schema';

/**
 * `localStorage` key storing the user's explicit personal device language preference.
 * Never overwritten by `#display`, `?lang=`, or remote venue sync payloads.
 */
export const DEVICE_LOCALE_STORAGE_KEY = 'tablerun_device_locale';

/**
 * `localStorage` key storing an explicit local `#display` stick language override.
 * Absent (`null`) unless an operator explicitly selects a language on the TV stick.
 */
export const TV_DISPLAY_LOCALE_STORAGE_KEY = 'tablerun_tv_display_locale';

/**
 * Input state used to resolve the active locale for the current route and mode.
 */
export interface EffectiveLocaleState {
  /** Whether the app is currently rendering the shared Bar TV `#display` route */
  isTvMode: boolean;
  /** Personal device locale governing `#player`, `#bracket`, `#league`, `#owner`, `#swarm`, `/` */
  deviceLocale: SupportedLocale;
  /** Explicit local TV stick override (`null` when unset) */
  tvDisplayLocale: SupportedLocale | null;
  /** Venue default TV display locale from `VenueProfile` or remote `SyncPayload` */
  venueDisplayLocale?: SupportedLocale | null;
  /** Transient `?lang=` URL query override */
  urlLang?: SupportedLocale | null;
}

/**
 * Normalizes a raw locale string (e.g., `'es-MX'`, `'EN_US'`, `'es'`) into a supported locale.
 *
 * @param raw - Raw BCP-47 tag, query param, or storage string
 * @returns Normalized `'en' | 'es'`, or `null` when unrecognized or empty
 */
export function normalizeLocale(raw: string | null | undefined): SupportedLocale | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  if (trimmed === 'es' || trimmed.startsWith('es-') || trimmed.startsWith('es_')) {
    return 'es';
  }
  if (trimmed === 'en' || trimmed.startsWith('en-') || trimmed.startsWith('en_')) {
    return 'en';
  }
  return null;
}

/**
 * Reads an optional `?lang=` override from `window.location.search` or hash query string
 * (e.g., `?lang=es#display` or `#display?lang=es`).
 *
 * @param search - URL search string (e.g., `window.location.search`)
 * @param hash - URL hash string (e.g., `window.location.hash`)
 * @returns Normalized locale override, or `null` if absent/invalid
 */
export function readUrlLangParam(search?: string, hash?: string): SupportedLocale | null {
  if (search) {
    try {
      const searchLang = normalizeLocale(new URLSearchParams(search).get('lang'));
      if (searchLang) return searchLang;
    } catch {
      // Ignore malformed search query strings
    }
  }
  if (hash && hash.includes('?')) {
    try {
      const hashQuery = hash.slice(hash.indexOf('?') + 1);
      const hashLang = normalizeLocale(new URLSearchParams(hashQuery).get('lang'));
      if (hashLang) return hashLang;
    } catch {
      // Ignore malformed hash query strings
    }
  }
  return null;
}

/**
 * Resolves the personal device locale using the priority chain:
 * explicit `tablerun_device_locale` > `navigator.language` > `'en'`.
 *
 * @param options - Optional explicit overrides for deterministic testing
 * @returns Resolved personal device locale (`'en'` or `'es'`)
 */
export function resolveDeviceLocale(options?: {
  stored?: string | null;
  navigatorLang?: string | null;
}): SupportedLocale {
  const hasStoredOption = options !== undefined && 'stored' in options;
  let rawStored: string | null | undefined = options?.stored;

  if (!hasStoredOption && typeof localStorage !== 'undefined') {
    try {
      rawStored = localStorage.getItem(DEVICE_LOCALE_STORAGE_KEY);
    } catch {
      rawStored = null;
    }
  }

  const normalizedStored = normalizeLocale(rawStored);
  if (normalizedStored) return normalizedStored;

  const hasNavOption = options !== undefined && 'navigatorLang' in options;
  const rawNav = hasNavOption
    ? options?.navigatorLang
    : typeof navigator !== 'undefined'
      ? navigator.language
      : null;

  const normalizedNav = normalizeLocale(rawNav);
  if (normalizedNav) return normalizedNav;

  return DEFAULT_LOCALE;
}

/**
 * Resolves the shared `#display` Bar TV locale using the priority chain:
 * `?lang=` URL override > explicit local TV stick override > venue default > `'en'`.
 *
 * @param options - Candidate locale sources for `#display` mode
 * @returns Resolved Bar TV display locale (`'en'` or `'es'`)
 */
export function resolveDisplayLocale(options: {
  urlLang?: string | null;
  tvDisplayLocale?: string | null;
  venueDisplayLocale?: string | null;
}): SupportedLocale {
  return (
    normalizeLocale(options.urlLang) ??
    normalizeLocale(options.tvDisplayLocale) ??
    normalizeLocale(options.venueDisplayLocale) ??
    DEFAULT_LOCALE
  );
}

/**
 * Resolves the active effective locale for the application based on whether `#display`
 * Bar TV mode is active or a personal device route is being viewed.
 *
 * @param state - Current route mode and locale state
 * @returns Active locale (`'en'` or `'es'`)
 */
export function resolveEffectiveLocale(state: EffectiveLocaleState): SupportedLocale {
  if (state.isTvMode) {
    return resolveDisplayLocale({
      urlLang: state.urlLang,
      tvDisplayLocale: state.tvDisplayLocale,
      venueDisplayLocale: state.venueDisplayLocale,
    });
  }
  return state.deviceLocale;
}
