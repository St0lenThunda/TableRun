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
import { useAppI18n } from '../../i18n'
import VictoryCardButton from '../payout/VictoryCardButton.vue'
import PlayerHeader from './PlayerHeader.vue'
import PlayerFinderCard from './PlayerFinderCard.vue'
import PlayerSponsorBanner from './PlayerSponsorBanner.vue'
import PlayerBracketView from './PlayerBracketView.vue'
import TableCallAlertModal from './TableCallAlertModal.vue'
import PlayerChannelConnectCard from './PlayerChannelConnectCard.vue'
import type { Match } from '../../types/bracket'
import type { BilliardTable } from '../../db'

const { t } = useAppI18n()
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
  return tableStore.tables.filter((tbl) => tbl.status === 'IN_MATCH' && tbl.currentMatchId)
})

/**
 * Finds match by ID.
 */
function findMatch(matchId: string | null): Match | undefined {
  if (!matchId) return undefined
  return bracketStore.matches.find((m) => m.id === matchId)
}

function formatBracketType(bracketType: Match['bracketType']): string {
  if (bracketType === 'LOSERS') return t('display.bracketLosers')
  if (bracketType === 'FINALS') return t('display.bracketFinals')
  return t('display.bracketWinners')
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
        <div v-if="victorySummary.isCompleted" class="player-victory-banner">
          <div>
            <div class="player-victory-headline">
              {{ victorySummary.isChop ? t('display.coChampionsPotSplit') : t('display.tournamentChampion') }}
            </div>
            <div class="player-victory-honorees">
              {{ victorySummary.honorees.map((h) => h.amount ? `${h.playerName} ($${h.amount})` : h.playerName).join(' • ') }}
            </div>
          </div>
          <VictoryCardButton />
        </div>

        <!-- 1. "Find Your Match" Player Lookup Hero -->
        <PlayerFinderCard />

        <!-- 2. Segmented Mobile Tabs -->
        <nav class="player-tabs" :aria-label="t('player.portalTabsAria')">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === 'tables' }"
            @click="activeTab = 'tables'"
          >
            <Tv :size="13" />
            <span>{{ t('player.tabActiveTables') }}</span>
            <span class="tab-count">{{ activeTables.length }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === 'schedule' }"
            @click="activeTab = 'schedule'"
          >
            <Clock :size="13" />
            <span>{{ t('player.tabOnDeck') }}</span>
            <span class="tab-count">{{ bracketStore.readyQueue.length }}</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === 'bracket' }"
            @click="activeTab = 'bracket'"
          >
            <Trophy :size="13" />
            <span>{{ t('player.tabWinnersBracket') }}</span>
            <span class="tab-count">{{ bracketStore.winnersRounds.length }}</span>
          </button>
        </nav>

        <!-- TAB 1: ACTIVE TABLES VIEW -->
        <section v-if="activeTab === 'tables'" class="tab-panel">
          <div v-if="activeTables.length === 0" class="empty-notice">
            <Clock :size="24" class="text-muted" />
            <p>{{ t('player.noActiveTables') }}</p>
          </div>

          <div v-else class="table-cards-grid">
            <div
              v-for="table in activeTables"
              :key="table.id"
              class="live-table-card"
            >
              <div class="table-card-header">
                <div class="table-meta-left">
                  <span class="table-badge-sm">{{ t('player.tableNumber', { number: table.tableNumber }) }}</span>
                  <span class="table-name-sm">{{ table.name }}</span>
                </div>
                <span v-if="findMatch(table.currentMatchId)" class="race-target-badge">
                  {{ t('common.raceTo', { count: findMatch(table.currentMatchId)?.player1.raceTo ?? 5 }) }}
                </span>
              </div>

              <div v-if="table.currentMatchId && findMatch(table.currentMatchId)" class="match-score-row">
                <div class="team-line" :class="{ leading: (findMatch(table.currentMatchId)?.player1.score ?? 0) > (findMatch(table.currentMatchId)?.player2.score ?? 0) }">
                  <span class="team-name">{{ findMatch(table.currentMatchId)?.player1.player?.name || t('common.tbd') }}</span>
                  <span class="team-score">{{ findMatch(table.currentMatchId)?.player1.score ?? 0 }}</span>
                </div>
                <div class="team-line" :class="{ leading: (findMatch(table.currentMatchId)?.player2.score ?? 0) > (findMatch(table.currentMatchId)?.player1.score ?? 0) }">
                  <span class="team-name">{{ findMatch(table.currentMatchId)?.player2.player?.name || t('common.tbd') }}</span>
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
            <p>{{ t('player.noQueuedMatches') }}</p>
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
                  <span>{{ formatBracketType(match.bracketType) }} • {{ t('player.roundNumber', { round: match.round }) }}</span>
                  <span class="queue-race-pill">{{ t('common.raceTo', { count: match.player1.raceTo }) }}</span>
                </div>
                <div class="queue-players">
                  <span>{{ match.player1.player?.name || t('common.tbd') }}</span>
                  <span class="queue-vs">{{ t('common.vs').toLowerCase() }}</span>
                  <span>{{ match.player2.player?.name || t('common.tbd') }}</span>
                </div>
              </div>
              <span class="queue-pill">{{ t('common.ready') }}</span>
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
          :title="t('player.plgExploreTitle')"
          @click="openLandingOverview"
        >
          <Zap :size="12" class="plg-bolt" aria-hidden="true" />
          <span>
            {{ t('player.plgPoweredByPre') }}<strong>{{ t('player.plgBrand') }}</strong>{{ t('player.plgPoweredByPost') }}
          </span>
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
@import './playerPortalView.css';
</style>
