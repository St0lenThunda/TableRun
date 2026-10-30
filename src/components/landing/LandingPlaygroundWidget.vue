<script setup lang="ts">
/**
 * @file LandingPlaygroundWidget.vue
 * @description Option 5: Interactive "Try the Widget" Micro-Playground Switcher
 * embedded in the Landing Hero section. Replaces the static single-match preview card
 * and lets visitors interactively test 4 live TableRun engines without leaving the hero:
 *   1. Live Table & Auto-Assign (Score racks -> Finalize -> Auto-dispatch next match)
 *   2. Purse & Chop Calculator ($5 bill rounding + 62%/38% Hot-Seat equity split)
 *   3. Player Haptic Pager (Simulate 2.2s repeating vibration + [I'M ON MY WAY] confirm)
 *   4. League Night Matrix (Tap rack outcomes to see live 10-Point Must team scoring)
 *
 * Adheres strictly to Zero Component Math: all calculations are delegated to
 * `src/engine/playground/landingPlayground.ts` and `src/engine/payout/payoutCalculator.ts`.
 */

import { ref, computed, onBeforeUnmount } from 'vue'
import {
  Swords,
  Calculator,
  Smartphone,
  Trophy,
  TrendingUp,
  Plus,
  Minus,
  Zap,
  BellRing,
  CheckCircle2,
  Sparkles,
} from 'lucide-vue-next'
import LandingPlaygroundRoiPanel from './LandingPlaygroundRoiPanel.vue'
import {
  PLAYGROUND_MODES,
  PLAYGROUND_MATCH_QUEUE,
  isMatchAtRaceTarget,
  getNextQueueIndex,
  buildPlaygroundPayoutSnapshot,
  createInitialMiniLeagueGames,
  cycleMiniLeagueOutcome,
  computeMiniLeagueStandings,
  type PlaygroundModeId,
} from '../../engine/playground/landingPlayground'
import {
  startContinuousAlert,
  confirmAlert,
  stopContinuousAlert,
  hapticKeyTap,
  hapticConfirm,
} from '../../utils/hapticFeedback'
import { useStickyStuckObserver } from '../../composables/useStickyStuckObserver'

/** Active playground tab */
const activeMode = ref<PlaygroundModeId>('bracket')
const stickyDockRef = ref<HTMLElement | null>(null)
const { isStuck } = useStickyStuckObserver(stickyDockRef)

const MODE_ICON_MAP: Record<PlaygroundModeId, any> = {
  bracket: Swords,
  payouts: Calculator,
  pager: Smartphone,
  league: Trophy,
  roi: TrendingUp,
}

// ── MODE 1: LIVE TABLE & AUTO-ASSIGN STATE ───────────────────────────────────
const queueIndex = ref(0)
const currentMatch = computed(() => PLAYGROUND_MATCH_QUEUE[queueIndex.value]!)
const nextQueuedMatch = computed(
  () => PLAYGROUND_MATCH_QUEUE[getNextQueueIndex(queueIndex.value)]!
)

const p1Score = ref(PLAYGROUND_MATCH_QUEUE[0]!.p1InitialScore)
const p2Score = ref(PLAYGROUND_MATCH_QUEUE[0]!.p2InitialScore)

const canFinalizeMatch = computed(() =>
  isMatchAtRaceTarget(p1Score.value, p2Score.value, currentMatch.value.raceTo)
)

function adjustScore(player: 1 | 2, delta: 1 | -1) {
  hapticKeyTap()
  const max = currentMatch.value.raceTo
  if (player === 1) {
    p1Score.value = Math.max(0, Math.min(max, p1Score.value + delta))
  } else {
    p2Score.value = Math.max(0, Math.min(max, p2Score.value + delta))
  }
}

function finalizeAndDispatchNext() {
  hapticConfirm()
  const nextIdx = getNextQueueIndex(queueIndex.value)
  queueIndex.value = nextIdx
  const nextMatch = PLAYGROUND_MATCH_QUEUE[nextIdx]!
  p1Score.value = nextMatch.p1InitialScore
  p2Score.value = nextMatch.p2InitialScore
}

// ── MODE 2: PURSE & CHOP CALCULATOR STATE ────────────────────────────────────
const PLAYER_COUNT_OPTIONS = [8, 16, 32, 64] as const
const ENTRY_FEE_OPTIONS = [20, 30, 50, 100] as const

const selectedPlayers = ref<number>(16)
const selectedEntryFee = ref<number>(30)

const payoutSnapshot = computed(() =>
  buildPlaygroundPayoutSnapshot(selectedPlayers.value, selectedEntryFee.value, 100, 5)
)

