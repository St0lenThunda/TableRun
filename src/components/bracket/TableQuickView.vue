<script setup lang="ts">
/**
 * @file TableQuickView.vue
 * @description Quick View modal drawer for billiard tables in the Table Allocation Scheduler.
 * Provides instant table diagnostics, match progression status, 1-click table reassignments,
 * direct scorekeeper triggers, and queue assignment for open tables.
 */

import { ref, computed } from 'vue';
import { useTableStore } from '../../stores/tableStore';
import { useBracketStore } from '../../stores/bracketStore';
import { useShotClockStore } from '../../stores/shotClockStore';
import type { BilliardTable } from '../../db';
import type { Match } from '../../types/bracket';
import { X, Target, ArrowRightLeft, XCircle, Radio, Sparkles, Zap, Timer, Minus, Plus } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const tableStore = useTableStore();
const bracketStore = useBracketStore();
const shotClockStore = useShotClockStore();
const isMoveSelectOpen = ref(false);

const activeTable = computed<BilliardTable | null>(() => tableStore.selectedTable);
const activeMatch = computed<Match | null>(() => tableStore.selectedTableMatch);

/** Available destination tables when moving a match */
const alternateOpenTables = computed(() => {
  if (!activeTable.value) return [];
  return tableStore.availableTables.filter((t) => t.id !== activeTable.value?.id);
});

/** 1-click live increment rack score for Player 1 or 2 */
async function handleQuickIncrement(slot: 1 | 2): Promise<void> {
  if (!activeMatch.value) return;
  const s1 = slot === 1 ? activeMatch.value.player1.score + 1 : activeMatch.value.player1.score;
  const s2 = slot === 2 ? activeMatch.value.player2.score + 1 : activeMatch.value.player2.score;
  await bracketStore.updateLiveScore(activeMatch.value.id, s1, s2);
}

/** 1-click live decrement rack score for Player 1 or 2 */
async function handleQuickDecrement(slot: 1 | 2): Promise<void> {
  if (!activeMatch.value) return;
  const s1 = slot === 1 ? Math.max(0, activeMatch.value.player1.score - 1) : activeMatch.value.player1.score;
  const s2 = slot === 2 ? Math.max(0, activeMatch.value.player2.score - 1) : activeMatch.value.player2.score;
  await bracketStore.updateLiveScore(activeMatch.value.id, s1, s2);
}

/** Opens score modal for this table's active match and collapses the table dock */
function handleOpenScorekeeper(): void {
  if (!activeMatch.value) return;
  bracketStore.selectedMatch = activeMatch.value;
  bracketStore.isScoreModalOpen = true;
  tableStore.closeTableQuickView();
  tableStore.isDockExpanded = false;
}

/** Transfers the match from the current table to a chosen target table */
async function handleMoveToTable(targetTableId: string): Promise<void> {
  if (!activeTable.value) return;
  await tableStore.moveMatchToTable(activeTable.value.id, targetTableId);
  isMoveSelectOpen.value = false;
}

/** Releases the active match and marks the table AVAILABLE */
async function handleReleaseTable(): Promise<void> {
  if (!activeTable.value) return;
  await tableStore.unassignTable(activeTable.value.id);
}

/** 1-click assigns a queued match to this open table */
async function handleAssignQueuedMatch(matchId: string): Promise<void> {
  if (!activeTable.value) return;
  await tableStore.assignMatchToTable(activeTable.value.id, matchId);
}

/** Opens 30s/60s shot clock for this table's match */
function handleOpenShotClock(): void {
  if (!activeTable.value) return;
  shotClockStore.openClock(activeMatch.value, activeTable.value.name);
}
</script>

