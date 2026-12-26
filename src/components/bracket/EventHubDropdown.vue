<script setup lang="ts">
/**
 * @file EventHubDropdown.vue
 * @description Sleek, unified dropdown menu consolidating tournament financial suites,
 * Calcutta player auctions, league operations, and venue monetization.
 * Reduces toolbar congestion by grouping secondary event tools into an intuitive hub.
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  Briefcase,
  ChevronDown,
  DollarSign,
  Gavel,
  FileSpreadsheet,
  Sparkles,
  ArrowUpRight,
} from 'lucide-vue-next';
import { usePayoutStore } from '../../stores/payoutStore';
import { useCalcuttaStore } from '../../stores/calcuttaStore';
import { useLeagueStore } from '../../stores/leagueStore';
import { useSponsorStore } from '../../stores/sponsorStore';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const payoutStore = usePayoutStore();
const calcuttaStore = useCalcuttaStore();
const champsLeagueStore = useLeagueStore();
const sponsorStore = useSponsorStore();

/** Dropdown open state */
const isOpen = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);

/** Indicates whether any underlying suite is active or configured */
const hasActiveBadge = computed(() => {
  return sponsorStore.isDemoMode || calcuttaStore.isModalOpen || champsLeagueStore.isOpen;
});

function toggleDropdown() {
  isOpen.value = !isOpen.value;
}

function closeDropdown() {
  isOpen.value = false;
}

function handleOpenPayout() {
  payoutStore.openModal();
  closeDropdown();
}

function handleOpenCalcutta() {
  calcuttaStore.openModal();
  closeDropdown();
}

function handleOpenLeague() {
  champsLeagueStore.openModal();
  closeDropdown();
}

function handleOpenLeagueWizard() {
  champsLeagueStore.openSetupModal();
  closeDropdown();
}

function handleOpenSponsors() {
  sponsorStore.openManager();
  closeDropdown();
}

function handleToggleDemo() {
  sponsorStore.toggleDemoMode();
}

/** Close on outside click */
function handleClickOutside(event: MouseEvent) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    closeDropdown();
  }
}

