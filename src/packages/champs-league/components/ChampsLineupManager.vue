<script setup lang="ts">
/**
 * @file ChampsLineupManager.vue
 * @description Drag-and-drop & mobile accessible lineup reordering component for Home and Away teams.
 *
 * Each team fields 3 players (Slots 1, 2, 3). Reordering a team's lineup changes
 * the match rotation schedule across all 4 rounds.
 *
 * Supports:
 * 1. HTML5 drag-and-drop with tactile grab handles.
 * 2. Dedicated Up/Down chevron buttons with >= 44px hit targets for mobile smartphones.
 * 3. Immediate dispatch to store's dual captain approval workflow upon any change.
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { reorderPlayerList } from '../engine/champsLineupEngine';
import type { LeaguePlayer } from '../types';
import ChampsLineupBuilder from './ChampsLineupBuilder.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  Users,
  ShieldAlert,
  Columns,
  Clock,
  UserCheck,
  Sparkles,
} from 'lucide-vue-next';
import './champsLineup.css';

const store = useChampsLeagueStore();
const sheet = computed(() => store.activeSheet);

// View mode in lineup manager: 'chevrons' | 'builder'
const managerMode = ref<'chevrons' | 'builder'>('chevrons');
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);
const activeModalTeam = ref<'home' | 'away'>('home');

function openMidMatchSub(team: 'home' | 'away'): void {
  activeModalTeam.value = team;
  isMidMatchSubOpen.value = true;
}

function openPromoteSub(team: 'home' | 'away'): void {
  activeModalTeam.value = team;
  isPromoteSubOpen.value = true;
}

// Active drag tracking state
const draggedTeam = ref<'home' | 'away' | null>(null);
const draggedIndex = ref<number | null>(null);
const dragOverIndex = ref<{ team: 'home' | 'away'; index: number } | null>(null);

/**
 * Handles HTML5 dragstart event when grabbing a player card.
 *
 * @param team - 'home' or 'away'
 * @param index - Index in the team roster (0..2)
 * @param event - Native drag event
 */
function handleDragStart(team: 'home' | 'away', index: number, event: DragEvent): void {
  draggedTeam.value = team;
  draggedIndex.value = index;

  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', JSON.stringify({ team, index }));
  }
}

/**
 * Handles HTML5 dragover event when hovering over a destination slot.
 */
function handleDragOver(team: 'home' | 'away', index: number): void {
  // Only allow reordering within the same team
  if (draggedTeam.value === team && draggedIndex.value !== null && draggedIndex.value !== index) {
    dragOverIndex.value = { team, index };
  }
}

/**
 * Clears hover state when dragging leaves a target.
 */
function handleDragLeave(team: 'home' | 'away', index: number): void {
  if (dragOverIndex.value?.team === team && dragOverIndex.value?.index === index) {
    dragOverIndex.value = null;
  }
}

/**
 * Handles HTML5 drop event and dispatches the proposed reorder to the store.
 */
function handleDrop(team: 'home' | 'away', targetIndex: number): void {
  if (draggedTeam.value === team && draggedIndex.value !== null && draggedIndex.value !== targetIndex) {
    const currentList = team === 'home' ? sheet.value.homeTeam.players : sheet.value.awayTeam.players;
    const reordered = reorderPlayerList(currentList, draggedIndex.value, targetIndex);

    // Dispatch proposal requiring both captains' approval
    store.proposeLineupReorder(
      team,
      reordered,
      `${team === 'home' ? 'Home' : 'Away'} Captain`,
      `Dragged slot ${draggedIndex.value + 1} to slot ${targetIndex + 1}`,
    );
  }

  handleDragEnd();
}

/**
 * Resets drag tracking state.
 */
function handleDragEnd(): void {
  draggedTeam.value = null;
  draggedIndex.value = null;
  dragOverIndex.value = null;
}

