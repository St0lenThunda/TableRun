<script setup lang="ts">
/**
 * @file OwnerReceiptModal.vue
 * @description Printable and copyable payment receipt viewer for Owner Admin ledger entries.
 * Lets sole proprietors issue instant cash, check, Zelle, Venmo, Cash App, or Square receipts.
 */

import { ref } from 'vue';
import type { OwnerFinancialRecord } from '../../types/owner';
import { formatLedgerDate } from '../../utils/ownerFinancialsHelpers';
import { useAppI18n } from '../../i18n';
import { X, Printer, Copy, Check, CheckCircle2 } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  record: OwnerFinancialRecord | null;
  venueName: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'markPaid', recordId: string): void;
}>();

const copied = ref(false);

function formatDate(ts: number): string {
  return formatLedgerDate(ts);
}

function formatTender(method: string): string {
  switch (method) {
    case 'CASH': return t('owner.financials.tenderCash');
    case 'CASH_ENVELOPE': return t('owner.financials.tenderEnvelope');
    case 'CASH_APP': return t('owner.financials.tenderCashApp');
    case 'SQUARE': return t('owner.financials.tenderSquare');
    case 'PAYPAL': return t('owner.financials.tenderPaypal');
    case 'VENMO': return t('owner.financials.tenderVenmo');
    case 'ZELLE': return t('owner.financials.tenderZelle');
    case 'CHECK': return t('owner.financials.tenderCheck');
    case 'STRIPE': return t('owner.financials.tenderStripe');
    default: return method;
  }
}

async function handleCopyReceipt(): Promise<void> {
  if (!props.record || typeof navigator === 'undefined' || !navigator.clipboard) return;
  const receiptId = props.record.referenceNumber || props.record.id.toUpperCase();
  const statusLabel = props.record.status === 'PAID' ? t('owner.receipt.paidInFull') : props.record.status;
  const text = [
    t('owner.receipt.copyHeading'),
    '====================================================',
    `${t('owner.receipt.receiptNo')}: ${receiptId}`,
    `${t('owner.receipt.issuedDate')}: ${formatDate(props.record.date)}`,
    `${t('owner.receipt.billedVenue')}: ${props.venueName}`,
    `${t('owner.receipt.description')}: ${props.record.description}`,
    `${t('owner.receipt.paymentMethod')}: ${formatTender(props.record.paymentMethod)}`,
    `${t('owner.receipt.paymentStatus')}: ${statusLabel}`,
    props.record.notes ? `${t('owner.receipt.memoNotes')}: ${props.record.notes}` : '',
    '----------------------------------------------------',
    `${t('owner.receipt.totalAmount')}: $${props.record.amount.toFixed(2)} USD`,
    '----------------------------------------------------',
    t('owner.receipt.legalNote'),
  ]
    .filter(Boolean)
    .join('\n');

  try {
    await navigator.clipboard.writeText(text);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    // Ignore clipboard rejection
  }
}

function handlePrint(): void {
  if (typeof window !== 'undefined') {
    window.print();
  }
}
</script>

