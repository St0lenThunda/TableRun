<script setup lang="ts">
/**
 * @file OwnerFinancialsTab.vue
 * @description Offline commercial ledger and revenue accounting for venue operations.
 * Tracks SaaS subscriptions, turnkey hardware kit sales, weekly TD administrative cuts,
 * and 50/50 local Bar TV sponsor splits.
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import type { OwnerFinancialCategory, OwnerPaymentMethod, OwnerTransactionStatus } from '../../types/owner';
import { DollarSign, Plus, Trash2, CheckCircle2, TrendingUp, AlertCircle } from 'lucide-vue-next';

const ownerStore = useOwnerStore();

const activeVenueFinancials = computed(() => ownerStore.activeVenueFinancials);
const metrics = computed(() => ownerStore.financialMetrics);

const showAddModal = ref(false);
const draftType = ref<OwnerFinancialCategory>('SAAS_SUBSCRIPTION');
const draftDesc = ref('');
const draftAmount = ref<number>(49);
const draftTender = ref<OwnerPaymentMethod>('CASH');
const draftStatus = ref<OwnerTransactionStatus>('PAID');
const draftRef = ref('');
const draftNotes = ref('');

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getCategoryBadge(type: OwnerFinancialCategory): { label: string; color: string } {
  switch (type) {
    case 'SAAS_SUBSCRIPTION': return { label: 'SaaS License', color: '#60a5fa' };
    case 'HARDWARE_KIT_SALE': return { label: 'Hardware Kit', color: '#f59e0b' };
    case 'TD_ADMIN_FEE': return { label: 'TD Admin Cut', color: '#34d399' };
    case 'LEAGUE_ADMIN_FEE': return { label: 'League Admin', color: '#a78bfa' };
    case 'AD_SPONSOR_SPLIT': return { label: 'Ad Rev-Share', color: '#f472b6' };
    default: return { label: 'Other', color: '#94a3b8' };
  }
}

async function handleAddTransaction(): Promise<void> {
  if (!draftDesc.value.trim() || draftAmount.value === 0) return;

  await ownerStore.createFinancialRecord({
    entryType: draftType.value,
    description: draftDesc.value.trim(),
    amount: Number(draftAmount.value),
    paymentMethod: draftTender.value,
    status: draftStatus.value,
    referenceNumber: draftRef.value.trim(),
    notes: draftNotes.value.trim(),
  });

  draftDesc.value = '';
  draftRef.value = '';
  draftNotes.value = '';
  showAddModal.value = false;
}

async function removeRecord(id: string): Promise<void> {
  await ownerStore.deleteFinancialRecord(id);
}
</script>

<template>
  <div>
    <!-- Top Action Row -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">Commercial Financial Ledger</h2>
        <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
          Revenue accounting and transaction history for {{ ownerStore.activeVenue?.name }}
        </p>
      </div>

      <button
        type="button"
        class="owner-btn owner-btn-amber"
        @click="showAddModal = true"
      >
        <Plus :size="16" /> + Record Transaction
      </button>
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
      <div class="owner-card-header">
        <h3 class="owner-card-title">
          <TrendingUp :size="18" /> Transaction History ({{ activeVenueFinancials.length }} records)
        </h3>
      </div>

      <div v-if="activeVenueFinancials.length === 0" style="text-align: center; padding: 32px 16px; color: #94a3b8;">
        No commercial transactions recorded for this venue yet.
      </div>

      <div v-else style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
          <thead>
            <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); color: #94a3b8; font-size: 11px; text-transform: uppercase;">
              <th style="padding: 10px 12px;">Date</th>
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
              v-for="record in activeVenueFinancials"
              :key="record.id"
              style="border-bottom: 1px solid rgba(255, 255, 255, 0.04); transition: background 0.1s ease;"
            >
              <td style="padding: 12px; color: #cbd5e1; white-space: nowrap;">
                {{ formatDate(record.date) }}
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

              <td style="padding: 12px; text-align: right;">
                <button
                  type="button"
                  class="owner-tab-btn"
                  style="min-height: 28px; padding: 0 6px; color: #ef4444;"
                  @click="removeRecord(record.id)"
                  aria-label="Delete financial record"
                >
                  <Trash2 :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Record Transaction Modal -->
    <div v-if="showAddModal" class="owner-pin-overlay">
      <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">Record Commercial Transaction</h3>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Category</label>
          <select v-model="draftType" class="owner-input">
            <option value="SAAS_SUBSCRIPTION">SaaS Subscription Fee ($49-$99)</option>
            <option value="HARDWARE_KIT_SALE">Turnkey Hardware Kit / TV Stick</option>
            <option value="TD_ADMIN_FEE">Tournament Director Admin Pot Cut</option>
            <option value="LEAGUE_ADMIN_FEE">Champ's League Secretary Fee</option>
            <option value="AD_SPONSOR_SPLIT">Local TV Sponsor Ad Split</option>
            <option value="OTHER">Other Income / Reimbursement</option>
          </select>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Description / Memo</label>
          <input v-model="draftDesc" class="owner-input" placeholder="e.g. October Monthly Pro Maintenance" />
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
              <option value="CHECK">Check</option>
              <option value="STRIPE">Stripe / Card</option>
              <option value="VENMO">Venmo</option>
              <option value="ZELLE">Zelle</option>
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
            <label class="owner-label">Reference / Invoice #</label>
            <input v-model="draftRef" class="owner-input" placeholder="e.g. INV-2026-10" />
          </div>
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
  </div>
</template>

