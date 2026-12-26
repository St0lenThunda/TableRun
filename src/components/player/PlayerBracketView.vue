<script setup lang="ts">
/**
 * @file PlayerBracketView.vue
 * @description Mobile-optimized bracket viewer for players.
 * Displays sequential Winners Bracket rounds, Losers Bracket redemption paths,
 * and comprehensive match info (competitor seeds, Fargo ratings, table calls, and progression).
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { formatRoundName, useAppI18n } from '../../i18n';
import { Trophy, RefreshCw, Crown, Tv, ArrowRight, Clock } from 'lucide-vue-next';
import type { Player, BracketRound } from '../../types/bracket';

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const tableStore = useTableStore();

const activeBracketTab = ref<'WINNERS' | 'LOSERS' | 'FINALS'>('WINNERS');
const searchQuery = ref<string>('');

const isDoubleElim = computed(() => {
  return bracketStore.activeTournament?.format === 'DOUBLE_ELIMINATION';
});

/**
 * Filtered rounds based on active bracket tab and search query.
 */
const activeRounds = computed<BracketRound[]>(() => {
  let sourceRounds: BracketRound[] = [];

  if (!isDoubleElim.value || activeBracketTab.value === 'WINNERS') {
    sourceRounds = bracketStore.winnersRounds;
  } else if (activeBracketTab.value === 'LOSERS') {
    sourceRounds = bracketStore.losersRounds;
  } else if (activeBracketTab.value === 'FINALS') {
    sourceRounds = [
      {
        round: 1,
        name: t('player.championshipFinals'),
        bracketType: 'FINALS',
        matches: bracketStore.finalsMatches,
      },
    ];
  }

  if (!searchQuery.value.trim()) {
    return sourceRounds;
  }

  const query = searchQuery.value.toLowerCase().trim();
  return sourceRounds
    .map((r) => ({
      ...r,
      matches: r.matches.filter(
        (m) =>
          m.code.toLowerCase().includes(query) ||
          m.player1.player?.name.toLowerCase().includes(query) ||
          m.player2.player?.name.toLowerCase().includes(query) ||
          (m.tableName && m.tableName.toLowerCase().includes(query))
      ),
    }))
    .filter((r) => r.matches.length > 0);
});

function getPlayerRating(player: Player | null): string | null {
  if (!player) return null;
  if (player.fargoRate) return `FR ${player.fargoRate}`;
  if (player.skillLevel) return `SL${player.skillLevel}`;
  return null;
}

function getNextMatchCode(matchId: string | null): string | null {
  if (!matchId) return null;
  const match = bracketStore.matches.find((m) => m.id === matchId);
  return match?.code ?? null;
}

function getTableLabel(tableId: string | null): string | null {
  if (!tableId) return null;
  const table = tableStore.tables.find((tbl) => tbl.id === tableId);
  return table ? table.name : null;
}
</script>

