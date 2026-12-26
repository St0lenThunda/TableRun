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
import { useAppI18n } from '../../i18n'
import { localizePlaygroundMode, localizePlaygroundMatchup } from './landingI18n'

const { t } = useAppI18n()

/** Active playground tab */
const activeMode = ref<PlaygroundModeId>('bracket')
const stickyDockRef = ref<HTMLElement | null>(null)
const { isStuck } = useStickyStuckObserver(stickyDockRef)

const localizedModes = computed(() =>
  PLAYGROUND_MODES.map((m) => localizePlaygroundMode(m, t))
)

const MODE_ICON_MAP: Record<PlaygroundModeId, any> = {
  bracket: Swords,
  payouts: Calculator,
  pager: Smartphone,
  league: Trophy,
  roi: TrendingUp,
}

// ── MODE 1: LIVE TABLE & AUTO-ASSIGN STATE ───────────────────────────────────
const queueIndex = ref(0)
const currentMatch = computed(() =>
  localizePlaygroundMatchup(PLAYGROUND_MATCH_QUEUE[queueIndex.value]!, t)
)
const nextQueuedMatch = computed(() =>
  localizePlaygroundMatchup(PLAYGROUND_MATCH_QUEUE[getNextQueueIndex(queueIndex.value)]!, t)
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
                <span>{{ t('landing.playground.sandboxBadge') }}</span>
              </span>
              <span class="playground-prompt-hint">
                {{ t('landing.playground.sandboxHint') }}
              </span>
            </div>
          </div>

          <!-- Top Mode Switcher Pills -->
          <div class="playground-mode-bar" role="tablist" :aria-label="t('landing.playground.modesAria')">
            <button
              v-for="(mode, idx) in localizedModes"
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
            {{ currentMatch.tableLabel }} • {{ t('landing.playground.raceTo', { count: currentMatch.raceTo }) }}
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
                :aria-label="t('landing.playground.decP1Aria')"
                :disabled="p1Score <= 0"
                @click="adjustScore(1, -1)"
              >
                <Minus :size="14" />
              </button>
              <span class="pg-score-num">{{ p1Score }}</span>
              <button
                type="button"
                class="pg-step-btn"
                :aria-label="t('landing.playground.incP1Aria')"
                :disabled="p1Score >= currentMatch.raceTo"
                @click="adjustScore(1, 1)"
              >
                <Plus :size="14" />
              </button>
            </div>
          </div>

          <span class="pg-vs-pill">{{ t('landing.playground.vs') }}</span>

          <div class="pg-player-card" :class="{ 'is-winner': p2Score >= currentMatch.raceTo }">
            <div class="pg-player-meta">
              <span class="pg-player-name">{{ currentMatch.p2Name }}</span>
              <span class="pg-player-sub">{{ currentMatch.p2Sub }}</span>
            </div>
            <div class="pg-stepper-group">
              <button
                type="button"
                class="pg-step-btn"
                :aria-label="t('landing.playground.decP2Aria')"
                :disabled="p2Score <= 0"
                @click="adjustScore(2, -1)"
              >
                <Minus :size="14" />
              </button>
              <span class="pg-score-num">{{ p2Score }}</span>
              <button
                type="button"
                class="pg-step-btn"
                :aria-label="t('landing.playground.incP2Aria')"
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
            <strong style="color: #38bdf8;">{{ t('landing.playground.onDeckQueue') }}</strong>
            {{ nextQueuedMatch.p1Name }} {{ t('common.vs').toLowerCase() }} {{ nextQueuedMatch.p2Name }}
          </span>

          <button
            v-if="canFinalizeMatch"
            type="button"
            class="pg-action-btn"
            @click="finalizeAndDispatchNext"
          >
            <Zap :size="14" aria-hidden="true" />
            <span>{{ t('landing.playground.finalizeDispatch') }}</span>
          </button>
          <span v-else style="font-size: 11.5px; color: #94a3b8;">
            <Sparkles :size="12" style="vertical-align: -1px; color: #38bdf8;" aria-hidden="true" />
            {{ t('landing.playground.tapPlusPrefix') }} <strong>+</strong> {{ t('landing.playground.tapPlusSuffix', { count: currentMatch.raceTo }) }}
          </span>
        </div>
      </div>

      <!-- 2. PURSE & CHOP CALCULATOR -->
      <div v-else-if="activeMode === 'payouts'" class="pg-panel">
        <div class="pg-controls-row">
          <div class="pg-control-cluster">
            <span class="pg-cluster-label">{{ t('landing.playground.fieldLabel') }}</span>
            <button
              v-for="cnt in PLAYER_COUNT_OPTIONS"
              :key="cnt"
              type="button"
              class="pg-chip-btn"
              :class="{ active: selectedPlayers === cnt }"
              @click="selectPlayerCount(cnt)"
            >
              {{ t('landing.playground.playersShort', { count: cnt }) }}
            </button>
          </div>

          <div class="pg-control-cluster">
            <span class="pg-cluster-label">{{ t('landing.playground.entryLabel') }}</span>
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
            <span class="pg-kpi-label">{{ t('landing.playground.netPurseLabel') }}</span>
            <span class="pg-kpi-val" style="color: #34d399;">${{ payoutSnapshot.netPrizePurse }}</span>
            <span class="pg-kpi-sub">{{ t('landing.playground.netPurseSub', { fees: payoutSnapshot.greenFeeTotal }) }}</span>
          </div>

          <div class="pg-kpi-box">
            <span class="pg-kpi-label">{{ t('landing.playground.standardTiersLabel') }}</span>
            <span class="pg-kpi-val">
              {{ t('landing.playground.firstPlace', { amount: payoutSnapshot.tiers[0]?.payoutPerPlayer ?? 0 }) }}
            </span>
            <span class="pg-kpi-sub">
              {{ t('landing.playground.secondPlace', { amount: payoutSnapshot.tiers[1]?.payoutPerPlayer ?? 0 }) }}
              <template v-if="payoutSnapshot.tiers[2]">
                • {{ t('landing.playground.thirdPlace', { amount: payoutSnapshot.tiers[2].payoutPerPlayer }) }}
              </template>
            </span>
          </div>

          <div class="pg-kpi-box highlight-amber">
            <span class="pg-kpi-label">{{ t('landing.playground.hotSeatChopLabel') }}</span>
            <span class="pg-kpi-val" style="color: #fbbf24;">
              ${{ payoutSnapshot.hotSeatWinnersAmount }} / ${{ payoutSnapshot.hotSeatLosersAmount }}
            </span>
            <span class="pg-kpi-sub">
              {{ t('landing.playground.equalChopSub', { amount: payoutSnapshot.equalChopEach }) }}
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
                  {{ t('landing.playground.pagerBuzzing') }}
                </template>
                <template v-else-if="pagerState === 'CONFIRMED'">
                  {{ t('landing.playground.pagerConfirmed') }}
                </template>
                <template v-else>
                  {{ t('landing.playground.pagerStandby') }}
                </template>
              </strong>
            </div>
            <p style="margin: 0; font-size: 12.5px; color: #cbd5e1;">
              {{ t('landing.playground.pagerDesc') }}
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
            <span>{{ t('landing.playground.simulateCall') }}</span>
          </button>

          <button
            v-else
            type="button"
            class="pg-action-btn"
            @click="confirmSimulatedTableCall"
          >
            <CheckCircle2 :size="15" aria-hidden="true" />
            <span>{{ t('landing.playground.confirmOnMyWay') }}</span>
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
            {{ t('landing.playground.tenPtMust', { home: leagueSummary.homeTenPointScore, away: leagueSummary.awayTenPointScore, racks: t('glossary.racks'), homeRacks: leagueSummary.homeRacks, awayRacks: leagueSummary.awayRacks }) }}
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
              <strong>{{ t('landing.playground.gameShort', { num: game.gameNumber }) }}</strong>
              {{ game.homePlayer }} ({{ t('landing.playground.skillShort', { sl: game.homeSkill }) }}) {{ t('common.vs').toLowerCase() }} {{ game.awayPlayer }} ({{ t('landing.playground.skillShort', { sl: game.awaySkill }) }})
            </span>
            <span
              class="pg-outcome-pill"
              :class="{
                'outcome-home': game.outcome === 'HOME',
                'outcome-ero': game.outcome === 'HOME_ERO',
                'outcome-away': game.outcome === 'AWAY',
              }"
            >
              {{ game.outcome === 'HOME_ERO' ? t('landing.playground.homeEroBadge') : t('landing.playground.winBadge', { side: game.outcome }) }}
            </span>
          </button>
        </div>

        <div class="pg-dispatch-bar">
          <span style="font-size: 11.5px; color: #94a3b8;">
            {{ t('landing.playground.leagueTapHint', { rack: t('glossary.rack') }) }}
          </span>
          <button
            type="button"
            class="pg-action-btn"
            @click="toggleCaptainSignOff"
          >
            <CheckCircle2 :size="14" aria-hidden="true" />
            <span>
              {{ awayCaptainSigned ? t('landing.playground.dualSigned') : t('landing.playground.signAwayCaptain') }}
            </span>
          </button>
        </div>
      </div>

      <!-- 5. BAR OWNER TOURNAMENT ROI & DWELL-TIME CALCULATOR -->
      <LandingPlaygroundRoiPanel v-else />
    </div>
  </div>
</template>

<style src="./landingPlaygroundWidget.css"></style>

