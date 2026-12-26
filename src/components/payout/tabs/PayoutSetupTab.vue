<script setup lang="ts">
/**
 * @file PayoutSetupTab.vue
 * @description Payout configuration tab. Allows the tournament director to tune entry fees,
 * sponsor added money, venue green fees, administrative cuts, bill rounding ($1, $5, $10),
 * and payout schedule depth (Top 2, Top 4, Top 8, Top 16).
 */

import { computed } from 'vue';
import { usePayoutStore } from '../../../stores/payoutStore';
import type { PayoutScheduleType } from '../../../types/payout';
import { useAppI18n } from '../../../i18n';
import { DollarSign, Percent, ShieldCheck, Sparkles, Building2 } from 'lucide-vue-next';

const { t } = useAppI18n();
const payoutStore = usePayoutStore();

const summary = computed(() => payoutStore.summary);
const config = computed(() => payoutStore.config);

const ALL_SCHEDULE_OPTIONS: ReadonlyArray<{
  value: PayoutScheduleType;
  count: number;
  minPlayers: number;
}> = [
  { value: 'TOP_2', count: 2, minPlayers: 2 },
  { value: 'TOP_3', count: 3, minPlayers: 3 },
  { value: 'TOP_4', count: 4, minPlayers: 4 },
  { value: 'TOP_5', count: 5, minPlayers: 5 },
  { value: 'TOP_8', count: 8, minPlayers: 8 },
  { value: 'TOP_16', count: 16, minPlayers: 16 },
];

const visibleScheduleOptions = computed(() => {
  const count = summary.value.playerCount;
  const filtered = ALL_SCHEDULE_OPTIONS.filter((opt) => count >= opt.minPlayers);
  return filtered.length > 0 ? filtered : [ALL_SCHEDULE_OPTIONS[0]];
});

/**
 * Updates a numerical field in configuration safely.
 */
function handleNumberChange(field: keyof typeof payoutStore.config, val: string | number) {
  const num = Math.max(0, parseFloat(String(val)) || 0);
  payoutStore.updateConfig({ [field]: num });
}

function handleAdminDollarChange(val: string | number) {
  const dollars = Math.max(0, parseFloat(String(val)) || 0);
  const gross = summary.value.grossEntryPot;
  const pct = gross > 0 ? Math.min(50, Math.round((dollars / gross) * 1000) / 10) : 0;
  payoutStore.updateConfig({ adminFeePercentage: pct });
}

/**
 * Updates the bill rounding selection.
 */
function handleRoundToBill(val: 1 | 5 | 10) {
  payoutStore.updateConfig({ roundToBill: val });
}

/**
 * Updates the payout schedule template.
 */
function handleScheduleType(type: PayoutScheduleType) {
  payoutStore.updateConfig({ scheduleType: type });
}
</script>

