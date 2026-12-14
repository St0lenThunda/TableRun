<script setup lang="ts">
/**
 * @file PlayerPortalView.vue
 * @description Intuitive, uncluttered mobile-optimized player portal.
 * Allows players at the pool hall to search their name, see their active table call,
 * monitor real-time rack scores, and browse upcoming rounds with zero administrative clutter.
 */

import { ref, computed } from 'vue'
import { Tv, Clock, Trophy, CheckCircle2, Zap } from 'lucide-vue-next'
import { useBracketStore } from '../../stores/bracketStore'
import { useTableStore } from '../../stores/tableStore'
import { useDisplayStore } from '../../stores/displayStore'
import { usePayoutStore } from '../../stores/payoutStore'
import { buildTournamentVictorySummary } from '../../engine/payout/victorySummary'
import VictoryCardButton from '../payout/VictoryCardButton.vue'
import PlayerHeader from './PlayerHeader.vue'
import PlayerFinderCard from './PlayerFinderCard.vue'
import PlayerSponsorBanner from './PlayerSponsorBanner.vue'
import PlayerBracketView from './PlayerBracketView.vue'
import TableCallAlertModal from './TableCallAlertModal.vue'
import PlayerChannelConnectCard from './PlayerChannelConnectCard.vue'
import type { Match } from '../../types/bracket'
import type { BilliardTable } from '../../db'

const bracketStore = useBracketStore()
const tableStore = useTableStore()
const displayStore = useDisplayStore()
const payoutStore = usePayoutStore()

const victorySummary = computed(() =>
  buildTournamentVictorySummary({
    tournament: bracketStore.activeTournament,
    matches: bracketStore.matches,
    players: bracketStore.players,
    payoutSummary: payoutStore.summary,
  }),
)

function openLandingOverview() {
  if (typeof window !== 'undefined') {
    window.location.hash = ''
  }
  displayStore.toggleLandingMode(true)
}

const activeTab = ref<'tables' | 'schedule' | 'bracket'>('tables')

/**
 * True if an active tournament with matches has been hydrated.
 */
const hasActiveTournament = computed<boolean>(() => {
  return !!bracketStore.activeTournament && bracketStore.matches.length > 0
})

/**
 * Active tables currently in match play.
 */
const activeTables = computed<BilliardTable[]>(() => {
  return tableStore.tables.filter((t) => t.status === 'IN_MATCH' && t.currentMatchId)
})

/**
 * Finds match by ID.
 */
function findMatch(matchId: string | null): Match | undefined {
  if (!matchId) return undefined
  return bracketStore.matches.find((m) => m.id === matchId)
}
</script>

