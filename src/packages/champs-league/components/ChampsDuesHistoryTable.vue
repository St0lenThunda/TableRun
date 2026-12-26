<script setup lang="ts">
/**
 * @file ChampsDuesHistoryTable.vue
 * @description Chronological payment history and audit log for Champ's 8-Ball League dues.
 * Allows inspecting individual transactions and voiding accidental records.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsDuesStore } from '../stores/champsDuesStore';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import { Receipt, RotateCcw, Trash2 } from 'lucide-vue-next';

const { t } = useAppI18n();
const duesStore = useChampsDuesStore();

const isResetLedgerModalOpen = ref<boolean>(false);
const voidingPaymentId = ref<string | null>(null);

function handleConfirmReset(): void {
  duesStore.resetLedger();
  isResetLedgerModalOpen.value = false;
}

function handleConfirmVoid(): void {
  if (voidingPaymentId.value) {
    duesStore.voidPayment(voidingPaymentId.value);
    voidingPaymentId.value = null;
  }
}
</script>

<template>
  <div class="audit-log-card">
    <div class="audit-header">
      <h4 class="form-title">
        <Receipt class="w-4 h-4 text-slate-400" />
        <span>{{ t('league.champs.dues.historyTitle', { count: duesStore.payments.length }) }}</span>
      </h4>
      <button
        type="button"
        class="reset-btn"
        :title="t('league.champs.dues.resetBaselineTitle')"
        @click="isResetLedgerModalOpen = true"
      >
        <RotateCcw class="w-3.5 h-3.5" />
        <span>{{ t('league.champs.dues.resetBaseline') }}</span>
      </button>
    </div>

    <div class="audit-scroll">
      <table class="audit-table">
        <thead>
          <tr>
            <th>{{ t('league.champs.dues.colDateTime') }}</th>
            <th>{{ t('league.champs.dues.colTeamShooter') }}</th>
            <th class="text-right">{{ t('league.champs.dues.colAmount') }}</th>
            <th>{{ t('league.champs.dues.colChannel') }}</th>
            <th>{{ t('league.champs.dues.colNotes') }}</th>
            <th class="text-center">{{ t('league.champs.dues.colVoid') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in duesStore.payments" :key="p.id">
            <td class="text-xs text-slate-400 whitespace-nowrap">{{ p.dateLabel }}</td>
            <td class="text-xs font-semibold text-white">
              <div>#{{ p.teamNumber }} {{ p.teamName }}</div>
              <div v-if="p.playerName" class="text-[10px] text-sky-400 font-normal">
                {{ t('league.champs.dues.paidBy', { name: p.playerName }) }}
              </div>
            </td>
            <td class="text-right font-mono font-bold text-xs text-emerald-400">
              ${{ p.amount.toFixed(2) }}
            </td>
            <td>
              <div class="flex items-center gap-1 flex-wrap">
                <span
                  class="channel-pill"
                  :class="p.paymentMethod === 'CASH_ENVELOPE' ? 'envelope-pill' : 'cash-pill'"
                >
                  {{ p.paymentMethod === 'CASH_ENVELOPE' ? t('league.champs.dues.envelopePill') : t('league.champs.dues.cashPill') }}
                </span>
                <span v-if="p.category === 'PLAYER_START'" class="cat-pill start-pill">{{ t('league.champs.dues.startPill') }}</span>
                <span v-else-if="p.category === 'SUB_START'" class="cat-pill sub-pill">{{ t('league.champs.dues.subPill') }}</span>
                <span v-else-if="p.category === 'TABLE_FEE'" class="cat-pill table-pill">{{ t('league.champs.dues.tablePill') }}</span>
              </div>
            </td>
            <td class="text-xs text-slate-400 italic">{{ p.notes || '—' }}</td>
            <td class="text-center">
              <button
                v-if="!p.id.startsWith('INIT-') && !p.id.startsWith('START-') && !p.id.startsWith('SUB-') && !p.id.startsWith('MATCH-')"
                type="button"
                class="void-btn"
                :title="t('league.champs.dues.voidTitle')"
                @click="voidingPaymentId = p.id"
              >
                <Trash2 class="w-3.5 h-3.5 text-rose-400" />
              </button>
              <span v-else class="text-[10px] text-slate-500 font-mono">{{ t('league.champs.dues.baseTag') }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Reset Dues Ledger Confirmation Modal -->
    <ConfirmModal
      :is-open="isResetLedgerModalOpen"
      :title="t('league.champs.confirm.resetLedgerTitle')"
      :message="t('league.champs.confirm.resetLedgerMsg')"
      :confirm-text="t('league.champs.confirm.resetLedgerConfirm')"
      :cancel-text="t('league.champs.confirm.resetLedgerCancel')"
      :is-destructive="true"
      @confirm="handleConfirmReset"
      @cancel="isResetLedgerModalOpen = false"
    />

    <!-- Void Dues Payment Confirmation Modal -->
    <ConfirmModal
      :is-open="Boolean(voidingPaymentId)"
      :title="t('league.champs.confirm.voidPaymentTitle')"
      :message="t('league.champs.confirm.voidPaymentMsg')"
      :confirm-text="t('league.champs.confirm.voidPaymentConfirm')"
      :cancel-text="t('league.champs.confirm.voidPaymentCancel')"
      :is-destructive="true"
      @confirm="handleConfirmVoid"
      @cancel="voidingPaymentId = null"
    />
  </div>
</template>

<style scoped>
.audit-log-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.audit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  padding-bottom: 0.5rem;
}

.form-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
  font-weight: 800;
  color: #f1f5f9;
  margin: 0;
}

.reset-btn {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  cursor: pointer;
}

.reset-btn:hover {
  color: #fff;
  border-color: #f59e0b;
}

.audit-scroll {
  overflow-x: auto;
}

.audit-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
}

.audit-table th {
  background: rgba(30, 41, 59, 0.9);
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  text-align: left;
}

.audit-table td {
  padding: 0.45rem 0.6rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.channel-pill {
  font-size: 0.62rem;
  font-weight: 800;
  padding: 0.12rem 0.4rem;
  border-radius: 3px;
  display: inline-block;
}

.channel-pill.cash-pill {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}

.channel-pill.envelope-pill {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.cat-pill {
  font-size: 0.58rem;
  font-weight: 800;
  padding: 0.1rem 0.35rem;
  border-radius: 3px;
  display: inline-block;
  text-transform: uppercase;
}

.cat-pill.start-pill {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.cat-pill.sub-pill {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.3);
}

.cat-pill.table-pill {
  background: rgba(148, 163, 184, 0.15);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.void-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0.15rem;
  border-radius: 3px;
}

.void-btn:hover {
  background: rgba(244, 63, 94, 0.2);
}
</style>
