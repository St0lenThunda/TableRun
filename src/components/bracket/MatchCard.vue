<script setup lang="ts">
/**
 * @file MatchCard.vue
 * @description Zen Streamlined Match Card for tournament brackets.
 * High-legibility broadcast design with color-coded edge status accents,
 * drag-and-drop table allocation capabilities, and ADR-018 Round 1 competitor slot swapping.
 */

import { ref, computed } from 'vue';
import type { Match, Player } from '../../types/bracket';
import { useTableStore } from '../../stores/tableStore';
import { useBracketStore } from '../../stores/bracketStore';
import { Award, Radio, Plus, ArrowUpDown } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const props = defineProps<{
  match: Match;
}>();

const emit = defineEmits<{
  (e: 'select', match: Match): void;
}>();

const { t } = useAppI18n();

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
  // If an in-flight slot swap is active, suppress standard score modal click
  if (bracketStore.pendingSlotSwap) return false;
  return (
    props.match.status === 'PENDING' ||
    props.match.status === 'READY' ||
    props.match.status === 'IN_PROGRESS' ||
    props.match.status === 'ASSIGNED' ||
    props.match.status === 'COMPLETED'
  );
});

/**
 * Checks whether this match is unstarted and eligible for competitor slot swapping.
 * When a swap is already in progress, restricts targets to the same bracket lane & round.
 */
const isRound1Eligible = computed(() => {
  if (
    !bracketStore.canEditMatches ||
    props.match.status === 'IN_PROGRESS' ||
    props.match.status === 'COMPLETED' ||
    props.match.player1.score !== 0 ||
    props.match.player2.score !== 0
  ) {
    return false;
  }
  const pending = bracketStore.pendingSlotSwap;
  if (pending) {
    const sourceMatch = bracketStore.matches.find((m) => m.id === pending.matchId);
    if (sourceMatch) {
      return (
        sourceMatch.bracketType === props.match.bracketType &&
        sourceMatch.round === props.match.round
      );
    }
  }
  return true;
});

/** Whether any slot swap is currently pending in the tournament */
const isSwapActive = computed(() => !!bracketStore.pendingSlotSwap);

/** Determines if a specific participant slot is the active swap origin */
function isSlotSource(slot: 1 | 2): boolean {
  return (
    bracketStore.pendingSlotSwap?.matchId === props.match.id &&
    bracketStore.pendingSlotSwap?.slot === slot
  );
}

/** Handles clicking a slot's swap button or row during a swap workflow */
function handleSlotSwapClick(slot: 1 | 2, event: MouseEvent): void {
  event.stopPropagation();
  if (!isRound1Eligible.value) return;

  if (!bracketStore.pendingSlotSwap) {
    const player = slot === 1 ? props.match.player1.player : props.match.player2.player;
    const isBye = slot === 1 ? props.match.player1.isBye : props.match.player2.isBye;
    const name = player?.name || (isBye ? t('common.bye') : t('bracket.slot'));
    bracketStore.initiateSlotSwap(props.match.id, slot, name);
  } else if (isSlotSource(slot)) {
    bracketStore.cancelSlotSwap();
  } else {
    bracketStore.executeSlotSwap(props.match.id, slot);
  }
}

/**
 * Enables HTML5 drag-and-drop only on desktop mouse devices.
 * On mobile touch screens, HTML5 draggable blocks natural touch scrolling.
 */
const isDraggableOnDevice = computed(() => {
  if (!bracketStore.canEditMatches) return false;
  if (isSwapActive.value) return false;
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: fine)').matches;
});

function handleClick() {
  if (isDraggingMatch.value || !bracketStore.canEditMatches) return;
  if (isClickable.value) {
    emit('select', props.match);
  }
}

/** Opens Table Quick View in the allocator shelf for an assigned table */
function handleTableIndicatorClick(tableId: string | null) {
  if (!tableId) return;
  tableStore.openTableQuickView(tableId);
}

