/**
 * @file useSport.ts
 * @description Manager composable for querying dynamic sport vocabulary, icons, and feature flags.
 *
 * Implements the "Manager Hook" architectural pattern:
 * Components do not need to know which sport is active or how vocabulary is resolved;
 * they simply call `term('venue')`, `targetPhrase(5)`, or `feature('shotClock')`.
 */

import { computed } from 'vue';
import { useBracketStore } from '../stores/bracketStore';
import { formatDisciplineLabel, useAppI18n } from '../i18n';
import { getSport } from './registry';
import type { SportPack, SportFeatures, SportBrand } from './types';

/**
 * Composable providing reactive, localized access to the currently active Sport Pack.
 *
 * @returns Reactive sport metadata, localized vocabulary helpers, and feature flags
 */
export function useSport() {
  const bracketStore = useBracketStore();
  const { t } = useAppI18n();

  /**
   * Currently active Sport Pack based on active tournament, defaulting to Billiards.
   */
  const activeSport = computed<SportPack>(() => {
    const sportId = (bracketStore.activeTournament as { sportId?: string } | null)?.sportId;
    return getSport(sportId ?? null);
  });

  const isBilliards = computed<boolean>(() => activeSport.value.id === 'billiards');

  /**
   * Resolves localized dynamic terminology for the active sport.
   *
   * @param key - The vocabulary term ('venue' | 'competitor' | 'scoreUnit')
   * @param count - Count for pluralization (default: 1 for singular)
   * @returns Localized noun string (e.g. "Table" / "Mesa" vs "Tables" / "Mesas", "Rack" vs "Racks")
   */
  function term(key: 'venue' | 'competitor' | 'scoreUnit', count: number = 1): string {
    if (isBilliards.value) {
      if (key === 'venue') return count === 1 ? t('common.table') : t('common.tables');
      if (key === 'competitor') return count === 1 ? t('common.player') : t('common.players');
      if (key === 'scoreUnit') return count === 1 ? t('glossary.rack') : t('glossary.racks');
    }
    const pair = activeSport.value.vocabulary[key];
    if (!pair) return key;
    return count === 1 ? pair.one : pair.many;
  }

  /**
   * Formats a localized match win target using the sport's phrasing convention (e.g. "Race to 5").
   *
   * @param target - The target number
   * @returns Localized target phrase
   */
  function targetPhrase(target: number): string {
    if (isBilliards.value) {
      return t('common.raceTo', { count: target });
    }
    return activeSport.value.vocabulary.targetPhrase(target);
  }

  /**
   * Resolves a localized discipline label through the shared cue-sports glossary when in billiards mode.
   *
   * @param disciplineId - Raw discipline identifier (e.g. '8-BALL', '9-BALL')
   * @returns Localized discipline label
   */
  function disciplineLabel(disciplineId: string): string {
    if (isBilliards.value) {
      return formatDisciplineLabel(disciplineId, t);
    }
    return activeSport.value.disciplines.find((d) => d.id === disciplineId)?.label ?? disciplineId;
  }

  /**
   * Localized label for assigned venue (e.g. "Assigned Table" / "Mesa Asignada").
   */
  const assignedVenueLabel = computed<string>(() =>
    isBilliards.value ? t('sport.assignedTable') : activeSport.value.vocabulary.assignedVenueLabel,
  );

  /**
   * Checks whether a specific modular feature is enabled for the active sport.
   *
   * @param flag - The feature flag name ('shotClock' | 'handicap' | 'venueAllocation' | 'liveScoring')
   * @returns True when the feature is enabled
   */
  function feature(flag: keyof SportFeatures): boolean {
    return !!activeSport.value.features[flag];
  }

  /**
   * Active localized branding details for headers and display banners.
   */
  const brand = computed<SportBrand>(() => {
    const raw = activeSport.value.brand;
    if (!isBilliards.value) return raw;
    return {
      ...raw,
      title: t('sport.billiardsTitle'),
      tagline: t('sport.billiardsTagline'),
    };
  });

  return {
    activeSport,
    term,
    targetPhrase,
    disciplineLabel,
    assignedVenueLabel,
    feature,
    brand,
  };
}
