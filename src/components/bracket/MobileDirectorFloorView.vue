<script setup lang="ts">
/**
 * @file MobileDirectorFloorView.vue
 * @description Dedicated Mobile Floor Commander view for Tournament Directors on phones.
 * Transforms the desktop-centric SVG bracket tree into a high-utility room operations console:
 * 1. Live Tables in Play with large 44px tactile rack counters (- / +) and hill-hill alerts
 * 2. 1-Tap Table Dispatch for open tables (eliminating non-working mobile HTML5 drag-and-drop)
 * 3. On-Deck Waiting Queue for upcoming matches
 * 4. 1-Tap Shot Clock triggers and Scorekeeper launch points
 *
 * Implements strict Anti-God Component decomposition (<500 lines) with externalized styles.
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useShotClockStore } from '../../stores/shotClockStore';
import { useDisplayStore } from '../../stores/displayStore';
import type { Match } from '../../types/bracket';
import type { BilliardTable } from '../../db';
import { hapticKeyTap, hapticConfirm } from '../../utils/hapticFeedback';
import {
  Sparkles,
  Zap,
  Timer,
  Trophy,
  XCircle,
  ChevronDown,
  LayoutGrid,
  GitBranch,
  Minus,
  Plus,
} from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';
import './mobileFloorView.css';

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const tableStore = useTableStore();
const shotClockStore = useShotClockStore();
const displayStore = useDisplayStore();

/** ID of open table currently displaying the 1-tap match dispatch picker drawer */
const activeDispatchTableId = ref<string | null>(null);

/** All tables registered in the venue */
const venueTables = computed<BilliardTable[]>(() => tableStore.tables);

/** Tables currently in match */
const activeInMatchTables = computed(() =>
  venueTables.value.filter((t) => t.status === 'IN_MATCH')
);

/** Tables currently open and available for play */
const activeOpenTables = computed(() =>
  venueTables.value.filter((t) => t.status === 'AVAILABLE')
);

/** Matches that are READY to play but not yet assigned to an active table */
const readyQueueMatches = computed<Match[]>(() =>
  bracketStore.matches.filter(
    (m) => m.status === 'READY' && !m.tableId && m.player1.player?.id && m.player2.player?.id
  )
);

/**
 * Returns the match object assigned to a specific table.
 */
function getMatchForTable(currentMatchId: string | null): Match | null {
  if (!currentMatchId) return null;
  return bracketStore.matches.find((m) => m.id === currentMatchId) ?? null;
}

/**
 * Detects if a match has reached "Hill-Hill" (both competitors are 1 rack away from winning).
 */
function isHillHill(match: Match | null): boolean {
  if (!match) return false;
  const race = match.player1.raceTo ?? bracketStore.activeTournament?.defaultRaceTo ?? 3;
  return match.player1.score === race - 1 && match.player2.score === race - 1;
}

/**
 * Increments the rack score live for a competitor with tactile haptic feedback.
 */
async function handleIncrement(match: Match, slot: 1 | 2): Promise<void> {
  hapticKeyTap();
  const s1 = slot === 1 ? match.player1.score + 1 : match.player1.score;
  const s2 = slot === 2 ? match.player2.score + 1 : match.player2.score;
  await bracketStore.updateLiveScore(match.id, s1, s2);
}

/**
 * Decrements the rack score live for a competitor with tactile haptic feedback.
 */
async function handleDecrement(match: Match, slot: 1 | 2): Promise<void> {
  hapticKeyTap();
  const s1 = slot === 1 ? Math.max(0, match.player1.score - 1) : match.player1.score;
  const s2 = slot === 2 ? Math.max(0, match.player2.score - 1) : match.player2.score;
  await bracketStore.updateLiveScore(match.id, s1, s2);
}

/**
 * Opens the master scorekeeper modal to finalize a match or review rack details.
 */
function handleOpenScorekeeper(match: Match): void {
  hapticKeyTap();
  bracketStore.openScoreModal(match);
}

/**
 * Launches the official BCA/WPA 30-second shot clock for the match on this table.
 */
