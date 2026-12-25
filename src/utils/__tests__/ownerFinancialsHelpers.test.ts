import { describe, it, expect } from 'vitest';
import {
  CATEGORY_DEFAULT_DESCRIPTIONS,
  filterOwnerFinancials,
  computeFinancialSummary,
  resolveVenueName,
} from '../ownerFinancialsHelpers';
import type { OwnerFinancialRecord, VenueProfile } from '../../types/owner';

const venues: VenueProfile[] = [
  {
    id: 'v-1',
    name: "Champ's Billiards",
    slug: 'champs',
    isPrimary: true,
    leagueEnabled: true,
    subscriptionStatus: 'ACTIVE',
    tableInventory: [],
    licenseTier: 'COMMUNITY',
    monthlyFee: 0,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'v-2',
    name: "Joe's Lounge",
    slug: 'joes',
    isPrimary: false,
    leagueEnabled: true,
    subscriptionStatus: 'ACTIVE',
    tableInventory: [],
    licenseTier: 'TOURNAMENT_PRO',
    monthlyFee: 68,
    createdAt: 2,
    updatedAt: 2,
  },
];

const records: OwnerFinancialRecord[] = [
  {
    id: 'r-1',
    venueId: 'v-1',
    date: 1000,
    entryType: 'HARDWARE_KIT_SALE',
    description: CATEGORY_DEFAULT_DESCRIPTIONS.HARDWARE_KIT_SALE,
    amount: 385,
    paymentMethod: 'CASH',
    status: 'PAID',
    referenceNumber: 'REC-001',
  },
  {
    id: 'r-2',
    venueId: 'v-2',
    date: 2000,
    entryType: 'SAAS_SUBSCRIPTION',
    description: CATEGORY_DEFAULT_DESCRIPTIONS.SAAS_SUBSCRIPTION,
    amount: 68,
    paymentMethod: 'ZELLE',
    status: 'PENDING',
    referenceNumber: 'REC-002',
  },
];

describe('ownerFinancialsHelpers', () => {
  it('resolves venue names and filters by search query, venue, category, and status', () => {
    expect(resolveVenueName(venues, 'v-2')).toBe("Joe's Lounge");

    const byVenue = filterOwnerFinancials(records, venues, {
      searchQuery: '',
      venueId: 'v-2',
      category: 'ALL',
      status: 'ALL',
    });
    expect(byVenue).toHaveLength(1);
    expect(byVenue[0].id).toBe('r-2');

    const bySearch = filterOwnerFinancials(records, venues, {
      searchQuery: 'joe',
      venueId: 'ALL',
      category: 'ALL',
      status: 'ALL',
    });
    expect(bySearch).toHaveLength(1);
    expect(bySearch[0].id).toBe('r-2');
  });

  it('computes summary metrics from filtered records', () => {
    const summary = computeFinancialSummary(records);
    expect(summary.totalRevenue).toBe(385);
    expect(summary.hardwareRevenue).toBe(385);
    expect(summary.pendingBalance).toBe(68);
  });
});
