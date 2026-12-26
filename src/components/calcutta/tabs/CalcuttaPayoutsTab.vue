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
import { useAppI18n, formatPlacementLabel } from '../../../i18n';
import './calcuttaPayoutsTab.css';

const { t } = useAppI18n();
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
        <div class="metric-label">{{ t('calcutta.payouts.grossPot') }}</div>
        <div class="metric-val text-amber">${{ summary.grossAuctionPurse.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('calcutta.payouts.lotsSoldCount', { count: summary.soldLotsCount }) }}</div>
      </div>

      <div class="metric-card">
        <div class="metric-label">{{ t('calcutta.payouts.houseCut') }}</div>
        <div class="metric-val text-rose">-${{ summary.houseCutAmount.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('calcutta.payouts.retentionPct', { pct: config.houseCutPercentage }) }}</div>
      </div>

      <div class="metric-card highlight">
        <div class="metric-label">{{ t('calcutta.payouts.netPurse') }}</div>
        <div class="metric-val text-emerald">${{ summary.netAuctionPurse.toLocaleString() }}</div>
        <div class="metric-sub">{{ t('calcutta.payouts.paidBiddersPlayers') }}</div>
      </div>
    </div>

    <!-- Configuration Controls -->
    <div class="config-bar">
      <!-- House Cut % -->
      <div class="ctrl-group">
        <label class="ctrl-label">
          <Percent :size="14" />
          <span>{{ t('calcutta.payouts.houseCutLabel') }}</span>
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
          <span>{{ t('calcutta.payouts.payoutDepthLabel') }}</span>
        </label>
        <div class="btn-group">
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'AUTO' }"
            @click="handleScheduleType('AUTO')"
          >
            {{ t('calcutta.payouts.auto') }}
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_2' }"
            @click="handleScheduleType('TOP_2')"
          >
            {{ t('calcutta.payouts.top2') }}
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_4' }"
            @click="handleScheduleType('TOP_4')"
          >
            {{ t('calcutta.payouts.top4') }}
          </button>
          <button
            class="seg-btn"
            :class="{ active: config.scheduleType === 'TOP_8' }"
            @click="handleScheduleType('TOP_8')"
          >
            {{ t('calcutta.payouts.top8') }}
          </button>
        </div>
      </div>

      <!-- Cash Bill Rounding -->
      <div class="ctrl-group">
        <label class="ctrl-label">
          <DollarSign :size="14" />
          <span>{{ t('calcutta.payouts.billRoundingLabel') }}</span>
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
            <th class="th-place">{{ t('calcutta.payouts.colPlace') }}</th>
            <th class="th-pct">{{ t('calcutta.payouts.colPctPool') }}</th>
            <th class="th-total">{{ t('calcutta.payouts.colTierTotal') }}</th>
            <th class="th-player">{{ t('calcutta.payouts.colCompetitor') }}</th>
            <th class="th-bidder">{{ t('calcutta.payouts.colBidder') }}</th>
            <th class="th-split">{{ t('calcutta.payouts.colBidderPayout') }}</th>
            <th class="th-split">{{ t('calcutta.payouts.colPlayerPayout') }}</th>
            <th class="th-action">{{ t('calcutta.payouts.colCashHandout') }}</th>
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
                <span>{{ formatPlacementLabel(tier.placeLabel, t) }}</span>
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
                <span>{{ t('calcutta.payouts.pendingBracket') }}</span>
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
              <span v-else class="text-slate">{{ t('calcutta.payouts.noBuyback') }}</span>
            </td>

            <td class="td-action">
              <button
                class="disburse-btn"
                :class="{ active: tier.isDisbursed }"
                @click="handleToggleDisbursed(tier.place)"
              >
                <Check v-if="tier.isDisbursed" :size="14" />
                <Wallet v-else :size="14" />
                <span>{{ tier.isDisbursed ? t('calcutta.payouts.paidOut') : t('calcutta.payouts.markPaid') }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
