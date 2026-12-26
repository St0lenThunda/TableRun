/**
 * @file ownerVenuesHelpers.test.ts
 * @description Unit tests for multi-hundred-venue scaling helpers (O(1) stick counts,
 * search/tier/status/kit filtering, pinned-first sorting, and deterministic pagination).
 */

import { describe, it, expect } from 'vitest';
import {
  buildStickCountMap,
  filterAndSortVenues,
  paginateVenues,
} from '../ownerVenuesHelpers';
import type { HardwareDevice, VenueProfile } from '../../types/owner';

function makeVenue(idx: number, overrides: Partial<VenueProfile> = {}): VenueProfile {
  return {
    id: `venue-${idx}`,
    name: `Pool Hall ${idx}`,
    slug: `pool-hall-${idx}`,
    address: idx % 2 === 0 ? 'Austin, TX' : 'Chicago, IL',
    contactName: `Manager ${idx}`,
    tableInventory: [],
    licenseTier: idx % 3 === 0 ? 'TOURNAMENT_PRO' : 'COMMERCIAL_ROOM',
    monthlyFee: 42,
    subscriptionStatus: idx % 5 === 0 ? 'TRIAL' : 'ACTIVE',
    leagueKitId: idx % 2 === 0 ? 'bca-8ball-standard' : 'champs-8ball-10pt',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    ...overrides,
  };
}

describe('ownerVenuesHelpers (hundreds-of-venues scaling)', () => {
  it('builds an O(1) stick count map keyed by venueId', () => {
    const hardware = [
      { id: 'h1', venueId: 'venue-1' },
      { id: 'h2', venueId: 'venue-1' },
      { id: 'h3', venueId: 'venue-2' },
      { id: 'h4', venueId: '' },
    ] as unknown as HardwareDevice[];

    const counts = buildStickCountMap(hardware);
    expect(counts.get('venue-1')).toBe(2);
    expect(counts.get('venue-2')).toBe(1);
    expect(counts.get('venue-999')).toBeUndefined();
  });

  it('filters 300 venues by query, tier, status, and kit while sorting pinned venues first', () => {
    const fleet = Array.from({ length: 300 }, (_, i) => makeVenue(i + 1));

    const filtered = filterAndSortVenues(fleet, {
      query: 'Austin',
      tier: 'TOURNAMENT_PRO',
      status: 'ACTIVE',
      kitId: 'bca-8ball-standard',
      pinnedIds: ['venue-288'],
    });

    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered[0].id).toBe('venue-288');
    expect(filtered.every((v) => v.licenseTier === 'TOURNAMENT_PRO')).toBe(true);
    expect(filtered.every((v) => v.leagueKitId === 'bca-8ball-standard')).toBe(true);
  });

  it('paginates 300 venues cleanly into 25-row pages', () => {
    const fleet = Array.from({ length: 300 }, (_, i) => makeVenue(i + 1));

    const p1 = paginateVenues(fleet, 1, 25);
    expect(p1.totalPages).toBe(12);
    expect(p1.items).toHaveLength(25);
    expect(p1.items[0].id).toBe('venue-1');

    const p12 = paginateVenues(fleet, 12, 25);
    expect(p12.currentPage).toBe(12);
    expect(p12.items).toHaveLength(25);
    expect(p12.items[24].id).toBe('venue-300');

    // Out-of-bounds page clamps to totalPages
    const clamped = paginateVenues(fleet, 99, 25);
    expect(clamped.currentPage).toBe(12);
  });
});
