<script setup lang="ts">
/**
 * @file ChampsLineupBuilder.vue
 * @description Side-by-Side Lineup Builder for Champ's 8-Ball League.
 *
 * Implements the user requirement:
 * "the lineup should be a drag and drop side by side of team members (roster and subs) -> who's playing tonight."
 *
 * Layout:
 * - Left Pane: Available Shooters (Full Team Roster + Team Subs + Division Sub Pool).
 * - Right Pane: Tonight's 3-Player Lineup (Slots 1, 2, 3) with drop zones, drag handles,
 *   and 1-tap swap buttons.
 * - Poolside Touch Ergonomics: All interactive elements >= 44x44px hit targets.
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  getTeamRosterSelectionPool,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import type { LeaguePlayer } from '../types';
import {
  GripVertical,
  Users,
  Sparkles,
  ArrowRightLeft,
  ArrowRight,
  User,
  Plus,
  Clock,
  UserCheck,
  Check,
} from 'lucide-vue-next';
import './champsLineup.css';
import './champsCaptains.css';

const props = defineProps<{
  teamSide: 'home' | 'away';
  teamName: string;
}>();

const emit = defineEmits<{
  (e: 'open-mid-match-sub'): void;
  (e: 'open-promote-sub'): void;
}>();

const store = useChampsLeagueStore();

// Category filter tabs
type FilterCategory = 'all' | 'members' | 'subs';
const activeFilter = ref<FilterCategory>('all');

// Active 3-player lineup from store
const activeLineup = computed<[LeaguePlayer, LeaguePlayer, LeaguePlayer]>(() => {
  return props.teamSide === 'home'
    ? store.activeSheet.homeTeam.players
    : store.activeSheet.awayTeam.players;
});

// Selection pool of all roster members and subs
const selectionPool = computed(() => getTeamRosterSelectionPool(props.teamName));

// Filtered players
const displayedCandidates = computed<SelectableRosterPlayer[]>(() => {
  if (activeFilter.value === 'members') return selectionPool.value.members;
  if (activeFilter.value === 'subs') return selectionPool.value.subs;
  return selectionPool.value.allSelectable;
});

// Drag and drop state
const draggedPlayer = ref<SelectableRosterPlayer | null>(null);
const dragOverSlot = ref<number | null>(null);

// Currently selected candidate for 1-tap assignment
const selectedCandidate = ref<SelectableRosterPlayer | null>(null);

function isPlayerInLineup(playerName: string): number | null {
  const norm = playerName.toLowerCase().trim();
  const idx = activeLineup.value.findIndex((p) => p.name.toLowerCase().trim() === norm);
  return idx !== -1 ? idx + 1 : null;
}

function handleDragStart(player: SelectableRosterPlayer, event: DragEvent): void {
  draggedPlayer.value = player;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', JSON.stringify(player));
  }
}

function handleDragOver(slotIndex: number): void {
  dragOverSlot.value = slotIndex;
}

function handleDragLeave(): void {
  dragOverSlot.value = null;
}

function handleDrop(slotIndex: number): void {
  if (draggedPlayer.value) {
    assignPlayerToSlot(slotIndex, draggedPlayer.value);
  }
  draggedPlayer.value = null;
  dragOverSlot.value = null;
}

function assignPlayerToSlot(slotIndex: number, player: SelectableRosterPlayer): void {
  store.substitutePlayer(props.teamSide, slotIndex, {
    id: player.id,
    name: player.name,
    handicap: player.handicap,
    isSub: player.isSub,
  });
  selectedCandidate.value = null;
}

function handleSelectCandidate(player: SelectableRosterPlayer): void {
  selectedCandidate.value = player;
}

function handleTapAssignSlot(slotIndex: number): void {
  if (selectedCandidate.value) {
    assignPlayerToSlot(slotIndex, selectedCandidate.value);
  }
}
</script>

<template>
  <div class="champs-side-by-side-builder">
    <!-- Top Action Ribbon -->
    <div class="builder-action-ribbon">
      <div class="ribbon-title-group">
        <h4 class="ribbon-title">Lineup Assembly • {{ teamName }}</h4>
        <span class="ribbon-hint">Drag & drop or tap a player to assign them to tonight's starting slots</span>
      </div>

      <div class="ribbon-actions">
        <!-- Mid-Match Substitution Trigger -->
        <button
          type="button"
          class="ribbon-btn sub-btn"
          title="Mid-match substitution (e.g. late arrival or emergency)"
          @click="emit('open-mid-match-sub')"
        >
          <Clock :size="13" />
          <span>Mid-Match Sub</span>
        </button>

        <!-- Promote Sub Trigger -->
        <button
          type="button"
          class="ribbon-btn promote-btn"
          title="Promote sub to official permanent roster"
          @click="emit('open-promote-sub')"
        >
          <UserCheck :size="13" />
          <span>Promote Sub</span>
        </button>
      </div>
    </div>

    <!-- Side-by-Side Dual Pane Container -->
    <div class="side-by-side-grid">
      <!-- LEFT PANE: Available Shooters Pool -->
      <div class="pane-column pool-column">
        <div class="pane-header">
          <div class="pane-title-row">
            <Users :size="15" class="text-cyan-400" />
            <span class="pane-title">Available Team Pool</span>
          </div>

          <!-- Category Filter Pills -->
          <div class="roster-filter-pills mini">
            <button
              type="button"
              class="roster-filter-pill mini"
              :class="{ active: activeFilter === 'all' }"
              @click="activeFilter = 'all'"
            >
              All ({{ selectionPool.allSelectable.length }})
            </button>
            <button
              type="button"
              class="roster-filter-pill mini"
              :class="{ active: activeFilter === 'members' }"
              @click="activeFilter = 'members'"
            >
              Members ({{ selectionPool.members.length }})
            </button>
            <button
              type="button"
              class="roster-filter-pill mini"
              :class="{ active: activeFilter === 'subs' }"
              @click="activeFilter = 'subs'"
            >
              Subs ({{ selectionPool.subs.length }})
            </button>
          </div>
        </div>

        <!-- Draggable Candidates List -->
        <div class="pool-candidates-list">
          <div
            v-for="cand in displayedCandidates"
            :key="cand.id"
            class="pool-candidate-card"
            :class="{
              selected: selectedCandidate?.name === cand.name,
              'in-lineup': isPlayerInLineup(cand.name) !== null,
              'is-sub': cand.isSub,
            }"
            draggable="true"
            @dragstart="handleDragStart(cand, $event)"
            @click="handleSelectCandidate(cand)"
          >
            <div class="card-drag-handle">
              <GripVertical :size="14" />
            </div>

            <div class="card-info-group">
              <div class="card-name-row">
                <span class="cand-name">{{ cand.name }}</span>
                <span
                  class="roster-role-badge"
                  :class="{
                    starter: cand.roleLabel === 'Starter',
                    reserve: cand.roleLabel === 'Reserve',
                    sub: cand.roleLabel === 'Sub',
                  }"
                >
                  {{ cand.roleLabel === 'Starter' ? 'STARTER' : cand.roleLabel === 'Sub' ? 'SUB' : 'ROSTER' }}
                </span>
              </div>
              <div class="card-stats-row">
                <span class="cand-hdcp">Hdcp {{ cand.handicap }}</span>
                <span v-if="cand.gamesPlayed" class="cand-gp">
                  {{ cand.gamesPlayed }} GP • {{ cand.winPercentage }}%
                </span>
                <span v-if="isPlayerInLineup(cand.name) !== null" class="cand-slot-tag">
                  Slot {{ isPlayerInLineup(cand.name) }}
                </span>
                <span v-else class="cand-bench-tag">Available</span>
              </div>
            </div>

            <button
              v-if="selectedCandidate?.name === cand.name"
              type="button"
              class="btn-quick-assign-hint"
            >
              <span>Tap a slot ➔</span>
            </button>
          </div>
        </div>
      </div>

      <!-- RIGHT PANE: Tonight's 3-Player Lineup Drop Zones -->
      <div class="pane-column lineup-column">
        <div class="pane-header">
          <div class="pane-title-row">
            <Sparkles :size="15" class="text-amber-400" />
            <span class="pane-title">Tonight's 3 Shooters</span>
          </div>
          <span class="lineup-hdcp-total">
            Total: {{ activeLineup.reduce((sum, p) => sum + p.handicap, 0) }}
          </span>
        </div>

        <div class="lineup-drop-zones">
          <div
            v-for="(shooter, sIdx) in activeLineup"
            :key="`lineup-slot-${sIdx}`"
            class="lineup-drop-card"
            :class="{
              'drag-over': dragOverSlot === sIdx,
              'can-assign': selectedCandidate !== null,
            }"
            @dragover.prevent="handleDragOver(sIdx)"
            @dragleave="handleDragLeave"
            @drop="handleDrop(sIdx)"
            @click="handleTapAssignSlot(sIdx)"
          >
            <div class="slot-header-row">
              <span class="slot-number-pill">Slot {{ sIdx + 1 }}</span>
              <span v-if="shooter.isSub" class="sub-indicator-badge">SUB</span>
            </div>

            <div class="slot-shooter-info">
              <User :size="16" class="slot-user-icon" />
              <div class="slot-text-wrap">
                <strong class="slot-shooter-name">{{ shooter.name }}</strong>
                <span class="slot-shooter-hdcp">Handicap {{ shooter.handicap }}</span>
              </div>
            </div>

            <div class="slot-drop-action">
              <ArrowRightLeft :size="12" />
              <span>{{ selectedCandidate ? `Assign ${selectedCandidate.name}` : 'Drop or Tap to Swap' }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

