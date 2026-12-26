<script setup lang="ts">
/**
 * @file OwnerFinancialAddModal.vue
 * @description Modal dialog for recording a new commercial payment and receipt entry
 * in the Owner Admin financial ledger. Extracted from `OwnerFinancialsTab.vue` to keep
 * every `.vue` component comfortably under 500 lines.
 */

import { ref, watch } from 'vue';
import type {
  OwnerFinancialCategory,
  OwnerFinancialRecord,
  OwnerPaymentMethod,
  OwnerTransactionStatus,
} from '../../types/owner';
import { getCategoryDefaultDescription } from '../../utils/ownerFinancialsHelpers';
import { useOwnerStore } from '../../stores/ownerStore';
import { useAppI18n } from '../../i18n';
import { CheckCircle2 } from 'lucide-vue-next';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'created', record: OwnerFinancialRecord): void;
}>();

const { t } = useAppI18n();
const ownerStore = useOwnerStore();

const draftType = ref<OwnerFinancialCategory>('HARDWARE_KIT_SALE');
const draftDesc = ref(getCategoryDefaultDescription('HARDWARE_KIT_SALE', t));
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

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return;
    hasEditedDesc.value = false;
    draftDesc.value = getCategoryDefaultDescription(draftType.value, t);
    if (!draftRef.value.trim()) {
      draftRef.value = generateReceiptNumber();
    }
  },
);

watch(draftType, (nextType) => {
  if (!hasEditedDesc.value) {
    draftDesc.value = getCategoryDefaultDescription(nextType, t);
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
  draftDesc.value = getCategoryDefaultDescription(draftType.value, t);
  draftRef.value = '';
  draftNotes.value = '';
  emit('created', created);
}
</script>

<template>
  <div v-if="isOpen" class="owner-pin-overlay">
    <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
      <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 10px 0;">
        {{ t('owner.financials.addTitle') }}
      </h3>

      <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px;">
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; font-size: 11px;"
          @click="applyPreset('HARDWARE_KIT_SALE', t('owner.financials.descHardware'), 385, 'CASH')"
        >
          {{ t('owner.financials.presetKit') }}
        </button>
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; font-size: 11px;"
          @click="applyPreset('TD_ADMIN_FEE', t('owner.financials.presetTdDesc'), 150, 'CASH')"
        >
          {{ t('owner.financials.presetTd') }}
        </button>
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; font-size: 11px;"
          @click="applyPreset('LEAGUE_ADMIN_FEE', t('owner.financials.presetLeagueDesc'), 50, 'CASH')"
        >
          {{ t('owner.financials.presetLeague') }}
        </button>
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; font-size: 11px;"
          @click="applyPreset('AD_SPONSOR_SPLIT', t('owner.financials.presetAdDesc'), 130, 'ZELLE')"
        >
          {{ t('owner.financials.presetAd') }}
        </button>
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; font-size: 11px;"
          @click="applyPreset('OTHER', t('owner.financials.presetBomDesc'), -58, 'CASH')"
        >
          {{ t('owner.financials.presetBom') }}
        </button>
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.financials.categoryLabel') }}</label>
        <select v-model="draftType" class="owner-input">
          <option value="SAAS_SUBSCRIPTION">{{ t('owner.financials.optSaas') }}</option>
          <option value="HARDWARE_KIT_SALE">{{ t('owner.financials.optHardware') }}</option>
          <option value="TD_ADMIN_FEE">{{ t('owner.financials.optTd') }}</option>
          <option value="LEAGUE_ADMIN_FEE">{{ t('owner.financials.optLeague') }}</option>
          <option value="AD_SPONSOR_SPLIT">{{ t('owner.financials.optAd') }}</option>
          <option value="OTHER">{{ t('owner.financials.optOther') }}</option>
        </select>
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.financials.descLabel') }}</label>
        <input
          v-model="draftDesc"
          class="owner-input"
          :placeholder="t('owner.financials.descPlaceholder')"
          @input="hasEditedDesc = true"
        />
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.financials.amountLabel') }}</label>
          <input v-model.number="draftAmount" type="number" class="owner-input" />
        </div>

        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.financials.methodLabel') }}</label>
          <select v-model="draftTender" class="owner-input">
            <option value="CASH">{{ t('owner.financials.tenderCash') }}</option>
            <option value="CASH_ENVELOPE">{{ t('owner.financials.tenderEnvelope') }}</option>
            <option value="ZELLE">{{ t('owner.financials.tenderZelle') }}</option>
            <option value="VENMO">{{ t('owner.financials.tenderVenmo') }}</option>
            <option value="CASH_APP">{{ t('owner.financials.tenderCashApp') }}</option>
            <option value="SQUARE">{{ t('owner.financials.tenderSquare') }}</option>
            <option value="PAYPAL">{{ t('owner.financials.tenderPaypal') }}</option>
            <option value="CHECK">{{ t('owner.financials.tenderCheck') }}</option>
            <option value="STRIPE">{{ t('owner.financials.tenderStripe') }}</option>
          </select>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.financials.statusLabel') }}</label>
          <select v-model="draftStatus" class="owner-input">
            <option value="PAID">{{ t('owner.financials.optPaid') }}</option>
            <option value="PENDING">{{ t('owner.financials.optPending') }}</option>
            <option value="OVERDUE">{{ t('owner.financials.optOverdue') }}</option>
          </select>
        </div>

        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.financials.receiptNoLabel') }}</label>
          <input
            v-model="draftRef"
            class="owner-input"
            :placeholder="t('owner.financials.receiptNoPlaceholder')"
          />
        </div>
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.financials.notesLabel') }}</label>
        <input
          v-model="draftNotes"
          class="owner-input"
          :placeholder="t('owner.financials.notesPlaceholder')"
        />
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="emit('close')"
        >
          {{ t('owner.common.cancel') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px;"
          @click="handleAddTransaction"
        >
          <CheckCircle2 :size="16" /> {{ t('owner.financials.saveRecord') }}
        </button>
      </div>
    </div>
  </div>
</template>
