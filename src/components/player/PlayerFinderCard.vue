<script setup lang="ts">
/**
 * @file PlayerFinderCard.vue
 * @description Quick player lookup card allowing a player to tap their name
 * and instantly see their active table assignment, live race score, or on-deck status.
 */

import { ref, computed, watch } from 'vue'
import { User, Search, CheckCircle2 } from 'lucide-vue-next'
import { useBracketStore } from '../../stores/bracketStore'
import { useTableStore } from '../../stores/tableStore'
import { useAppI18n } from '../../i18n'
import { hapticTableCall } from '../../utils/hapticFeedback'
import type { Match, Player } from '../../types/bracket'

const { t } = useAppI18n()
const bracketStore = useBracketStore()
const tableStore = useTableStore()

const selectedPlayerId = ref<string>('')

const players = computed<Player[]>(() => bracketStore.players)

const selectedPlayer = computed<Player | undefined>(() => {
  return bracketStore.players.find((p) => p.id === selectedPlayerId.value)
})

/**
 * Finds the selected player's current or most recent match.
 */
const playerActiveMatch = computed<Match | undefined>(() => {
  if (!selectedPlayerId.value) return undefined

  const inProgressOrAssigned = bracketStore.matches.find(
    (m) =>
      (m.player1.player?.id === selectedPlayerId.value || m.player2.player?.id === selectedPlayerId.value) &&
      (m.status === 'IN_PROGRESS' || m.status === 'ASSIGNED')
  )
  if (inProgressOrAssigned) return inProgressOrAssigned

  const ready = bracketStore.matches.find(
    (m) =>
      (m.player1.player?.id === selectedPlayerId.value || m.player2.player?.id === selectedPlayerId.value) &&
      m.status === 'READY'
  )
  if (ready) return ready

  return [...bracketStore.matches]
    .reverse()
    .find(
      (m) =>
        (m.player1.player?.id === selectedPlayerId.value || m.player2.player?.id === selectedPlayerId.value) &&
        m.status === 'COMPLETED'
    )
})

/**
 * Table assigned to player's match (if playing now).
 */
const playerActiveTable = computed(() => {
  if (!playerActiveMatch.value?.tableId) return undefined
  return tableStore.tables.find((tbl) => tbl.id === playerActiveMatch.value?.tableId)
})

// Vibrate player's phone continuously when their match is assigned to an active table
watch(
  () => playerActiveTable.value?.id,
  (newTableId, oldTableId) => {
    if (newTableId && newTableId !== oldTableId) {
      const tableLabel = playerActiveTable.value?.name
        ? t('player.tableWithNumber', {
            name: playerActiveTable.value.name,
            number: playerActiveTable.value.tableNumber,
          })
        : t('player.tableNumber', { number: playerActiveTable.value?.tableNumber || '' })
      hapticTableCall(tableLabel)
    }
  }
)

const playerOpponent = computed<Player | null>(() => {
  if (!playerActiveMatch.value || !selectedPlayerId.value) return null
  const isP1 = playerActiveMatch.value.player1.player?.id === selectedPlayerId.value
  return isP1 ? playerActiveMatch.value.player2.player : playerActiveMatch.value.player1.player
})

function getPlayerRating(player: Player): string | null {
  if (player.fargoRate) return `${player.fargoRate}`
  if (player.skillLevel) return `SL${player.skillLevel}`
  return null
}

function getBracketLabel(bracketType: Match['bracketType']): string {
  if (bracketType === 'LOSERS') return t('player.losersBracket')
  if (bracketType === 'FINALS') return t('player.finals')
  return t('player.winnersBracket')
}
</script>

