<script setup lang="ts">
/**
 * @file CalcuttaRosterTab.vue
 * @description Roster table view of all Calcutta auction lots.
 * Allows quick inspection of winning bids, buyers, 50% player equity flags, and jump-to-block actions.
 */

import { ref, computed } from 'vue';
import { useCalcuttaStore } from '../../../stores/calcuttaStore';
import type { CalcuttaLotStatus } from '../../../types/calcutta';
import { Gavel, CheckCircle2, XCircle, Clock } from 'lucide-vue-next';
import { useAppI18n } from '../../../i18n';

const { t } = useAppI18n();
const calcuttaStore = useCalcuttaStore();

const filter = ref<'ALL' | CalcuttaLotStatus>('ALL');

const lots = computed(() => {
  if (filter.value === 'ALL') return calcuttaStore.lots;
  return calcuttaStore.lots.filter((l) => l.status === filter.value);
});

const soldCount = computed(() => calcuttaStore.lots.filter((l) => l.status === 'SOLD').length);
const totalGross = computed(() => {
  return calcuttaStore.lots
    .filter((l) => l.status === 'SOLD')
    .reduce((sum, l) => sum + l.highestBid, 0);
});

const avgBid = computed(() => {
  if (soldCount.value === 0) return 0;
  return Math.round(totalGross.value / soldCount.value);
});

function handlePutOnBlock(playerId: string) {
  calcuttaStore.selectLot(playerId);
  calcuttaStore.activeTab = 'AUCTION';
}

function formatLotStatus(status: string): string {
  switch (status) {
    case 'UPCOMING':
      return t('calcutta.statuses.UPCOMING');
    case 'ON_BLOCK':
      return t('calcutta.statuses.ON_BLOCK');
    case 'ACTIVE':
      return t('calcutta.statuses.ACTIVE');
    case 'SOLD':
      return t('calcutta.statuses.SOLD');
    case 'PASSED':
      return t('calcutta.statuses.PASSED');
    default:
      return status;
  }
}
</script>