<template>
  <div class="player-bracket-container">
    <!-- Bracket Segment Switcher for Double Elimination -->
    <div v-if="isDoubleElim" class="bracket-subtabs" role="tablist">
      <button
        type="button"
        class="subtab-btn"
        :class="{ active: activeBracketTab === 'WINNERS' }"
        @click="activeBracketTab = 'WINNERS'"
      >
        <Trophy :size="13" />
        <span>{{ t('player.winnersBracket') }}</span>
        <span class="subtab-count">{{ bracketStore.winnersRounds.length }}</span>
      </button>

      <button
        type="button"
        class="subtab-btn"
        :class="{ active: activeBracketTab === 'LOSERS' }"
        @click="activeBracketTab = 'LOSERS'"
      >
        <RefreshCw :size="13" />
        <span>{{ t('player.losersBracket') }}</span>
        <span class="subtab-count">{{ bracketStore.losersRounds.length }}</span>
      </button>

      <button
        v-if="bracketStore.finalsMatches.length > 0"
        type="button"
        class="subtab-btn"
        :class="{ active: activeBracketTab === 'FINALS' }"
        @click="activeBracketTab = 'FINALS'"
      >
        <Crown :size="13" />
        <span>{{ t('player.finals') }}</span>
      </button>
    </div>

    <!-- Search filter bar -->
    <div class="bracket-filter-bar">
      <input
        v-model="searchQuery"
        type="text"
        :placeholder="t('player.filterPlaceholder')"
        class="bracket-search-input"
      />
    </div>

    <!-- Empty State -->
    <div v-if="activeRounds.length === 0" class="empty-bracket">
      <Clock :size="24" class="text-muted" />
      <p>{{ t('player.emptyBracket') }}</p>
    </div>

    <!-- Bracket Rounds Stack -->
    <div v-else class="rounds-stack">
      <section
        v-for="round in activeRounds"
        :key="round.round"
        class="round-group"
      >
        <!-- Round Title Header -->
        <div class="round-header">
          <div class="round-title-left">
            <span class="round-name">{{ formatRoundName(round.name, t) }}</span>
            <span class="round-badge">
              {{ round.matches.length }} {{ round.matches.length === 1 ? t('common.match') : t('common.matches') }}
            </span>
          </div>
        </div>

        <!-- Matches in Round -->
        <div class="matches-grid">
          <article
            v-for="match in round.matches"
            :key="match.id"
            class="match-card"
            :class="{
              'is-in-match': match.status === 'IN_PROGRESS' || match.status === 'ASSIGNED',
              'is-completed': match.status === 'COMPLETED',
              'is-bye': match.status === 'BYE',
            }"
          >
            <!-- Match Card Top Bar -->
            <div class="card-topbar">
              <div class="code-and-race">
                <span class="code-badge">{{ match.code }}</span>
                <span class="race-badge">{{ t('common.raceTo', { count: match.player1.raceTo }) }}</span>
              </div>

              <!-- Live Status Pill -->
              <div class="status-pill-wrap">
                <span
                  v-if="match.status === 'IN_PROGRESS' && match.tableId"
                  class="pill-live"
                >
                  <Tv :size="11" />
                  <span>{{ getTableLabel(match.tableId) || t('player.inMatch') }}</span>
                </span>
                <span
                  v-else-if="match.status === 'ASSIGNED' && match.tableId"
                  class="pill-assigned"
                >
                  <span>{{ getTableLabel(match.tableId) || t('player.assigned') }}</span>
                </span>
                <span v-else-if="match.status === 'READY'" class="pill-ready">
                  {{ t('player.onDeck') }}
                </span>
                <span v-else-if="match.status === 'COMPLETED'" class="pill-done">
                  {{ t('player.final') }}
                </span>
                <span v-else-if="match.status === 'BYE'" class="pill-bye">
                  {{ t('common.bye') }}
                </span>
                <span v-else class="pill-pending">
                  {{ t('player.pending') }}
                </span>
              </div>
            </div>

            <!-- Competitor 1 Row -->
            <div
              class="competitor-row"
              :class="{
                winner: match.winnerId && match.winnerId === match.player1.player?.id,
                loser: match.winnerId && match.winnerId !== match.player1.player?.id,
              }"
            >
              <div class="competitor-info">
                <span v-if="match.player1.player?.seed" class="seed-badge">
                  #{{ match.player1.player.seed }}
                </span>
                <span class="player-name">
                  {{ match.player1.player?.name || (match.player1.isBye ? t('common.bye') : t('common.waiting')) }}
                </span>
                <span v-if="getPlayerRating(match.player1.player)" class="rating-badge">
                  {{ getPlayerRating(match.player1.player) }}
                </span>
              </div>
              <div class="score-display">
                <Crown
                  v-if="match.winnerId && match.winnerId === match.player1.player?.id"
                  :size="13"
                  class="crown-gold"
                />
                <span class="score-num">{{ match.player1.score }}</span>
              </div>
            </div>

            <!-- Competitor 2 Row -->
            <div
              class="competitor-row"
              :class="{
                winner: match.winnerId && match.winnerId === match.player2.player?.id,
                loser: match.winnerId && match.winnerId !== match.player2.player?.id,
              }"
            >
              <div class="competitor-info">
                <span v-if="match.player2.player?.seed" class="seed-badge">
                  #{{ match.player2.player.seed }}
                </span>
                <span class="player-name">
                  {{ match.player2.player?.name || (match.player2.isBye ? t('common.bye') : t('common.waiting')) }}
                </span>
                <span v-if="getPlayerRating(match.player2.player)" class="rating-badge">
                  {{ getPlayerRating(match.player2.player) }}
                </span>
              </div>
              <div class="score-display">
                <Crown
                  v-if="match.winnerId && match.winnerId === match.player2.player?.id"
                  :size="13"
                  class="crown-gold"
                />
                <span class="score-num">{{ match.player2.score }}</span>
              </div>
            </div>

            <!-- Match Card Footer: Next Match Paths -->
            <div class="card-footer-info">
              <span v-if="match.nextMatchId" class="progression-hint">
                <ArrowRight :size="11" />
                {{ t('player.winnerTo') }} <strong>{{ getNextMatchCode(match.nextMatchId) || t('player.nextRound') }}</strong>
              </span>
              <span v-if="match.loserMatchId" class="progression-hint loser-hint">
                • {{ t('player.loserTo') }} <strong>{{ getNextMatchCode(match.loserMatchId) || t('player.losers') }}</strong>
              </span>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.player-bracket-container {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.bracket-subtabs {
  display: flex;
  gap: 0.45rem;
  background: rgba(2, 6, 23, 0.88);
  padding: 0.35rem;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.3);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.7), 0 0 16px rgba(6, 182, 212, 0.1);
}