/** Opens the Table Allocator shelf when an unassigned ready match indicator is clicked */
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

  let tableId: string | null = null;
  if (tableStore.dragActivePayload?.type === 'TABLE') {
    tableId = tableStore.dragActivePayload.id;
  }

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
        'is-swap-active': isSwapActive && isRound1Eligible,
        'is-draggable': isDraggableOnDevice && (match.status === 'READY' || match.status === 'ASSIGNED'),
      }
    ]"
    :draggable="isDraggableOnDevice && (match.status === 'READY' || match.status === 'ASSIGNED')"
    :title="isClickable ? (match.status === 'COMPLETED' ? t('bracket.matchCard.clickEdit') : t('bracket.matchCard.clickRecord')) : undefined"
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
        :title="t('bracket.matchCard.tableTooltip', { table: match.tableName })"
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
        :title="t('bracket.matchCard.tableUnassignedTooltip')"
        @click.stop="handleUnassignedTableClick"
      >
        <Plus :size="9" class="plus-icon" />
        <span>{{ t('bracket.matchCard.tableQuestion') }}</span>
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
          empty: !match.player1.player && !match.player1.isBye,
          'is-swap-source': isSlotSource(1),
          'is-swap-target': isSwapActive && isRound1Eligible && !isSlotSource(1),
        }"
        @click="isSwapActive && isRound1Eligible && !isSlotSource(1) ? handleSlotSwapClick(1, $event) : undefined"
      >
        <!-- Slot Swap Button (Round 1 only) -->
        <button
          v-if="isRound1Eligible"
          type="button"
          class="btn-slot-swap"
          :class="{ 'is-active-swap': isSlotSource(1) }"
          :title="isSlotSource(1) ? t('bracket.matchCard.cancelSwap') : (isSwapActive ? t('bracket.matchCard.placeHere') : t('bracket.matchCard.swapSlot'))"
          @click="handleSlotSwapClick(1, $event)"
        >
          <ArrowUpDown :size="12" />
        </button>

        <div class="participant-info">
          <span v-if="match.player1.player?.seed" class="seed-badge">
            #{{ match.player1.player.seed }}
          </span>

          <span class="player-name">
            {{ match.player1.player?.name ?? (match.player1.isBye ? t('common.bye') : t('common.waiting')) }}
          </span>

          <span
            v-if="shouldShowRating(match.player1.player)"
            class="fargo-badge"
            :title="bracketStore.activeTournament?.handicapType === 'APA' ? t('bracket.matchCard.apaSkillTitle') : t('bracket.matchCard.fargoRateTitle')"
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
          empty: !match.player2.player && !match.player2.isBye,
          'is-swap-source': isSlotSource(2),
          'is-swap-target': isSwapActive && isRound1Eligible && !isSlotSource(2),
        }"
        @click="isSwapActive && isRound1Eligible && !isSlotSource(2) ? handleSlotSwapClick(2, $event) : undefined"
      >
        <!-- Slot Swap Button (Round 1 only) -->
        <button
          v-if="isRound1Eligible"
          type="button"
          class="btn-slot-swap"
          :class="{ 'is-active-swap': isSlotSource(2) }"
          :title="isSlotSource(2) ? t('bracket.matchCard.cancelSwap') : (isSwapActive ? t('bracket.matchCard.placeHere') : t('bracket.matchCard.swapSlot'))"
          @click="handleSlotSwapClick(2, $event)"
        >
          <ArrowUpDown :size="12" />
        </button>

        <div class="participant-info">
          <span v-if="match.player2.player?.seed" class="seed-badge">
            #{{ match.player2.player.seed }}
          </span>

          <span class="player-name">
            {{ match.player2.player?.name ?? (match.player2.isBye ? t('common.bye') : t('common.waiting')) }}
          </span>

          <span
            v-if="shouldShowRating(match.player2.player)"
            class="fargo-badge"
            :title="bracketStore.activeTournament?.handicapType === 'APA' ? t('bracket.matchCard.apaSkillTitle') : t('bracket.matchCard.fargoRateTitle')"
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
      <span>{{ t('bracket.matchCard.dropTableAssign') }}</span>
    </div>
  </div>
</template>

<style scoped src="./matchCard.css"></style>
