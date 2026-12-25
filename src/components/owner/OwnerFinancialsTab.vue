<script setup lang="ts">
/**
 * @file OwnerFinancialsTab.vue
 * @description Offline commercial ledger and revenue accounting for venue operations.
 * Tracks SaaS subscriptions, turnkey hardware kit sales, weekly TD administrative cuts,
 * and 50/50 local Bar TV sponsor splits.
 */

import { ref, computed, watch } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import type {
  OwnerFinancialCategory,
  OwnerFinancialRecord,
  OwnerPaymentMethod,
  OwnerTransactionStatus,
} from '../../types/owner';
import OwnerReceiptModal from './OwnerReceiptModal.vue';
import {
  CATEGORY_DEFAULT_DESCRIPTIONS,
  getCategoryBadge,
  formatLedgerDate as formatDate,
  resolveVenueName,
  filterOwnerFinancials,
  computeFinancialSummary,
} from '../../utils/ownerFinancialsHelpers';
import { Plus, Trash2, CheckCircle2, TrendingUp, Receipt, Download, Sparkles } from 'lucide-vue-next';

const ownerStore = useOwnerStore();

const showAddModal = ref(false);
const selectedReceiptRecord = ref<OwnerFinancialRecord | null>(null);
const searchQuery = ref('');
const filterVenueId = ref<string>('ALL');
const filterCategory = ref<'ALL' | OwnerFinancialCategory>('ALL');
const filterStatus = ref<'ALL' | OwnerTransactionStatus>('ALL');

const getVenueName = (venueId: string): string => resolveVenueName(ownerStore.venues, venueId);

const filteredFinancials = computed<OwnerFinancialRecord[]>(() =>
  filterOwnerFinancials(ownerStore.financials, ownerStore.venues, {
    searchQuery: searchQuery.value,
    venueId: filterVenueId.value,
    category: filterCategory.value,
    status: filterStatus.value,
  }),
);

const metrics = computed(() => computeFinancialSummary(filteredFinancials.value));

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim() !== '' ||
    filterVenueId.value !== 'ALL' ||
    filterCategory.value !== 'ALL' ||
    filterStatus.value !== 'ALL',
);

function clearFilters(): void {
  searchQuery.value = '';
  filterVenueId.value = 'ALL';
  filterCategory.value = 'ALL';
  filterStatus.value = 'ALL';
}
const draftType = ref<OwnerFinancialCategory>('HARDWARE_KIT_SALE');
const draftDesc = ref(CATEGORY_DEFAULT_DESCRIPTIONS.HARDWARE_KIT_SALE);
const hasEditedDesc = ref(false);
const draftAmount = ref<number>(385);
const draftTender = ref<OwnerPaymentMethod>('CASH');
const draftStatus = ref<OwnerTransactionStatus>('PAID');
const draftRef = ref('');
const draftNotes = ref('');

function generateReceiptNumber(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `REC-${ymd}-${suffix}`;
}

function openAddModal(): void {
  hasEditedDesc.value = false;
  draftDesc.value = CATEGORY_DEFAULT_DESCRIPTIONS[draftType.value];
  if (!draftRef.value.trim()) {
    draftRef.value = generateReceiptNumber();
  }
  showAddModal.value = true;
}

watch(draftType, (nextType) => {
  if (!hasEditedDesc.value) {
    draftDesc.value = CATEGORY_DEFAULT_DESCRIPTIONS[nextType];
  }
});

function applyPreset(
  type: OwnerFinancialCategory,
  desc: string,
  amount: number,
  tender: OwnerPaymentMethod = 'CASH',
): void {
  draftType.value = type;
  draftDesc.value = desc;
  hasEditedDesc.value = true;
  draftAmount.value = amount;
  draftTender.value = tender;
  if (!draftRef.value.trim()) {
    draftRef.value = generateReceiptNumber();
  }
}

