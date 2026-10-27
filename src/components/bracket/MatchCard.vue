<script setup lang="ts">
/**
 * @file MatchCard.vue
 * @description Zen Streamlined Match Card for tournament brackets.
 * High-legibility broadcast design with color-coded edge status accents,
 * zero visual clutter, and full drag-and-drop table allocation capabilities.
 */

import { ref, computed } from 'vue';
import type { Match, Player } from '../../types/bracket';
import { useTableStore } from '../../stores/tableStore';
import { useBracketStore } from '../../stores/bracketStore';
import { Award, Radio, Plus } from 'lucide-vue-next';

const props = defineProps<{
  match: Match;
}>();

const emit = defineEmits<{
  (e: 'select', match: Match): void;
}>();

const tableStore = useTableStore();
const bracketStore = useBracketStore();
const isDragOver = ref(false);
const isDraggingMatch = ref(false);
let dragEnterCounter = 0;

/**
 * Checks whether ratings should be rendered.
 * In Flat Race mode (unrated bar tournament), returns false so cards stay uncluttered.
 */
function shouldShowRating(player: Player | null): boolean {
  if (!player) return false;
  const tourney = bracketStore.activeTournament;
  if (!tourney || tourney.handicapType === 'NONE') return false;
  if (tourney.handicapType === 'FARGO') return typeof player.fargoRate === 'number';
  if (tourney.handicapType === 'APA') return typeof player.skillLevel === 'number';
  return false;
}

/** Formats rating label (FR 750 or SL 6) */
function formatRating(player: Player | null): string {
  if (!player) return '';
  const tourney = bracketStore.activeTournament;
  if (tourney?.handicapType === 'FARGO' && player.fargoRate) return `${player.fargoRate}`;
  if (tourney?.handicapType === 'APA' && player.skillLevel) return `SL ${player.skillLevel}`;
  return '';
}

/** Whether the match can currently be clicked to log scores */
const isClickable = computed(() => {
  if (!bracketStore.canEditMatches) return false;
  return (
    props.match.status === 'READY' ||
    props.match.status === 'IN_PROGRESS' ||
    props.match.status === 'ASSIGNED' ||
    props.match.status === 'COMPLETED'
  );
});

/**
 * Enables HTML5 drag-and-drop only on desktop mouse devices.
 * On mobile touch screens, HTML5 draggable blocks natural touch scrolling.
 */
const isDraggableOnDevice = computed(() => {
  if (!bracketStore.canEditMatches) return false;
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: fine)').matches;
});

function handleClick() {
  if (isDraggingMatch.value || !bracketStore.canEditMatches) return;
  if (isClickable.value) {
    emit('select', props.match);
  }
}

/**
 * Opens Table Quick View in the allocator shelf for an assigned table.
 */
function handleTableIndicatorClick(tableId: string | null) {
  if (!tableId) return;
  tableStore.openTableQuickView(tableId);
}

/**
 * Opens the Table Allocator shelf when an unassigned ready match indicator is clicked.
 */
function handleUnassignedTableClick() {
  tableStore.isDockExpanded = true;
  if (tableStore.availableTables.length > 0) {
    tableStore.openTableQuickView(tableStore.availableTables[0].id);
  }
}

// ==========================================
// DRAG & DROP HANDLERS
// ==========================================

function handleDragStart(event: DragEvent) {
  if (!bracketStore.canEditMatches) return;
  if (props.match.status !== 'READY' && props.match.status !== 'ASSIGNED') return;
  isDraggingMatch.value = true;

  // Auto-expand table shelf so the director has visible drop targets!
  tableStore.isDockExpanded = true;
  tableStore.dragActivePayload = { type: 'MATCH', id: props.match.id };

  if (event.dataTransfer) {
    const payload = {
      type: 'MATCH',
      matchId: props.match.id,
      code: props.match.code,
    };
    const jsonStr = JSON.stringify(payload);
    event.dataTransfer.setData('text/plain', jsonStr);
    event.dataTransfer.setData('application/json', jsonStr);
    event.dataTransfer.effectAllowed = 'copyMove';
  }
}

function handleDragEnd() {
  tableStore.dragActivePayload = null;
  // Delay clearing drag state so mouseup click doesn't trigger openScoreModal
  setTimeout(() => {
    isDraggingMatch.value = false;
  }, 120);
}

function handleDragEnter(_event: DragEvent) {
  if (props.match.status === 'READY' || props.match.status === 'ASSIGNED') {
    dragEnterCounter++;
    isDragOver.value = true;
  }
}

function handleDragOver(event: DragEvent) {
  if (props.match.status === 'READY' || props.match.status === 'ASSIGNED') {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    isDragOver.value = true;
  }
}

function handleDragLeave() {
  dragEnterCounter--;
  if (dragEnterCounter <= 0) {
    dragEnterCounter = 0;
    isDragOver.value = false;
  }
}