function selectPlayerCount(count: number) {
  hapticKeyTap()
  selectedPlayers.value = count
}

function selectEntryFee(fee: number) {
  hapticKeyTap()
  selectedEntryFee.value = fee
}

// ── MODE 3: PLAYER HAPTIC PAGER STATE ────────────────────────────────────────
const pagerState = ref<'IDLE' | 'BUZZING' | 'CONFIRMED'>('IDLE')

function triggerSimulatedTableCall() {
  pagerState.value = 'BUZZING'
  startContinuousAlert('Table 4 • Diamond 9ft')
}

function confirmSimulatedTableCall() {
  confirmAlert()
  pagerState.value = 'CONFIRMED'
}

// ── MODE 4: LEAGUE NIGHT MINI-MATRIX STATE ───────────────────────────────────
const leagueGames = ref(createInitialMiniLeagueGames())
const awayCaptainSigned = ref(false)

const leagueSummary = computed(() => computeMiniLeagueStandings(leagueGames.value))

function toggleLeagueGame(idx: number) {
  hapticKeyTap()
  const row = leagueGames.value[idx]
  if (!row) return
  row.outcome = cycleMiniLeagueOutcome(row.outcome)
  awayCaptainSigned.value = false
}

function toggleCaptainSignOff() {
  hapticConfirm()
  awayCaptainSigned.value = !awayCaptainSigned.value
}

function switchMode(mode: PlaygroundModeId) {
  if (activeMode.value === 'pager' && mode !== 'pager') {
    stopContinuousAlert(false)
    if (pagerState.value === 'BUZZING') pagerState.value = 'IDLE'
  }
  activeMode.value = mode
}

onBeforeUnmount(() => {
  stopContinuousAlert(false)
})
</script>