async function handleAddTransaction(): Promise<void> {
  if (!draftDesc.value.trim() || draftAmount.value === 0) return;

  const created = await ownerStore.createFinancialRecord({
    entryType: draftType.value,
    description: draftDesc.value.trim(),
    amount: Number(draftAmount.value),
    paymentMethod: draftTender.value,
    status: draftStatus.value,
    referenceNumber: draftRef.value.trim() || generateReceiptNumber(),
    notes: draftNotes.value.trim(),
  });

  hasEditedDesc.value = false;
  draftDesc.value = CATEGORY_DEFAULT_DESCRIPTIONS[draftType.value];
  draftRef.value = '';
  draftNotes.value = '';
  showAddModal.value = false;
  selectedReceiptRecord.value = created;
}

async function handleMarkPaid(recordId: string): Promise<void> {
  await ownerStore.updateFinancialRecord(recordId, { status: 'PAID' });
  if (selectedReceiptRecord.value?.id === recordId) {
    selectedReceiptRecord.value = { ...selectedReceiptRecord.value, status: 'PAID' };
  }
}

function handleExportCsv(): void {
  if (typeof window === 'undefined' || filteredFinancials.value.length === 0) return;
  const header = ['Date', 'Venue', 'Receipt/Ref', 'Category', 'Description', 'Method', 'Amount', 'Status', 'Notes'];
  const rows = filteredFinancials.value.map((r) => [
    formatDate(r.date),
    `"${getVenueName(r.venueId).replace(/"/g, '""')}"`,
    r.referenceNumber || r.id,
    r.entryType,
    `"${(r.description || '').replace(/"/g, '""')}"`,
    r.paymentMethod,
    r.amount.toFixed(2),
    r.status,
    `"${(r.notes || '').replace(/"/g, '""')}"`,
  ]);
  const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tablerun-ledger-${filterVenueId.value === 'ALL' ? 'all-venues' : getVenueName(filterVenueId.value).toLowerCase().replace(/\s+/g, '-')}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

async function removeRecord(id: string): Promise<void> {
  await ownerStore.deleteFinancialRecord(id);
}

async function handleSeedSampleVenues(): Promise<void> {
  await ownerStore.seedSampleVenuesAndLedger();
}
</script>

<template>
  <div>
    <!-- Top Action Row -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">Commercial Financial Ledger</h2>
        <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
          Revenue accounting and transaction history across venues
        </p>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="handleSeedSampleVenues"
        >
          <Sparkles :size="16" /> Sample Venues
        </button>
        <button
          v-if="filteredFinancials.length > 0"
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="handleExportCsv"
        >
          <Download :size="16" /> Export CSV
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          style="min-height: 44px;"
          @click="openAddModal"
        >
          <Plus :size="16" /> + Record Receipt
        </button>
      </div>
    </div>

    <!-- Metrics Cards Grid -->
    <div class="owner-metrics-grid">
      <div class="owner-metric-card">
        <span class="owner-metric-label">Total Collected</span>
        <span class="owner-metric-val green">${{ metrics.totalRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">SaaS Subscriptions</span>
        <span class="owner-metric-val">${{ metrics.saasRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">Hardware Kits</span>
        <span class="owner-metric-val">${{ metrics.hardwareRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">TD & League Cuts</span>
        <span class="owner-metric-val">${{ metrics.tdFeeRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">Ad Splits</span>
        <span class="owner-metric-val">${{ metrics.adSplitRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">Pending / Overdue</span>
        <span class="owner-metric-val amber">${{ metrics.pendingBalance.toLocaleString() }}</span>
      </div>
    </div>

    <!-- Transactions Table -->
    <div class="owner-card">
      <div class="owner-card-header" style="flex-wrap: wrap; gap: 10px;">
        <h3 class="owner-card-title">
          <TrendingUp :size="18" /> Transaction History ({{ filteredFinancials.length }} of {{ ownerStore.financials.length }})
        </h3>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
          <input
            v-model="searchQuery"
            type="search"
            class="owner-input"
            style="min-height: 44px; min-width: 190px;"
            placeholder="Search description, ref, venue..."
            aria-label="Search ledger transactions"
          />
          <select v-model="filterVenueId" class="owner-input" style="min-height: 44px;" aria-label="Filter by venue">
            <option value="ALL">All Venues</option>
            <option v-for="v in ownerStore.venues" :key="v.id" :value="v.id">{{ v.name }}</option>
          </select>
          <select v-model="filterCategory" class="owner-input" style="min-height: 44px;" aria-label="Filter by category">
            <option value="ALL">All Categories</option>
            <option value="SAAS_SUBSCRIPTION">SaaS License</option>
            <option value="HARDWARE_KIT_SALE">Hardware Kit</option>
            <option value="TD_ADMIN_FEE">TD Admin Cut</option>
            <option value="LEAGUE_ADMIN_FEE">League Admin</option>
            <option value="AD_SPONSOR_SPLIT">Ad Rev-Share</option>
            <option value="OTHER">Other</option>
          </select>
          <select v-model="filterStatus" class="owner-input" style="min-height: 44px;" aria-label="Filter by status">
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="OVERDUE">Overdue</option>
          </select>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="owner-tab-btn"
            style="min-height: 44px;"
            @click="clearFilters"
          >
            Clear
          </button>
        </div>
      </div>

      <div v-if="filteredFinancials.length === 0" style="text-align: center; padding: 32px 16px; color: #94a3b8;">
        No matching commercial transactions found.
      </div>

      <div v-else style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
          <thead>
            <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); color: #94a3b8; font-size: 11px; text-transform: uppercase;">
              <th style="padding: 10px 12px;">Date</th>
              <th style="padding: 10px 12px;">Venue</th>
              <th style="padding: 10px 12px;">Category</th>
              <th style="padding: 10px 12px;">Description</th>
              <th style="padding: 10px 12px;">Tender</th>
              <th style="padding: 10px 12px;">Amount</th>
              <th style="padding: 10px 12px;">Status</th>
              <th style="padding: 10px 12px; text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="record in filteredFinancials"
              :key="record.id"
              style="border-bottom: 1px solid rgba(255, 255, 255, 0.04); transition: background 0.1s ease;"
            >
              <td style="padding: 12px; color: #cbd5e1; white-space: nowrap;">
                {{ formatDate(record.date) }}
              </td>

              <td style="padding: 12px; color: #e2e8f0; font-weight: 600; white-space: nowrap;">
                {{ getVenueName(record.venueId) }}
              </td>

              <td style="padding: 12px; white-space: nowrap;">
                <span
                  style="font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.08);"
                  :style="{ color: getCategoryBadge(record.entryType).color }"
                >
                  {{ getCategoryBadge(record.entryType).label }}
                </span>
              </td>

              <td style="padding: 12px; font-weight: 600; color: #f8fafc;">
                {{ record.description }}
                <div v-if="record.referenceNumber" style="font-size: 11px; color: #94a3b8; font-family: monospace;">
                  Ref: {{ record.referenceNumber }}
                </div>
              </td>

              <td style="padding: 12px; color: #94a3b8; font-weight: 700; font-size: 11px;">
                {{ record.paymentMethod }}
              </td>

              <td style="padding: 12px; font-weight: 800; font-size: 14px; white-space: nowrap;" :style="{ color: record.amount >= 0 ? '#34d399' : '#ef4444' }">
                ${{ record.amount.toLocaleString() }}
              </td>

              <td style="padding: 12px; white-space: nowrap;">
                <span
                  style="font-size: 11px; font-weight: 800; padding: 2px 6px; border-radius: 4px;"
                  :style="{
                    background: record.status === 'PAID' ? 'rgba(52, 211, 153, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                    color: record.status === 'PAID' ? '#34d399' : '#fbbf24'
                  }"
                >
                  {{ record.status }}
                </span>
              </td>

              <td style="padding: 12px; text-align: right; white-space: nowrap;">
                <div style="display: inline-flex; gap: 6px; align-items: center;">
                  <button
                    type="button"
                    class="owner-tab-btn"
                    style="min-height: 44px; min-width: 44px; padding: 0 10px; color: #38bdf8;"
                    @click="selectedReceiptRecord = record"
                    aria-label="View payment receipt"
                  >
                    <Receipt :size="14" /> Receipt
                  </button>
                  <button
                    type="button"
                    class="owner-tab-btn"
                    style="min-height: 44px; min-width: 44px; justify-content: center; color: #ef4444;"
                    @click="removeRecord(record.id)"
                    aria-label="Delete financial record"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Record Transaction Modal -->
    <div v-if="showAddModal" class="owner-pin-overlay">
      <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 10px 0;">Record Payment &amp; Receipt</h3>

        <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px;">
          <button type="button" class="owner-tab-btn" style="min-height: 44px; font-size: 11px;" @click="applyPreset('HARDWARE_KIT_SALE', 'Turnkey Hardware Venue Kit', 385, 'CASH')">Kit $385</button>
          <button type="button" class="owner-tab-btn" style="min-height: 44px; font-size: 11px;" @click="applyPreset('TD_ADMIN_FEE', 'Weekly Tournament Director Cut', 150, 'CASH')">TD $150</button>
          <button type="button" class="owner-tab-btn" style="min-height: 44px; font-size: 11px;" @click="applyPreset('LEAGUE_ADMIN_FEE', 'League Night Admin Fee', 50, 'CASH')">League $50</button>
          <button type="button" class="owner-tab-btn" style="min-height: 44px; font-size: 11px;" @click="applyPreset('AD_SPONSOR_SPLIT', 'Bar TV Sponsor Ad Slot', 130, 'ZELLE')">Ad $130</button>
          <button type="button" class="owner-tab-btn" style="min-height: 44px; font-size: 11px;" @click="applyPreset('OTHER', 'Hardware Kit BOM Expense', -58, 'CASH')">BOM -$58</button>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Category</label>
          <select v-model="draftType" class="owner-input">
            <option value="SAAS_SUBSCRIPTION">SaaS Subscription Fee ($42-$68)</option>
            <option value="HARDWARE_KIT_SALE">Turnkey Hardware Kit ($385) / TV Stick</option>
            <option value="TD_ADMIN_FEE">Tournament Director Admin Pot Cut</option>
            <option value="LEAGUE_ADMIN_FEE">Champ's League Secretary Fee</option>
            <option value="AD_SPONSOR_SPLIT">Local TV Sponsor Ad Split</option>
            <option value="OTHER">Other Income / Reimbursement</option>
          </select>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Description / Memo</label>
          <input
            v-model="draftDesc"
            class="owner-input"
            placeholder="e.g. Monthly TableRun SaaS License"
            @input="hasEditedDesc = true"
          />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
          <div class="owner-form-group">
            <label class="owner-label">Amount ($ USD)</label>
            <input v-model.number="draftAmount" type="number" class="owner-input" />
          </div>

          <div class="owner-form-group">
            <label class="owner-label">Payment Method</label>
            <select v-model="draftTender" class="owner-input">
              <option value="CASH">Cash in Hand</option>
              <option value="CASH_ENVELOPE">Cash Envelope</option>
              <option value="ZELLE">Zelle</option>
              <option value="VENMO">Venmo</option>
              <option value="CASH_APP">Cash App</option>
              <option value="SQUARE">Square (Card / Tap)</option>
              <option value="PAYPAL">PayPal</option>
              <option value="CHECK">Check</option>
              <option value="STRIPE">Stripe / Card</option>
            </select>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
          <div class="owner-form-group">
            <label class="owner-label">Status</label>
            <select v-model="draftStatus" class="owner-input">
              <option value="PAID">Paid / Settled</option>
              <option value="PENDING">Pending / Due</option>
              <option value="OVERDUE">Overdue</option>
            </select>
          </div>

          <div class="owner-form-group">
            <label class="owner-label">Receipt / Invoice #</label>
            <input v-model="draftRef" class="owner-input" placeholder="Auto-generated if blank" />
          </div>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Payer / Receipt Notes</label>
          <input v-model="draftNotes" class="owner-input" placeholder="e.g. Paid by Manager Sam at bar desk" />
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
          <button type="button" class="owner-btn owner-btn-secondary" @click="showAddModal = false">
            Cancel
          </button>
          <button type="button" class="owner-btn owner-btn-primary" @click="handleAddTransaction">
            <CheckCircle2 :size="16" /> Save Record
          </button>
        </div>
      </div>
    </div>
    <!-- Printable / Copyable Payment Receipt Modal -->
    <OwnerReceiptModal
      :record="selectedReceiptRecord"
      :venue-name="selectedReceiptRecord ? getVenueName(selectedReceiptRecord.venueId) : (ownerStore.activeVenue?.name || 'TableRun Venue')"
      @close="selectedReceiptRecord = null"
      @mark-paid="handleMarkPaid"
    />
  </div>
</template>

