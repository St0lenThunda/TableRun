<script setup lang="ts">
/**
 * @file CalcuttaAuctionModal.vue
 * @description Tournament Calcutta Auction & Ledger modal dialog.
 * Hosts the live auctioneer block, auction lot roster, and Calcutta prize payout distributions.
 */

import { computed } from 'vue';
import { useCalcuttaStore } from '../../stores/calcuttaStore';
import CalcuttaAuctioneerTab from './tabs/CalcuttaAuctioneerTab.vue';
import CalcuttaRosterTab from './tabs/CalcuttaRosterTab.vue';
import CalcuttaPayoutsTab from './tabs/CalcuttaPayoutsTab.vue';
import { Gavel, X, ListOrdered, DollarSign } from 'lucide-vue-next';

const calcuttaStore = useCalcuttaStore();

const isOpen = computed(() => calcuttaStore.isModalOpen);
const activeTab = computed(() => calcuttaStore.activeTab);
const summary = computed(() => calcuttaStore.summary);

function handleClose() {
  calcuttaStore.closeModal();
}

function setTab(tab: 'AUCTION' | 'ROSTER' | 'PAYOUTS') {
  calcuttaStore.activeTab = tab;
}
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="isOpen" class="modal-overlay" @click.self="handleClose">
      <div class="modal-container">
        <!-- Header -->
        <header class="modal-header">
          <div class="header-left">
            <div class="icon-circle">
              <Gavel class="header-icon" :size="20" />
            </div>
            <div>
              <div class="header-title-row">
                <h2 class="modal-title">Calcutta Auction & Ledger</h2>
                <span class="purse-pill">
                  ${{ summary.grossAuctionPurse.toLocaleString() }} Calcutta Pot
                </span>
              </div>
              <p class="modal-subtitle">
                Live auctioneer block, competitor lots, 50% player buy-back rule, and Calcutta prize payouts.
              </p>
            </div>
          </div>

          <button class="btn-close" aria-label="Close Calcutta Modal" @click="handleClose">
            <X :size="18" />
          </button>
        </header>

        <!-- Navigation Tabs -->
        <nav class="nav-tabs">
          <button
            class="tab-btn"
            :class="{ active: activeTab === 'AUCTION' }"
            @click="setTab('AUCTION')"
          >
            <Gavel :size="16" />
            <span>Auctioneer Block</span>
          </button>

          <button
            class="tab-btn"
            :class="{ active: activeTab === 'ROSTER' }"
            @click="setTab('ROSTER')"
          >
            <ListOrdered :size="16" />
            <span>Auction Lots & Bids</span>
          </button>

          <button
            class="tab-btn"
            :class="{ active: activeTab === 'PAYOUTS' }"
            @click="setTab('PAYOUTS')"
          >
            <DollarSign :size="16" />
            <span>Calcutta Payouts</span>
          </button>
        </nav>

        <!-- Tab Body -->
        <main class="modal-body">
          <CalcuttaAuctioneerTab v-if="activeTab === 'AUCTION'" />
          <CalcuttaRosterTab v-else-if="activeTab === 'ROSTER'" />
          <CalcuttaPayoutsTab v-else-if="activeTab === 'PAYOUTS'" />
        </main>

        <p style="margin: 0; padding: 8px 20px 12px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid rgba(255, 255, 255, 0.08);">
          Score &amp; math tracker only — TableRun does not hold, transmit, or wager funds. Venue/TD is responsible for local compliance.
        </p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(10, 15, 30, 0.78);
  backdrop-filter: blur(8px);
  padding: 16px;
}

.modal-container {
  width: 100%;
  max-width: 860px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05);
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px 24px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.header-left {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.icon-circle {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fbbf24;
  flex-shrink: 0;
}

.header-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.modal-title {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.02em;
}

.purse-pill {
  font-size: 12px;
  font-weight: 800;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
  padding: 2px 8px;
  border-radius: 9999px;
  font-family: var(--mono, monospace);
}

.modal-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: #94a3b8;
}

.btn-close {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  padding: 6px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-close:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.nav-tabs {
  display: flex;
  gap: 6px;
  padding: 10px 24px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.01);
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn:hover {
  color: #cbd5e1;
}

.tab-btn.active {
  color: #fbbf24;
  border-bottom-color: #f59e0b;
}

.modal-body {
  padding: 20px 24px;
  overflow-y: auto;
  max-height: calc(90vh - 140px);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
</style>
