<script setup lang="ts">
/**
 * @file TvOnDeckQueue.vue
 * @description Horizontal upcoming match ticker for venue displays.
 * Displays ON-DECK and IN-THE-HOLE matches so players across the room know when they play next.
 */

import type { Match } from '../../types/bracket';
import { useAppI18n } from '../../i18n';
import { Users, Hourglass } from 'lucide-vue-next';
import TvTournamentQrDock from './TvTournamentQrDock.vue';

defineProps<{
  queuedMatches: Match[];
}>();

const { t } = useAppI18n();
</script>

<template>
  <div class="tv-queue-strip">
    <div class="queue-header">
      <Hourglass :size="14" class="text-amber" />
      <span class="queue-title">{{ t('display.onDeckQueue') }}</span>
      <span class="queue-count">{{ t('display.waitingCount', { count: queuedMatches.length }) }}</span>
    </div>

    <div v-if="queuedMatches.length > 0" class="queue-items-track">
      <div
        v-for="(match, index) in queuedMatches"
        :key="match.id"
        class="queue-card"
        :class="{ 'is-next': index === 0, 'is-in-the-hole': index === 1 }"
      >
        <div class="queue-rank-badge">
          <span v-if="index === 0">{{ t('display.onDeck') }}</span>
          <span v-else-if="index === 1">{{ t('display.inTheHole') }}</span>
          <span v-else>#{{ index + 1 }}</span>
        </div>

        <div class="queue-matchup">
          <span class="match-code">{{ match.code }}</span>
          <span class="player-name">{{ match.player1.player?.name ?? t('common.tbd') }}</span>
          <span class="vs-text">{{ t('common.vs').toLowerCase() }}</span>
          <span class="player-name">{{ match.player2.player?.name ?? t('common.tbd') }}</span>
        </div>
      </div>
    </div>

    <div v-else class="queue-empty">
      <Users :size="13" />
      <span>{{ t('display.allMatchesAssigned') }}</span>
    </div>

    <!-- Permanent TableRun Promotional Connect Portal -->
    <TvTournamentQrDock variant="default" />
  </div>
</template>

<style scoped>
.tv-queue-strip {
  background: rgba(14, 19, 32, 0.95);
  backdrop-filter: blur(16px);
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding: 10px 24px;
  display: flex;
  align-items: center;
  gap: 20px;
  overflow: hidden;
  user-select: none;
}

.queue-header {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.text-amber {
  color: #fbbf24;
}

.queue-title {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.8px;
  color: #f1f5f9;
}

.queue-count {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 600;
}

.queue-items-track {
  display: flex;
  align-items: center;
  gap: 12px;
  overflow-x: auto;
  flex: 1;
  scrollbar-width: none;
}
.queue-items-track::-webkit-scrollbar {
  display: none;
}

.queue-card {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 5px 10px;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.2s;
}

.queue-card.is-next {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.4);
}

.queue-card.is-in-the-hole {
  background: rgba(6, 182, 212, 0.1);
  border-color: rgba(6, 182, 212, 0.3);
}

.queue-rank-badge {
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.5px;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.35);
  color: #cbd5e1;
}

.queue-card.is-next .queue-rank-badge {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.25);
}

.queue-card.is-in-the-hole .queue-rank-badge {
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.2);
}

.queue-matchup {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
}

.match-code {
  font-family: var(--mono);
  font-size: 10px;
  font-weight: 800;
  color: #64748b;
  background: rgba(255, 255, 255, 0.06);
  padding: 1px 4px;
  border-radius: 3px;
}

.player-name {
  color: #f1f5f9;
}

.vs-text {
  font-size: 9.5px;
  color: #64748b;
  font-weight: 800;
}

.queue-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #64748b;
  font-weight: 500;
}
</style>
