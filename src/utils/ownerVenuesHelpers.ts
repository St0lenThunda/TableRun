/**
 * @file ownerVenuesHelpers.ts
 * @description Pure filtering, pinning, pagination, and O(1) hardware indexing helpers
 * for scaling Owner Admin venue directories to hundreds of venues.
 */

import type { HardwareDevice, VenueProfile } from '../types/owner';

export interface VenueDirectoryFilter {
  query?: string;
  tier?: string;
  status?: string;
  kitId?: string;
  pinnedIds?: string[];
}

/**
 * Builds an O(1) lookup map of deployed hardware stick counts keyed by venueId.
 */
export function buildStickCountMap(hardwareList: HardwareDevice[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const device of hardwareList) {
    if (!device.venueId) continue;
    counts.set(device.venueId, (counts.get(device.venueId) ?? 0) + 1);
  }
  return counts;
}

/**
 * Filters venues by search query, tier, status, and league kit, placing pinned favorites first.
 */
export function filterAndSortVenues(
  venues: VenueProfile[],
  filter: VenueDirectoryFilter,
): VenueProfile[] {
  const q = (filter.query || '').trim().toLowerCase();
  const tier = filter.tier || 'ALL';
  const status = filter.status || 'ALL';
  const kitId = filter.kitId || 'ALL';
  const pinnedSet = new Set(filter.pinnedIds || []);

  const filtered = venues.filter((v) => {
    if (tier !== 'ALL' && v.licenseTier !== tier) return false;
    if (status !== 'ALL' && v.subscriptionStatus !== status) return false;
    if (kitId !== 'ALL' && (v.leagueKitId || 'champs-8ball-10pt') !== kitId) return false;
    if (q) {
      const hay = `${v.name} ${v.slug} ${v.address || ''} ${v.contactName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (pinnedSet.size === 0) return filtered;

  return [...filtered].sort((a, b) => {
    const aPinned = pinnedSet.has(a.id) ? 0 : 1;
    const bPinned = pinnedSet.has(b.id) ? 0 : 1;
    return aPinned - bPinned;
  });
}

/**
 * Slices a filtered venue list into a deterministic page window.
 */
export function paginateVenues(
  venues: VenueProfile[],
  page: number,
  pageSize: number = 25,
): { items: VenueProfile[]; currentPage: number; totalPages: number } {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(venues.length / safeSize));
  const currentPage = Math.max(1, Math.min(totalPages, page));
  const start = (currentPage - 1) * safeSize;
  return {
    items: venues.slice(start, start + safeSize),
    currentPage,
    totalPages,
  };
}