<template>
  <div class="roster-tab">
    <!-- Quick Stats Metrics -->
    <div class="stats-row">
      <div class="stat-box">
        <span class="stat-label">{{ t('calcutta.roster.lotsSold') }}</span>
        <span class="stat-val text-cyan">{{ soldCount }} / {{ calcuttaStore.lots.length }}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">{{ t('calcutta.roster.totalPot') }}</span>
        <span class="stat-val text-emerald">${{ totalGross.toLocaleString() }}</span>
      </div>
      <div class="stat-box">
        <span class="stat-label">{{ t('calcutta.roster.avgBid') }}</span>
        <span class="stat-val text-amber">${{ avgBid }}</span>
      </div>
    </div>

    <!-- Filter Buttons -->
    <div class="filter-bar">
      <button
        class="filter-btn"
        :class="{ active: filter === 'ALL' }"
        @click="filter = 'ALL'"
      >
        {{ t('calcutta.roster.allLots', { count: calcuttaStore.lots.length }) }}
      </button>
      <button
        class="filter-btn"
        :class="{ active: filter === 'SOLD' }"
        @click="filter = 'SOLD'"
      >
        {{ t('calcutta.roster.soldCount', { count: soldCount }) }}
      </button>
      <button
        class="filter-btn"
        :class="{ active: filter === 'UPCOMING' }"
        @click="filter = 'UPCOMING'"
      >
        {{ t('calcutta.roster.upcoming') }}
      </button>
      <button
        class="filter-btn"
        :class="{ active: filter === 'PASSED' }"
        @click="filter = 'PASSED'"
      >
        {{ t('calcutta.roster.passed') }}
      </button>
    </div>

    <!-- Lots Table -->
    <div class="table-wrapper">
      <table class="lots-table">
        <thead>
          <tr>
            <th class="th-num">{{ t('calcutta.roster.colNum') }}</th>
            <th class="th-player">{{ t('calcutta.roster.colCompetitor') }}</th>
            <th class="th-rating">{{ t('calcutta.roster.colRating') }}</th>
            <th class="th-status">{{ t('calcutta.roster.colStatus') }}</th>
            <th class="th-bid">{{ t('calcutta.roster.colBid') }}</th>
            <th class="th-bidder">{{ t('calcutta.roster.colBuyer') }}</th>
            <th class="th-buyback">{{ t('calcutta.roster.colBuyback') }}</th>
            <th class="th-action">{{ t('calcutta.roster.colAction') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(lot, idx) in lots"
            :key="lot.playerId"
            :class="{ 'row-active': calcuttaStore.activeLot?.playerId === lot.playerId }"
          >
            <td class="td-num">{{ idx + 1 }}</td>
            <td class="td-player">
              <span class="name">{{ lot.playerName }}</span>
              <span v-if="lot.seed" class="seed-tag">#{{ lot.seed }}</span>
            </td>
            <td class="td-rating">
              {{ lot.rating ? t('calcutta.roster.fargoValue', { rating: lot.rating }) : '—' }}
            </td>
            <td class="td-status">
              <span class="status-chip" :class="'chip-' + lot.status.toLowerCase()">
                <CheckCircle2 v-if="lot.status === 'SOLD'" :size="12" />
                <XCircle v-else-if="lot.status === 'PASSED'" :size="12" />
                <Clock v-else :size="12" />
                <span>{{ formatLotStatus(lot.status) }}</span>
              </span>
            </td>
            <td class="td-bid">
              <span v-if="lot.highestBid > 0" class="bid-val">${{ lot.highestBid }}</span>
              <span v-else class="text-slate">—</span>
            </td>
            <td class="td-bidder">
              <span v-if="lot.highestBidderName" class="bidder-val">{{ lot.highestBidderName }}</span>
              <span v-else class="text-slate">—</span>
            </td>
            <td class="td-buyback">
              <span v-if="lot.playerEquity > 0" class="buyback-badge">{{ t('calcutta.roster.yes50') }}</span>
              <span v-else class="no-badge">{{ t('calcutta.roster.no') }}</span>
            </td>
            <td class="td-action">
              <button
                class="btn-block"
                :title="t('calcutta.roster.blockTitle')"
                @click="handlePutOnBlock(lot.playerId)"
              >
                <Gavel :size="13" />
                <span>{{ t('calcutta.roster.blockBtn') }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.roster-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stats-row {
  display: flex;
  gap: 12px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 12px 16px;
}

.stat-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-label {
  font-size: 11px;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
}

.stat-val {
  font-size: 18px;
  font-weight: 800;
  font-family: var(--mono, monospace);
}

.filter-bar {
  display: flex;
  gap: 8px;
}

.filter-btn {
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.filter-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.filter-btn.active {
  background: rgba(6, 182, 212, 0.2);
  border-color: #06b6d4;
  color: #38bdf8;
  font-weight: 700;
}

.table-wrapper {
  overflow-x: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.4);
}

.lots-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: left;
}

.lots-table th {
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.03);
  color: #94a3b8;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-weight: 700;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.lots-table td {
  padding: 10px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  vertical-align: middle;
}

.row-active {
  background: rgba(245, 158, 11, 0.08);
}

.td-num {
  font-family: var(--mono, monospace);
  color: #64748b;
  font-size: 11px;
}

.td-player {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name {
  font-weight: 700;
  color: #f8fafc;
}

.seed-tag {
  font-size: 10px;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
}

.td-rating {
  font-family: var(--mono, monospace);
  color: #fbbf24;
  font-size: 12px;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}

.chip-sold {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

.chip-passed {
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
}

.chip-upcoming {
  background: rgba(255, 255, 255, 0.06);
  color: #94a3b8;
}

.bid-val {
  font-weight: 800;
  font-family: var(--mono, monospace);
  color: #38bdf8;
}

.bidder-val {
  color: #e2e8f0;
  font-weight: 600;
}

.buyback-badge {
  font-size: 10px;
  font-weight: 800;
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  padding: 2px 6px;
  border-radius: 4px;
}

.no-badge {
  font-size: 10px;
  color: #64748b;
}

.btn-block {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.3);
  color: #fbbf24;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.btn-block:hover {
  background: rgba(245, 158, 11, 0.22);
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

.text-slate {
  color: #64748b;
}
</style>