<template>
  <div class="setup-tab">
    <!-- Top Financial Metrics Summary -->
    <div class="metrics-row">
      <div class="metric-card gross">
        <div class="metric-label">{{ t('payout.setup.grossEntry') }}</div>
        <div class="metric-val">${{ summary.grossEntryPot.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('payout.setup.playersTimesFee', { count: summary.playerCount, fee: config.entryFee }) }}</div>
      </div>

      <div class="metric-card added">
        <div class="metric-label">{{ t('payout.setup.sponsorAdded') }}</div>
        <div class="metric-val">+${{ summary.addedMoney.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('payout.setup.venueSponsorCash') }}</div>
      </div>

      <div class="metric-card deductions">
        <div class="metric-label">{{ t('payout.setup.totalDeductions') }}</div>
        <div class="metric-val">-${{ summary.totalDeductions.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('payout.setup.greenAdmin') }}</div>
      </div>

      <div class="metric-card net">
        <div class="metric-label">{{ t('payout.setup.netPurse') }}</div>
        <div class="metric-val text-cyan">${{ summary.netPrizePurse.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('payout.setup.guaranteed') }}</div>
      </div>
    </div>

    <!-- Configuration Form -->
    <div class="config-grid">
      <!-- Entry Fee -->
      <div class="field-group">
        <label class="field-label">
          <DollarSign class="field-icon" :size="16" />
          <span>{{ t('payout.setup.entryFeeLabel') }}</span>
        </label>
        <input
          type="number"
          min="0"
          step="5"
          class="field-input"
          :value="config.entryFee"
          @input="handleNumberChange('entryFee', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">{{ t('payout.setup.entryFeeDesc') }}</div>
      </div>

      <!-- Sponsor Added Money -->
      <div class="field-group">
        <label class="field-label">
          <Sparkles class="field-icon text-amber" :size="16" />
          <span>{{ t('payout.setup.addedMoneyLabel') }}</span>
        </label>
        <input
          type="number"
          min="0"
          step="25"
          class="field-input"
          :value="config.addedMoney"
          @input="handleNumberChange('addedMoney', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">{{ t('payout.setup.addedMoneyDesc') }}</div>
      </div>

      <!-- Venue Green Fee Deduction -->
      <div class="field-group">
        <label class="field-label">
          <Building2 class="field-icon" :size="16" />
          <span>{{ t('payout.setup.greenFeeLabel') }}</span>
        </label>
        <input
          type="number"
          min="0"
          step="1"
          class="field-input"
          :value="config.venueGreenFeePerPlayer"
          @input="handleNumberChange('venueGreenFeePerPlayer', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">{{ t('payout.setup.greenFeeDesc') }}</div>
      </div>

      <!-- Director Admin Fee (% & $) -->
      <div class="field-group">
        <label class="field-label">
          <Percent class="field-icon" :size="16" />
          <span>{{ t('payout.setup.adminFeeLabel') }}</span>
        </label>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div>
            <span style="display: block; font-size: 11px; color: #94a3b8; margin-bottom: 4px;">{{ t('payout.setup.percentLabel') }}</span>
            <input
              type="number"
              min="0"
              max="50"
              step="1"
              class="field-input"
              :value="config.adminFeePercentage"
              @input="handleNumberChange('adminFeePercentage', ($event.target as HTMLInputElement).value)"
            />
          </div>
          <div>
            <span style="display: block; font-size: 11px; color: #94a3b8; margin-bottom: 4px;">{{ t('payout.setup.dollarsLabel') }}</span>
            <input
              type="number"
              min="0"
              step="1"
              class="field-input"
              :value="summary.adminFeeDeductions"
              @input="handleAdminDollarChange(($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>
        <div class="field-desc">{{ t('payout.setup.adminFeeDesc') }}</div>
      </div>
    </div>

    <!-- Payout Schedule Depth & Physical Bill Rounding -->
    <div class="control-row">
      <!-- Schedule Template -->
      <div class="selector-box">
        <div class="selector-title">
          <ShieldCheck :size="16" class="text-cyan" />
          <span>{{ t('payout.setup.curveDepthLabel') }}</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <button
            class="seg-btn"
            style="width: 100%; min-height: 44px;"
            :class="{ active: config.scheduleType === 'AUTO' }"
            @click="handleScheduleType('AUTO')"
          >
            {{ t('payout.setup.autoBestFit') }}
          </button>
          <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;">
            <button
              v-for="opt in visibleScheduleOptions"
              :key="opt.value"
              class="seg-btn"
              style="min-height: 44px;"
              :class="{ active: config.scheduleType === opt.value }"
              @click="handleScheduleType(opt.value)"
            >
              {{ t('payout.setup.topN', { count: opt.count }) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Cash Bill Rounding -->
      <div class="selector-box">
        <div class="selector-title">
          <DollarSign :size="16" class="text-emerald" />
          <span>{{ t('payout.setup.billRoundingLabel') }}</span>
        </div>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 1 }"
            @click="handleRoundToBill(1)"
          >
            {{ t('payout.setup.bill1') }}
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 5 }"
            @click="handleRoundToBill(5)"
          >
            {{ t('payout.setup.bill5') }}
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 10 }"
            @click="handleRoundToBill(10)"
          >
            {{ t('payout.setup.bill10') }}
          </button>
        </div>
        <div class="helper-text">
          {{ t('payout.setup.roundingHelper') }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.setup-tab {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.metrics-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.metric-card {
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  backdrop-filter: blur(8px);
}

.metric-card.net {
  background: rgba(6, 182, 212, 0.08);
  border-color: rgba(6, 182, 212, 0.25);
}

.metric-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
  color: #94a3b8;
  margin-bottom: 4px;
}

.metric-val {
  font-size: 22px;
  font-weight: 800;
  font-family: var(--mono, monospace);
  color: #f8fafc;
}

.metric-sub {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.config-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #cbd5e1;
}

.field-icon {
  color: #94a3b8;
}

.field-input {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 10px 14px;
  color: #fff;
  font-size: 15px;
  font-family: var(--mono, monospace);
  outline: none;
  transition: all 0.2s ease;
}

.field-input:focus {
  border-color: #06b6d4;
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.25);
}

.field-desc {
  font-size: 11px;
  color: #64748b;
}

.control-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.selector-box {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.selector-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
}

.btn-group {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.seg-btn {
  flex: 1;
  min-width: 60px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.seg-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.seg-btn.active {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.25), rgba(2, 132, 199, 0.35));
  border-color: #06b6d4;
  color: #fff;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(6, 182, 212, 0.2);
}

.helper-text {
  font-size: 11px;
  color: #64748b;
  line-height: 1.4;
}

.text-cyan {
  color: #06b6d4;
}

.text-emerald {
  color: #10b981;
}

.text-amber {
  color: #f59e0b;
}

@media (max-width: 640px) {
  .metrics-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .config-grid,
  .control-row {
    grid-template-columns: 1fr;
  }
}
</style>