async function handleDrop(event: DragEvent) {
  event.preventDefault();
  dragEnterCounter = 0;
  isDragOver.value = false;

  if (props.match.status !== 'READY' && props.match.status !== 'ASSIGNED') return;

  // Primary source of truth: tableStore.dragActivePayload
  let tableId: string | null = null;
  if (tableStore.dragActivePayload?.type === 'TABLE') {
    tableId = tableStore.dragActivePayload.id;
  }

  // Fallback to dataTransfer if available
  if (!tableId && event.dataTransfer) {
    try {
      const rawData =
        event.dataTransfer.getData('application/json') ||
        event.dataTransfer.getData('text/plain');
      if (rawData) {
        const data = JSON.parse(rawData);
        if (data.type === 'TABLE' && data.tableId) {
          tableId = data.tableId;
        }
      }
    } catch {
      // Ignore invalid drop payloads
    }
  }

  if (tableId) {
    await tableStore.assignMatchToTable(tableId, props.match.id);
  }
}
</script>

<template>
  <div
    class="match-card zen-card"
    :data-match-id="match.id"
    :class="[
      `status-${match.status.toLowerCase()}`,
      {
        clickable: isClickable,
        'drag-over': isDragOver,
        'is-draggable': isDraggableOnDevice && (match.status === 'READY' || match.status === 'ASSIGNED'),
      }
    ]"
    :draggable="isDraggableOnDevice && (match.status === 'READY' || match.status === 'ASSIGNED')"
    :title="isClickable ? (match.status === 'COMPLETED' ? 'Click to edit score' : 'Click to record score') : undefined"
    @click="handleClick"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <!-- Card Micro Header: Match Code + Interactive Table Indicator -->
    <div class="card-micro-header">
      <span class="match-code">{{ match.code }}</span>

      <!-- Table Indicator: Assigned State (Cyan pill with radio pulse) -->
      <button
        v-if="match.tableName"
        type="button"
        class="table-indicator is-assigned"
        :title="`Table: ${match.tableName}. Click for Table Quick View.`"
        @click.stop="handleTableIndicatorClick(match.tableId)"
      >
        <Radio :size="10" class="pulse-icon" />
        <span class="indicator-text">{{ match.tableName }}</span>
      </button>

      <!-- Table Indicator: Ready & Unassigned State (Emerald pill with plus) -->
      <button
        v-else-if="match.status === 'READY'"
        type="button"
        class="table-indicator is-unassigned"
        title="Ready for play. Click to allocate table or drag card."
        @click.stop="handleUnassignedTableClick"
      >
        <Plus :size="9" class="plus-icon" />
        <span>Table ?</span>
      </button>
    </div>

    <!-- Competitors List -->
    <div class="card-body">
      <!-- Player 1 -->
      <div
        class="participant-row"
        :class="{
          winner: match.player1.isWinner,
          eliminated: match.status === 'COMPLETED' && !match.player1.isWinner,
          empty: !match.player1.player
        }"
      >
        <div class="participant-info">
          <span v-if="match.player1.player?.seed" class="seed-badge">
            #{{ match.player1.player.seed }}
          </span>

          <span class="player-name">
            {{ match.player1.player?.name ?? (match.player1.isBye ? 'BYE' : 'Waiting...') }}
          </span>

          <span
            v-if="shouldShowRating(match.player1.player)"
            class="fargo-badge"
            :title="bracketStore.activeTournament?.handicapType === 'APA' ? 'APA Skill Level' : 'FargoRate'"
          >
            {{ formatRating(match.player1.player) }}
          </span>
        </div>

        <div class="score-box" :class="{ 'score-winner': match.player1.isWinner }">
          <Award v-if="match.player1.isWinner" :size="12" class="trophy-icon" />
          <span class="score-number">{{ match.player1.score }}</span>
        </div>
      </div>

      <!-- Divider -->
      <div class="competitor-divider"></div>

      <!-- Player 2 -->
      <div
        class="participant-row"
        :class="{
          winner: match.player2.isWinner,
          eliminated: match.status === 'COMPLETED' && !match.player2.isWinner,
          empty: !match.player2.player
        }"
      >
        <div class="participant-info">
          <span v-if="match.player2.player?.seed" class="seed-badge">
            #{{ match.player2.player.seed }}
          </span>

          <span class="player-name">
            {{ match.player2.player?.name ?? (match.player2.isBye ? 'BYE' : 'Waiting...') }}
          </span>

          <span
            v-if="shouldShowRating(match.player2.player)"
            class="fargo-badge"
            :title="bracketStore.activeTournament?.handicapType === 'APA' ? 'APA Skill Level' : 'FargoRate'"
          >
            {{ formatRating(match.player2.player) }}
          </span>
        </div>

        <div class="score-box" :class="{ 'score-winner': match.player2.isWinner }">
          <Award v-if="match.player2.isWinner" :size="12" class="trophy-icon" />
          <span class="score-number">{{ match.player2.score }}</span>
        </div>
      </div>
    </div>

    <!-- Drop overlay hint when dragging a table over -->
    <div v-if="isDragOver" class="drop-table-overlay">
      <span>Drop Table to Assign</span>
    </div>
  </div>