<template>
  <div v-if="activeTable" class="quick-view-overlay" @click.self="tableStore.closeTableQuickView()">
    <div class="quick-view-card">
      <!-- Quick View Header -->
      <div class="qv-header">
        <div class="qv-title-row">
          <div class="qv-badge-group">
            <span class="qv-table-num">#{{ activeTable.tableNumber }}</span>
            <span class="qv-table-size">{{ activeTable.size }}</span>
          </div>
          <h4 class="qv-table-name">{{ activeTable.name }}</h4>
        </div>

        <div class="qv-header-actions">
          <span
            class="qv-status-tag"
            :class="activeTable.status === 'IN_MATCH' ? 'status-live' : 'status-open'"
          >
            <Radio v-if="activeTable.status === 'IN_MATCH'" :size="10" class="pulse-icon" />
            {{ activeTable.status === 'IN_MATCH' ? t('bracket.tableQuickView.inMatch') : t('bracket.tableQuickView.available') }}
          </span>

          <button
            type="button"
            class="btn-close-qv"
            :title="t('bracket.tableQuickView.closeTitle')"
            @click="tableStore.closeTableQuickView()"
          >
            <X :size="14" />
          </button>
        </div>
      </div>

      <!-- Quick View Content -->
      <div class="qv-body">
        <!-- SCENARIO A: Table is running a match -->
        <div v-if="activeTable.status === 'IN_MATCH' && activeMatch" class="qv-match-details">
          <div class="match-meta-bar">
            <span class="match-code-badge">{{ activeMatch.code }}</span>
            <span class="bracket-tag">{{ t('bracket.tableQuickView.bracketRound', { bracket: activeMatch.bracketType, round: activeMatch.round }) }}</span>
          </div>

          <!-- Head-to-Head Competitor Matchup -->
          <div class="h2h-container">
            <!-- Player 1 -->
            <div class="h2h-player" :class="{ leading: activeMatch.player1.score > activeMatch.player2.score }">
              <span v-if="activeMatch.player1.player?.seed" class="h2h-seed">
                #{{ activeMatch.player1.player.seed }}
              </span>
              <span class="h2h-name">{{ activeMatch.player1.player?.name ?? t('bracket.floorView.player1') }}</span>
              <div v-if="bracketStore.canEditMatches" class="h2h-rack-stepper">
                <button
                  type="button"
                  class="btn-rack-mini"
                  :disabled="activeMatch.player1.score <= 0"
                  :title="t('bracket.tableQuickView.minusRackTitle')"
                  @click.stop="handleQuickDecrement(1)"
                >
                  <Minus :size="9" />
                </button>
                <span class="h2h-score">{{ activeMatch.player1.score }}</span>
                <button
                  type="button"
                  class="btn-rack-mini"
                  :title="t('bracket.tableQuickView.plusRackTitle')"
                  @click.stop="handleQuickIncrement(1)"
                >
                  <Plus :size="9" />
                </button>
              </div>
              <span v-else class="h2h-score">{{ activeMatch.player1.score }}</span>
            </div>

            <div class="h2h-vs">{{ t('common.vs') }}</div>

            <!-- Player 2 -->
            <div class="h2h-player" :class="{ leading: activeMatch.player2.score > activeMatch.player1.score }">
              <span v-if="activeMatch.player2.player?.seed" class="h2h-seed">
                #{{ activeMatch.player2.player.seed }}
              </span>
              <span class="h2h-name">{{ activeMatch.player2.player?.name ?? t('bracket.floorView.player2') }}</span>
              <div v-if="bracketStore.canEditMatches" class="h2h-rack-stepper">
                <button
                  type="button"
                  class="btn-rack-mini"
                  :disabled="activeMatch.player2.score <= 0"
                  :title="t('bracket.tableQuickView.minusRackTitle')"
                  @click.stop="handleQuickDecrement(2)"
                >
                  <Minus :size="9" />
                </button>
                <span class="h2h-score">{{ activeMatch.player2.score }}</span>
                <button
                  type="button"
                  class="btn-rack-mini"
                  :title="t('bracket.tableQuickView.plusRackTitle')"
                  @click.stop="handleQuickIncrement(2)"
                >
                  <Plus :size="9" />
                </button>
              </div>
              <span v-else class="h2h-score">{{ activeMatch.player2.score }}</span>
            </div>
          </div>

          <!-- Quick Action Buttons -->
          <div class="qv-actions">
            <template v-if="bracketStore.canEditMatches">
              <button type="button" class="qv-btn btn-score" :title="t('bracket.tableQuickView.scoreTitle')" @click="handleOpenScorekeeper">
                <Target :size="13" />
                <span>{{ t('bracket.tableQuickView.scoreBtn') }}</span>
              </button>
              <button
                type="button"
                class="qv-btn btn-clock"
                :title="t('bracket.tableQuickView.clockTitle')"
                @click="handleOpenShotClock"
              >
                <Timer :size="13" />
                <span>{{ t('bracket.tableQuickView.clockBtn') }}</span>
              </button>
              <button
                type="button"
                class="qv-btn btn-move"
                :disabled="alternateOpenTables.length === 0"
                :title="t('bracket.tableQuickView.moveTitle')"
                @click="isMoveSelectOpen = !isMoveSelectOpen"
              >
                <ArrowRightLeft :size="13" />
                <span>{{ t('bracket.tableQuickView.moveBtn') }}</span>
              </button>
              <button type="button" class="qv-btn btn-release" :title="t('bracket.tableQuickView.freeTitle')" @click="handleReleaseTable">
                <XCircle :size="13" />
                <span>{{ t('bracket.tableQuickView.freeBtn') }}</span>
              </button>
            </template>
            <template v-else>
              <button
                type="button"
                class="qv-btn btn-clock"
                :title="t('bracket.tableQuickView.clockTitle')"
                @click="handleOpenShotClock"
              >
                <Timer :size="13" />
                <span>{{ t('bracket.tableQuickView.viewClockBtn') }}</span>
              </button>
            </template>
          </div>

          <!-- Move Table Dropdown Options -->
          <div v-if="isMoveSelectOpen && alternateOpenTables.length > 0" class="move-drawer">
            <span class="move-drawer-label">{{ t('bracket.tableQuickView.transferTo') }}</span>
            <div class="move-options">
              <button
                v-for="alt in alternateOpenTables"
                :key="alt.id"
                type="button"
                class="btn-dest-table"
                @click="handleMoveToTable(alt.id)"
              >
                #{{ alt.tableNumber }} ({{ alt.size }})
              </button>
            </div>
          </div>
        </div>

        <!-- SCENARIO B: Table is open and waiting for match -->
        <div v-else class="qv-open-details">
          <div class="open-status-banner">
            <Sparkles :size="15" class="sparkle-icon" />
            <div>
              <p class="open-lead">{{ t('bracket.tableQuickView.openReadyLead') }}</p>
              <p class="open-sub">{{ t('bracket.tableQuickView.openReadySub') }}</p>
            </div>
          </div>

          <!-- Queued Ready Matches -->
          <div v-if="bracketStore.readyQueue.length > 0" class="ready-queue-list">
            <div v-for="rm in bracketStore.readyQueue" :key="rm.id" class="ready-match-item">
              <div class="rm-info">
                <span class="rm-code">{{ rm.code }}</span>
                <span class="rm-names">{{ rm.player1.player?.name }} {{ t('common.vs') }} {{ rm.player2.player?.name }}</span>
              </div>
              <button
                type="button"
                class="btn-assign-direct"
                :title="t('bracket.tableQuickView.assignTitle')"
                @click="handleAssignQueuedMatch(rm.id)"
              >
                <Zap :size="11" />
                <span>{{ t('bracket.tableQuickView.assign') }}</span>
              </button>
            </div>
          </div>
          <div v-else class="no-queue-msg">
            {{ t('bracket.tableQuickView.noQueue') }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quick-view-overlay {
  position: fixed;
  top: 52px;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(4, 7, 14, 0.7);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 105;
}
.quick-view-card {
  width: 440px;
  max-width: 95vw;
  background: #0f1629;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.8), 0 0 24px rgba(6, 182, 212, 0.15);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.qv-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.03);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.qv-title-row { display: flex; align-items: center; gap: 8px; }
.qv-badge-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: rgba(6, 182, 212, 0.15);
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid rgba(6, 182, 212, 0.3);
}
.qv-table-num { font-family: var(--mono); font-weight: 800; font-size: 13px; color: #38bdf8; }
.qv-table-size { font-size: 10px; color: #94a3b8; font-weight: 600; }
.qv-table-name { margin: 0; font-size: 13px; font-weight: 700; color: #f1f5f9; }
.qv-header-actions { display: flex; align-items: center; gap: 8px; }
.qv-status-tag { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 4px; display: inline-flex; align-items: center; gap: 4px; }
.qv-status-tag.status-live { background: rgba(6, 182, 212, 0.2); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.4); }
.qv-status-tag.status-open { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
.btn-close-qv { background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 4px; border-radius: 4px; display: flex; }
.btn-close-qv:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
.qv-body { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.match-meta-bar { display: flex; align-items: center; gap: 8px; }
.match-code-badge { font-family: var(--mono); font-weight: 800; font-size: 11px; padding: 2px 6px; background: rgba(255, 255, 255, 0.08); border-radius: 4px; color: #e2e8f0; }
.bracket-tag { font-size: 10px; font-weight: 700; color: #64748b; letter-spacing: 0.5px; }
.h2h-container { display: flex; align-items: center; gap: 8px; background: rgba(0, 0, 0, 0.3); padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.06); }
.h2h-player { flex: 1; display: flex; align-items: center; gap: 6px; overflow: hidden; }
.h2h-seed { font-size: 10px; color: #64748b; font-weight: 700; }
.h2h-name { font-size: 12px; font-weight: 600; color: #f1f5f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.h2h-player.leading .h2h-name { color: #38bdf8; }
.h2h-score { font-family: var(--mono); font-size: 13px; font-weight: 800; color: #94a3b8; padding: 1px 5px; background: rgba(255, 255, 255, 0.06); border-radius: 4px; }
.h2h-player.leading .h2h-score { color: #38bdf8; background: rgba(6, 182, 212, 0.2); }
.h2h-rack-stepper { display: inline-flex; align-items: center; gap: 3px; background: rgba(0, 0, 0, 0.35); padding: 1px 4px; border-radius: 5px; border: 1px solid rgba(255, 255, 255, 0.08); }
.btn-rack-mini { background: rgba(255, 255, 255, 0.08); border: none; color: #94a3b8; width: 17px; height: 17px; border-radius: 3px; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; transition: all 0.1s ease; }
.btn-rack-mini:hover:not(:disabled) { background: #0284c7; color: #fff; }
.btn-rack-mini:disabled { opacity: 0.3; cursor: not-allowed; }
.h2h-vs { font-size: 10px; font-weight: 800; color: #475569; padding: 0 4px; }
.qv-actions { display: flex; gap: 8px; }
.qv-btn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-size: 11.5px; font-weight: 600; padding: 7px 8px; border-radius: 6px; border: 1px solid transparent; cursor: pointer; transition: all 0.15s; }
.btn-score { background: #0284c7; color: #fff; border-color: #38bdf8; }
.btn-score:hover { background: #0369a1; }
.btn-clock { background: rgba(6, 182, 212, 0.15); color: #38bdf8; border-color: rgba(6, 182, 212, 0.35); }
.btn-clock:hover { background: rgba(6, 182, 212, 0.25); color: #fff; }
.btn-move { background: rgba(255, 255, 255, 0.06); color: #cbd5e1; border-color: rgba(255, 255, 255, 0.12); }
.btn-move:hover:not(:disabled) { background: rgba(255, 255, 255, 0.12); color: #fff; }
.btn-move:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-release { background: rgba(239, 68, 68, 0.15); color: #f87171; border-color: rgba(239, 68, 68, 0.3); }
.btn-release:hover { background: rgba(239, 68, 68, 0.25); color: #fca5a5; }
.move-drawer { background: rgba(0, 0, 0, 0.35); padding: 8px 10px; border-radius: 6px; display: flex; flex-direction: column; gap: 6px; }
.move-drawer-label { font-size: 11px; color: #94a3b8; font-weight: 600; }
.move-options { display: flex; flex-wrap: wrap; gap: 6px; }
.btn-dest-table { background: rgba(6, 182, 212, 0.2); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.4); font-size: 11px; font-weight: 600; padding: 3px 7px; border-radius: 4px; cursor: pointer; }
.btn-dest-table:hover { background: rgba(6, 182, 212, 0.4); }
.open-status-banner { display: flex; gap: 8px; background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.2); border-radius: 8px; padding: 8px 10px; }
.sparkle-icon { color: #34d399; flex-shrink: 0; margin-top: 2px; }
.open-lead { margin: 0; font-size: 12px; font-weight: 700; color: #34d399; }
.open-sub { margin: 2px 0 0; font-size: 10.5px; color: #94a3b8; }
.ready-queue-list { display: flex; flex-direction: column; gap: 6px; max-height: 160px; overflow-y: auto; }
.ready-match-item { display: flex; align-items: center; justify-content: space-between; background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; padding: 5px 8px; }
.rm-info { display: flex; align-items: center; gap: 8px; overflow: hidden; }
.rm-code { font-family: var(--mono); font-weight: 700; font-size: 11px; color: #38bdf8; }
.rm-names { font-size: 11.5px; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.btn-assign-direct { background: #10b981; color: #064e3b; font-weight: 700; font-size: 11px; border: none; border-radius: 4px; padding: 4px 8px; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
.btn-assign-direct:hover { background: #34d399; }
.no-queue-msg { font-size: 11.5px; color: #64748b; text-align: center; padding: 10px 0; font-style: italic; }
</style>