/**
 * Moves a player up one slot (accessible for mobile touch users).
 *
 * @param team - 'home' or 'away'
 * @param index - Current player slot index (1 or 2)
 */
function movePlayerUp(team: 'home' | 'away', index: number): void {
  if (index <= 0) return;
  const currentList = team === 'home' ? sheet.value.homeTeam.players : sheet.value.awayTeam.players;
  const reordered = reorderPlayerList(currentList, index, index - 1);

  store.proposeLineupReorder(
    team,
    reordered,
    `${team === 'home' ? 'Home' : 'Away'} Captain`,
    `Moved slot ${index + 1} up to slot ${index}`,
  );
}

/**
 * Moves a player down one slot (accessible for mobile touch users).
 *
 * @param team - 'home' or 'away'
 * @param index - Current player slot index (0 or 1)
 */
function movePlayerDown(team: 'home' | 'away', index: number): void {
  if (index >= 2) return;
  const currentList = team === 'home' ? sheet.value.homeTeam.players : sheet.value.awayTeam.players;
  const reordered = reorderPlayerList(currentList, index, index + 1);

  store.proposeLineupReorder(
    team,
    reordered,
    `${team === 'home' ? 'Home' : 'Away'} Captain`,
    `Moved slot ${index + 1} down to slot ${index + 2}`,
  );
}

/**
 * Returns player list to display (either pending proposal preview or active sheet).
 */
function getDisplayPlayers(team: 'home' | 'away'): [LeaguePlayer, LeaguePlayer, LeaguePlayer] {
  const proposal = store.pendingLineupProposal;
  if (proposal) {
    if (proposal.targetTeam === team || proposal.targetTeam === 'both') {
      return team === 'home' ? proposal.proposedHomePlayers : proposal.proposedAwayPlayers;
    }
  }
  return team === 'home' ? sheet.value.homeTeam.players : sheet.value.awayTeam.players;
}
</script>