</template>

<style scoped>
.match-card {
  width: 240px;
  background: rgba(18, 24, 40, 0.96);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-left: 3px solid rgba(255, 255, 255, 0.22);
  border-radius: 9px;
  padding: 6px 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
  transition: all 0.18s ease;
  user-select: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: relative;
  z-index: 2;
}

.match-card.clickable { cursor: pointer; }
.match-card.is-draggable { cursor: grab; }

.match-card.clickable:hover {
  transform: translateY(-2px);
  border-color: rgba(6, 182, 212, 0.4);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5), 0 0 12px rgba(6, 182, 212, 0.15);
}

/* Edge Status Accents (Zen Minimalist) */
.match-card.status-ready {
  border-left-color: #10b981;
}
.match-card.status-live,
.match-card.status-assigned {
  border-left-color: #06b6d4;
  box-shadow: 0 0 14px rgba(6, 182, 212, 0.2);
}
.match-card.status-completed {
  border-left-color: #475569;
}
.match-card.status-bye {
  opacity: 0.5;
  border-left-color: rgba(255, 255, 255, 0.05);
}

.match-card.drag-over {
  border-color: #10b981 !important;
  background: rgba(16, 185, 129, 0.15) !important;
  box-shadow: 0 0 20px rgba(16, 185, 129, 0.4) !important;
  transform: scale(1.02);
}

.drop-table-overlay {
  position: absolute;
  inset: 0;
  background: rgba(16, 185, 129, 0.88);
  backdrop-filter: blur(4px);
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-weight: 700;
  font-size: 12px;
  letter-spacing: 0.5px;
  pointer-events: none;
  z-index: 10;
}

.card-micro-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  line-height: 1;
}

.match-code {
  font-family: var(--mono);
  font-size: 10px;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.4px;
}

.table-indicator {
  font-size: 9.5px;
  padding: 1px 6px;
  border-radius: 4px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
  line-height: 1.2;
}

.table-indicator.is-assigned {
  background: rgba(6, 182, 212, 0.2);
  color: #38bdf8;
  border-color: rgba(6, 182, 212, 0.35);
}

.table-indicator.is-assigned:hover {
  background: rgba(6, 182, 212, 0.35);
  box-shadow: 0 0 8px rgba(6, 182, 212, 0.4);
}

.table-indicator.is-unassigned {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.3);
}

.table-indicator.is-unassigned:hover {
  background: rgba(16, 185, 129, 0.28);
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.4);
}

.pulse-icon { color: #38bdf8; }
.plus-icon { color: #34d399; }

.card-body { display: flex; flex-direction: column; gap: 2px; }
.competitor-divider { height: 1px; background: rgba(255, 255, 255, 0.05); margin: 1px 0; }
.participant-row { display: flex; align-items: center; justify-content: space-between; padding: 2px 0; border-radius: 4px; transition: all 0.15s; }
.participant-row.winner { color: #f8fafc; font-weight: 700; }
.participant-row.winner .player-name { color: #38bdf8; }
.participant-row.eliminated { opacity: 0.6; }
.participant-row.empty { opacity: 0.75; font-style: italic; color: #94a3b8; }
.participant-info { display: flex; align-items: center; gap: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
.seed-badge { font-size: 9.5px; font-weight: 700; color: #94a3b8; min-width: 16px; }
.player-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #f8fafc; }
.fargo-badge { font-size: 9.5px; background: rgba(245, 158, 11, 0.18); color: #fbbf24; padding: 1px 4px; border-radius: 4px; font-weight: 700; }
.score-box { min-width: 22px; height: 18px; padding: 0 4px; background: rgba(255, 255, 255, 0.08); border-radius: 4px; display: flex; align-items: center; justify-content: center; gap: 2px; font-family: var(--mono); font-size: 12px; font-weight: 700; color: #cbd5e1; }
.score-winner { background: rgba(6, 182, 212, 0.25); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.5); }
.trophy-icon { color: #f59e0b; }

@media (max-width: 768px), (max-height: 500px) {
  .match-card { width: 195px; padding: 4px 7px; gap: 3px; }
  .player-name { font-size: 11.5px; }
  .match-code { font-size: 9px; }
  .table-indicator { font-size: 8.5px; padding: 1px 4px; }
  .score-box { min-width: 18px; height: 16px; font-size: 11px; }
}
</style>
