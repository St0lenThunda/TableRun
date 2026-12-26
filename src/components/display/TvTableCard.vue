<script setup lang="ts">
/**
 * @file TvTableCard.vue
 * @description Broadcast-format high-visibility table card for venue TVs and overhead projectors.
 * Designed for 15-30ft readability across pool halls with bold typography and glowing status accents.
 */

import { computed } from 'vue';
import type { BilliardTable } from '../../db';
import type { Match, Player } from '../../types/bracket';
import { useAppI18n } from '../../i18n';
import { Radio, Sparkles, Award } from 'lucide-vue-next';

const props = defineProps<{
  table: BilliardTable;
  match: Match | null;
  handicapType?: 'NONE' | 'FARGO' | 'APA';
}>();

const { t } = useAppI18n();

function formatRating(player: Player | null): string {
  if (!player) return '';
  if (props.handicapType === 'FARGO' && player.fargoRate) return `FR ${player.fargoRate}`;
  if (props.handicapType === 'APA' && player.skillLevel) return `SL ${player.skillLevel}`;
  return '';
}

const raceTo = computed(() => {
  return props.match?.player1.raceTo ?? 5;
});

const bracketLabel = computed(() => {
  if (!props.match) return '';
  if (props.match.bracketType === 'LOSERS') return t('display.bracketLosers');
  if (props.match.bracketType === 'FINALS') return t('display.bracketFinals');
  return t('display.bracketWinners');
});
</script>

<template>
  <div
    class="tv-table-card"
    :class="table.status === 'IN_MATCH' ? 'is-live' : 'is-available'"
  >
    <!-- Card Top Banner -->
    <div class="tv-card-header">
      <div class="table-id-group">
        <span class="table-num">{{ t('display.tableLabel', { number: table.tableNumber }) }}</span>
        <span class="table-size">{{ table.size }}</span>
      </div>

      <div class="header-status-group">
        <span v-if="table.status === 'IN_MATCH'" class="tv-badge live-badge">
          <Radio :size="12" class="pulse-icon" />
          <span>{{ t('display.liveMatchBadge', { code: match?.code ?? t('display.inMatchFallback') }) }}</span>
        </span>
        <span v-else class="tv-badge open-badge">
          <Sparkles :size="12" />
          <span>{{ t('display.openTableBadge') }}</span>
        </span>
      </div>
    </div>

    <!-- Match Information Body -->
    <div v-if="table.status === 'IN_MATCH' && match" class="tv-match-content">
      <div class="match-meta-stripe">
        <span class="stripe-bracket">{{ t('display.bracketRound', { bracket: bracketLabel, round: match.round }) }}</span>
        <span class="stripe-race" style="text-transform: uppercase;">{{ t('common.raceTo', { count: raceTo }) }}</span>
      </div>

      <!-- Competitor A -->
      <div
        class="competitor-row"
        :class="{
          'is-leading': match.player1.score > match.player2.score,
          'is-winner': match.player1.isWinner,
        }"
      >
        <div class="competitor-info">
          <span v-if="match.player1.player?.seed" class="competitor-seed">#{{ match.player1.player.seed }}</span>
          <span class="competitor-name">{{ match.player1.player?.name ?? t('common.tbd') }}</span>
          <span v-if="formatRating(match.player1.player)" class="competitor-rating">
            {{ formatRating(match.player1.player) }}
          </span>
          <Award v-if="match.player1.isWinner" :size="16" class="trophy-gold" />
        </div>

        <div class="competitor-score">
          {{ match.player1.score }}
        </div>
      </div>

      <!-- Competitor B -->
      <div
        class="competitor-row"
        :class="{
          'is-leading': match.player2.score > match.player1.score,
          'is-winner': match.player2.isWinner,
        }"
      >
        <div class="competitor-info">
          <span v-if="match.player2.player?.seed" class="competitor-seed">#{{ match.player2.player.seed }}</span>
          <span class="competitor-name">{{ match.player2.player?.name ?? t('common.tbd') }}</span>
          <span v-if="formatRating(match.player2.player)" class="competitor-rating">
            {{ formatRating(match.player2.player) }}
          </span>
          <Award v-if="match.player2.isWinner" :size="16" class="trophy-gold" />
        </div>

        <div class="competitor-score">
          {{ match.player2.score }}
        </div>
      </div>
    </div>

    <!-- Empty Table Placeholder -->
    <div v-else class="tv-empty-content">
      <div class="empty-glow-box">
        <Sparkles :size="24" class="empty-sparkle" />
        <span class="empty-title">{{ t('display.readyForNextMatch') }}</span>
        <span class="empty-sub">{{ t('display.nextQueuedAuto') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tv-table-card {
  background: #0f1629;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7);
  transition: all 0.2s ease;
}

.tv-table-card.is-live {
  border-color: rgba(6, 182, 212, 0.35);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7), 0 0 20px rgba(6, 182, 212, 0.1);
}

.tv-table-card.is-available {
  border-color: rgba(16, 185, 129, 0.25);
}

.tv-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.table-id-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.table-num {
  font-family: var(--mono);
  font-size: 18px;
  font-weight: 900;
  color: #f1f5f9;
  letter-spacing: 0.5px;
}

.table-size {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 600;
}

.tv-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.5px;
  padding: 4px 10px;
  border-radius: 6px;
}

