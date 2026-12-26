<script setup lang="ts">
/**
 * @file OwnerFinancialsTab.vue
 * @description Offline commercial ledger and revenue accounting for venue operations.
 * Tracks SaaS subscriptions, turnkey hardware kit sales, weekly TD administrative cuts,
 * and 50/50 local Bar TV sponsor splits.
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import type {
  OwnerFinancialCategory,
  OwnerFinancialRecord,
  OwnerTransactionStatus,
} from '../../types/owner';
import OwnerReceiptModal from './OwnerReceiptModal.vue';
import OwnerFinancialAddModal from './OwnerFinancialAddModal.vue';
import {
  getCategoryBadge,
  formatLedgerDate as formatDate,
  resolveVenueName,
  filterOwnerFinancials,
  computeFinancialSummary,
} from '../../utils/ownerFinancialsHelpers';
import { useAppI18n } from '../../i18n';
import { Plus, Trash2, TrendingUp, Receipt, Download, Sparkles } from 'lucide-vue-next';

const { t } = useAppI18n();
const ownerStore = useOwnerStore();

const showAddModal = ref(false);
const selectedReceiptRecord = ref<OwnerFinancialRecord | null>(null);
const searchQuery = ref('');
const filterVenueId = ref<string>('ALL');
const filterCategory = ref<'ALL' | OwnerFinancialCategory>('ALL');
const filterStatus = ref<'ALL' | OwnerTransactionStatus>('ALL');

const getVenueName = (venueId: string): string => resolveVenueName(ownerStore.venues, venueId, t);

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

function formatRecordStatus(status: OwnerTransactionStatus): string {
  switch (status) {
    case 'PAID': return t('owner.financials.statuses.PAID');
    case 'PENDING': return t('owner.financials.statuses.PENDING');
    case 'OVERDUE': return t('owner.financials.statuses.OVERDUE');
    default: return status;
  }
}

function handleRecordCreated(created: OwnerFinancialRecord): void {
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
  const header = [
    t('owner.financials.csvDate'),
    t('owner.financials.csvVenue'),
    t('owner.financials.csvRef'),
    t('owner.financials.csvCategory'),
    t('owner.financials.csvDescription'),
    t('owner.financials.csvMethod'),
    t('owner.financials.csvAmount'),
    t('owner.financials.csvStatus'),
    t('owner.financials.csvNotes'),
  ];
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
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">{{ t('owner.financials.title') }}</h2>
        <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
          {{ t('owner.financials.subtitle') }}
        </p>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="handleSeedSampleVenues"
        >
          <Sparkles :size="16" /> {{ t('owner.financials.sampleVenues') }}
        </button>
        <button
          v-if="filteredFinancials.length > 0"
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="handleExportCsv"
        >
          <Download :size="16" /> {{ t('owner.financials.exportCsv') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          style="min-height: 44px;"
          @click="showAddModal = true"
        >
          <Plus :size="16" /> {{ t('owner.financials.recordReceipt') }}
        </button>
      </div>
    </div>

    <!-- Metrics Cards Grid -->
    <div class="owner-metrics-grid">
      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.totalCollected') }}</span>
        <span class="owner-metric-val green">${{ metrics.totalRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.saasSubs') }}</span>
        <span class="owner-metric-val">${{ metrics.saasRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.hardwareKits') }}</span>
        <span class="owner-metric-val">${{ metrics.hardwareRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.tdLeagueCuts') }}</span>
        <span class="owner-metric-val">${{ metrics.tdFeeRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.adSplits') }}</span>
        <span class="owner-metric-val">${{ metrics.adSplitRevenue.toLocaleString() }}</span>
      </div>

      <div class="owner-metric-card">
        <span class="owner-metric-label">{{ t('owner.financials.pendingOverdue') }}</span>
        <span class="owner-metric-val amber">${{ metrics.pendingBalance.toLocaleString() }}</span>
      </div>
    </div>

    <!-- Transactions Table -->
    <div class="owner-card">
      <div class="owner-card-header" style="flex-wrap: wrap; gap: 10px;">
        <h3 class="owner-card-title">
          <TrendingUp :size="18" />
          {{ t('owner.financials.historyTitle', { filtered: filteredFinancials.length, total: ownerStore.financials.length }) }}
        </h3>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
          <input
            v-model="searchQuery"
            type="search"
            class="owner-input"
            style="min-height: 44px; min-width: 190px;"
            :placeholder="t('owner.financials.searchPlaceholder')"
            :aria-label="t('owner.financials.searchAria')"
          />
          <select v-model="filterVenueId" class="owner-input" style="min-height: 44px;" :aria-label="t('owner.financials.filterVenueAria')">
            <option value="ALL">{{ t('owner.financials.allVenues') }}</option>
            <option v-for="v in ownerStore.venues" :key="v.id" :value="v.id">{{ v.name }}</option>
          </select>
          <select v-model="filterCategory" class="owner-input" style="min-height: 44px;" :aria-label="t('owner.financials.filterCategoryAria')">
            <option value="ALL">{{ t('owner.financials.allCategories') }}</option>
            <option value="SAAS_SUBSCRIPTION">{{ t('owner.financials.catSaas') }}</option>
            <option value="HARDWARE_KIT_SALE">{{ t('owner.financials.catHardware') }}</option>
            <option value="TD_ADMIN_FEE">{{ t('owner.financials.catTd') }}</option>
            <option value="LEAGUE_ADMIN_FEE">{{ t('owner.financials.catLeague') }}</option>
            <option value="AD_SPONSOR_SPLIT">{{ t('owner.financials.catAd') }}</option>
            <option value="OTHER">{{ t('owner.financials.catOther') }}</option>
          </select>
          <select v-model="filterStatus" class="owner-input" style="min-height: 44px;" :aria-label="t('owner.financials.filterStatusAria')">
            <option value="ALL">{{ t('owner.financials.allStatuses') }}</option>
            <option value="PAID">{{ t('owner.financials.statusPaid') }}</option>
            <option value="PENDING">{{ t('owner.financials.statusPending') }}</option>
            <option value="OVERDUE">{{ t('owner.financials.statusOverdue') }}</option>
          </select>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="owner-tab-btn"
            style="min-height: 44px;"
            @click="clearFilters"
          >
            {{ t('owner.financials.clear') }}
          </button>
        </div>
      </div>

      <div v-if="filteredFinancials.length === 0" style="text-align: center; padding: 32px 16px; color: #94a3b8;">
        {{ t('owner.financials.empty') }}
      </div>

      <div v-else style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
          <thead>
            <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); color: #94a3b8; font-size: 11px; text-transform: uppercase;">
              <th style="padding: 10px 12px;">{{ t('owner.financials.colDate') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colVenue') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colCategory') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colDescription') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colTender') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colAmount') }}</th>
              <th style="padding: 10px 12px;">{{ t('owner.financials.colStatus') }}</th>
              <th style="padding: 10px 12px; text-align: right;">{{ t('owner.financials.colAction') }}</th>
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
                  :style="{ color: getCategoryBadge(record.entryType, t).color }"
                >
                  {{ getCategoryBadge(record.entryType, t).label }}
                </span>
              </td>

              <td style="padding: 12px; font-weight: 600; color: #f8fafc;">
                {{ record.description }}
                <div v-if="record.referenceNumber" style="font-size: 11px; color: #94a3b8; font-family: monospace;">
                  {{ t('owner.financials.refPrefix') }} {{ record.referenceNumber }}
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
                  {{ formatRecordStatus(record.status) }}
                </span>
              </td>

              <td style="padding: 12px; text-align: right; white-space: nowrap;">
                <div style="display: inline-flex; gap: 6px; align-items: center;">
                  <button
                    type="button"
                    class="owner-tab-btn"
                    style="min-height: 44px; min-width: 44px; padding: 0 10px; color: #38bdf8;"
                    @click="selectedReceiptRecord = record"
                    :aria-label="t('owner.financials.viewReceiptAria')"
                  >
                    <Receipt :size="14" /> {{ t('owner.financials.receiptBtn') }}
                  </button>
                  <button
                    type="button"
                    class="owner-tab-btn"
                    style="min-height: 44px; min-width: 44px; justify-content: center; color: #ef4444;"
                    @click="removeRecord(record.id)"
                    :aria-label="t('owner.financials.deleteRecordAria')"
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

    <OwnerFinancialAddModal
      :is-open="showAddModal"
      @close="showAddModal = false"
      @created="handleRecordCreated"
    />

    <!-- Printable / Copyable Payment Receipt Modal -->
    <OwnerReceiptModal
      :record="selectedReceiptRecord"
      :venue-name="selectedReceiptRecord ? getVenueName(selectedReceiptRecord.venueId) : (ownerStore.activeVenue?.name || 'TableRun Venue')"
      @close="selectedReceiptRecord = null"
      @mark-paid="handleMarkPaid"
    />
  </div>
</template>
