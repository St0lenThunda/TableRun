<script setup lang="ts">
/**
 * @file CalcuttaPayoutsTab.vue
 * @description Payout ledger and configuration for the Calcutta Auction.
 * Links tournament bracket finishes to winning bidders and calculates exact 50% player buy-back distributions.
 */

import { computed } from 'vue';
import { useCalcuttaStore } from '../../../stores/calcuttaStore';
import type { PayoutScheduleType } from '../../../types/payout';
import { Award, Check, Wallet, Percent, DollarSign, Clock, ShieldCheck } from 'lucide-vue-next';

const calcuttaStore = useCalcuttaStore();

const summary = computed(() => calcuttaStore.summary);
const config = computed(() => calcuttaStore.config);

function handleHouseCutChange(val: string | number) {
  const num = Math.max(0, Math.min(50, parseFloat(String(val)) || 0));
  calcuttaStore.updateConfig({ houseCutPercentage: num });
}

function handleRoundToBill(val: 1 | 5 | 10) {
  calcuttaStore.updateConfig({ roundToBill: val });
}

function handleScheduleType(type: PayoutScheduleType) {
  calcuttaStore.updateConfig({ scheduleType: type });
}

function handleToggleDisbursed(place: number) {
  calcuttaStore.toggleDisbursed(place);
}
</script>

