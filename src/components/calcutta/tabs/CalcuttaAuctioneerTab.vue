<script setup lang="ts">
/**
 * @file CalcuttaAuctioneerTab.vue
 * @description Live Auctioneer Block for the TableRun Calcutta Auction.
 * Displays the current competitor on the block, integrates the BiddingArena sub-component,
 * and handles SOLD / PASS actions.
 */

import { ref, computed, watch } from 'vue';
import { useCalcuttaStore } from '../../../stores/calcuttaStore';
import BiddingArena from './BiddingArena.vue';
import { useAppI18n } from '../../../i18n';
import {
  Gavel,
  ChevronLeft,
  ChevronRight,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
} from 'lucide-vue-next';

const { t } = useAppI18n();
const calcuttaStore = useCalcuttaStore();

const activeLot = computed(() => calcuttaStore.activeLot);
const lots = computed(() => calcuttaStore.lots);
const activeIndex = computed(() => calcuttaStore.activeLotIndex);

const currentBid = ref<number>(0);
const bidderName = ref<string>('');
const playerTook50 = ref<boolean>(true);

// Sync local inputs when the active lot on the block changes
watch(
  () => calcuttaStore.activeLot,
  (lot) => {
    if (lot) {
      currentBid.value = lot.highestBid || 0;
      bidderName.value = lot.highestBidderName || '';
      playerTook50.value = lot.playerEquity > 0;
    }
  },
  { immediate: true }
);

function addBid(increment: number) {
  currentBid.value = Math.max(0, currentBid.value + increment);
}

function handleSold() {
  calcuttaStore.recordWinningBid(currentBid.value, bidderName.value, playerTook50.value);
}

function handlePass() {
  calcuttaStore.passActiveLot();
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
  <div class="auctioneer-tab">
    <!-- Active Lot Card -->
    <div v-if="activeLot" class="block-card">
      <!-- Lot Header -->
      <div class="block-header">
        <div class="lot-counter">
          <Gavel :size="16" class="text-amber" />
          <span>{{ t('calcutta.auctioneer.lotCounter', { current: activeIndex + 1, total: lots.length }) }}</span>
        </div>

        <div class="lot-status-badge" :class="'status-' + activeLot.status.toLowerCase()">
          <CheckCircle2 v-if="activeLot.status === 'SOLD'" :size="14" />
          <XCircle v-else-if="activeLot.status === 'PASSED'" :size="14" />
          <Clock v-else :size="14" />
          <span>{{ formatLotStatus(activeLot.status) }}</span>
        </div>
      </div>

      <!-- Competitor Identity Arena -->
      <div class="competitor-hero">
        <div class="avatar-circle">
          <User :size="32" />
        </div>
        <div class="hero-info">
          <h3 class="player-name">{{ activeLot.playerName }}</h3>
          <div class="pill-row">
            <span v-if="activeLot.seed" class="seed-pill">{{ t('calcutta.auctioneer.seedPill', { seed: activeLot.seed }) }}</span>
            <span v-if="activeLot.rating" class="rating-pill">
              {{ t('calcutta.auctioneer.fargoPill', { rating: activeLot.rating }) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Modular Bidding Arena -->
      <BiddingArena
        :player-name="activeLot.playerName"
        :current-bid="currentBid"
        :bidder-name="bidderName"
        :player-took50="playerTook50"
        @update:current-bid="currentBid = $event"
        @update:bidder-name="bidderName = $event"
        @update:player-took50="playerTook50 = $event"
        @add-bid="addBid"
      />

      <!-- Action Footer -->
      <div class="block-footer">
        <button type="button" class="btn-pass" @click="handlePass">
          <span>{{ t('calcutta.auctioneer.passLot') }}</span>
        </button>

        <div class="nav-cluster">
          <button
            type="button"
            class="btn-nav"
            :disabled="activeIndex === 0"
            @click="calcuttaStore.previousLot()"
          >
            <ChevronLeft :size="18" />
          </button>
          <button
            type="button"
            class="btn-nav"
            :disabled="activeIndex >= lots.length - 1"
            @click="calcuttaStore.nextLot()"
          >
            <ChevronRight :size="18" />
          </button>
        </div>

        <button
          type="button"
          class="btn-sold"
          :disabled="currentBid <= 0"
          @click="handleSold"
        >
          <Gavel :size="18" />
          <span>{{ t('calcutta.auctioneer.soldFor', { amount: currentBid }) }}</span>
        </button>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="empty-block">
      <Sparkles :size="32" class="text-cyan" />
      <div class="empty-title">{{ t('calcutta.auctioneer.emptyTitle') }}</div>
      <div class="empty-desc">
        {{ t('calcutta.auctioneer.emptyDesc') }}
      </div>
      <button class="btn-sync" @click="calcuttaStore.syncFromRoster">
        {{ t('calcutta.auctioneer.syncRoster') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.auctioneer-tab {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.block-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lot-counter {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #fbbf24;
  font-family: var(--mono, monospace);
}

.lot-status-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
}

.status-sold {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.status-passed {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.status-upcoming {
  background: rgba(255, 255, 255, 0.08);
  color: #94a3b8;
}

.competitor-hero {
  display: flex;
  align-items: center;
  gap: 16px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  padding: 16px 20px;
}

.avatar-circle {
  width: 54px;
  height: 54px;
  border-radius: 50%;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #06b6d4;
  flex-shrink: 0;
}

.hero-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.player-name {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  color: #f8fafc;
}

.pill-row {
  display: flex;
  gap: 8px;
}

.seed-pill {
  font-size: 11px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  padding: 2px 7px;
  border-radius: 4px;
  color: #cbd5e1;
}

.rating-pill {
  font-size: 11px;
  font-weight: 700;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  padding: 2px 7px;
  border-radius: 4px;
  font-family: var(--mono, monospace);
}

.block-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.btn-pass {
  padding: 10px 16px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  border-radius: 8px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
}

.btn-pass:hover {
  background: rgba(239, 68, 68, 0.25);
}

.nav-cluster {
  display: flex;
  gap: 6px;
}

.btn-nav {
  padding: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  border-radius: 8px;
  cursor: pointer;
}

.btn-nav:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-nav:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.btn-sold {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 22px;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #000;
  font-weight: 800;
  font-size: 14px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.3);
  transition: all 0.15s ease;
}

.btn-sold:hover:not(:disabled) {
  filter: brightness(1.15);
  transform: translateY(-1px);
}

.btn-sold:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  filter: grayscale(1);
}

.empty-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  text-align: center;
  gap: 12px;
}

.empty-title {
  font-size: 16px;
  font-weight: 700;
  color: #f8fafc;
}

.empty-desc {
  font-size: 13px;
  color: #94a3b8;
  max-width: 380px;
}

.btn-sync {
  margin-top: 8px;
  padding: 10px 18px;
  background: linear-gradient(135deg, #06b6d4, #0284c7);
  border: none;
  border-radius: 8px;
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}
</style>