<template>
  <div class="lineup-manager-section">
    <!-- Header with title, view switcher, and rule hint -->
    <div class="lineup-header-bar">
      <div class="lineup-title-wrap">
        <Users class="lineup-title-icon" :size="16" />
        <h3 class="lineup-title">Team Lineups & Rotation Order</h3>
      </div>
      <div class="header-right-tools">
        <!-- View Mode Switcher -->
        <button
          type="button"
          class="mode-switch-btn"
          @click="managerMode = managerMode === 'chevrons' ? 'builder' : 'chevrons'"
        >
          <Columns :size="13" />
          <span>{{ managerMode === 'chevrons' ? 'Side-by-Side Builder' : 'Quick Chevrons' }}</span>
        </button>

        <div class="lineup-rule-badge" title="Lineup changes require sign-off by both captains">
          <ShieldAlert :size="13" />
          <span>Dual Captain Approval</span>
        </div>
      </div>
    </div>

    <!-- SIDE-BY-SIDE LINEUP BUILDER VIEW -->
    <div v-if="managerMode === 'builder'" class="lineup-builder-views-stack">
      <ChampsLineupBuilder
        team-side="home"
        :team-name="sheet.homeTeam.name"
        @open-mid-match-sub="openMidMatchSub('home')"
        @open-promote-sub="openPromoteSub('home')"
      />
      <ChampsLineupBuilder
        team-side="away"
        :team-name="sheet.awayTeam.name"
        @open-mid-match-sub="openMidMatchSub('away')"
        @open-promote-sub="openPromoteSub('away')"
      />
    </div>

    <!-- DUAL TEAM COLUMNS CHEVRON VIEW -->
    <div v-else class="lineup-dual-cols">
      <!-- Home Team Lineup -->
      <div class="team-lineup-col home">
        <div class="col-header">
          <span class="team-badge-tag home">Home: {{ sheet.homeTeam.name }}</span>
          <span class="team-total-hdcp">Total: {{ sheet.homeTotalHandicap }}</span>
        </div>

        <div class="players-dnd-list">
          <div
            v-for="(player, idx) in getDisplayPlayers('home')"
            :key="`home-player-${player.id || idx}`"
            class="player-lineup-card"
            :class="{
              'is-dragging': draggedTeam === 'home' && draggedIndex === idx,
              'is-drag-over': dragOverIndex?.team === 'home' && dragOverIndex?.index === idx,
            }"
            @dragover.prevent="handleDragOver('home', idx)"
            @dragleave="handleDragLeave('home', idx)"
            @drop.prevent="handleDrop('home', idx)"
            @dragend="handleDragEnd"
          >
            <div
              class="drag-handle"
              title="Drag to reorder player"
              draggable="true"
              @dragstart="handleDragStart('home', idx, $event)"
            >
              <GripVertical :size="16" />
            </div>

            <span class="slot-indicator">#{{ idx + 1 }}</span>

            <div class="player-info">
              <span class="player-name-text">{{ player.name }}</span>
              <span class="player-hdcp-chip">Hdcp {{ player.handicap }}</span>
            </div>

            <div class="touch-reorder-actions">
              <button
                type="button"
                class="nudge-btn"
                :disabled="idx === 0"
                title="Move player up"
                aria-label="Move player up"
                @click="movePlayerUp('home', idx)"
              >
                <ChevronUp :size="16" />
              </button>
              <button
                type="button"
                class="nudge-btn"
                :disabled="idx === 2"
                title="Move player down"
                aria-label="Move player down"
                @click="movePlayerDown('home', idx)"
              >
                <ChevronDown :size="16" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Away Team Lineup -->
      <div class="team-lineup-col away">
        <div class="col-header">
          <span class="team-badge-tag away">Away: {{ sheet.awayTeam.name }}</span>
          <span class="team-total-hdcp">Total: {{ sheet.awayTotalHandicap }}</span>
        </div>

        <div class="players-dnd-list">
          <div
            v-for="(player, idx) in getDisplayPlayers('away')"
            :key="`away-player-${player.id || idx}`"
            class="player-lineup-card"
            :class="{
              'is-dragging': draggedTeam === 'away' && draggedIndex === idx,
              'is-drag-over': dragOverIndex?.team === 'away' && dragOverIndex?.index === idx,
            }"
            @dragover.prevent="handleDragOver('away', idx)"
            @dragleave="handleDragLeave('away', idx)"
            @drop.prevent="handleDrop('away', idx)"
            @dragend="handleDragEnd"
          >
            <div
              class="drag-handle"
              title="Drag to reorder player"
              draggable="true"
              @dragstart="handleDragStart('away', idx, $event)"
            >
              <GripVertical :size="16" />
            </div>

            <span class="slot-indicator">#{{ idx + 1 }}</span>

            <div class="player-info">
              <span class="player-name-text">{{ player.name }}</span>
              <span class="player-hdcp-chip">Hdcp {{ player.handicap }}</span>
            </div>

            <div class="touch-reorder-actions">
              <button
                type="button"
                class="nudge-btn"
                :disabled="idx === 0"
                title="Move player up"
                aria-label="Move player up"
                @click="movePlayerUp('away', idx)"
              >
                <ChevronUp :size="16" />
              </button>
              <button
                type="button"
                class="nudge-btn"
                :disabled="idx === 2"
                title="Move player down"
                aria-label="Move player down"
                @click="movePlayerDown('away', idx)"
              >
                <ChevronDown :size="16" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mid-Match Substitution Modal -->
    <ChampsMidMatchSubModal
      :is-open="isMidMatchSubOpen"
      :team-side="activeModalTeam"
      :team-name="activeModalTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name"
      @close="isMidMatchSubOpen = false"
    />

    <!-- Promote Sub to Roster Modal -->
    <ChampsPromoteSubModal
      :is-open="isPromoteSubOpen"
      :team-name="activeModalTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name"
      @close="isPromoteSubOpen = false"
    />
  </div>
</template>