<template>
  <div class="payouts-tab">
    <!-- Top Financial Metrics -->
    <div class="metrics-row">
      <div class="metric-card">
        <div class="metric-label">Gross Calcutta Pot</div>
        <div class="metric-val text-amber">${{ summary.grossAuctionPurse.toLocaleString() }}</div>
        <div class="metric-sub">{{ summary.soldLotsCount }} lots sold</div>
      </div>

      <div class="metric-card">
        <div class="metric-label">House / Charity Cut</div>
        <div class="metric-val text-rose">-${{ summary.houseCutAmount.toLocaleString() }}</div>
        <div class="metric-sub">{{ config.houseCutPercentage }}% venue retention</div>
      </div>

      <div class="metric-card highlight">
        <div class="metric-label">Net Calcutta Purse</div>
        <div class="metric-val text-emerald">${{ summary.netAuctionPurse.toLocaleString() }}</div>
        <div class="metric-sub">Paid to Bidders & Players</div>
      </div>
    </div>

    <!-- Configuration Controls -->
    <div class="config-bar">
      <!-- House Cut % -->
      <div class="ctrl-group">
        <label class="ctrl-label">
          <Percent :size="14" />
          <span>House Cut (%)</span>
        </label>
        <input
          type="number"
          min="0"
          max="30"
          step="1"
          class="ctrl-input"
          :value="config.houseCutPercentage"
          @input="handleHouseCutChange(($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- Schedule Depth -->
      <div class="ctrl-group">
        <label class="ctrl-label">
          <ShieldCheck :size="14" />
          <span>Payout Depth</span>
        </label>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'AUTO' }"
            @click="handleScheduleType('AUTO')"
          >
            Auto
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
        </div>
      </div>

      <!-- Cash Bill Rounding -->
      <div class="ctrl-group">
        <label class="ctrl-label">
          <DollarSign :size="14" />
          <span>Bill Rounding</span>
        </label>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 1 }"
            @click="handleRoundToBill(1)"
          >
            $1
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 5 }"
            @click="handleRoundToBill(5)"
          >
            $5
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.roundToBill === 10 }"
            @click="handleRoundToBill(10)"
          >
            $10
          </button>
        </div>
      </div>
    </div>

    <!-- Calcutta Payout Table -->
    <div class="table-container">
      <table class="payout-table">
        <thead>
          <tr>
            <th class="th-place">Place</th>
            <th class="th-pct">% Pool</th>
            <th class="th-total">Tier Total</th>
            <th class="th-player">Tournament Competitor</th>
            <th class="th-bidder">Winning Bidder</th>
            <th class="th-split">Bidder Payout</th>
            <th class="th-split">Player Payout (50%)</th>
            <th class="th-action">Cash Handout</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="tier in summary.tiers"
            :key="tier.place"
            :class="{ 'row-disbursed': tier.isDisbursed }"
          >
            <td class="td-place">
              <div class="place-badge" :class="'rank-' + tier.place">
                <Award v-if="tier.place === 1" :size="14" class="text-amber" />
                <span>{{ tier.placeLabel }}</span>
              </div>
            </td>

            <td class="td-pct">
              {{ (tier.percentage * 100).toFixed(0) }}%
            </td>

            <td class="td-total">
              ${{ tier.totalTierAmount.toLocaleString() }}
            </td>

            <td class="td-player">
              <span v-if="tier.playerNames.length > 0" class="player-pill">
                {{ tier.playerNames.join(', ') }}
              </span>
              <span v-else class="pending-pill">
                <Clock :size="12" />
                <span>Pending Bracket</span>
              </span>
            </td>

            <td class="td-bidder">
              <span v-if="tier.bidderName" class="bidder-val">{{ tier.bidderName }}</span>
              <span v-else class="text-slate">—</span>
            </td>

            <td class="td-split">
              <span class="payout-val text-emerald">${{ tier.bidderPayout }}</span>
            </td>

            <td class="td-split">
              <span v-if="tier.playerPayout > 0" class="payout-val text-cyan">
                ${{ tier.playerPayout }}
              </span>
              <span v-else class="text-slate">$0 (No buy-back)</span>
            </td>

            <td class="td-action">
              <button
                class="disburse-btn"
                :class="{ active: tier.isDisbursed }"
                @click="handleToggleDisbursed(tier.place)"
              >
                <Check v-if="tier.isDisbursed" :size="14" />
                <Wallet v-else :size="14" />
                <span>{{ tier.isDisbursed ? 'PAID OUT' : 'Mark Paid' }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.payouts-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.metrics-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.metric-card {
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
}

.metric-card.highlight {
  background: rgba(16, 185, 129, 0.08);
  border-color: rgba(16, 185, 129, 0.25);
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

.config-bar {
  display: flex;
  gap: 16px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 12px 16px;
  align-items: center;
  flex-wrap: wrap;
}

.ctrl-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ctrl-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.ctrl-input {
  width: 60px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 6px 8px;
  color: #fff;
  font-family: var(--mono, monospace);
  font-size: 13px;
  outline: none;
}

.btn-group {
  display: flex;
  gap: 4px;
}

.seg-btn {
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.seg-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.seg-btn.active {
  background: rgba(16, 185, 129, 0.2);
  border-color: #10b981;
  color: #34d399;
  font-weight: 700;
}

.table-container {
  overflow-x: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.4);
}

.payout-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.payout-table th {
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.03);
  color: #94a3b8;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.payout-table td {
  padding: 12px 14px;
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
  color: #e2e8f0;
}

.place-badge.rank-1 {
  color: #fbbf24;
}

.td-pct,
.td-total {
  font-family: var(--mono, monospace);
  color: #cbd5e1;
  font-weight: 600;
}

.player-pill {
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
  color: #38bdf8;
  padding: 2px 7px;
  border-radius: 4px;
  font-weight: 600;
  font-size: 12px;
}

.pending-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #64748b;
  font-size: 11.5px;
  font-style: italic;
}

.bidder-val {
  font-weight: 600;
  color: #f1f5f9;
}

.payout-val {
  font-weight: 800;
  font-family: var(--mono, monospace);
}

.disburse-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: #cbd5e1;
  font-size: 11.5px;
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

.text-rose {
  color: #f43f5e;
}

.text-slate {
  color: #64748b;
}

@media (max-width: 640px) {
  .metrics-row {
    grid-template-columns: 1fr;
  }
}
</style>