.subtab-btn {
  flex: 1;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.45rem 0.4rem;
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
  border: 1px solid rgba(148, 163, 184, 0.26);
  border-radius: 9px;
  color: #e2e8f0;
  font-size: 0.75rem;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.subtab-btn:hover {
  color: #ffffff;
  border-color: rgba(56, 189, 248, 0.55);
}

.subtab-btn.active {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.35), rgba(2, 132, 199, 0.25));
  border-color: #38bdf8;
  color: #ffffff;
  box-shadow: 0 0 16px rgba(6, 182, 212, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);
}

.subtab-count {
  font-size: 0.62rem;
  background: rgba(255, 255, 255, 0.1);
  padding: 0.05rem 0.35rem;
  border-radius: 999px;
}

.bracket-filter-bar {
  width: 100%;
}

.bracket-search-input {
  width: 100%;
  padding: 0.55rem 0.75rem;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #f8fafc;
  font-size: 0.8rem;
  outline: none;
}

.bracket-search-input:focus {
  border-color: #06b6d4;
}

.empty-bracket {
  padding: 2rem 1rem;
  text-align: center;
  color: #64748b;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
}

.rounds-stack {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.round-group {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.round-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.3rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.round-name {
  font-size: 0.82rem; font-weight: 800; color: #e2e8f0; text-transform: uppercase; letter-spacing: 0.5px;
}
.round-badge {
  font-size: 0.65rem; font-weight: 700; color: #06b6d4; background: rgba(6, 182, 212, 0.12);
  padding: 0.15rem 0.45rem; border-radius: 4px; margin-left: 0.5rem;
}
.matches-grid { display: flex; flex-direction: column; gap: 0.65rem; }
.match-card {
  background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px;
  padding: 0.75rem; display: flex; flex-direction: column; gap: 0.5rem; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}
.match-card.is-in-match { border-color: rgba(6, 182, 212, 0.4); background: rgba(6, 182, 212, 0.05); }
.match-card.is-completed { border-color: rgba(255, 255, 255, 0.05); opacity: 0.85; }
.card-topbar { display: flex; align-items: center; justify-content: space-between; }
.code-and-race { display: flex; align-items: center; gap: 0.4rem; }
.code-badge {
  font-size: 0.7rem; font-weight: 800; color: #f1f5f9; background: rgba(255, 255, 255, 0.1);
  padding: 0.15rem 0.4rem; border-radius: 4px; font-family: 'JetBrains Mono', monospace;
}
.race-badge { font-size: 0.65rem; font-weight: 700; color: #fbbf24; }
.pill-live {
  display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.65rem; font-weight: 800;
  color: #34d399; background: rgba(16, 185, 129, 0.15); padding: 0.15rem 0.45rem; border-radius: 4px;
}
.pill-assigned {
  font-size: 0.65rem; font-weight: 800; color: #38bdf8; background: rgba(6, 182, 212, 0.15);
  padding: 0.15rem 0.45rem; border-radius: 4px;
}
.pill-ready {
  font-size: 0.65rem; font-weight: 700; color: #fbbf24; background: rgba(245, 158, 11, 0.15);
  padding: 0.15rem 0.45rem; border-radius: 4px;
}
.pill-done {
  font-size: 0.65rem; font-weight: 700; color: #94a3b8; background: rgba(255, 255, 255, 0.06);
  padding: 0.15rem 0.45rem; border-radius: 4px;
}
.pill-bye, .pill-pending { font-size: 0.65rem; font-weight: 600; color: #64748b; padding: 0.15rem 0.45rem; }
.competitor-row {
  display: flex; align-items: center; justify-content: space-between; padding: 0.35rem 0.5rem;
  background: rgba(2, 6, 23, 0.5); border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.04);
}
.competitor-row.winner { background: rgba(6, 182, 212, 0.12); border-color: rgba(6, 182, 212, 0.25); }
.competitor-row.winner .player-name { color: #38bdf8; font-weight: 800; }
.competitor-row.loser { opacity: 0.6; }
.competitor-info { display: flex; align-items: center; gap: 0.4rem; min-width: 0; }
.seed-badge { font-size: 0.62rem; color: #64748b; font-weight: 700; }
.player-name {
  font-size: 0.8rem; font-weight: 600; color: #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.rating-badge {
  font-size: 0.6rem; color: #94a3b8; background: rgba(255, 255, 255, 0.06); padding: 0.05rem 0.3rem; border-radius: 3px;
}
.score-display { display: flex; align-items: center; gap: 0.3rem; }
.crown-gold { color: #fbbf24; }
.score-num {
  font-family: 'JetBrains Mono', monospace; font-size: 0.95rem; font-weight: 800; color: #ffffff; min-width: 14px; text-align: right;
}
.card-footer-info {
  display: flex; align-items: center; gap: 0.4rem; font-size: 0.65rem; color: #64748b; padding-top: 0.2rem;
}
.progression-hint { display: inline-flex; align-items: center; gap: 0.25rem; }
.progression-hint strong { color: #94a3b8; }
.loser-hint strong { color: #f87171; }
</style>
