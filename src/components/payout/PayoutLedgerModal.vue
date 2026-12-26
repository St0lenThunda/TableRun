<script setup lang="ts">
/**
 * @file PayoutLedgerModal.vue
 * @description Tournament Financial & Payout Ledger modal dialog.
 * Houses the live payout ledger, purse configuration settings, and late-night chop agreement tools.
 */

import { computed } from 'vue';
import { usePayoutStore } from '../../stores/payoutStore';
import { useBracketStore } from '../../stores/bracketStore';
import PayoutLedgerTab from './tabs/PayoutLedgerTab.vue';
import PayoutSetupTab from './tabs/PayoutSetupTab.vue';
import PayoutChopTab from './tabs/PayoutChopTab.vue';
import VictoryCardButton from './VictoryCardButton.vue';
import OrnateFiligreeFrame from '../common/OrnateFiligreeFrame.vue';
import { DollarSign, X, Layers, Settings, Scale } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const payoutStore = usePayoutStore();
const bracketStore = useBracketStore();

const isOpen = computed(() => payoutStore.isModalOpen);
const activeTab = computed(() => payoutStore.activeTab);
const summary = computed(() => payoutStore.summary);

function handleClose() {
  payoutStore.closeModal();
}

function setTab(tab: 'LEDGER' | 'SETUP' | 'CHOP') {
  payoutStore.activeTab = tab;
}
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="isOpen" class="modal-overlay" @click.self="handleClose">
      <div class="modal-container">
        <OrnateFiligreeFrame variant="subtle" />
        <!-- Header -->
        <header class="modal-header">
          <div class="header-left">
            <div class="icon-circle">
              <DollarSign class="header-icon" :size="20" />
            </div>
            <div>
              <div class="header-title-row">
                <h2 class="modal-title">{{ t('payout.modal.title') }}</h2>
                <span class="purse-pill">
                  {{ t('payout.modal.netPursePill', { amount: summary.netPrizePurse.toLocaleString() }) }}
                </span>
              </div>
              <p class="modal-subtitle">
                {{ t('payout.modal.subtitle') }}
              </p>
            </div>
          </div>

          <button class="btn-close" :aria-label="t('payout.modal.closeAria')" @click="handleClose">
            <X :size="18" />
          </button>
        </header>

        <!-- Navigation Tabs -->
        <nav class="nav-tabs">
          <button
            class="tab-btn"
            :class="{ active: activeTab === 'LEDGER' }"
            @click="setTab('LEDGER')"
          >
            <Layers :size="16" />
            <span>{{ t('payout.modal.tabLedger') }}</span>
          </button>

          <button
            class="tab-btn"
            :class="{ active: activeTab === 'SETUP' }"
            @click="setTab('SETUP')"
          >
            <Settings :size="16" />
            <span>{{ t('payout.modal.tabSetup') }}</span>
          </button>

          <button
            class="tab-btn"
            :class="{ active: activeTab === 'CHOP' }"
            @click="setTab('CHOP')"
          >
            <Scale :size="16" />
            <span>{{ t('payout.modal.tabChop') }}</span>
            <span v-if="summary.chopAgreement?.isActive" class="tab-dot" />
          </button>
        </nav>

        <!-- Tab Body -->
        <main class="modal-body">
          <PayoutLedgerTab v-if="activeTab === 'LEDGER'" />
          <PayoutSetupTab v-else-if="activeTab === 'SETUP'" />
          <PayoutChopTab v-else-if="activeTab === 'CHOP'" />
        </main>

        <footer
          style="padding: 10px 24px; border-top: 1px solid rgba(255, 255, 255, 0.1); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;"
        >
          <span style="font-size: 11px; color: #94a3b8;">
            {{ t('payout.modal.complianceNote') }}
          </span>
          <VictoryCardButton v-if="summary.chopAgreement?.isActive || bracketStore.activeTournament?.status === 'COMPLETED'" />
        </footer>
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
  position: relative;
  width: 100%;
  max-width: 860px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(15, 23, 42, 0.96);
  border: none;
  border-radius: 0;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 22px 28px 16px;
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
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #06b6d4;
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
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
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
  position: relative;
  transition: all 0.15s ease;
}

.tab-btn:hover {
  color: #cbd5e1;
}

.tab-btn.active {
  color: #38bdf8;
  border-bottom-color: #06b6d4;
}

.tab-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f59e0b;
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
