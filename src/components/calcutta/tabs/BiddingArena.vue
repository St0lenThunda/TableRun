<script setup lang="ts">
/**
 * @file BiddingArena.vue
 * @description Tactile bidding interface for the Calcutta auction block.
 * Encapsulates the current bid display, quick increment buttons, winning bidder input,
 * and the player 50% buy-back equity toggle.
 */

import { ShieldCheck } from 'lucide-vue-next';
import { useAppI18n } from '../../../i18n';

const { t } = useAppI18n();

defineProps<{
  playerName: string;
  currentBid: number;
  bidderName: string;
  playerTook50: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:currentBid', val: number): void;
  (e: 'update:bidderName', val: string): void;
  (e: 'update:playerTook50', val: boolean): void;
  (e: 'addBid', increment: number): void;
}>();
</script>

<template>
  <div class="bidding-arena">
    <!-- Current Winning Bid Display -->
    <div class="current-bid-display">
      <div class="bid-label">{{ t('calcutta.bidding.currentBidLabel') }}</div>
      <div class="bid-amount-input-row">
        <span class="currency-symbol">$</span>
        <input
          :value="currentBid"
          type="number"
          min="0"
          step="5"
          class="bid-input"
          @input="emit('update:currentBid', Math.max(0, parseFloat(($event.target as HTMLInputElement).value) || 0))"
        />
      </div>
    </div>

    <!-- Quick Increment Buttons -->
    <div class="increment-row">
      <button type="button" class="inc-btn" @click="emit('addBid', 5)">+$5</button>
      <button type="button" class="inc-btn" @click="emit('addBid', 10)">+$10</button>
      <button type="button" class="inc-btn" @click="emit('addBid', 25)">+$25</button>
      <button type="button" class="inc-btn" @click="emit('addBid', 50)">+$50</button>
      <button type="button" class="inc-btn highlight" @click="emit('addBid', 100)">+$100</button>
    </div>

    <!-- Bidder Name Input -->
    <div class="bidder-input-group">
      <label class="field-label">{{ t('calcutta.bidding.bidderLabel') }}</label>
      <input
        :value="bidderName"
        type="text"
        :placeholder="t('calcutta.bidding.bidderPlaceholder')"
        class="bidder-input"
        @input="emit('update:bidderName', ($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- Player 50% Buy-Back Rule Toggle -->
    <label class="buyback-toggle">
      <input
        :checked="playerTook50"
        type="checkbox"
        class="checkbox-input"
        @change="emit('update:playerTook50', ($event.target as HTMLInputElement).checked)"
      />
      <div class="toggle-content">
        <div class="toggle-title">
          <ShieldCheck :size="16" class="text-emerald" />
          <span>{{ t('calcutta.bidding.buybackTitle') }}</span>
        </div>
        <div class="toggle-desc">
          {{ t('calcutta.bidding.buybackDesc', { player: playerName, amount: Math.round(currentBid / 2) }) }}
        </div>
      </div>
    </label>
  </div>
</template>

<style scoped>
.bidding-arena {
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 12px;
  padding: 18px;
}

.current-bid-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.bid-label {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #94a3b8;
}

.bid-amount-input-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.currency-symbol {
  font-size: 32px;
  font-weight: 800;
  color: #10b981;
  font-family: var(--mono, monospace);
}

.bid-input {
  font-size: 44px;
  font-weight: 900;
  font-family: var(--mono, monospace);
  color: #f8fafc;
  background: transparent;
  border: none;
  width: 180px;
  text-align: center;
  outline: none;
}

.increment-row {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.inc-btn {
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: #e2e8f0;
  font-weight: 700;
  font-size: 13px;
  font-family: var(--mono, monospace);
  cursor: pointer;
  transition: all 0.15s ease;
}

.inc-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.inc-btn.highlight {
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.bidder-input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
}

.bidder-input {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 10px 14px;
  color: #fff;
  font-size: 14px;
  outline: none;
}

.bidder-input:focus {
  border-color: #06b6d4;
}

.buyback-toggle {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 10px;
  padding: 12px 14px;
  cursor: pointer;
}

.checkbox-input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  accent-color: #10b981;
  cursor: pointer;
}

.toggle-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #a7f3d0;
}

.toggle-desc {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 2px;
  line-height: 1.4;
}

.text-emerald {
  color: #10b981;
}
</style>
