<script setup lang="ts">
/**
 * @file DualBracketLanes.vue
 * @description Simultaneous dual-bracket visualizer rendering Winners and Losers brackets together.
 * Features an interactive ambient spotlight with ethereal dimming: tapping either bracket lane
 * illuminates it with a vibrant neon rim glow while softening the other bracket into an ambient backdrop.
 */

import { ref, watch } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import type { Match } from '../../types/bracket';
import RoundColumn from './RoundColumn.vue';
import { Swords, ShieldAlert, Sparkles, Maximize2 } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const bracketStore = useBracketStore();

const emit = defineEmits<{
  (e: 'select-match', match: Match): void;
  (e: 'update-focus', lane: 'WINNERS' | 'LOSERS' | 'BALANCED'): void;
}>();

export type LaneFocus = 'WINNERS' | 'LOSERS' | 'BALANCED';

/** The currently spotlighted bracket lane */
const focusedLane = ref<LaneFocus>('BALANCED');

/**
 * Shifts the ambient focus spotlight to the targeted lane.
 * If clicking the already focused lane, it resets to balanced illumination.
 */
function setFocus(lane: LaneFocus, e?: Event): void {
  // If user clicked an inner button (like Solo), don't intercept
  if (e && (e.target as HTMLElement).closest('.btn-lane-solo')) {
    return;
  }

  focusedLane.value = lane;
  emit('update-focus', lane);

  // Smoothly scroll the newly spotlighted lane into primary view
  if (lane === 'LOSERS') {
    const el = document.querySelector('.lane-losers');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (lane === 'WINNERS') {
    const el = document.querySelector('.lane-winners');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Zooms directly into a solo view of the chosen bracket.
 */
function soloBracket(bracket: 'WINNERS' | 'LOSERS'): void {
  bracketStore.activeBracketTab = bracket;
}

watch(focusedLane, (val) => {
  emit('update-focus', val);
});
</script>

<template>
  <div
    class="dual-bracket-lanes"
    :class="{
      'focus-winners': focusedLane === 'WINNERS',
      'focus-losers': focusedLane === 'LOSERS',
      'focus-balanced': focusedLane === 'BALANCED',
    }"
  >
    <!-- ==========================================
         LANE 1: WINNERS BRACKET (CYAN SPOTLIGHT)
         ========================================== -->
    <section
      class="bracket-lane lane-winners"
      :class="{
        'is-focused': focusedLane === 'WINNERS',
        'is-dimmed': focusedLane === 'LOSERS',
      }"
      tabindex="0"
      role="region"
      :aria-label="t('bracket.dualLanes.winnersAria')"
      @click="setFocus('WINNERS', $event)"
      @keydown.enter="setFocus('WINNERS')"
    >
      <!-- Lane Header Bar -->
      <div class="lane-header">
        <div class="lane-title-group">
          <div class="lane-badge badge-winners">
            <Swords :size="14" />
            <span>{{ t('bracket.dualLanes.winnersBadge') }}</span>
          </div>
          <span class="lane-rounds-count">{{ t('bracket.dualLanes.roundsCount', { count: bracketStore.winnersRounds.length }) }}</span>

          <span v-if="focusedLane === 'WINNERS'" class="spotlight-pill spotlight-winners">
            <Sparkles :size="11" />
            <span>{{ t('bracket.dualLanes.spotlightActive') }}</span>
          </span>
          <span v-else-if="focusedLane === 'LOSERS'" class="hint-tap-pill">
            {{ t('bracket.dualLanes.tapWinners') }}
          </span>
        </div>

        <button
          type="button"
          class="btn-lane-solo btn-solo-winners"
          :title="t('bracket.dualLanes.soloWinnersTitle')"
          @click.stop="soloBracket('WINNERS')"
        >
          <Maximize2 :size="12" />
          <span>{{ t('bracket.dualLanes.solo') }}</span>
        </button>
      </div>

      <!-- Columns Row -->
      <div class="lane-columns-row">
        <RoundColumn
          v-for="round in bracketStore.winnersRounds"
          :key="`winners-${round.round}`"
          :round="round"
          @select-match="(m) => emit('select-match', m)"
        />
      </div>
    </section>

    <!-- Visual Lane Separator -->
    <div class="lanes-divider" aria-hidden="true">
      <div class="divider-line"></div>
      <span class="divider-label">{{ t('bracket.dualLanes.dualCanvasLabel') }}</span>
      <div class="divider-line"></div>
    </div>

    <!-- ==========================================
         LANE 2: LOSERS BRACKET (AMBER SPOTLIGHT)
         ========================================== -->
    <section
      class="bracket-lane lane-losers"
      :class="{
        'is-focused': focusedLane === 'LOSERS',
        'is-dimmed': focusedLane === 'WINNERS',
      }"
      tabindex="0"
      role="region"
      :aria-label="t('bracket.dualLanes.losersAria')"
      @click="setFocus('LOSERS', $event)"
      @keydown.enter="setFocus('LOSERS')"
    >
      <!-- Lane Header Bar -->
      <div class="lane-header">
        <div class="lane-title-group">
          <div class="lane-badge badge-losers">
            <ShieldAlert :size="14" />
            <span>{{ t('bracket.dualLanes.losersBadge') }}</span>
          </div>
          <span class="lane-rounds-count">{{ t('bracket.dualLanes.roundsCount', { count: bracketStore.losersRounds.length }) }}</span>

          <span v-if="focusedLane === 'LOSERS'" class="spotlight-pill spotlight-losers">
            <Sparkles :size="11" />
            <span>{{ t('bracket.dualLanes.spotlightActive') }}</span>
          </span>
          <span v-else-if="focusedLane === 'WINNERS'" class="hint-tap-pill">
            {{ t('bracket.dualLanes.tapLosers') }}
          </span>
        </div>

        <button
          type="button"
          class="btn-lane-solo btn-solo-losers"
          :title="t('bracket.dualLanes.soloLosersTitle')"
          @click.stop="soloBracket('LOSERS')"
        >
          <Maximize2 :size="12" />
          <span>{{ t('bracket.dualLanes.solo') }}</span>
        </button>
      </div>

      <!-- Columns Row -->
      <div class="lane-columns-row">
        <RoundColumn
          v-for="round in bracketStore.losersRounds"
          :key="`losers-${round.round}`"
          :round="round"
          @select-match="(m) => emit('select-match', m)"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.dual-bracket-lanes {
  display: flex;
  flex-direction: column;
  gap: 24px;
  width: 100%;
  position: relative;
  z-index: 2;
}

