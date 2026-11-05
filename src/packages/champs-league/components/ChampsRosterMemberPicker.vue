<script setup lang="ts">
/**
 * @file ChampsRosterMemberPicker.vue
 * @description Roster Members and Substitutes Selection Panel for Champ's 8-Ball League.
 *
 * When starting league night and picking a team, guarantees that ALL roster members
 * (starters and reserves) as well as substitutes (team-affiliated, division-wide,
 * and custom guest subs) are readily available for choosing.
 *
 * Poolside Ergonomics:
 * - Minimum 44x44px touch hit targets on all chips and buttons.
 * - High-contrast role badges: STARTER (Cyan), ROSTER (Emerald), SUB (Amber).
 * - Interactive 3-player lineup slot preview (Slots 1, 2, 3) with live handicap totals.
 */

import { ref, computed } from 'vue';
import {
  getTeamRosterSelectionPool,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import type { LeaguePlayer } from '../types';
import {
  User,
  Users,
  ShieldAlert,
  Check,
  Plus,
  ArrowRightLeft,
  Sparkles,
} from 'lucide-vue-next';

const props = defineProps<{
  teamName: string;
  teamSide: 'home' | 'away';
  selectedPlayerName: string;
  selectedPlayerId: string | null;
  activeLineup: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
}>();

const emit = defineEmits<{
  (e: 'select-player', player: SelectableRosterPlayer): void;
  (e: 'assign-slot', slotIndex: number, player: SelectableRosterPlayer): void;
  (e: 'create-guest-sub', name: string, handicap: number): void;
}>();

// Filter categories: default to official team members first
type FilterCategory = 'members' | 'all' | 'subs';
const activeFilter = ref<FilterCategory>('members');

// Guest sub inline form
const isAddingGuestSub = ref<boolean>(false);
const guestSubName = ref<string>('');
const guestSubHandicap = ref<number>(7);

// Roster pool derived from official seasonal database
const rosterPool = computed(() => getTeamRosterSelectionPool(props.teamName));

// Filtered players based on active category
const displayedPlayers = computed<SelectableRosterPlayer[]>(() => {
  if (activeFilter.value === 'members') {
    return rosterPool.value.members;
  }
  if (activeFilter.value === 'subs') {
    return rosterPool.value.subs;
  }
  return rosterPool.value.allSelectable;
});

// Currently selected candidate
const currentSelectedCandidate = computed<SelectableRosterPlayer | null>(() => {
  if (!props.selectedPlayerName) return null;
  return (
    rosterPool.value.allSelectable.find(
      (p) => p.name.toLowerCase() === props.selectedPlayerName.toLowerCase(),
    ) || {
      id: props.selectedPlayerId || `custom-${props.selectedPlayerName.toLowerCase()}`,
      name: props.selectedPlayerName,
      handicap: 7,
      isSub: true,
      roleLabel: 'Guest',
    }
  );
});

// Checks whether a candidate is currently placed in tonight's 3-player lineup
function getPlayerLineupSlot(playerName: string): number | null {
  const norm = playerName.toLowerCase().trim();
  const idx = props.activeLineup.findIndex((p) => p.name.toLowerCase().trim() === norm);
  return idx !== -1 ? idx + 1 : null;
}

function handleSelectPlayer(player: SelectableRosterPlayer): void {
  emit('select-player', player);
}

function handleSlotAssignment(slotIndex: number): void {
  if (!currentSelectedCandidate.value) return;
  emit('assign-slot', slotIndex, currentSelectedCandidate.value);
}

function handleAddGuestSub(): void {
  const name = guestSubName.value.trim();
  if (!name) return;
  emit('create-guest-sub', name, guestSubHandicap.value);
  guestSubName.value = '';
  isAddingGuestSub.value = false;
}
</script>

<template>
  <div class="champs-roster-picker">
    <!-- Header with Filter Pills -->
    <div class="roster-picker-header">
      <div class="picker-label-group">
        <label class="section-label">Who is holding this tablet?</label>
        <span class="section-sub-hint">
          Select your name to claim Captaincy or Player view for {{ teamName }}
        </span>
      </div>

      <!-- Category Filter Tabs: Members first, then All and Subs -->
      <div class="roster-filter-pills" role="tablist">
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'members' }"
          @click="activeFilter = 'members'"
        >
          <Users :size="12" />
          <span>Members ({{ rosterPool.members.length }})</span>
        </button>
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'all' }"
          @click="activeFilter = 'all'"
        >
          <span>All ({{ rosterPool.allSelectable.length }})</span>
        </button>
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'subs' }"
          @click="activeFilter = 'subs'"
        >
          <Sparkles :size="12" class="text-amber-400" />
          <span>Subs ({{ rosterPool.subs.length }})</span>
        </button>
      </div>
    </div>

    <!-- Player Candidates Grid -->
    <div class="player-chips-grid expanded">
      <button
        v-for="p in displayedPlayers"
        :key="`${p.id}-${p.name}`"
        type="button"
        class="player-chip-btn comprehensive"
        :class="{
          selected: selectedPlayerName.toLowerCase() === p.name.toLowerCase(),
          'is-sub': p.isSub,
          'in-lineup': getPlayerLineupSlot(p.name) !== null,
        }"
        @click="handleSelectPlayer(p)"
      >
        <div class="chip-main-row">
          <User :size="15" class="chip-user-icon" />
          <span class="player-chip-name">{{ p.name }}</span>

          <!-- Role Pill -->
          <span
            class="roster-role-badge"
            :class="{
              starter: p.roleLabel === 'Starter',
              reserve: p.roleLabel === 'Reserve',
              sub: p.roleLabel === 'Sub',
            }"
          >
            {{ p.roleLabel === 'Starter' ? 'STARTER' : p.roleLabel === 'Sub' ? 'SUB' : 'ROSTER' }}
          </span>

          <span class="player-chip-hdcp">Hdcp {{ p.handicap }}</span>
          <Check
            v-if="selectedPlayerName.toLowerCase() === p.name.toLowerCase()"
            :size="15"
            class="check-icon"
          />
        </div>

        <div class="chip-sub-row">
          <span v-if="p.gamesPlayed" class="chip-stat-tag">
            {{ p.gamesPlayed }} GP • {{ p.winPercentage }}%
          </span>
          <span v-if="getPlayerLineupSlot(p.name) !== null" class="chip-slot-tag">
            Tonight: Slot {{ getPlayerLineupSlot(p.name) }}
          </span>
          <span v-else class="chip-bench-tag">Bench / Available</span>
        </div>
      </button>
    </div>

    <!-- Custom / Guest Substitute Trigger & Inline Form -->
    <div class="custom-guest-sub-section">
      <button
        v-if="!isAddingGuestSub"
        type="button"
        class="btn-trigger-guest-sub"
        @click="isAddingGuestSub = true"
      >
        <Plus :size="14" />
        <span>+ Add Guest / Unlisted Substitute</span>
      </button>

      <div v-else class="guest-sub-inline-card">
        <div class="guest-card-header">
          <ShieldAlert :size="15" class="text-amber-400" />
          <strong>Add Guest Substitute Shooter</strong>
        </div>
        <div class="guest-inputs-row">
          <input
            v-model="guestSubName"
            type="text"
            class="guest-name-input"
            placeholder="Guest Shooter Name..."
            autofocus
            @keydown.enter.prevent="handleAddGuestSub"
          />
          <div class="guest-hdcp-select-group">
            <label>Hdcp:</label>
            <select v-model.number="guestSubHandicap" class="guest-hdcp-select">
              <option v-for="h in [5, 6, 7, 8, 9, 10]" :key="`guest-hdcp-${h}`" :value="h">
                {{ h }}
              </option>
            </select>
          </div>
          <button
            type="button"
            class="btn-confirm-guest-sub"
            :disabled="!guestSubName.trim()"
            @click="handleAddGuestSub"
          >
            Add Sub
          </button>
          <button
            type="button"
            class="btn-cancel-guest-sub"
            @click="isAddingGuestSub = false"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>

    <!-- Tonight's 3-Player Lineup Tray -->
    <div class="tonight-lineup-tray">
      <div class="lineup-tray-header">
        <div class="tray-title-group">
          <span class="lineup-tray-title">Tonight's 3-Player Starting Lineup</span>
          <span class="lineup-tray-subtitle">
            Tap a slot to assign <strong>{{ selectedPlayerName || 'selected player' }}</strong>
          </span>
        </div>
        <span class="tray-hdcp-badge">
          Total: {{ activeLineup.reduce((sum, p) => sum + p.handicap, 0) }}
        </span>
      </div>

      <div class="lineup-slots-grid">
        <button
          v-for="(slotPlayer, sIdx) in activeLineup"
          :key="`slot-${sIdx}`"
          type="button"
          class="lineup-slot-card"
          :class="{
            'is-selected-shooter':
              selectedPlayerName.toLowerCase() === slotPlayer.name.toLowerCase(),
          }"
          :title="`Assign ${selectedPlayerName || 'player'} into Slot ${sIdx + 1}`"
          @click="handleSlotAssignment(sIdx)"
        >
          <div class="slot-num-badge">Slot {{ sIdx + 1 }}</div>
          <div class="slot-player-name">{{ slotPlayer.name }}</div>
          <div class="slot-player-hdcp">
            <span>Hdcp {{ slotPlayer.handicap }}</span>
            <span v-if="slotPlayer.isSub" class="slot-sub-pill">SUB</span>
          </div>
          <div class="slot-swap-action">
            <ArrowRightLeft :size="12" />
            <span>Swap</span>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

