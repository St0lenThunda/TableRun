/**
 * @file tournamentSetupHelpers.ts
 * @description Helper utilities for TournamentSetupModal default titles and locale-aware day naming.
 */

import type { GameDiscipline } from '../../types/bracket';
import { formatDisciplineLabel, type SupportedLocale, type StrictTranslate } from '../../i18n';

/**
 * Generates an engaging default tournament title incorporating the localized day of the week
 * and localized cue-sports discipline name.
 *
 * @param discipline - Selected game discipline
 * @param locale - Active UI locale (`'en'` or `'es'`)
 * @param translate - Reactive `t` translator function
 * @returns Localized default tournament title
 */
export function getDefaultTournamentName(
  discipline: GameDiscipline,
  locale: SupportedLocale,
  translate: StrictTranslate,
): string {
  const intlLocale = locale === 'es' ? 'es-ES' : 'en-US';
  const dayName = new Intl.DateTimeFormat(intlLocale, { weekday: 'long' }).format(new Date());
  const discName = formatDisciplineLabel(discipline, translate);
  return translate('setup.defaultTourneyName', { day: dayName, discipline: discName });
}