function handleLaunchClock(match: Match, tableName: string): void {
  hapticKeyTap();
  shotClockStore.openClock(match, tableName);
}

/**
 * Releases a table back to AVAILABLE.
 */
async function handleReleaseTable(tableId: string): Promise<void> {
  hapticKeyTap();
  await tableStore.unassignTable(tableId);
}

/**
 * Toggles the 1-tap dispatch picker drawer for an open table.
 */
function toggleDispatchPicker(tableId: string): void {
  hapticKeyTap();
  activeDispatchTableId.value = activeDispatchTableId.value === tableId ? null : tableId;
}

/**
 * Assigns a ready match to an open table with 1 tap (no drag-and-drop required).
 */
async function handleAssignMatch(tableId: string, matchId: string): Promise<void> {
  hapticConfirm();
  await tableStore.assignMatchToTable(tableId, matchId);
  activeDispatchTableId.value = null;
}
</script>

<template>
  <div class="mobile-floor-view">
    <!-- 1. Header Segment: Mode Switcher (Floor vs Bracket Tree) -->
    <div class="floor-header-segment">
      <div class="floor-mode-toggle" role="tablist">
        <button
          type="button"
          class="mode-btn is-active"
          role="tab"
          aria-selected="true"
          :title="t('bracket.floorView.roomFloorTitle')"
        >
          <LayoutGrid :size="15" />
          <span>{{ t('bracket.floorView.roomFloor') }}</span>
        </button>

        <button
          type="button"
          class="mode-btn"
          role="tab"
          aria-selected="false"
          :title="t('bracket.floorView.bracketTreeTitle')"
          @click="displayStore.setMobileDirectorMode('BRACKET')"
        >
          <GitBranch :size="15" />
          <span>{{ t('bracket.floorView.bracketTree') }}</span>
        </button>
      </div>
    </div>

    <!-- 2. Room Metric Summary Bar -->
    <div class="floor-metrics-row">
      <div class="metric-chip in-play">
        <span class="metric-num">{{ activeInMatchTables.length }}</span>
        <span class="metric-lbl">{{ t('bracket.floorView.inMatch') }}</span>
      </div>
      <div class="metric-chip available">
        <span class="metric-num">{{ activeOpenTables.length }}</span>
        <span class="metric-lbl">{{ t('bracket.floorView.openTables') }}</span>
      </div>
      <div class="metric-chip queue">
        <span class="metric-num">{{ readyQueueMatches.length }}</span>
        <span class="metric-lbl">{{ t('bracket.floorView.onDeck') }}</span>
      </div>
    </div>

    <!-- 3. Active Tables Floor Section -->
    <section class="floor-section">
      <div class="section-title-bar">
        <h2 class="section-heading">
          <span>{{ t('bracket.floorView.activeTables') }}</span>
          <span class="section-badge">{{ venueTables.length }}</span>
        </h2>
      </div>

      <div v-for="table in venueTables" :key="table.id">
        <!-- A. In-Match Table Card -->
        <article
          v-if="table.status === 'IN_MATCH' && getMatchForTable(table.currentMatchId)"
          class="table-card in-match"
          :class="{ 'hill-hill': isHillHill(getMatchForTable(table.currentMatchId)) }"
        >
          <div class="table-card-top">
            <div class="table-identity">
              <span class="table-pill">#{{ table.tableNumber }}</span>
              <span class="table-label">{{ table.name || t('bracket.floorView.tableLabel', { number: table.tableNumber, size: table.size }) }}</span>
            </div>

            <div class="match-code-capsule">
              <span class="code-pill">{{ getMatchForTable(table.currentMatchId)?.code }}</span>
              <span class="race-pill">
                {{ t('bracket.floorView.raceTo', { count: getMatchForTable(table.currentMatchId)?.player1.raceTo ?? 3 }) }}
              </span>
            </div>
          </div>

          <!-- Competitors Rows with 44px Tactile Rack Steppers -->
          <div class="competitors-box">
            <!-- Player 1 Row -->
            <div
              class="competitor-row"
              :class="{
                'is-leading':
                  (getMatchForTable(table.currentMatchId)?.player1.score ?? 0) >
                  (getMatchForTable(table.currentMatchId)?.player2.score ?? 0),
              }"
            >
              <div class="competitor-info">
                <div class="player-main-line">
                  <span
                    v-if="getMatchForTable(table.currentMatchId)?.player1.player?.seed"
                    class="player-seed"
                  >
                    #{{ getMatchForTable(table.currentMatchId)?.player1.player?.seed }}
                  </span>
                  <span class="player-name">
                    {{ getMatchForTable(table.currentMatchId)?.player1.player?.name ?? t('bracket.floorView.player1') }}
                  </span>
                </div>
                <div class="player-meta-line">
                  <span
                    v-if="getMatchForTable(table.currentMatchId)?.player1.player?.fargoRate"
                    class="fargo-tag"
                  >
                    FR {{ getMatchForTable(table.currentMatchId)?.player1.player?.fargoRate }}
                  </span>
                </div>
              </div>

              <!-- 44px Rack Stepper -->
              <div class="rack-stepper-dock">
                <button
                  type="button"
                  class="btn-rack-stepper"
                  :disabled="(getMatchForTable(table.currentMatchId)?.player1.score ?? 0) <= 0"
                  :aria-label="t('bracket.floorView.subP1Aria')"
                  @click="handleDecrement(getMatchForTable(table.currentMatchId)!, 1)"
                >
                  <Minus :size="20" />
                </button>
                <span class="rack-score-digit">
                  {{ getMatchForTable(table.currentMatchId)?.player1.score ?? 0 }}
                </span>
                <button
                  type="button"
                  class="btn-rack-stepper"
                  :aria-label="t('bracket.floorView.addP1Aria')"
                  @click="handleIncrement(getMatchForTable(table.currentMatchId)!, 1)"
                >
                  <Plus :size="20" />
                </button>
              </div>
            </div>

            <!-- Player 2 Row -->
            <div
              class="competitor-row"
              :class="{
                'is-leading':
                  (getMatchForTable(table.currentMatchId)?.player2.score ?? 0) >
                  (getMatchForTable(table.currentMatchId)?.player1.score ?? 0),
              }"
            >
              <div class="competitor-info">
                <div class="player-main-line">
                  <span
                    v-if="getMatchForTable(table.currentMatchId)?.player2.player?.seed"
                    class="player-seed"
                  >
                    #{{ getMatchForTable(table.currentMatchId)?.player2.player?.seed }}
                  </span>
                  <span class="player-name">
                    {{ getMatchForTable(table.currentMatchId)?.player2.player?.name ?? t('bracket.floorView.player2') }}
                  </span>
                </div>
                <div class="player-meta-line">
                  <span
                    v-if="getMatchForTable(table.currentMatchId)?.player2.player?.fargoRate"
                    class="fargo-tag"
                  >
                    FR {{ getMatchForTable(table.currentMatchId)?.player2.player?.fargoRate }}
                  </span>
                </div>
              </div>

              <!-- 44px Rack Stepper -->
              <div class="rack-stepper-dock">
                <button
                  type="button"
                  class="btn-rack-stepper"
                  :disabled="(getMatchForTable(table.currentMatchId)?.player2.score ?? 0) <= 0"
                  :aria-label="t('bracket.floorView.subP2Aria')"
                  @click="handleDecrement(getMatchForTable(table.currentMatchId)!, 2)"
                >
                  <Minus :size="20" />
                </button>
                <span class="rack-score-digit">
                  {{ getMatchForTable(table.currentMatchId)?.player2.score ?? 0 }}
                </span>
                <button
                  type="button"
                  class="btn-rack-stepper"
                  :aria-label="t('bracket.floorView.addP2Aria')"
                  @click="handleIncrement(getMatchForTable(table.currentMatchId)!, 2)"
                >
                  <Plus :size="20" />
                </button>
              </div>
            </div>
          </div>

          <!-- Quick Action Buttons -->
          <div class="card-actions-bar">
            <button
              type="button"
              class="btn-card-action clock"
              :title="t('bracket.floorView.clockTitle')"
              @click="handleLaunchClock(getMatchForTable(table.currentMatchId)!, table.name)"
            >
              <Timer :size="15" />
              <span>{{ t('bracket.floorView.clockBtn') }}</span>
            </button>

            <button
              type="button"
              class="btn-card-action scorekeeper"
              :title="t('bracket.floorView.scoreFinalizeTitle')"
              @click="handleOpenScorekeeper(getMatchForTable(table.currentMatchId)!)"
            >
              <Trophy :size="15" />
              <span>{{ t('bracket.floorView.scoreFinalizeBtn') }}</span>
            </button>

            <button
              type="button"
              class="btn-card-action release"
              :title="t('bracket.floorView.releaseTitle')"
              @click="handleReleaseTable(table.id)"
            >
              <XCircle :size="16" />
            </button>
          </div>
        </article>

        <!-- B. Available Open Table Card -->
        <article v-else class="table-card available">
          <div class="table-card-top">
            <div class="table-identity">
              <span class="table-pill">#{{ table.tableNumber }}</span>
              <span class="table-label">{{ table.name || t('bracket.floorView.tableLabel', { number: table.tableNumber, size: table.size }) }}</span>
            </div>
            <div class="open-status-lead">
              <Sparkles :size="14" />
              <span>{{ t('bracket.floorView.available') }}</span>
            </div>
          </div>

          <div class="open-card-body">
            <!-- If matches are waiting in queue, show 1-tap dispatch button -->
            <template v-if="readyQueueMatches.length > 0">
              <button
                type="button"
                class="btn-dispatch-trigger"
                @click="toggleDispatchPicker(table.id)"
              >
                <Zap :size="15" />
                <span>{{ t('bracket.floorView.dispatchMatch', { count: readyQueueMatches.length }) }}</span>
                <ChevronDown :size="16" />
              </button>

              <!-- 1-Tap Ready Match Picker Drawer -->
              <div v-if="activeDispatchTableId === table.id" class="dispatch-picker-drawer">
                <span class="picker-label">{{ t('bracket.floorView.chooseMatch') }}</span>
                <div
                  v-for="qm in readyQueueMatches"
                  :key="qm.id"
                  class="match-option-row"
                  @click="handleAssignMatch(table.id, qm.id)"
                >
                  <span class="code-pill">{{ qm.code }}</span>
                  <span class="option-names">{{ qm.player1.player?.name ?? t('bracket.floorView.player1') }} {{ t('common.vs') }} {{ qm.player2.player?.name ?? t('bracket.floorView.player2') }}</span>
                  <button type="button" class="option-btn">{{ t('bracket.floorView.assign') }}</button>
                </div>
              </div>
            </template>

            <!-- If no matches waiting -->
            <p v-else class="empty-queue-msg">
              {{ t('bracket.floorView.emptyQueue') }}
            </p>
          </div>
        </article>
      </div>
    </section>

    <!-- 4. On Deck / Waiting Queue Section -->
    <section v-if="readyQueueMatches.length > 0" class="floor-section">
      <div class="section-title-bar">
        <h2 class="section-heading">
          <span>{{ t('bracket.floorView.waitingQueue') }}</span>
          <span class="section-badge">{{ readyQueueMatches.length }}</span>
        </h2>
      </div>

      <div v-for="qm in readyQueueMatches" :key="qm.id" class="queue-card">
        <span class="queue-match-code">{{ qm.code }}</span>
        <span class="queue-names">{{ qm.player1.player?.name ?? t('bracket.floorView.player1') }} {{ t('common.vs') }} {{ qm.player2.player?.name ?? t('bracket.floorView.player2') }}</span>
        <span class="queue-status-tag">{{ t('bracket.floorView.waitingForTable') }}</span>
      </div>
    </section>
  </div>
</template>
