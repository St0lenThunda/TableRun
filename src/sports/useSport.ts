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
import { getSport } from './registry';
import type { SportPack, SportFeatures } from './types';

/**
 * Composable providing reactive access to the currently active Sport Pack.
 */
export function useSport() {
  const bracketStore = useBracketStore();

  /**
   * Currently active Sport Pack based on active tournament, defaulting to Billiards.
   */
  const activeSport = computed<SportPack>(() => {
    const sportId = (bracketStore.activeTournament as { sportId?: string } | null)?.sportId;
    return getSport(sportId ?? null);
  });

  /**
   * Resolves dynamic terminology for the active sport.
   *
   * @param key - The vocabulary term ('venue' | 'competitor' | 'scoreUnit')
   * @param count - Count for pluralization (default: 1 for singular)
   * @returns Formatted noun string (e.g. "Table" vs "Tables", "Rack" vs "Racks")
   */
  function term(key: 'venue' | 'competitor' | 'scoreUnit', count: number = 1): string {
    const pair = activeSport.value.vocabulary[key];
    if (!pair) return key;
    return count === 1 ? pair.one : pair.many;
  }

  /**
   * Formats a match win target using the sport's phrasing convention (e.g. "Race to 5").
   *
   * @param target - The target number
   */
  function targetPhrase(target: number): string {
    return activeSport.value.vocabulary.targetPhrase(target);
  }

  /**
   * Label for assigned venue (e.g. "Assigned Table").
   */
  const assignedVenueLabel = computed<string>(() => activeSport.value.vocabulary.assignedVenueLabel);

  /**
   * Checks whether a specific modular feature is enabled for the active sport.
   *
   * @param flag - The feature flag name ('shotClock' | 'handicap' | 'venueAllocation' | 'liveScoring')
   */
  function feature(flag: keyof SportFeatures): boolean {
    return !!activeSport.value.features[flag];
  }

  /**
   * Active branding details for headers and display banners.
   */
  const brand = computed(() => activeSport.value.brand);

  return {
    activeSport,
    term,
    targetPhrase,
    assignedVenueLabel,
    feature,
    brand,
  };
}