<template>
  <div v-if="record" class="owner-pin-overlay" @click.self="emit('close')">
    <div class="owner-pin-card receipt-modal-card receipt-print-area" style="max-width: 460px; text-align: left;">
      <div class="receipt-header-bar">
        <div>
          <div class="receipt-brand-kicker">{{ t('owner.receipt.kicker') }}</div>
          <h3 class="receipt-title">{{ t('owner.receipt.title') }}</h3>
        </div>
        <button
          type="button"
          class="owner-tab-btn no-print"
          style="min-width: 44px; min-height: 44px; justify-content: center;"
          :aria-label="t('owner.receipt.closeAria')"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </div>

      <div class="receipt-sheet">
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.receiptNo') }}</span>
          <span class="receipt-val mono">{{ record.referenceNumber || record.id.toUpperCase() }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.issuedDate') }}</span>
          <span class="receipt-val">{{ formatDate(record.date) }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.billedVenue') }}</span>
          <span class="receipt-val">{{ venueName }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.description') }}</span>
          <span class="receipt-val">{{ record.description }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.paymentMethod') }}</span>
          <span class="receipt-val">{{ formatTender(record.paymentMethod) }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.paymentStatus') }}</span>
          <span class="receipt-val" :class="record.status === 'PAID' ? 'status-paid' : 'status-pending'">
            {{ record.status === 'PAID' ? t('owner.receipt.paidInFull') : record.status }}
          </span>
        </div>
        <div v-if="record.notes" class="receipt-row">
          <span class="receipt-key">{{ t('owner.receipt.memoNotes') }}</span>
          <span class="receipt-val">{{ record.notes }}</span>
        </div>
        <div class="receipt-total-row">
          <span>{{ t('owner.receipt.totalAmount') }}</span>
          <span class="receipt-total-val">${{ record.amount.toFixed(2) }}</span>
        </div>
        <p class="receipt-legal-note">
          {{ t('owner.receipt.legalNote') }}
        </p>
      </div>

      <div class="no-print" style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px;">
        <button
          v-if="record.status !== 'PAID'"
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px; flex: 1;"
          @click="emit('markPaid', record.id)"
        >
          <CheckCircle2 :size="16" /> {{ t('owner.receipt.markPaid') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; flex: 1;"
          @click="handleCopyReceipt"
        >
          <Check v-if="copied" :size="16" />
          <Copy v-else :size="16" />
          {{ copied ? t('owner.common.copied') : t('owner.receipt.copyText') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          style="min-height: 44px; flex: 1;"
          @click="handlePrint"
        >
          <Printer :size="16" /> {{ t('owner.receipt.printPdf') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.receipt-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.receipt-brand-kicker {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #38bdf8;
  margin-bottom: 2px;
}

.receipt-title {
  font-size: 18px;
  font-weight: 800;
  margin: 0;
}

.receipt-sheet {
  background: rgba(2, 6, 23, 0.75);
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.receipt-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.receipt-key {
  color: #94a3b8;
  font-weight: 600;
}

.receipt-val {
  color: #f8fafc;
  font-weight: 700;
  text-align: right;
}

.receipt-val.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.status-paid {
  color: #34d399;
}

.status-pending {
  color: #fbbf24;
}

.receipt-total-row {
  margin-top: 6px;
  padding-top: 10px;
  border-top: 1px dashed rgba(148, 163, 184, 0.35);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 800;
  color: #f8fafc;
}

.receipt-total-val {
  font-size: 20px;
  color: #34d399;
}

.receipt-legal-note {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  font-size: 11px;
  line-height: 1.45;
  color: #94a3b8;
}

@media print {
  .receipt-print-area,
  .receipt-print-area * {
    visibility: visible !important;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }

  .receipt-print-area {
    position: fixed !important;
    inset: 24px auto auto 50% !important;
    transform: translateX(-50%) !important;
    width: 100% !important;
    max-width: 560px !important;
    background: #ffffff !important;
    color: #0f172a !important;
    border: 1px solid #cbd5e1 !important;
    border-radius: 12px !important;
    padding: 28px !important;
    box-shadow: none !important;
  }

  .no-print {
    display: none !important;
  }

  .receipt-brand-kicker {
    color: #0284c7 !important;
  }

  .receipt-title {
    color: #0f172a !important;
    font-size: 22px !important;
  }

  .receipt-sheet {
    background: #f8fafc !important;
    border: 1px solid #cbd5e1 !important;
    padding: 18px !important;
  }

  .receipt-key {
    color: #475569 !important;
  }

  .receipt-val {
    color: #0f172a !important;
  }

  .status-paid {
    color: #047857 !important;
  }

  .status-pending {
    color: #b45309 !important;
  }

  .receipt-total-row {
    border-top-color: #94a3b8 !important;
    color: #0f172a !important;
  }

  .receipt-total-val {
    color: #047857 !important;
  }

  .receipt-legal-note {
    border-top-color: #cbd5e1 !important;
    color: #475569 !important;
  }
}
</style>
