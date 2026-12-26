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
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import {
  getTeamRosterSelectionPool,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import type { LeaguePlayer } from '../types';
import { User, Users, ShieldAlert, Check, Plus, Sparkles } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  teamName: string;
  teamSide: 'home' | 'away';
  selectedPlayerName: string;
  selectedPlayerId: string | null;
  activeLineup: [LeaguePlayer, LeaguePlayer, LeaguePlayer];
}>();

const emit = defineEmits<{
  (e: 'select-player', player: SelectableRosterPlayer): void;
  (e: 'create-guest-sub', name: string, handicap: number): void;
}>();

// Filter categories: default to core Roster members first
type FilterCategory = 'roster' | 'all' | 'subs';
const activeFilter = ref<FilterCategory>('roster');

// Guest sub inline form
const isAddingGuestSub = ref<boolean>(false);
const guestSubName = ref<string>('');
const guestSubHandicap = ref<number>(7);

// Roster pool derived from official seasonal database
const rosterPool = computed(() => getTeamRosterSelectionPool(props.teamName));

// Filtered players based on active category
const displayedPlayers = computed<SelectableRosterPlayer[]>(() => {
  if (activeFilter.value === 'roster') {
    return rosterPool.value.rosterOnly;
  }
  if (activeFilter.value === 'subs') {
    return rosterPool.value.subs;
  }
  return rosterPool.value.allSelectable;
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
        <label class="section-label">{{ t('league.champs.rosterPicker.holdingDevice') }}</label>
        <span class="section-sub-hint">
          {{ t('league.champs.rosterPicker.selectNameHint', { team: teamName }) }}
        </span>
      </div>

      <!-- Category Filter Tabs: Roster first, then Subs and All -->
      <div class="roster-filter-pills" role="tablist">
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'roster' }"
          @click="activeFilter = 'roster'"
        >
          <Users :size="12" />
          <span>{{ t('league.champs.rosterPicker.tabRoster', { count: rosterPool.rosterOnly.length }) }}</span>
        </button>
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'subs' }"
          @click="activeFilter = 'subs'"
        >
          <Sparkles :size="12" class="text-amber-400" />
          <span>{{ t('league.champs.rosterPicker.tabSubs', { count: rosterPool.subs.length }) }}</span>
        </button>
        <button
          type="button"
          class="roster-filter-pill"
          :class="{ active: activeFilter === 'all' }"
          @click="activeFilter = 'all'"
        >
          <span>{{ t('league.champs.rosterPicker.tabAll', { count: rosterPool.allSelectable.length }) }}</span>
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
            {{ p.roleLabel === 'Starter' ? t('league.champs.rosterPicker.roleStarter') : p.roleLabel === 'Sub' ? t('league.champs.rosterPicker.roleSub') : t('league.champs.rosterPicker.roleRoster') }}
          </span>

          <span class="player-chip-hdcp">{{ t('league.champs.rosterPicker.hdcpShort', { hdcp: p.handicap }) }}</span>
          <Check
            v-if="selectedPlayerName.toLowerCase() === p.name.toLowerCase()"
            :size="15"
            class="check-icon"
          />
        </div>

        <div class="chip-sub-row">
          <span v-if="p.gamesPlayed" class="chip-stat-tag">
            {{ t('league.champs.rosterPicker.statsGpWin', { games: p.gamesPlayed, pct: p.winPercentage }) }}
          </span>
          <span v-if="getPlayerLineupSlot(p.name) !== null" class="chip-slot-tag">
            {{ t('league.champs.rosterPicker.tonightSlot', { slot: getPlayerLineupSlot(p.name) }) }}
          </span>
          <span v-else class="chip-bench-tag">{{ t('league.champs.rosterPicker.benchAvailable') }}</span>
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
        <span>{{ t('league.champs.rosterPicker.addGuestBtn') }}</span>
      </button>

      <div v-else class="guest-sub-inline-card">
        <div class="guest-card-header">
          <ShieldAlert :size="15" class="text-amber-400" />
          <strong>{{ t('league.champs.rosterPicker.addGuestTitle') }}</strong>
        </div>
        <div class="guest-inputs-row">
          <input
            v-model="guestSubName"
            type="text"
            class="guest-name-input"
            :placeholder="t('league.champs.rosterPicker.guestNamePlaceholder')"
            autofocus
            @keydown.enter.prevent="handleAddGuestSub"
          />
          <div class="guest-hdcp-select-group">
            <label>{{ t('league.champs.rosterPicker.hdcpLabel') }}</label>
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
            {{ t('league.champs.rosterPicker.addSubBtn') }}
          </button>
          <button
            type="button"
            class="btn-cancel-guest-sub"
            @click="isAddingGuestSub = false"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