.live-badge {
  background: rgba(6, 182, 212, 0.2);
  border: 1px solid rgba(6, 182, 212, 0.45);
  color: #38bdf8;
}

.open-badge {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #34d399;
}

.pulse-icon {
  animation: pulse-dot 1.4s infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.85); }
}

.tv-match-content {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.match-meta-stripe {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.6px;
  color: #64748b;
  margin-bottom: 2px;
}

.stripe-race {
  color: #fbbf24;
}

.competitor-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 10px;
  padding: 10px 14px;
  transition: all 0.2s ease;
}

.competitor-row.is-leading {
  background: rgba(6, 182, 212, 0.08);
  border-color: rgba(6, 182, 212, 0.3);
}

.competitor-row.is-winner {
  background: rgba(245, 158, 11, 0.1);
  border-color: rgba(245, 158, 11, 0.4);
}

.competitor-info {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
}

.competitor-seed {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
}

.competitor-name {
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
}

.competitor-row.is-leading .competitor-name {
  color: #38bdf8;
}

.competitor-rating {
  font-size: 11px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  padding: 2px 6px;
  border-radius: 4px;
  color: #fbbf24;
}

.trophy-gold {
  color: #fbbf24;
}

.competitor-score {
  font-family: var(--mono);
  font-size: 26px;
  font-weight: 900;
  color: #94a3b8;
  padding: 2px 14px;
  background: rgba(0, 0, 0, 0.4);
  border-radius: 6px;
  min-width: 50px;
  text-align: center;
}

.competitor-row.is-leading .competitor-score {
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.2);
  text-shadow: 0 0 10px rgba(56, 189, 248, 0.5);
}

.competitor-row.is-winner .competitor-score {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.25);
  text-shadow: 0 0 10px rgba(251, 191, 36, 0.6);
}

/* Empty Table */
.tv-empty-content {
  padding: 24px 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-glow-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.empty-sparkle {
  color: #34d399;
  filter: drop-shadow(0 0 8px rgba(52, 211, 153, 0.6));
}

.empty-title {
  font-size: 14px;
  font-weight: 800;
  color: #34d399;
  letter-spacing: 0.5px;
}

.empty-sub {
  font-size: 11.5px;
  color: #64748b;
  font-weight: 500;
}

/* Compact & Responsive Scales for 2-Table Side-by-Side Zero-Scroll */
@media (max-width: 960px), (max-height: 768px) {
  .tv-card-header {
    padding: 8px 14px;
  }
  .table-num {
    font-size: 16px;
  }
  .tv-match-content {
    padding: 10px 14px;
    gap: 6px;
  }
  .competitor-row {
    padding: 7px 12px;
  }
  .competitor-name {
    font-size: 15px;
    max-width: 170px;
  }
  .competitor-score {
    font-size: 22px;
    padding: 2px 10px;
    min-width: 42px;
  }
  .tv-empty-content {
    padding: 14px 14px;
  }
  .empty-title {
    font-size: 13px;
  }
}

@media (max-width: 640px) {
  .tv-card-header {
    padding: 6px 10px;
  }
  .table-num {
    font-size: 14px;
  }
  .table-size {
    font-size: 10.5px;
  }
  .tv-match-content {
    padding: 8px 10px;
    gap: 4px;
  }
  .competitor-row {
    padding: 5px 8px;
  }
  .competitor-name {
    font-size: 13px;
    max-width: 110px;
  }
  .competitor-score {
    font-size: 18px;
    padding: 2px 6px;
    min-width: 34px;
  }
  .empty-sub {
    display: none;
  }
}
</style>
