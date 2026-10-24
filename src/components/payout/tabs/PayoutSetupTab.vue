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
import { DollarSign, Percent, ShieldCheck, Sparkles, Building2 } from 'lucide-vue-next';

const payoutStore = usePayoutStore();

const summary = computed(() => payoutStore.summary);
const config = computed(() => payoutStore.config);

/**
 * Updates a numerical field in configuration safely.
 */
function handleNumberChange(field: keyof typeof payoutStore.config, val: string | number) {
  const num = Math.max(0, parseFloat(String(val)) || 0);
  payoutStore.updateConfig({ [field]: num });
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
        <div class="metric-label">Gross Entry Pot</div>
        <div class="metric-val">${{ summary.grossEntryPot.toLocaleString() }}</div>
        <div class="metric-sub">{{ summary.playerCount }} players × ${{ config.entryFee }}</div>
      </div>

      <div class="metric-card added">
        <div class="metric-label">Sponsor Added</div>
        <div class="metric-val">+${{ summary.addedMoney.toLocaleString() }}</div>
        <div class="metric-sub">Venue / Sponsor Cash</div>
      </div>

      <div class="metric-card deductions">
        <div class="metric-label">Total Deductions</div>
        <div class="metric-val">-${{ summary.totalDeductions.toLocaleString() }}</div>
        <div class="metric-sub">Green fees + Admin</div>
      </div>

      <div class="metric-card net">
        <div class="metric-label">Net Prize Purse</div>
        <div class="metric-val text-cyan">${{ summary.netPrizePurse.toLocaleString() }}</div>
        <div class="metric-sub">100% Guaranteed to Players</div>
      </div>
    </div>

    <!-- Configuration Form -->
    <div class="config-grid">
      <!-- Entry Fee -->
      <div class="field-group">
        <label class="field-label">
          <DollarSign class="field-icon" :size="16" />
          <span>Player Entry Fee ($)</span>
        </label>
        <input
          type="number"
          min="0"
          step="5"
          class="field-input"
          :value="config.entryFee"
          @input="handleNumberChange('entryFee', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">Cost per player to enter the tournament.</div>
      </div>

      <!-- Sponsor Added Money -->
      <div class="field-group">
        <label class="field-label">
          <Sparkles class="field-icon text-amber" :size="16" />
          <span>Sponsor Added Money ($)</span>
        </label>
        <input
          type="number"
          min="0"
          step="25"
          class="field-input"
          :value="config.addedMoney"
          @input="handleNumberChange('addedMoney', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">Extra cash contributed by pool room or sponsors.</div>
      </div>

      <!-- Venue Green Fee Deduction -->
      <div class="field-group">
        <label class="field-label">
          <Building2 class="field-icon" :size="16" />
          <span>Venue Green Fee ($/Player)</span>
        </label>
        <input
          type="number"
          min="0"
          step="1"
          class="field-input"
          :value="config.venueGreenFeePerPlayer"
          @input="handleNumberChange('venueGreenFeePerPlayer', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">Table rental fee deducted per competitor for the venue.</div>
      </div>

      <!-- Director Admin Fee % -->
      <div class="field-group">
        <label class="field-label">
          <Percent class="field-icon" :size="16" />
          <span>Director Admin Fee (%)</span>
        </label>
        <input
          type="number"
          min="0"
          max="50"
          step="1"
          class="field-input"
          :value="config.adminFeePercentage"
          @input="handleNumberChange('adminFeePercentage', ($event.target as HTMLInputElement).value)"
        />
        <div class="field-desc">Tournament director administrative deduction (if any).</div>
      </div>
    </div>

    <!-- Payout Schedule Depth & Physical Bill Rounding -->
    <div class="control-row">
      <!-- Schedule Template -->
      <div class="selector-box">
        <div class="selector-title">
          <ShieldCheck :size="16" class="text-cyan" />
          <span>Payout Curve Depth</span>
        </div>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'AUTO' }"
            @click="handleScheduleType('AUTO')"
          >
            Auto (Best Fit)
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_2' }"
            @click="handleScheduleType('TOP_2')"
          >
            Top 2
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_4' }"
            @click="handleScheduleType('TOP_4')"
          >
            Top 4
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_8' }"
            @click="handleScheduleType('TOP_8')"
          >
            Top 8
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_16' }"
            @click="handleScheduleType('TOP_16')"
          >
            Top 16
          </button>
        </div>
      </div>

      <!-- Cash Bill Rounding -->
      <div class="selector-box">
        <div class="selector-title">
          <DollarSign :size="16" class="text-emerald" />
          <span>Physical Cash Bill Rounding</span>
        </div>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 1 }"
            @click="handleRoundToBill(1)"
          >
            $1 Exact
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 5 }"
            @click="handleRoundToBill(5)"
          >
            $5 Bills
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 10 }"
            @click="handleRoundToBill(10)"
          >
            $10 Bills
          </button>
        </div>
        <div class="helper-text">
          Breakage remainder is automatically balanced to 1st Place to ensure ledger accuracy.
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