/** Close on Escape */
function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isOpen.value) {
    closeDropdown();
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div ref="dropdownRef" class="event-hub-container">
    <!-- Trigger Button -->
    <button
      type="button"
      class="btn-event-hub"
      :class="{ 'is-open': isOpen, 'has-active': hasActiveBadge }"
      :title="t('bracket.eventHub.title')"
      aria-haspopup="true"
      :aria-expanded="isOpen"
      @click="toggleDropdown"
    >
      <Briefcase :size="13" class="hub-icon" />
      <span class="hub-label">{{ t('bracket.eventHub.label') }}</span>
      <span v-if="sponsorStore.isDemoMode" class="active-dot" :title="t('bracket.eventHub.demoActiveTitle')"></span>
      <ChevronDown :size="12" class="chevron-icon" :class="{ rotated: isOpen }" />
    </button>

    <!-- Glassmorphism Dropdown Menu -->
    <transition name="popover-fade">
      <div v-if="isOpen" class="event-hub-dropdown" role="menu">
        <div class="dropdown-header">
          <span class="header-tag">{{ t('bracket.eventHub.headerTag') }}</span>
        </div>

        <div class="menu-items">
          <!-- 1. Financial & Payout Ledger -->
          <button
            type="button"
            class="hub-card"
            role="menuitem"
            @click="handleOpenPayout"
          >
            <div class="card-icon emerald">
              <DollarSign :size="15" />
            </div>
            <div class="card-content">
              <div class="card-title-row">
                <span class="card-title">{{ t('bracket.eventHub.potManager') }}</span>
                <ArrowUpRight :size="12" class="arrow-icon" />
              </div>
              <span class="card-desc">{{ t('bracket.eventHub.potManagerDesc') }}</span>
            </div>
          </button>

          <!-- 2. Calcutta Player Auction -->
          <button
            type="button"
            class="hub-card"
            role="menuitem"
            @click="handleOpenCalcutta"
          >
            <div class="card-icon amber">
              <Gavel :size="15" />
            </div>
            <div class="card-content">
              <div class="card-title-row">
                <span class="card-title">{{ t('bracket.eventHub.calcutta') }}</span>
                <ArrowUpRight :size="12" class="arrow-icon" />
              </div>
              <span class="card-desc">{{ t('bracket.eventHub.calcuttaDesc') }}</span>
            </div>
          </button>

          <!-- 3. League Suite & New League Wizard -->
          <button
            type="button"
            class="hub-card"
            role="menuitem"
            @click="handleOpenLeague"
          >
            <div class="card-icon cyan">
              <FileSpreadsheet :size="15" />
            </div>
            <div class="card-content">
              <div class="card-title-row">
                <span class="card-title">{{ champsLeagueStore.activeLeagueName }}</span>
                <ArrowUpRight :size="12" class="arrow-icon" />
              </div>
              <span class="card-desc">{{ t('bracket.eventHub.leagueDesc', { kit: champsLeagueStore.activeKit.shortLabel }) }}</span>
            </div>
          </button>

          <button
            type="button"
            class="hub-card"
            role="menuitem"
            @click="handleOpenLeagueWizard"
          >
            <div class="card-icon cyan">
              <Sparkles :size="15" />
            </div>
            <div class="card-content">
              <div class="card-title-row">
                <span class="card-title">{{ t('bracket.eventHub.leagueWizard') }}</span>
                <ArrowUpRight :size="12" class="arrow-icon" />
              </div>
              <span class="card-desc">{{ t('bracket.eventHub.leagueWizardDesc') }}</span>
            </div>
          </button>

          <!-- 4. Venue Sponsors & Advertising -->
          <button
            type="button"
            class="hub-card"
            role="menuitem"
            @click="handleOpenSponsors"
          >
            <div class="card-icon purple">
              <Sparkles :size="15" />
            </div>
            <div class="card-content">
              <div class="card-title-row">
                <span class="card-title">{{ t('bracket.eventHub.sponsors') }}</span>
                <ArrowUpRight :size="12" class="arrow-icon" />
              </div>
              <span class="card-desc">{{ t('bracket.eventHub.sponsorsDesc') }}</span>
            </div>
          </button>
        </div>

        <!-- Quick Demo Switch Footer -->
        <div class="dropdown-footer">
          <div class="demo-switch-row">
            <div class="demo-info">
              <Sparkles :size="13" :class="sponsorStore.isDemoMode ? 'text-amber' : 'text-slate'" />
              <span class="demo-label">{{ t('bracket.eventHub.demoSponsors') }}</span>
            </div>
            <button
              type="button"
              class="toggle-switch-btn"
              :class="{ 'is-active': sponsorStore.isDemoMode }"
              :title="sponsorStore.isDemoMode ? t('bracket.eventHub.turnOffTitle') : t('bracket.eventHub.turnOnTitle')"
              @click.stop="handleToggleDemo"
            >
              <span class="switch-thumb"></span>
              <span class="switch-text">{{ sponsorStore.isDemoMode ? t('common.on') : t('common.off') }}</span>
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.event-hub-container { position: relative; display: inline-flex; }

/* Hub Trigger Button */
.btn-event-hub {
  background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1; padding: 5px 9px; font-size: 11.5px; font-weight: 600;
  border-radius: 7px; cursor: pointer; display: flex; align-items: center;
  gap: 5px; transition: all 0.15s ease; user-select: none;
}
.btn-event-hub:hover, .btn-event-hub.is-open {
  background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.35); color: #f1f5f9;
}
.hub-icon { color: #38bdf8; }
.chevron-icon { color: #94a3b8; transition: transform 0.2s ease; }
.chevron-icon.rotated { transform: rotate(180deg); }
.active-dot { width: 6px; height: 6px; border-radius: 50%; background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }

/* Glassmorphism Dropdown */
.event-hub-dropdown {
  position: absolute; top: calc(100% + 6px); right: 0; width: 290px;
  background: rgba(13, 18, 30, 0.96); backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05);
  z-index: 150; padding: 8px; display: flex; flex-direction: column; gap: 6px;
}
.dropdown-header { padding: 4px 6px 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); }
.header-tag { font-size: 9.5px; font-weight: 800; letter-spacing: 0.6px; color: #64748b; text-transform: uppercase; }
.menu-items { display: flex; flex-direction: column; gap: 4px; }

/* Rich Card Option */
.hub-card {
  display: flex; align-items: center; gap: 9px; padding: 7px 8px;
  background: rgba(255, 255, 255, 0.02); border: 1px solid transparent;
  border-radius: 7px; cursor: pointer; text-align: left; transition: all 0.15s ease; width: 100%;
}
.hub-card:hover { background: rgba(255, 255, 255, 0.06); border-color: rgba(255, 255, 255, 0.1); transform: translateY(-1px); }
.card-icon {
  width: 28px; height: 28px; border-radius: 6px; display: flex;
  align-items: center; justify-content: center; flex-shrink: 0;
}
.card-icon.emerald { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.25); }
.card-icon.amber { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.25); }
.card-icon.cyan { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.25); }
.card-icon.purple { background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.25); }
.card-content { display: flex; flex-direction: column; gap: 1px; flex: 1; min-width: 0; }
.card-title-row { display: flex; align-items: center; justify-content: space-between; }
.card-title { font-size: 11.5px; font-weight: 700; color: #f1f5f9; }
.arrow-icon { color: #64748b; opacity: 0; transition: all 0.15s ease; }
.hub-card:hover .arrow-icon { opacity: 1; color: #38bdf8; transform: translate(1px, -1px); }
.card-desc { font-size: 9.5px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* Footer & Demo Switch */
.dropdown-footer {
  padding: 6px; border-top: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(0, 0, 0, 0.15); border-radius: 6px;
}
.demo-switch-row { display: flex; align-items: center; justify-content: space-between; }
.demo-info { display: flex; align-items: center; gap: 5px; }
.demo-label { font-size: 10px; font-weight: 600; color: #94a3b8; }
.toggle-switch-btn {
  display: flex; align-items: center; gap: 4px; background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 12px; padding: 2px 6px;
  cursor: pointer; transition: all 0.15s ease;
}
.toggle-switch-btn.is-active { background: rgba(245, 158, 11, 0.2); border-color: rgba(245, 158, 11, 0.4); }
.switch-thumb { width: 7px; height: 7px; border-radius: 50%; background: #64748b; transition: background 0.15s ease; }
.toggle-switch-btn.is-active .switch-thumb { background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }
.switch-text { font-size: 9px; font-weight: 800; color: #94a3b8; }
.toggle-switch-btn.is-active .switch-text { color: #fbbf24; }
.text-amber { color: #fbbf24; }
.text-slate { color: #64748b; }

/* Transitions */
.popover-fade-enter-active, .popover-fade-leave-active { transition: opacity 0.15s ease, transform 0.15s ease; }
.popover-fade-enter-from, .popover-fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