<template>
  <div class="playground-wrapper">
    <div class="playground-glow-backdrop" aria-hidden="true"></div>

    <div class="playground-shell">
      <!-- Sticky Interactive Sandbox Dock (Smoothly transforms into a non-obtrusive pill bar on scroll) -->
      <div
        ref="stickyDockRef"
        class="playground-sticky-dock"
        :class="{ 'is-stuck': isStuck }"
      >
        <div class="playground-dock-surface" :class="`dock-accent-${activeMode}`">
          <div class="playground-prompt-drawer">
            <div class="playground-prompt-strip">
              <span class="playground-prompt-badge">
                <Sparkles :size="12" aria-hidden="true" />
                <span>INTERACTIVE SANDBOX</span>
              </span>
              <span class="playground-prompt-hint">
                Tap any pill below to switch live engines (1–5)
              </span>
            </div>
          </div>

          <!-- Top Mode Switcher Pills -->
          <div class="playground-mode-bar" role="tablist" aria-label="Interactive Widget Modes">
            <button
              v-for="(mode, idx) in PLAYGROUND_MODES"
              :key="mode.id"
              type="button"
              role="tab"
              :aria-selected="activeMode === mode.id"
              class="mode-pill-btn"
              :class="[`mode-${mode.accentColor}`, { active: activeMode === mode.id }]"
              @click="switchMode(mode.id)"
            >
              <span class="mode-step-num" aria-hidden="true">{{ idx + 1 }}</span>
              <component :is="MODE_ICON_MAP[mode.id]" :size="15" class="mode-pill-icon" aria-hidden="true" />
              <span class="mode-label-full">{{ mode.label }}</span>
              <span class="mode-label-short">{{ mode.shortLabel }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 1. LIVE TABLE & AUTO-ASSIGN -->
      <div v-if="activeMode === 'bracket'" class="pg-panel">
        <div class="pg-panel-header">
          <div class="pg-status-badge">
            <span class="pg-pulse-dot"></span>
            <span>{{ currentMatch.stageLabel }}</span>
          </div>
          <span class="pg-meta-pill">
            <Zap :size="12" style="vertical-align: -1px; margin-right: 4px;" aria-hidden="true" />
            {{ currentMatch.tableLabel }} • Race to {{ currentMatch.raceTo }}
          </span>
        </div>

        <div class="pg-scoreboard-grid">
          <div class="pg-player-card" :class="{ 'is-winner': p1Score >= currentMatch.raceTo }">
            <div class="pg-player-meta">
              <span class="pg-player-name">{{ currentMatch.p1Name }}</span>
              <span class="pg-player-sub">{{ currentMatch.p1Sub }}</span>
            </div>
            <div class="pg-stepper-group">
              <button
                type="button"
                class="pg-step-btn"
                aria-label="Decrease Player 1 Score"
                :disabled="p1Score <= 0"
                @click="adjustScore(1, -1)"
              >
                <Minus :size="14" />
              </button>
              <span class="pg-score-num">{{ p1Score }}</span>
              <button
                type="button"
                class="pg-step-btn"
                aria-label="Increase Player 1 Score"
                :disabled="p1Score >= currentMatch.raceTo"
                @click="adjustScore(1, 1)"
              >
                <Plus :size="14" />
              </button>
            </div>
          </div>

          <span class="pg-vs-pill">VS</span>

          <div class="pg-player-card" :class="{ 'is-winner': p2Score >= currentMatch.raceTo }">
            <div class="pg-player-meta">
              <span class="pg-player-name">{{ currentMatch.p2Name }}</span>
              <span class="pg-player-sub">{{ currentMatch.p2Sub }}</span>
            </div>
            <div class="pg-stepper-group">
              <button
                type="button"
                class="pg-step-btn"
                aria-label="Decrease Player 2 Score"
                :disabled="p2Score <= 0"
                @click="adjustScore(2, -1)"
              >
                <Minus :size="14" />
              </button>
              <span class="pg-score-num">{{ p2Score }}</span>
              <button
                type="button"
                class="pg-step-btn"
                aria-label="Increase Player 2 Score"
                :disabled="p2Score >= currentMatch.raceTo"
                @click="adjustScore(2, 1)"
              >
                <Plus :size="14" />
              </button>
            </div>
          </div>
        </div>

        <div class="pg-dispatch-bar">
          <span style="font-size: 12px; color: #cbd5e1;">
            <strong style="color: #38bdf8;">On-Deck Queue:</strong>
            {{ nextQueuedMatch.p1Name }} vs {{ nextQueuedMatch.p2Name }}
          </span>

          <button
            v-if="canFinalizeMatch"
            type="button"
            class="pg-action-btn"
            @click="finalizeAndDispatchNext"
          >
            <Zap :size="14" aria-hidden="true" />
            <span>Finalize &amp; Auto-Assign Next Match</span>
          </button>
          <span v-else style="font-size: 11.5px; color: #94a3b8;">
            <Sparkles :size="12" style="vertical-align: -1px; color: #38bdf8;" aria-hidden="true" />
            Tap <strong>+</strong> to reach Race to {{ currentMatch.raceTo }} and trigger Auto-Assign
          </span>
        </div>
      </div>

      <!-- 2. PURSE & CHOP CALCULATOR -->
      <div v-else-if="activeMode === 'payouts'" class="pg-panel">
        <div class="pg-controls-row">
          <div class="pg-control-cluster">
            <span class="pg-cluster-label">Field:</span>
            <button
              v-for="cnt in PLAYER_COUNT_OPTIONS"
              :key="cnt"
              type="button"
              class="pg-chip-btn"
              :class="{ active: selectedPlayers === cnt }"
              @click="selectPlayerCount(cnt)"
            >
              {{ cnt }}P
            </button>
          </div>

          <div class="pg-control-cluster">
            <span class="pg-cluster-label">Entry:</span>
            <button
              v-for="fee in ENTRY_FEE_OPTIONS"
              :key="fee"
              type="button"
              class="pg-chip-btn"
              :class="{ active: selectedEntryFee === fee }"
              @click="selectEntryFee(fee)"
            >
              ${{ fee }}
            </button>
          </div>
        </div>

        <div class="pg-payout-grid">
          <div class="pg-kpi-box">
            <span class="pg-kpi-label">Net Prize Purse ($5 Rounded)</span>
            <span class="pg-kpi-val" style="color: #34d399;">${{ payoutSnapshot.netPrizePurse }}</span>
            <span class="pg-kpi-sub">+$100 added • -${{ payoutSnapshot.greenFeeTotal }} green fees</span>
          </div>

          <div class="pg-kpi-box">
            <span class="pg-kpi-label">Standard Top Tiers</span>
            <span class="pg-kpi-val">
              1st: ${{ payoutSnapshot.tiers[0]?.payoutPerPlayer ?? 0 }}
            </span>
            <span class="pg-kpi-sub">
              2nd: ${{ payoutSnapshot.tiers[1]?.payoutPerPlayer ?? 0 }}
              <template v-if="payoutSnapshot.tiers[2]">
                • 3rd: ${{ payoutSnapshot.tiers[2].payoutPerPlayer }}
              </template>
            </span>
          </div>

          <div class="pg-kpi-box highlight-amber">
            <span class="pg-kpi-label">Hot-Seat 62/38 Chop (Finals)</span>
            <span class="pg-kpi-val" style="color: #fbbf24;">
              ${{ payoutSnapshot.hotSeatWinnersAmount }} / ${{ payoutSnapshot.hotSeatLosersAmount }}
            </span>
            <span class="pg-kpi-sub">
              vs. Equal 50/50 Chop: ${{ payoutSnapshot.equalChopEach }} each
            </span>
          </div>
        </div>
      </div>

      <!-- 3. PLAYER HAPTIC PAGER -->
      <div v-else-if="activeMode === 'pager'" class="pg-panel">
        <div class="pg-pager-box" :class="{ 'is-buzzing': pagerState === 'BUZZING' }">
          <div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              <BellRing :size="16" :style="{ color: pagerState === 'BUZZING' ? '#fbbf24' : '#38bdf8' }" />
              <strong style="font-size: 14px; color: #f8fafc;">
                <template v-if="pagerState === 'BUZZING'">
                  TABLE CALL ACTIVE: Table 4 • Diamond 9ft (Buzzing every 2.2s...)
                </template>
                <template v-else-if="pagerState === 'CONFIRMED'">
                  CONFIRMED: Director Notified — Player En Route to Table 4
                </template>
                <template v-else>
                  Digital Pager Standby (#player Mobile Portal)
                </template>
              </strong>
            </div>
            <p style="margin: 0; font-size: 12.5px; color: #cbd5e1;">
              In loud pool halls, TableRun vibrates the player's phone every 2.2 seconds until they confirm on screen.
            </p>
          </div>

          <button
            v-if="pagerState !== 'BUZZING'"
            type="button"
            class="pg-action-btn"
            style="border-color: rgba(245, 158, 11, 0.5); background: rgba(245, 158, 11, 0.2); color: #fbbf24;"
            @click="triggerSimulatedTableCall"
          >
            <BellRing :size="15" aria-hidden="true" />
            <span>Simulate Table Call</span>
          </button>

          <button
            v-else
            type="button"
            class="pg-action-btn"
            @click="confirmSimulatedTableCall"
          >
            <CheckCircle2 :size="15" aria-hidden="true" />
            <span>I'M ON MY WAY (CONFIRM)</span>
          </button>
        </div>
      </div>

      <!-- 4. LEAGUE NIGHT MATRIX -->
      <div v-else-if="activeMode === 'league'" class="pg-panel">
        <div class="pg-panel-header">
          <div class="pg-status-badge" style="color: #c084fc;">
            <span>{{ leagueSummary.leadingTeamLabel }}</span>
          </div>
          <span class="pg-meta-pill">
            10-Pt Must: Home {{ leagueSummary.homeTenPointScore }} — Away {{ leagueSummary.awayTenPointScore }}
            (Racks {{ leagueSummary.homeRacks }}–{{ leagueSummary.awayRacks }})
          </span>
        </div>

        <div class="pg-league-list">
          <button
            v-for="(game, idx) in leagueGames"
            :key="game.gameNumber"
            type="button"
            class="pg-league-row-btn"
            @click="toggleLeagueGame(idx)"
          >
            <span>
              <strong>G{{ game.gameNumber }}:</strong>
              {{ game.homePlayer }} (SL{{ game.homeSkill }}) vs {{ game.awayPlayer }} (SL{{ game.awaySkill }})
            </span>
            <span
              class="pg-outcome-pill"
              :class="{
                'outcome-home': game.outcome === 'HOME',
                'outcome-ero': game.outcome === 'HOME_ERO',
                'outcome-away': game.outcome === 'AWAY',
              }"
            >
              {{ game.outcome === 'HOME_ERO' ? 'HOME ★ ERO' : `${game.outcome} WIN` }}
            </span>
          </button>
        </div>

        <div class="pg-dispatch-bar">
          <span style="font-size: 11.5px; color: #94a3b8;">
            Tap any matchup above to cycle rack winner (Home / Away / 8-on-Break ERO)
          </span>
          <button
            type="button"
            class="pg-action-btn"
            @click="toggleCaptainSignOff"
          >
            <CheckCircle2 :size="14" aria-hidden="true" />
            <span>
              {{ awayCaptainSigned ? 'Dual-Captain Attested & Locked ✓' : 'Sign as Away Captain (2/2)' }}
            </span>
          </button>
        </div>
      </div>

      <!-- 5. BAR OWNER TOURNAMENT ROI & DWELL-TIME CALCULATOR -->
      <LandingPlaygroundRoiPanel v-else />
    </div>
  </div>
</template>

<style src="./landingPlayground.css"></style>

