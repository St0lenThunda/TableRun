<script setup lang="ts">
/**
 * @file OwnerReceiptModal.vue
 * @description Printable and copyable payment receipt viewer for Owner Admin ledger entries.
 * Lets sole proprietors issue instant cash, check, Zelle, Venmo, Cash App, or Square receipts.
 */

import { ref } from 'vue';
import type { OwnerFinancialRecord } from '../../types/owner';
import { X, Printer, Copy, Check, CheckCircle2 } from 'lucide-vue-next';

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
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTender(method: string): string {
  switch (method) {
    case 'CASH': return 'Cash in Hand';
    case 'CASH_ENVELOPE': return 'Cash Envelope';
    case 'CASH_APP': return 'Cash App';
    case 'SQUARE': return 'Square (Card / Tap)';
    case 'PAYPAL': return 'PayPal';
    case 'VENMO': return 'Venmo';
    case 'ZELLE': return 'Zelle';
    case 'CHECK': return 'Check';
    case 'STRIPE': return 'Stripe / Card';
    default: return method;
  }
}

async function handleCopyReceipt(): Promise<void> {
  if (!props.record || typeof navigator === 'undefined' || !navigator.clipboard) return;
  const receiptId = props.record.referenceNumber || props.record.id.toUpperCase();
  const statusLabel = props.record.status === 'PAID' ? 'PAID IN FULL' : props.record.status;
  const text = [
    'TABLERUN VENUE OPERATIONS — OFFICIAL PAYMENT RECEIPT',
    '====================================================',
    `Receipt No.: ${receiptId}`,
    `Issued Date: ${formatDate(props.record.date)}`,
    `Billed Venue: ${props.venueName}`,
    `Description: ${props.record.description}`,
    `Payment Method: ${formatTender(props.record.paymentMethod)}`,
    `Payment Status: ${statusLabel}`,
    props.record.notes ? `Memo / Notes: ${props.record.notes}` : '',
    '----------------------------------------------------',
    `TOTAL AMOUNT: $${props.record.amount.toFixed(2)} USD`,
    '----------------------------------------------------',
    'Thank you for your business. This official receipt confirms',
    'payment recorded in the TableRun Venue Ledger.',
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
          <div class="receipt-brand-kicker">TABLERUN VENUE OPERATIONS</div>
          <h3 class="receipt-title">Official Payment Receipt</h3>
        </div>
        <button
          type="button"
          class="owner-tab-btn no-print"
          style="min-width: 44px; min-height: 44px; justify-content: center;"
          aria-label="Close receipt"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </div>

      <div class="receipt-sheet">
        <div class="receipt-row">
          <span class="receipt-key">Receipt No.</span>
          <span class="receipt-val mono">{{ record.referenceNumber || record.id.toUpperCase() }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">Issued Date</span>
          <span class="receipt-val">{{ formatDate(record.date) }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">Billed Venue</span>
          <span class="receipt-val">{{ venueName }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">Description</span>
          <span class="receipt-val">{{ record.description }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">Payment Method</span>
          <span class="receipt-val">{{ formatTender(record.paymentMethod) }}</span>
        </div>
        <div class="receipt-row">
          <span class="receipt-key">Payment Status</span>
          <span class="receipt-val" :class="record.status === 'PAID' ? 'status-paid' : 'status-pending'">
            {{ record.status === 'PAID' ? 'PAID IN FULL' : record.status }}
          </span>
        </div>
        <div v-if="record.notes" class="receipt-row">
          <span class="receipt-key">Memo / Notes</span>
          <span class="receipt-val">{{ record.notes }}</span>
        </div>
        <div class="receipt-total-row">
          <span>Total Amount (USD)</span>
          <span class="receipt-total-val">${{ record.amount.toFixed(2) }}</span>
        </div>
        <p class="receipt-legal-note">
          Thank you for your business. This official receipt confirms the transaction recorded in the TableRun Venue Ledger.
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
          <CheckCircle2 :size="16" /> Mark Paid
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; flex: 1;"
          @click="handleCopyReceipt"
        >
          <Check v-if="copied" :size="16" />
          <Copy v-else :size="16" />
          {{ copied ? 'Copied' : 'Copy Text' }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          style="min-height: 44px; flex: 1;"
          @click="handlePrint"
        >
          <Printer :size="16" /> Print / PDF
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
