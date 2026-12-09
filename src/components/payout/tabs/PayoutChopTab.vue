<script setup lang="ts">
/**
 * @file PayoutChopTab.vue
 * @description Late-Night Chop / Split Calculator.
 * Enables tournament directors to calculate and execute fair cash pot divisions when
 * competitors choose to split rather than play late-night finals (Equal vs Double Elimination Position-Weighted).
 */

import { computed } from 'vue';
import { usePayoutStore } from '../../../stores/payoutStore';
import type { ChopType } from '../../../types/payout';
import { Scale, CheckCircle2, RotateCcw, AlertCircle, Award } from 'lucide-vue-next';

const payoutStore = usePayoutStore();

const summary = computed(() => payoutStore.summary);
const eligiblePlayers = computed(() => payoutStore.chopEligiblePlayers);
const chopAgreement = computed(() => payoutStore.chopAgreement);
const chopPaidPlayerIds = computed(() => payoutStore.chopPaidPlayerIds);

/**
 * Executes a chosen chop model.
 */
function handleExecuteChop(type: ChopType) {
  payoutStore.executeChop(type);
}

/**
 * Reverts to standard tournament bracket payout distribution.
 */
function handleClearChop() {
  payoutStore.clearChop();
}
</script>

<template>
  <div class="chop-tab">
    <!-- Explanatory Header -->
    <div class="info-banner">
      <AlertCircle class="info-icon" :size="20" />
      <div class="info-text">
        <div class="info-title">Late-Night Tournament Split Calculator</div>
        <div class="info-desc">
          When matches stretch late into the night, finalists frequently negotiate a prize pool chop.
          TableRun computes balanced splits with physical bill rounding so payouts match cash on hand.
        </div>
      </div>
    </div>

    <!-- Active Agreement Alert -->
    <div v-if="chopAgreement?.isActive" class="active-chop-card">
      <div class="active-chop-header">
        <div class="badge-row">
          <CheckCircle2 class="text-emerald" :size="20" />
          <span class="active-title">Chop Agreement is ACTIVE</span>
          <span class="type-tag">{{ chopAgreement.chopType }} SPLIT</span>
        </div>
        <button class="btn-clear" @click="handleClearChop">
          <RotateCcw :size="14" />
          <span>Cancel & Revert</span>
        </button>
      </div>

      <div class="agreement-grid">
        <div
          v-for="p in chopAgreement.players"
          :key="p.playerId"
          class="player-chop-card"
        >
          <div class="p-bracket-life">
            <span v-if="p.bracketLife === 'WINNERS_CHAMP'" class="badge-winners">Undefeated (Hot Seat)</span>
            <span v-else-if="p.bracketLife === 'LOSERS_CHAMP'" class="badge-losers">1-Loss Finalist</span>
            <span v-else class="badge-alive">Surviving Finalist</span>
          </div>
          <div class="p-name">{{ p.playerName }}</div>
          <div class="p-final-amount">${{ p.finalAmount }}</div>
          <button
            type="button"
            class="btn-apply"
            style="min-height: 44px; margin-top: 8px; width: 100%;"
            @click="payoutStore.toggleChopPlayerPaid(p.playerId)"
          >
            {{ chopPaidPlayerIds.includes(p.playerId) ? 'PAID OUT' : 'Mark Paid' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Split Mode Selection -->
    <div v-else class="split-options">
      <!-- Option 1: Equal Chop -->
      <div class="split-card">
        <div class="card-top">
          <Scale class="text-cyan" :size="24" />
          <div>
            <div class="card-title">Equal Split (50/50 or N-Way)</div>
            <div class="card-subtitle">Divides remaining purse equally across all surviving finalists.</div>
          </div>
        </div>

        <div class="preview-box">
          <div class="preview-item">
            <span class="preview-label">Total Purse:</span>
            <span class="preview-val">${{ summary.netPrizePurse }}</span>
          </div>
          <div class="preview-item">
            <span class="preview-label">Participating:</span>
            <span class="preview-val">{{ eligiblePlayers.length }} players</span>
          </div>
          <div class="preview-item highlight">
            <span class="preview-label">Payout Each:</span>
            <span class="preview-val text-cyan">
              ~${{ eligiblePlayers.length > 0 ? Math.round(summary.netPrizePurse / eligiblePlayers.length) : 0 }}
            </span>
          </div>
        </div>

        <button
          class="btn-apply equal"
          :disabled="eligiblePlayers.length === 0 || summary.netPrizePurse === 0"
          @click="handleExecuteChop('EQUAL')"
        >
          <span>Agree to Equal Split</span>
        </button>
      </div>

      <!-- Option 2: Position-Weighted Split (Double Elimination) -->
      <div class="split-card">
        <div class="card-top">
          <Award class="text-amber" :size="24" />
          <div>
            <div class="card-title">Position-Weighted (Double Elim)</div>
            <div class="card-subtitle">
              Undefeated Hot Seat winner gets 62% equity premium since the challenger must win two sets.
            </div>
          </div>
        </div>

        <div class="preview-box">
          <template v-if="eligiblePlayers.length === 2">
            <div class="preview-item">
              <span class="preview-label">Undefeated (Winners):</span>
              <span class="preview-val text-amber">
                ${{ Math.round(summary.netPrizePurse * 0.62) }} (62%)
              </span>
            </div>
            <div class="preview-item">
              <span class="preview-label">Challenger (Losers):</span>
              <span class="preview-val text-slate">
                ${{ summary.netPrizePurse - Math.round(summary.netPrizePurse * 0.62) }} (38%)
              </span>
            </div>
          </template>
          <template v-else>
            <div class="preview-item">
              <span class="preview-label">Participating:</span>
              <span class="preview-val">{{ eligiblePlayers.length }} surviving players</span>
            </div>
            <div class="preview-item">
              <span class="preview-label">Weighting:</span>
              <span class="preview-val text-amber">Undefeated 2x • 1-Loss 1x</span>
            </div>
          </template>
        </div>

        <button
          class="btn-apply weighted"
          :disabled="eligiblePlayers.length < 2 || summary.netPrizePurse === 0"
          @click="handleExecuteChop('POSITION_WEIGHTED')"
        >
          <span>Agree to Position Split</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chop-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.info-banner {
  display: flex;
  gap: 12px;
  padding: 14px 18px;
  background: rgba(6, 182, 212, 0.08);
  border: 1px solid rgba(6, 182, 212, 0.25);
  border-radius: 10px;
  align-items: flex-start;
}

.info-icon {
  color: #06b6d4;
  flex-shrink: 0;
  margin-top: 2px;
}

.info-title {
  font-size: 13px;
  font-weight: 700;
  color: #e0f2fe;
  margin-bottom: 3px;
}

.info-desc {
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.45;
}

.split-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.split-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 16px;
}

.card-top {
  display: flex;
  gap: 12px;
}

.card-title {
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
}

.card-subtitle {
  font-size: 12px;
  color: #64748b;
  margin-top: 3px;
  line-height: 1.4;
}

.preview-box {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}

.preview-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.preview-label {
  color: #94a3b8;
}

.preview-val {
  font-weight: 700;
  font-family: var(--mono, monospace);
  color: #cbd5e1;
}

.preview-item.highlight .preview-val {
  font-size: 16px;
}

.btn-apply {
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn-apply.equal {
  background: linear-gradient(135deg, #06b6d4, #0284c7);
  color: #fff;
}

.btn-apply.weighted {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #000;
}

.btn-apply:hover:not(:disabled) {
  filter: brightness(1.15);
  transform: translateY(-1px);
}

.btn-apply:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  filter: grayscale(1);
}

.active-chop-card {
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.active-chop-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.badge-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.active-title {
  font-size: 14px;
  font-weight: 700;
  color: #a7f3d0;
}

.type-tag {
  font-size: 10px;
  font-weight: 800;
  background: #10b981;
  color: #000;
  padding: 2px 6px;
  border-radius: 4px;
}

.btn-clear {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-clear:hover {
  background: rgba(239, 68, 68, 0.2);
  border-color: rgba(239, 68, 68, 0.4);
  color: #fca5a5;
}

.agreement-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.player-chop-card {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 14px;
  text-align: center;
}

.p-bracket-life {
  margin-bottom: 6px;
}

.badge-winners {
  font-size: 10px;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(251, 191, 36, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
}

.badge-losers {
  font-size: 10px;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(148, 163, 184, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
}

.badge-alive {
  font-size: 10px;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  padding: 2px 6px;
  border-radius: 4px;
}

.p-name {
  font-size: 14px;
  font-weight: 700;
  color: #f8fafc;
  margin-bottom: 4px;
}

.p-final-amount {
  font-size: 24px;
  font-weight: 900;
  color: #34d399;
  font-family: var(--mono, monospace);
}

.p-sub-text {
  font-size: 10px;
  color: #64748b;
  margin-top: 2px;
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
  .split-options {
    grid-template-columns: 1fr;
  }
}
</style>
