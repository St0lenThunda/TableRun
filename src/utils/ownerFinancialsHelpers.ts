/**
 * @file ownerFinancialsHelpers.ts
 * @description Pure filtering, summary calculation, and uniform category description helpers
 * for Owner Admin commercial ledger views.
 */

import type {
  OwnerFinancialCategory,
  OwnerFinancialRecord,
  OwnerTransactionStatus,
  VenueProfile,
} from '../types/owner';

export const CATEGORY_DEFAULT_DESCRIPTIONS: Record<OwnerFinancialCategory, string> = {
  SAAS_SUBSCRIPTION: 'Monthly TableRun SaaS License',
  HARDWARE_KIT_SALE: 'Turnkey Hardware Venue Kit',
  TD_ADMIN_FEE: 'Weekly Tournament Director Admin Fee',
  LEAGUE_ADMIN_FEE: 'Weekly League Secretary Admin Fee',
  AD_SPONSOR_SPLIT: 'Local Bar TV Sponsor Ad Split',
  OTHER: 'Venue Operations Adjustment',
};

export interface LedgerFilterOptions {
  searchQuery: string;
  venueId: string;
  category: 'ALL' | OwnerFinancialCategory;
  status: 'ALL' | OwnerTransactionStatus;
}

export function getCategoryBadge(type: OwnerFinancialCategory): { label: string; color: string } {
  switch (type) {
    case 'SAAS_SUBSCRIPTION': return { label: 'SaaS License', color: '#60a5fa' };
    case 'HARDWARE_KIT_SALE': return { label: 'Hardware Kit', color: '#f59e0b' };
    case 'TD_ADMIN_FEE': return { label: 'TD Admin Cut', color: '#34d399' };
    case 'LEAGUE_ADMIN_FEE': return { label: 'League Admin', color: '#a78bfa' };
    case 'AD_SPONSOR_SPLIT': return { label: 'Ad Rev-Share', color: '#f472b6' };
    default: return { label: 'Other', color: '#94a3b8' };
  }
}

export function formatLedgerDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function resolveVenueName(venues: VenueProfile[], venueId: string): string {
  return venues.find((v) => v.id === venueId)?.name || 'Unknown Venue';
}

export function filterOwnerFinancials(
  records: OwnerFinancialRecord[],
  venues: VenueProfile[],
  filters: LedgerFilterOptions,
): OwnerFinancialRecord[] {
  const q = filters.searchQuery.trim().toLowerCase();
  return records.filter((r) => {
    if (filters.venueId !== 'ALL' && r.venueId !== filters.venueId) return false;
    if (filters.category !== 'ALL' && r.entryType !== filters.category) return false;
    if (filters.status !== 'ALL' && r.status !== filters.status) return false;
    if (!q) return true;
    const venueName = resolveVenueName(venues, r.venueId).toLowerCase();
    return (
      r.description.toLowerCase().includes(q) ||
      (r.referenceNumber || '').toLowerCase().includes(q) ||
      (r.notes || '').toLowerCase().includes(q) ||
      r.paymentMethod.toLowerCase().includes(q) ||
      venueName.includes(q)
    );
  });
}

export function computeFinancialSummary(records: OwnerFinancialRecord[]) {
  let totalRevenue = 0;
  let saasRevenue = 0;
  let hardwareRevenue = 0;
  let tdFeeRevenue = 0;
  let adSplitRevenue = 0;
  let pendingBalance = 0;
  for (const r of records) {
    if (r.status === 'PAID') {
      totalRevenue += r.amount;
      if (r.entryType === 'SAAS_SUBSCRIPTION') saasRevenue += r.amount;
      else if (r.entryType === 'HARDWARE_KIT_SALE') hardwareRevenue += r.amount;
      else if (r.entryType === 'TD_ADMIN_FEE' || r.entryType === 'LEAGUE_ADMIN_FEE') tdFeeRevenue += r.amount;
      else if (r.entryType === 'AD_SPONSOR_SPLIT') adSplitRevenue += r.amount;
    } else {
      pendingBalance += r.amount;
    }
  }
  return { totalRevenue, saasRevenue, hardwareRevenue, tdFeeRevenue, adSplitRevenue, pendingBalance };
}