<template>
  <div class="player-portal-shell">
    <!-- Top Mobile Navigation Header -->
    <PlayerHeader />

    <div class="player-scroll-area">
      <!-- 0. Resilient Channel Connect Card when no active tournament is loaded -->
      <PlayerChannelConnectCard v-if="!hasActiveTournament" />

      <template v-else>
        <!-- Completed Tournament Victory Card Banner -->
        <div
          v-if="victorySummary.isCompleted"
          style="margin: 0 0 12px; padding: 14px; border-radius: 14px; border: 1px solid rgba(250, 204, 21, 0.45); background: rgba(15, 23, 42, 0.92); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;"
        >
          <div>
            <div style="font-size: 0.75rem; font-weight: 800; color: #facc15; letter-spacing: 0.06em;">
              {{ victorySummary.headline }}
            </div>
            <div style="font-size: 1rem; font-weight: 800; color: #f8fafc;">
              {{ victorySummary.honorees.map((h) => h.amount ? `${h.playerName} ($${h.amount})` : h.playerName).join(' • ') }}
            </div>
          </div>
          <VictoryCardButton />
        </div>

        <!-- 1. "Find Your Match" Player Lookup Hero -->
        <PlayerFinderCard />

      <!-- 2. Segmented Mobile Tabs -->
      <nav class="player-tabs" aria-label="Portal Navigation Tabs">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'tables' }"
          @click="activeTab = 'tables'"
        >
          <Tv :size="13" />
          <span>Active Tables</span>
          <span class="tab-count">{{ activeTables.length }}</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'schedule' }"
          @click="activeTab = 'schedule'"
        >
          <Clock :size="13" />
          <span>On Deck</span>
          <span class="tab-count">{{ bracketStore.readyQueue.length }}</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'bracket' }"
          @click="activeTab = 'bracket'"
        >
          <Trophy :size="13" />
          <span>Winners Bracket</span>
          <span class="tab-count">{{ bracketStore.winnersRounds.length }}</span>
        </button>
      </nav>

      <!-- TAB 1: ACTIVE TABLES VIEW -->
      <section v-if="activeTab === 'tables'" class="tab-panel">
        <div v-if="activeTables.length === 0" class="empty-notice">
          <Clock :size="24" class="text-muted" />
          <p>No active matches on tables right now.</p>
        </div>

        <div v-else class="table-cards-grid">
          <div
            v-for="table in activeTables"
            :key="table.id"
            class="live-table-card"
          >
            <div class="table-card-header">
              <div class="table-meta-left">
                <span class="table-badge-sm">Table {{ table.tableNumber }}</span>
                <span class="table-name-sm">{{ table.name }}</span>
              </div>
              <span v-if="findMatch(table.currentMatchId)" class="race-target-badge">
                Race to {{ findMatch(table.currentMatchId)?.player1.raceTo ?? 5 }}
              </span>
            </div>

            <div v-if="table.currentMatchId && findMatch(table.currentMatchId)" class="match-score-row">
              <div class="team-line" :class="{ leading: (findMatch(table.currentMatchId)?.player1.score ?? 0) > (findMatch(table.currentMatchId)?.player2.score ?? 0) }">
                <span class="team-name">{{ findMatch(table.currentMatchId)?.player1.player?.name || 'TBD' }}</span>
                <span class="team-score">{{ findMatch(table.currentMatchId)?.player1.score ?? 0 }}</span>
              </div>
              <div class="team-line" :class="{ leading: (findMatch(table.currentMatchId)?.player2.score ?? 0) > (findMatch(table.currentMatchId)?.player1.score ?? 0) }">
                <span class="team-name">{{ findMatch(table.currentMatchId)?.player2.player?.name || 'TBD' }}</span>
                <span class="team-score">{{ findMatch(table.currentMatchId)?.player2.score ?? 0 }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB 2: ON DECK / QUEUED MATCHES -->
      <section v-else-if="activeTab === 'schedule'" class="tab-panel">
        <div v-if="bracketStore.readyQueue.length === 0" class="empty-notice">
          <CheckCircle2 :size="24" class="text-muted" />
          <p>No matches currently waiting in queue.</p>
        </div>

        <div v-else class="queue-list">
          <div
            v-for="(match, idx) in bracketStore.readyQueue"
            :key="match.id"
            class="queue-item"
          >
            <div class="queue-rank">#{{ idx + 1 }}</div>
            <div class="queue-details">
              <div class="queue-match-title">
                <span>{{ match.bracketType }} • Round {{ match.round }}</span>
                <span class="queue-race-pill">Race to {{ match.player1.raceTo }}</span>
              </div>
              <div class="queue-players">
                <span>{{ match.player1.player?.name || 'TBD' }}</span>
                <span class="queue-vs">vs</span>
                <span>{{ match.player2.player?.name || 'TBD' }}</span>
              </div>
            </div>
            <span class="queue-pill">Ready</span>
          </div>
        </div>
      </section>

      <!-- TAB 3: WINNERS BRACKET & MATCH INFO -->
      <section v-else-if="activeTab === 'bracket'" class="tab-panel">
        <PlayerBracketView />
      </section>
      </template>

      <!-- Product-Led Growth (PLG) & ASTP Provenance Strip -->
      <div class="player-plg-strip">
        <button
          type="button"
          class="player-plg-pill"
          title="Explore TableRun — Run your own tournament or bar league"
          @click="openLandingOverview"
        >
          <Zap :size="12" class="plg-bolt" aria-hidden="true" />
          <span>Powered by <strong>TableRun</strong> • ASTP — Run Your Own Bracket →</span>
        </button>
      </div>
    </div>

    <!-- Commercial Ads & Player Highlights Marquee Docked at Bottom of Screen -->
    <footer class="player-portal-bottom-bar">
      <PlayerSponsorBanner />
    </footer>

    <!-- Continuous Haptic Table Call Alert Modal (Only stops when confirmed) -->
    <TableCallAlertModal />
  </div>
</template>

<style scoped>
.player-portal-bottom-bar {
  width: 100%;
  flex-shrink: 0;
  z-index: 40;
}
.player-portal-shell {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  background: #070a12;
  color: #f1f5f9;
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif;
  overflow: hidden;
}

.player-scroll-area {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 1rem 2.5rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  -webkit-overflow-scrolling: touch;
}

.player-tabs {
  display: flex;
  gap: 0.35rem;
  background: rgba(2, 6, 23, 0.6);
  padding: 0.25rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.tab-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.55rem 0.25rem;
  background: transparent;
  border: none;
  border-radius: 7px;
  color: #94a3b8;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn.active {
  background: rgba(6, 182, 212, 0.18);
  color: #38bdf8;
}

.tab-count {
  font-size: 0.65rem;
  background: rgba(255, 255, 255, 0.12);
  padding: 0.05rem 0.35rem;
  border-radius: 9999px;
}

.table-cards-grid {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.live-table-card {
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  padding: 0.75rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.table-meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.race-target-badge {
  font-size: 0.68rem;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.25);
  padding: 1px 6px;
  border-radius: 4px;
}

.table-badge-sm {
  font-size: 0.75rem;
  font-weight: 800;
  color: #10b981;
}

.table-name-sm {
  font-size: 0.7rem;
  color: #64748b;
}

.match-score-row {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.team-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.85rem;
  font-weight: 700;
}

.team-line.leading {
  color: #38bdf8;
}

.team-score {
  font-family: 'JetBrains Mono', monospace;
  font-size: 1.05rem;
  color: #38bdf8;
}

.queue-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.65rem 0.75rem;
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
}

.queue-rank {
  font-size: 0.8rem;
  font-weight: 900;
  color: #f59e0b;
}

.queue-details {
  flex: 1;
}

.queue-match-title {
  font-size: 0.65rem;
  color: #64748b;
  font-weight: 700;
  display: flex;
  align-items: center;
}

.queue-race-pill {
  font-size: 0.62rem;
  font-weight: 700;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.12);
  padding: 1px 5px;
  border-radius: 3px;
  margin-left: 6px;
}

.queue-players {
  font-size: 0.8rem;
  font-weight: 700;
  display: flex;
  gap: 0.35rem;
}

.queue-vs {
  color: #64748b;
}

.queue-pill {
  font-size: 0.68rem;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(6, 182, 212, 0.15);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}



.empty-notice {
  padding: 2.5rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  color: #64748b;
  font-size: 0.82rem;
  text-align: center;
}

.player-plg-strip {
  margin-top: auto;
  padding-top: 0.5rem;
  display: flex;
  justify-content: center;
}

.player-plg-pill {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: #cbd5e1;
  font-size: 0.72rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.player-plg-pill strong {
  color: #38bdf8;
  font-weight: 800;
}

.player-plg-pill:hover {
  border-color: rgba(56, 189, 248, 0.6);
  color: #ffffff;
}

.plg-bolt {
  color: #fbbf24;
  flex-shrink: 0;
}
</style>
