/**
 * @file ownerSampleSeed.ts
 * @description Sample multi-venue and random commercial ledger seed helper for Owner Admin demos.
 */

import type {
  VenueProfile,
  OwnerFinancialCategory,
  OwnerFinancialRecord,
  OwnerPaymentMethod,
  OwnerTransactionStatus,
} from '../types/owner';
import { CATEGORY_DEFAULT_DESCRIPTIONS } from '../utils/ownerFinancialsHelpers';

export interface OwnerSeedDeps {
  venues: { value: VenueProfile[] };
  activeVenueId: { value: string };
  setActiveVenue: (venueId: string) => void;
  createVenue: (data: Partial<VenueProfile> & { name: string; slug: string }) => Promise<VenueProfile>;
  createFinancialRecord: (
    data: Omit<OwnerFinancialRecord, 'id' | 'venueId' | 'date'> & { date?: number },
  ) => Promise<OwnerFinancialRecord>;
}

/**
 * Seeds 3 sample commercial venues and random matching ledger entries for testing and demos.
 */
export async function runSampleVenuesAndLedgerSeed(
  deps: OwnerSeedDeps,
): Promise<{ venuesAdded: number; recordsAdded: number }> {
  const sampleSpecs: Array<{
    name: string;
    slug: string;
    licenseTier: VenueProfile['licenseTier'];
    monthlyFee: number;
    subscriptionStatus: VenueProfile['subscriptionStatus'];
    leagueEnabled: boolean;
  }> = [
    {
      name: 'Cue & Cushion Lounge',
      slug: 'cue-and-cushion',
      licenseTier: 'COMMERCIAL_ROOM',
      monthlyFee: 42,
      subscriptionStatus: 'ACTIVE',
      leagueEnabled: true,
    },
    {
      name: "Rack 'Em Up Sports Bar",
      slug: 'rack-em-up',
      licenseTier: 'TOURNAMENT_PRO',
      monthlyFee: 68,
      subscriptionStatus: 'DUE',
      leagueEnabled: true,
    },
    {
      name: 'Breaktime Billiards',
      slug: 'breaktime-billiards',
      licenseTier: 'ENTERPRISE_MULTI',
      monthlyFee: 115,
      subscriptionStatus: 'LIFETIME',
      leagueEnabled: false,
    },
  ];

  const categories: Array<{ type: OwnerFinancialCategory; amounts: number[] }> = [
    { type: 'HARDWARE_KIT_SALE', amounts: [385, 399] },
    { type: 'SAAS_SUBSCRIPTION', amounts: [42, 68, 115] },
    { type: 'TD_ADMIN_FEE', amounts: [120, 150, 180] },
    { type: 'LEAGUE_ADMIN_FEE', amounts: [50, 75] },
    { type: 'AD_SPONSOR_SPLIT', amounts: [110, 130, 160] },
  ];
  const methods: OwnerPaymentMethod[] = ['CASH', 'CASH_ENVELOPE', 'ZELLE', 'VENMO', 'SQUARE'];
  const statuses: OwnerTransactionStatus[] = ['PAID', 'PAID', 'PENDING', 'OVERDUE'];

  let venuesAdded = 0;
  let recordsAdded = 0;
  const prevActive = deps.activeVenueId.value;

  for (const spec of sampleSpecs) {
    let venue = deps.venues.value.find((v) => v.slug === spec.slug);
    if (!venue) {
      venue = await deps.createVenue({
        name: spec.name,
        slug: spec.slug,
        isPrimary: false,
        tableInventory: [],
        licenseTier: spec.licenseTier,
        monthlyFee: spec.monthlyFee,
        subscriptionStatus: spec.subscriptionStatus,
        leagueEnabled: spec.leagueEnabled,
      });
      venuesAdded += 1;
    }

    deps.setActiveVenue(venue.id);
    const entryCount = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < entryCount; i++) {
      const cat = categories[Math.floor(Math.random() * categories.length)];
      const amount = cat.amounts[Math.floor(Math.random() * cat.amounts.length)];
      const paymentMethod = methods[Math.floor(Math.random() * methods.length)];
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      const suffix = String(Math.floor(1000 + Math.random() * 9000));
      await deps.createFinancialRecord({
        entryType: cat.type,
        description: CATEGORY_DEFAULT_DESCRIPTIONS[cat.type],
        amount,
        paymentMethod,
        status,
        referenceNumber: `REC-${spec.slug.slice(0, 3).toUpperCase()}-${suffix}`,
        notes: `Sample ledger entry for ${spec.name}`,
      });
      recordsAdded += 1;
    }
  }

  deps.setActiveVenue(prevActive);
  return { venuesAdded, recordsAdded };
}
