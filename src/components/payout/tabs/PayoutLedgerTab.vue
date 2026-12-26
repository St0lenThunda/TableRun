<script setup lang="ts">
/**
 * @file PayoutLedgerTab.vue
 * @description Live tournament payout distribution ledger. Connects directly to the bracket DAG
 * to display placed players, exact cash payouts per competitor, and provides one-click
 * physical cash disbursement tracking.
 */

import { computed } from 'vue';
import { usePayoutStore } from '../../../stores/payoutStore';
import { Check, Clock, Award, Wallet } from 'lucide-vue-next';
import { useAppI18n, formatPlacementLabel } from '../../../i18n';

const { t } = useAppI18n();
const payoutStore = usePayoutStore();

function formatChopType(chopType: string): string {
  switch (chopType) {
    case 'EQUAL':
      return t('payout.chopTypes.EQUAL');
    case 'POSITION_WEIGHTED':
      return t('payout.chopTypes.POSITION_WEIGHTED');
    case 'CUSTOM':
      return t('payout.chopTypes.CUSTOM');
    default:
      return chopType;
  }
}

const summary = computed(() => payoutStore.summary);
const winnersBracketStandings = computed(() => payoutStore.winnersBracketStandings);
const chopPaidPlayerIds = computed(() => payoutStore.chopPaidPlayerIds);

/**
 * Total dollar amount physically disbursed so far.
 */
const totalDisbursed = computed(() => {
  return summary.value.tiers
    .filter((t) => t.isDisbursed)
    .reduce((sum, t) => sum + t.totalTierAmount, 0);
});

/**
 * Remaining cash left in the tournament purse envelope.
 */
const remainingToDisburse = computed(() => {
  return Math.max(0, summary.value.netPrizePurse - totalDisbursed.value);
});

function handleToggleDisbursed(place: number) {
  payoutStore.toggleDisbursed(place);
}
</script>

