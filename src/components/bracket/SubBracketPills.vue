<script setup lang="ts">
/**
 * @file SubBracketPills.vue
 * @description Floating segmented pill control for switching between Winners, Both, Losers, and Grand Finals.
 * Provides accessible >=44px touch targets on mobile touch devices and keyboard navigation.
 */

import { Swords, ShieldAlert, Layers, Trophy } from 'lucide-vue-next';
import { useBracketStore } from '../../stores/bracketStore';
import type { BracketTab } from '../../types/bracket';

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
    aria-label="Tournament sub-bracket navigation"
  >
    <!-- Winners Bracket Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'WINNERS'"
      class="sub-pill-btn btn-winners"
      :class="{ active: bracketStore.activeBracketTab === 'WINNERS' }"
      title="View Winners Bracket"
      @click="setBracketTab('WINNERS')"
    >
      <Swords :size="14" class="pill-icon" />
      <span class="pill-text">Winners</span>
      <span class="pill-count">{{ bracketStore.winnersRounds.length }}</span>
    </button>

    <!-- Simultaneous Dual Bracket (Both) Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'BOTH'"
      class="sub-pill-btn btn-both"
      :class="{ active: bracketStore.activeBracketTab === 'BOTH' }"
      title="View Both Winners & Losers Brackets Simultaneously"
      @click="setBracketTab('BOTH')"
    >
      <Layers :size="14" class="pill-icon" />
      <span class="pill-text">Both</span>
      <span class="pill-count dual-count">Dual</span>
    </button>

    <!-- Losers Bracket Pill -->
    <button
      type="button"
      role="tab"
      :aria-selected="bracketStore.activeBracketTab === 'LOSERS'"
      class="sub-pill-btn btn-losers"
      :class="{ active: bracketStore.activeBracketTab === 'LOSERS' }"
      title="View Losers Bracket"
      @click="setBracketTab('LOSERS')"
    >
      <ShieldAlert :size="14" class="pill-icon" />
      <span class="pill-text">Losers</span>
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
      title="View Grand Finals Arena"
      @click="setBracketTab('FINALS')"
    >
      <Trophy :size="14" class="pill-icon icon-gold" />
      <span class="pill-text">Finals</span>
      <span v-if="bracketStore.champion" class="champion-dot"></span>
    </button>
  </div>
</template>

<style scoped>
.sub-bracket-pills-bar {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: rgba(10, 15, 26, 0.88);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 999px;
  padding: 3px 4px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45), 0 0 1px rgba(255, 255, 255, 0.2);
  user-select: none;
}

.sub-pill-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 700;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;
  touch-action: manipulation;
}

.sub-pill-btn:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.06);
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
