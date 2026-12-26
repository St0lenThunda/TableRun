<script setup lang="ts">
/**
 * @file SubBracketPills.vue
 * @description Floating segmented pill control for switching between Winners, Both, Losers, and Grand Finals.
 * Provides accessible >=44px touch targets on mobile touch devices and keyboard navigation.
 */

import { Swords, ShieldAlert, Layers, Trophy } from 'lucide-vue-next';
import { useBracketStore } from '../../stores/bracketStore';
import type { BracketTab } from '../../types/bracket';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const bracketStore = useBracketStore();

/**
 * Handles switching the active bracket viewing mode.
 */
function setBracketTab(tab: BracketTab): void {
  bracketStore.activeBracketTab = tab;
}
</script>

<template>
  <div
    class="sub-bracket-pills-bar"
    role="tablist"
    :aria-label="t('bracket.controls.winnersTitle')"
  >
    <!-- Winners Bracket Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'WINNERS'"
      class="sub-pill-btn btn-winners"
      :class="{ active: bracketStore.activeBracketTab === 'WINNERS' }"
      :title="t('bracket.controls.winnersTitle')"
      @click="setBracketTab('WINNERS')"
    >
      <Swords :size="14" class="pill-icon" />
      <span class="pill-text">{{ t('bracket.controls.winners') }}</span>
      <span class="pill-count">{{ bracketStore.winnersRounds.length }}</span>
    </button>

    <!-- Simultaneous Dual Bracket (Both) Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'BOTH'"
      class="sub-pill-btn btn-both"
      :class="{ active: bracketStore.activeBracketTab === 'BOTH' }"
      :title="t('bracket.controls.bothTitle')"
      @click="setBracketTab('BOTH')"
    >
      <Layers :size="14" class="pill-icon" />
      <span class="pill-text">{{ t('bracket.controls.both') }}</span>
      <span class="pill-count dual-count">{{ t('bracket.dualLanes.dual') }}</span>
    </button>

    <!-- Losers Bracket Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'LOSERS'"
      class="sub-pill-btn btn-losers"
      :class="{ active: bracketStore.activeBracketTab === 'LOSERS' }"
      :title="t('bracket.controls.losersTitle')"
      @click="setBracketTab('LOSERS')"
    >
      <ShieldAlert :size="14" class="pill-icon" />
      <span class="pill-text">{{ t('bracket.controls.losers') }}</span>
      <span class="pill-count">{{ bracketStore.losersRounds.length }}</span>
    </button>

    <!-- Grand Finals Pill (Shown when finals matches are seeded) -->
    <button
      v-if="bracketStore.finalsMatches.length > 0"
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'FINALS'"
      class="sub-pill-btn btn-finals"
      :class="{ active: bracketStore.activeBracketTab === 'FINALS' }"
      :title="t('bracket.controls.finalsTitle')"
      @click="setBracketTab('FINALS')"
    >
      <Trophy :size="14" class="pill-icon icon-gold" />
      <span class="pill-text">{{ t('bracket.controls.finals') }}</span>
      <span v-if="bracketStore.champion" class="champion-dot"></span>
    </button>
  </div>
</template>

<style scoped>
.sub-bracket-pills-bar {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(2, 6, 23, 0.92);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(56, 189, 248, 0.32);
  border-radius: 999px;
  padding: 5px 6px;
  box-shadow:
    inset 0 2px 6px rgba(0, 0, 0, 0.75),
    0 6px 24px rgba(0, 0, 0, 0.55),
    0 0 18px rgba(6, 182, 212, 0.15);
  user-select: none;
}

.sub-pill-btn {
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
  border: 1px solid rgba(148, 163, 184, 0.26);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 800;
  min-height: 44px;
  padding: 6px 13px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;
  touch-action: manipulation;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.sub-pill-btn.btn-winners .pill-icon { color: #38bdf8; }
.sub-pill-btn.btn-both .pill-icon { color: #a78bfa; }
.sub-pill-btn.btn-losers .pill-icon { color: #fbbf24; }

.sub-pill-btn:hover {
  color: #ffffff;
  border-color: rgba(56, 189, 248, 0.55);
  background: rgba(30, 41, 59, 1);
  transform: translateY(-1px);
}

.sub-pill-btn:active {
  transform: scale(0.96);
}

.sub-pill-btn > * {
  pointer-events: none;
}

/* Active Pill Variations */
.sub-pill-btn.btn-winners.active {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.3), rgba(2, 132, 199, 0.4));
  color: #38bdf8;
  border: 1px solid rgba(6, 182, 212, 0.6);
  box-shadow: 0 0 16px -2px rgba(6, 182, 212, 0.4);
}

.sub-pill-btn.btn-both.active {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.25), rgba(245, 158, 11, 0.25));
  color: #f8fafc;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 18px -2px rgba(56, 189, 248, 0.35), 0 0 18px -2px rgba(245, 158, 11, 0.25);
}

.sub-pill-btn.btn-losers.active {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(217, 119, 6, 0.35));
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.6);
  box-shadow: 0 0 16px -2px rgba(245, 158, 11, 0.4);
}

.sub-pill-btn.btn-finals.active {
  background: linear-gradient(135deg, rgba(234, 179, 8, 0.25), rgba(202, 138, 4, 0.35));
  color: #fde047;
  border: 1px solid rgba(234, 179, 8, 0.6);
  box-shadow: 0 0 16px -2px rgba(234, 179, 8, 0.45);
}

.pill-count {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: inherit;
}

.dual-count {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  letter-spacing: 0.5px;
  font-size: 9.5px;
}

.champion-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 6px #f59e0b;
}

.icon-gold {
  color: #f59e0b;
}

@media (max-width: 480px) {
  .sub-pill-btn {
    padding: 6px 9px;
    font-size: 11.5px;
    gap: 4px;
  }
  .pill-count {
    display: none;
  }
}
</style>