/* ==========================================
   BRACKET LANE CARDS & FOCUS GLOW
   ========================================== */
.bracket-lane {
  background: rgba(13, 19, 33, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 14px 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  transition: opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1),
              filter 0.35s cubic-bezier(0.16, 1, 0.3, 1),
              box-shadow 0.35s cubic-bezier(0.16, 1, 0.3, 1),
              border-color 0.35s cubic-bezier(0.16, 1, 0.3, 1),
              transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  outline: none;
}

/* Focused Winners: Neon Cyan Rim Glow */
.bracket-lane.lane-winners.is-focused {
  border-color: rgba(6, 182, 212, 0.7);
  box-shadow: 0 0 32px -4px rgba(6, 182, 212, 0.45),
              inset 0 0 24px rgba(6, 182, 212, 0.08);
  background: rgba(10, 24, 46, 0.95);
  opacity: 1;
}

/* Focused Losers: Neon Amber/Gold Rim Glow */
.bracket-lane.lane-losers.is-focused {
  border-color: rgba(245, 158, 11, 0.7);
  box-shadow: 0 0 32px -4px rgba(245, 158, 11, 0.45),
              inset 0 0 24px rgba(245, 158, 11, 0.08);
  background: rgba(36, 24, 12, 0.95);
  opacity: 1;
}

/* Keep unfocused lane at full opacity for poolside readability while retaining clickable focus switch */
.bracket-lane.is-dimmed {
  opacity: 1;
  border-color: rgba(255, 255, 255, 0.14);
  cursor: pointer;
}

.bracket-lane.is-dimmed:hover {
  opacity: 1;
}

/* ==========================================
   LANE HEADER & TITLE
   ========================================== */
.lane-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  user-select: none;
}

.lane-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.lane-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.5px;
  padding: 4px 10px;
  border-radius: 999px;
}

.badge-winners {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(6, 182, 212, 0.3);
}

.badge-losers {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.lane-rounds-count {
  font-size: 11px;
  color: #64748b;
  font-weight: 600;
}

.spotlight-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
  padding: 2px 8px;
  border-radius: 999px;
  animation: pulseSpotlight 2s ease-in-out infinite alternate;
}

.spotlight-winners {
  background: rgba(6, 182, 212, 0.25);
  color: #7dd3fc;
  border: 1px solid rgba(6, 182, 212, 0.5);
  box-shadow: 0 0 10px rgba(6, 182, 212, 0.4);
}

.spotlight-losers {
  background: rgba(245, 158, 11, 0.25);
  color: #fde68a;
  border: 1px solid rgba(245, 158, 11, 0.5);
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.4);
}

.hint-tap-pill {
  font-size: 10px;
  color: #94a3b8;
  font-style: italic;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
}

.btn-lane-solo {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s ease;
}

.btn-lane-solo:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  transform: translateY(-1px);
}

/* ==========================================
   COLUMNS ROW
   ========================================== */
.lane-columns-row {
  display: flex;
  gap: 24px;
  align-items: stretch;
}

/* ==========================================
   DIVIDER
   ========================================== */
.lanes-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 0;
  user-select: none;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent);
}

.divider-label {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 1.5px;
  color: #64748b;
  text-transform: uppercase;
}

@keyframes pulseSpotlight {
  from {
    transform: scale(0.98);
    opacity: 0.85;
  }
  to {
    transform: scale(1.02);
    opacity: 1;
  }
}

@media (max-width: 768px) {
  .bracket-lane {
    padding: 10px 12px 14px;
    gap: 12px;
    border-radius: 12px;
  }
  .lane-columns-row {
    gap: 14px;
  }
  .lane-badge {
    font-size: 10px;
    padding: 3px 8px;
  }
  .hint-tap-pill {
    display: none;
  }
}
</style>