<template>
  <div class="ledger-tab">
    <!-- Live Envelope Status Banner -->
    <div class="envelope-banner">
      <div class="envelope-item">
        <span class="env-label">{{ t('payout.ledger.totalPurse') }}</span>
        <span class="env-val text-cyan">${{ summary.netPrizePurse.toLocaleString() }}</span>
      </div>
      <div class="envelope-item">
        <span class="env-label">{{ t('payout.ledger.cashDisbursed') }}</span>
        <span class="env-val text-emerald">${{ totalDisbursed.toLocaleString() }}</span>
      </div>
      <div class="envelope-item">
        <span class="env-label">{{ t('payout.ledger.envelopeBalance') }}</span>
        <span class="env-val text-amber">${{ remainingToDisburse.toLocaleString() }}</span>
      </div>
    </div>

    <!-- Active Chop Notice (if active) -->
    <div v-if="summary.chopAgreement?.isActive" class="chop-alert">
      <div class="chop-alert-header">
        <Award class="text-amber" :size="18" />
        <span class="chop-title">{{ t('payout.ledger.activeChopTitle') }}</span>
        <span class="chop-badge">{{ t('payout.ledger.chopBadge', { type: formatChopType(summary.chopAgreement.chopType) }) }}</span>
      </div>
      <div class="chop-breakdown-chips">
        <button
          v-for="p in summary.chopAgreement.players"
          :key="p.playerId"
          type="button"
          class="chop-player-chip"
          style="min-height: 44px; cursor: pointer;"
          @click="payoutStore.toggleChopPlayerPaid(p.playerId)"
        >
          <span class="p-name">{{ p.playerName }}:</span>
          <span class="p-val">${{ p.finalAmount }}</span>
          <span style="margin-left: 6px; font-weight: 800; color: #34d399;">
            {{ chopPaidPlayerIds.includes(p.playerId) ? t('payout.ledger.paid') : t('payout.ledger.markPaid') }}
          </span>
        </button>
      </div>
    </div>

    <!-- Winners Bracket Current Standings -->
    <div v-if="winnersBracketStandings.length > 0" class="chop-alert" style="border-color: rgba(56, 189, 248, 0.35);">
      <div class="chop-alert-header">
        <Award class="text-cyan" :size="18" />
        <span class="chop-title">{{ t('payout.ledger.winnersStandings') }}</span>
      </div>
      <div class="chop-breakdown-chips">
        <div
          v-for="entry in winnersBracketStandings"
          :key="entry.playerId"
          class="chop-player-chip"
        >
          <span class="p-name">{{ entry.playerName }}</span>
          <span class="p-val" style="color: #38bdf8;">{{ formatPlacementLabel(entry.positionLabel, t) }}</span>
        </div>
      </div>
    </div>

    <!-- Tier Ledger Table -->
    <div class="table-container">
      <table class="ledger-table">
        <thead>
          <tr>
            <th class="th-place">{{ t('payout.ledger.colPlace') }}</th>
            <th class="th-pct">{{ t('payout.ledger.colPoolPct') }}</th>
            <th class="th-payout">{{ t('payout.ledger.colPayoutPlayer') }}</th>
            <th class="th-total">{{ t('payout.ledger.colTotalTier') }}</th>
            <th class="th-players">{{ t('payout.ledger.colCompetitors') }}</th>
            <th class="th-status">{{ t('payout.ledger.colCashOut') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="tier in summary.tiers"
            :key="tier.place"
            :class="{ 'row-disbursed': tier.isDisbursed }"
          >
            <!-- Placement Badge -->
            <td class="td-place">
              <div class="place-badge" :class="'rank-' + tier.place">
                <Award v-if="tier.place === 1" :size="14" class="text-amber" />
                <span>{{ formatPlacementLabel(tier.placeLabel, t) }}</span>
              </div>
            </td>

            <!-- Percentage -->
            <td class="td-pct">
              {{ (tier.percentage * 100).toFixed(0) }}%
            </td>

            <!-- Individual Payout -->
            <td class="td-payout">
              <span class="payout-amount">${{ tier.payoutPerPlayer.toLocaleString() }}</span>
              <span v-if="tier.recipientCount > 1" class="split-hint">
                {{ t('payout.ledger.eachPlayers', { count: tier.recipientCount }) }}
              </span>
            </td>

            <!-- Total Tier Amount -->
            <td class="td-total">
              ${{ tier.totalTierAmount.toLocaleString() }}
            </td>

            <!-- Placed Player(s) from Bracket DAG -->
            <td class="td-players">
              <div v-if="tier.playerNames.length > 0" class="player-pill-list">
                <span
                  v-for="(name, idx) in tier.playerNames"
                  :key="idx"
                  class="player-pill"
                >
                  {{ name }}
                </span>
              </div>
              <div v-else class="pending-pill">
                <Clock :size="12" />
                <span>{{ t('payout.ledger.pendingMatches') }}</span>
              </div>
            </td>

            <!-- Cash Disbursed Action Button -->
            <td class="td-status">
              <button
                class="disburse-btn"
                :class="{ active: tier.isDisbursed }"
                @click="handleToggleDisbursed(tier.place)"
              >
                <Check v-if="tier.isDisbursed" :size="14" />
                <Wallet v-else :size="14" />
                <span>{{ tier.isDisbursed ? t('payout.ledger.paidOut') : t('payout.ledger.markPaid') }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.ledger-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.envelope-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 18px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  font-family: var(--mono, monospace);
  font-size: 13px;
}

.envelope-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.env-label {
  color: #94a3b8;
  font-size: 12px;
}

.env-val {
  font-weight: 800;
  font-size: 16px;
}

.chop-alert {
  padding: 12px 16px;
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chop-alert-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.chop-title {
  font-size: 13px;
  font-weight: 700;
  color: #fde68a;
}

.chop-badge {
  font-size: 10px;
  font-weight: 800;
  background: #f59e0b;
  color: #000;
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.05em;
}

.chop-breakdown-chips {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.chop-player-chip {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(245, 158, 11, 0.25);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  display: flex;
  gap: 6px;
}

.p-name {
  color: #cbd5e1;
}

.p-val {
  font-weight: 700;
  color: #38bdf8;
  font-family: var(--mono, monospace);
}

.table-container {
  overflow-x: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.4);
}

.ledger-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

.ledger-table th {
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.03);
  color: #94a3b8;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.ledger-table td {
  padding: 14px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  vertical-align: middle;
}

.row-disbursed {
  background: rgba(16, 185, 129, 0.04);
}

.place-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  font-size: 13px;
  color: #e2e8f0;
}

.place-badge.rank-1 {
  color: #fbbf24;
}

.place-badge.rank-2 {
  color: #cbd5e1;
}

.place-badge.rank-3 {
  color: #d97706;
}

.td-pct {
  font-family: var(--mono, monospace);
  color: #94a3b8;
}

.td-payout {
  font-family: var(--mono, monospace);
}

.payout-amount {
  font-size: 16px;
  font-weight: 800;
  color: #f8fafc;
}

.split-hint {
  font-size: 11px;
  color: #64748b;
  display: block;
}

.td-total {
  font-family: var(--mono, monospace);
  color: #cbd5e1;
  font-weight: 600;
}

.player-pill-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.player-pill {
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
  color: #38bdf8;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 12px;
}

.pending-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
  font-size: 12px;
  font-style: italic;
}

.disburse-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 7px;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.disburse-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.disburse-btn.active {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(16, 185, 129, 0.5);
  color: #34d399;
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
</style>