<template>
  <section class="lookup-card" :aria-label="t('player.finderSectionAria')">
    <div class="lookup-header">
      <User :size="16" class="text-cyan" />
      <span class="lookup-label">{{ t('player.findYourMatch') }}</span>
    </div>

    <div class="select-wrapper">
      <Search :size="15" class="search-icon" />
      <select
        v-model="selectedPlayerId"
        class="player-select"
        :aria-label="t('player.selectPlayerAria')"
      >
        <option value="">{{ t('player.selectPlayerPlaceholder') }}</option>
        <option
          v-for="player in players"
          :key="player.id"
          :value="player.id"
        >
          {{ player.name }} {{ getPlayerRating(player) ? `(${getPlayerRating(player)})` : '' }}
        </option>
      </select>
    </div>

    <!-- Selected Player Active Status Callout -->
    <div v-if="selectedPlayer && playerActiveMatch" class="status-callout">
      <!-- 1. Playing Now or Table Assigned -->
      <div
        v-if="(playerActiveMatch.status === 'IN_PROGRESS' || playerActiveMatch.status === 'ASSIGNED') && playerActiveTable"
        class="callout-content in-play"
      >
        <div class="callout-header">
          <span v-if="playerActiveMatch.status === 'ASSIGNED'" class="badge-assigned-pulse">
            {{ t('player.tableAssignedGo') }}
          </span>
          <span v-else class="badge-live-pulse">{{ t('player.playingNow') }}</span>
          <span class="table-badge">
            {{ t('player.tableAssignedLabel', { number: playerActiveTable.tableNumber, name: playerActiveTable.name }) }}
          </span>
        </div>

        <!-- Match Info Pill Ribbon -->
        <div class="match-meta-pill-row">
          <span class="match-code-badge">{{ playerActiveMatch.code }}</span>
          <span class="match-bracket-badge">{{ getBracketLabel(playerActiveMatch.bracketType) }}</span>
          <span class="match-round-badge">{{ t('player.roundNumber', { round: playerActiveMatch.round }) }}</span>
          <span class="target-race-badge">{{ t('common.raceTo', { count: playerActiveMatch.player1.raceTo }) }}</span>
        </div>

        <div class="versus-row">
          <div class="player-col" :class="{ 'is-me': selectedPlayerId === playerActiveMatch.player1.player?.id }">
            <span class="p-name">{{ playerActiveMatch.player1.player?.name || t('common.tbd') }}</span>
            <span class="score-mono">{{ playerActiveMatch.player1.score }}</span>
          </div>
          <div class="vs-divider">{{ t('common.vs') }}</div>
          <div class="player-col" :class="{ 'is-me': selectedPlayerId === playerActiveMatch.player2.player?.id }">
            <span class="p-name">{{ playerActiveMatch.player2.player?.name || t('common.tbd') }}</span>
            <span class="score-mono">{{ playerActiveMatch.player2.score }}</span>
          </div>
        </div>
      </div>

      <!-- 2. On Deck / Waiting for Table -->
      <div
        v-else-if="playerActiveMatch.status === 'READY'"
        class="callout-content on-deck"
      >
        <div class="callout-header">
          <span class="badge-amber">{{ t('player.onDeckReady') }}</span>
          <span class="match-code-badge">{{ playerActiveMatch.code }}</span>
        </div>
        <div class="match-meta-pill-row">
          <span class="match-bracket-badge">{{ getBracketLabel(playerActiveMatch.bracketType) }}</span>
          <span class="match-round-badge">{{ t('player.roundNumber', { round: playerActiveMatch.round }) }}</span>
          <span class="target-race-badge">{{ t('common.raceTo', { count: playerActiveMatch.player1.raceTo }) }}</span>
        </div>
        <div class="match-summary">
          {{ t('common.vs').toLowerCase() }} <strong>{{ playerOpponent ? playerOpponent.name : t('player.opponentFallback') }}</strong>
        </div>
        <div class="deck-hint">{{ t('player.stayCloseHint') }}</div>
      </div>

      <!-- 3. Completed Match -->
      <div v-else class="callout-content finished">
        <div class="callout-header">
          <span v-if="playerActiveMatch.winnerId === selectedPlayerId" class="badge-green">
            <CheckCircle2 :size="13" />
            {{
              t('player.matchWon', {
                score1: playerActiveMatch.player1.score,
                score2: playerActiveMatch.player2.score,
              })
            }}
          </span>
          <span v-else class="badge-completed">
            {{
              t('player.matchComplete', {
                score1: playerActiveMatch.player1.score,
                score2: playerActiveMatch.player2.score,
              })
            }}
          </span>
          <span class="match-code-badge">{{ playerActiveMatch.code }}</span>
        </div>
        <div class="match-meta-pill-row">
          <span class="match-bracket-badge">{{ getBracketLabel(playerActiveMatch.bracketType) }}</span>
          <span class="match-round-badge">{{ t('player.roundNumber', { round: playerActiveMatch.round }) }}</span>
        </div>
        <div class="deck-hint">{{ t('player.waitingNextRound') }}</div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lookup-card {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(6, 182, 212, 0.3);
  border-radius: 14px;
  padding: 1rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.lookup-header {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: #e2e8f0;
}

.text-cyan {
  color: #06b6d4;
}

.select-wrapper {
  position: relative;
  width: 100%;
}

.search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #64748b;
  pointer-events: none;
}

.player-select {
  width: 100%;
  min-height: 44px;
  padding: 0.65rem 0.75rem 0.65rem 2.2rem;
  background: rgba(2, 6, 23, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 600;
  appearance: none;
  outline: none;
}

.status-callout {
  margin-top: 0.25rem;
}

.callout-content {
  padding: 0.85rem;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.callout-content.in-play {
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.4);
}

.callout-content.on-deck {
  background: rgba(245, 158, 11, 0.1);
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.callout-content.finished {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.callout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.badge-live-pulse {
  font-size: 0.75rem;
  font-weight: 800;
  color: #34d399;
}

.badge-assigned-pulse {
  font-size: 0.75rem;
  font-weight: 800;
  color: #38bdf8;
  animation: pulse-glow 1.5s infinite;
}

@keyframes pulse-glow {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.85; transform: scale(1.02); }
}

.match-meta-pill-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.match-code-badge {
  font-size: 0.68rem;
  font-weight: 800;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.15);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  font-family: 'JetBrains Mono', monospace;
}

.match-bracket-badge {
  font-size: 0.68rem;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.3);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.match-round-badge {
  font-size: 0.68rem;
  font-weight: 700;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.08);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.target-race-badge {
  font-size: 0.68rem;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.3);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.table-badge {
  font-size: 0.75rem;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.2);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}

.badge-amber {
  font-size: 0.75rem;
  font-weight: 800;
  color: #fbbf24;
}

.badge-green {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.75rem;
  font-weight: 800;
  color: #34d399;
}

.badge-completed {
  font-size: 0.75rem;
  font-weight: 700;
  color: #94a3b8;
}

.versus-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.player-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
}

.player-col.is-me .p-name {
  color: #38bdf8;
  font-weight: 800;
}

.p-name {
  font-size: 0.85rem;
  font-weight: 700;
  text-align: center;
}

.score-mono {
  font-family: 'JetBrains Mono', monospace;
  font-size: 1.5rem;
  font-weight: 900;
  color: #ffffff;
}

.vs-divider {
  font-size: 0.75rem;
  font-weight: 800;
  color: #64748b;
}

.match-summary {
  font-size: 0.85rem;
  color: #f1f5f9;
}

.deck-hint {
  font-size: 0.75rem;
  color: #cbd5e1;
}
</style>
