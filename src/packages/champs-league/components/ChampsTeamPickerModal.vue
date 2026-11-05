<script setup lang="ts">
/**
 * @file ChampsTeamPickerModal.vue
 * @description Team Selection, Player Identity, Captain Acceptance, and Tonight's Lineup Hub.
 *
 * Implements:
 * 1. Clean Slate Team Picker: Displays all 7 official league teams with tonight's scheduled
 *    fixtures (unbiased by example teams).
 * 2. Player Selector: Choose name from roster or enter custom sub.
 * 3. First-to-Login Captain Responsibility Warning:
 *    If the player is 1 of the first two to connect, presents explicit warning
 *    that they carry scoring and signature authority for their team.
 * 4. Side-by-Side Lineup Builder ("Who's Playing Tonight?"):
 *    Upon accepting captaincy, captain arranges tonight's 3 starting shooters from
 *    the available roster & substitute pool via drag-and-drop or 1-tap touch swap.
 * 5. Mid-Match Substitution & Sub Promotion Modals accessible directly from Lineup Builder.
 */

import { ref, computed, watch } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import type { SelectableRosterPlayer } from '../engine/champsRosterPopulationEngine';
import ChampsTeamGrid from './ChampsTeamGrid.vue';
import ChampsRosterMemberPicker from './ChampsRosterMemberPicker.vue';
import ChampsCaptainAcceptanceCard from './ChampsCaptainAcceptanceCard.vue';
import ChampsLineupSetupStep from './ChampsLineupSetupStep.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  ArrowLeft,
  UserCheck,
  LogOut,
} from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const store = useChampsLeagueStore();
const {
  hasSession,
  sessionPlayerName,
  sessionTeam,
  isCaptain,
  clearSession,
  isTeamCaptainEstablished,
  getTeamCaptainName,
  selectLeagueTeamAndPopulate,
  claimCaptainSession,
  joinAsPlayerSession,
} = useChampsSession();

// Flow steps
const selectedTeam = ref<'home' | 'away' | null>(null);
const selectedPlayerName = ref<string>('');
const selectedPlayerId = ref<string | null>(null);
const customPlayerInput = ref<string>('');
const isCustomPlayer = ref<boolean>(false);
const isBuildingLineup = ref<boolean>(false);

// Sub-modals for mid-match adjustments and dues promotion
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);

const activeHomeTeam = computed(() => store.activeSheet.homeTeam);
const activeAwayTeam = computed(() => store.activeSheet.awayTeam);

const selectedTeamName = computed(() => !selectedTeam.value ? '' : selectedTeam.value === 'home' ? activeHomeTeam.value.name : activeAwayTeam.value.name);

const isCaptainEstablishedForSelectedTeam = computed(() => Boolean(selectedTeam.value && isTeamCaptainEstablished(selectedTeam.value)));
const establishedCaptainName = computed(() => selectedTeam.value ? getTeamCaptainName(selectedTeam.value) : null);
const activeLineup = computed(() => !selectedTeam.value || selectedTeam.value === 'home' ? store.activeSheet.homeTeam.players : store.activeSheet.awayTeam.players);

const modalTitle = computed(() => {
  if (!selectedTeam.value) return 'League Night • Select Your Team';
  if (isBuildingLineup.value) return "Who's Playing Tonight? • Lineup Setup";
  return !isCaptainEstablishedForSelectedTeam.value ? 'Captain Responsibility Warning' : 'Join Match as Player';
});

const modalSubtitle = computed(() => {
  if (!selectedTeam.value) return 'Select your team tonight to join match or lead as captain';
  if (isBuildingLineup.value) return `Arrange ${selectedTeamName.value}'s 3 starters from official roster & subs`;
  return !isCaptainEstablishedForSelectedTeam.value
    ? 'You are 1 of the first two to connect for this match'
    : `Captain ${establishedCaptainName.value} is active for this team`;
});

/**
 * Handles picking an official league team from the clean 7-team grid.
 * Resolves the scheduled match fixture (Home vs Away, Table, Date) and populates lineups.
 *
 * @param teamName - Official league team name
 */
function handlePickLeagueTeam(teamName: string): void {
  const side = selectLeagueTeamAndPopulate(teamName);
  selectedTeam.value = side;
  selectedPlayerName.value = '';
  selectedPlayerId.value = null;
  isCustomPlayer.value = false;
  customPlayerInput.value = '';
  isBuildingLineup.value = false;
}

function handleSelectRosterPlayer(player: SelectableRosterPlayer): void {
  selectedPlayerName.value = player.name;
  selectedPlayerId.value = player.id;
  isCustomPlayer.value = player.isSub;
  customPlayerInput.value = '';
}

function handleCreateGuestSub(name: string, handicap: number): void {
  if (!selectedTeam.value) return;
  const newSub: SelectableRosterPlayer = {
    id: `guest-sub-${Date.now()}`,
    name,
    handicap,
    isSub: true,
    roleLabel: 'Guest',
  };
  selectedPlayerName.value = newSub.name;
  selectedPlayerId.value = newSub.id;
  isCustomPlayer.value = true;
}

/**
 * Captain accepts initial warning: advances to Step 3 Lineup Assembly
 * so captain can configure who is playing tonight before locking the match.
 */
function handleAcceptCaptain(): void {
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  isBuildingLineup.value = true;
}

/**
 * Locks in tonight's 3-player starting lineup, grants captain session authority, and starts match.
 */
function handleFinalizeCaptainAndStartMatch(): void {
  if (!selectedTeam.value) return;
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  const fixtureId = store.activeSheet.fixtureId || `W${store.activeSheet.weekNumber || 10}-T${store.activeSheet.tableNumber || 1}`;
  const tableNumber = store.activeSheet.tableNumber || 1;
  claimCaptainSession(selectedTeam.value, name, selectedPlayerId.value, fixtureId, tableNumber);
  isBuildingLineup.value = false;
  emit('close');
}

/**
 * Joins as a non-scoring team player / spectator.
 */
function handleJoinAsPlayer(): void {
  if (!selectedTeam.value) return;
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  const fixtureId = store.activeSheet.fixtureId || `W${store.activeSheet.weekNumber || 10}-T${store.activeSheet.tableNumber || 1}`;
  const tableNumber = store.activeSheet.tableNumber || 1;
  joinAsPlayerSession(selectedTeam.value, name, selectedPlayerId.value, fixtureId, tableNumber);
  isBuildingLineup.value = false;
  emit('close');
}

function resetSelection(): void {
  selectedTeam.value = null;
  selectedPlayerName.value = '';
  selectedPlayerId.value = null;
  isCustomPlayer.value = false;
  customPlayerInput.value = '';
  isBuildingLineup.value = false;
}

function handleUnassignAndReset(): void {
  clearSession(true);
  resetSelection();
}

/**
 * Watcher: Whenever the modal opens without an active device session,
 * reset to Step 1 (the clean 7-team selection grid) so the user starts fresh.
 */
watch(
  [() => props.isOpen, hasSession],
  ([open, sessionActive]) => {
    if (open && !sessionActive) {
      resetSelection();
    }
  },
  { immediate: true },
);

/**
 * Dismisses the team picker modal.
 * If the user has no active session, closes the league suite as well so they are never trapped.
 */
function handleDismiss(): void {
  emit('close');
  if (!hasSession.value) {
    store.closeModal();
    if (typeof window !== 'undefined' && window.location.hash === '#league') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="guard-modal-backdrop" @click.self="handleDismiss">
      <div
        class="team-picker-modal-card"
        :class="{ 'is-lineup-builder-mode': isBuildingLineup }"
        role="dialog"
        aria-modal="true"
        aria-label="League Team & Role Picker"
      >
        <!-- Header -->
        <div class="guard-modal-header">
          <div class="header-left">
            <div class="guard-icon-wrap" :class="{ warning: selectedTeam && !isCaptainEstablishedForSelectedTeam }">
              <Users v-if="!selectedTeam" :size="20" />
              <ShieldAlert v-else-if="!isCaptainEstablishedForSelectedTeam && !isBuildingLineup" :size="20" />
              <ShieldCheck v-else :size="20" />
            </div>
            <div>
              <h3 class="guard-modal-title">{{ modalTitle }}</h3>
              <p class="guard-modal-subtitle">{{ modalSubtitle }}</p>
            </div>
          </div>

          <button
            type="button"
            class="btn-close-modal"
            aria-label="Close"
            @click="handleDismiss"
          >
            <X :size="20" />
          </button>
        </div>

      <!-- Current Device Assignment Banner with Unassign Button -->
      <div v-if="hasSession" class="device-assignment-status-banner">
        <div class="assignment-meta">
          <span class="assignment-label">Assigned As:</span>
          <strong class="assignment-name">{{ sessionPlayerName }}</strong>
          <span class="assignment-badge" :class="sessionTeam">
            {{ isCaptain ? 'Captain' : 'Player' }} • {{ sessionTeam?.toUpperCase() }}
          </span>
        </div>
        <button
          type="button"
          class="btn-unassign-device-action"
          title="Unassign this device so you can start clean as a new device"
          @click="handleUnassignAndReset"
        >
          <LogOut :size="13" />
          <span>Unassign Device</span>
        </button>
      </div>

      <!-- STEP 1: Clean Slate All Teams Grid (Unbiased by Example Matches) -->
      <div v-if="!selectedTeam" class="team-picker-body">
        <ChampsTeamGrid @select-team="handlePickLeagueTeam" />
      </div>

      <!-- STEP 3: Side-by-Side Lineup Builder ("Who's Playing Tonight?") -->
      <ChampsLineupSetupStep
        v-else-if="isBuildingLineup"
        :home-team="activeHomeTeam"
        :away-team="activeAwayTeam"
        :initial-team-side="selectedTeam || 'home'"
        @back="isBuildingLineup = false"
        @finalize="handleFinalizeCaptainAndStartMatch"
        @open-mid-match-sub="isMidMatchSubOpen = true"
        @open-promote-sub="isPromoteSubOpen = true"
      />

      <!-- STEP 2: Player Identity & Captain Warning Screen -->
      <div v-else class="player-selection-body">
        <button type="button" class="btn-back-link" @click="resetSelection">
          <ArrowLeft :size="13" />
          <span>Back to Team Selection</span>
        </button>

        <div class="selected-team-banner" :class="selectedTeam">
          <span class="banner-team-role">{{ selectedTeam === 'home' ? 'Home Team' : 'Away Team' }}:</span>
          <strong class="banner-team-name">{{ selectedTeamName }}</strong>
        </div>

        <!-- Roster Members & Substitutes Selector Panel (Who's Holding Device) -->
        <ChampsRosterMemberPicker
          :team-name="selectedTeamName"
          :team-side="selectedTeam"
          :selected-player-name="selectedPlayerName"
          :selected-player-id="selectedPlayerId"
          :active-lineup="activeLineup"
          @select-player="handleSelectRosterPlayer"
          @create-guest-sub="handleCreateGuestSub"
        />

        <!-- Identity Confirmation Indicator -->
        <div v-if="selectedPlayerName" class="chosen-identity-pill">
          <UserCheck :size="15" class="text-cyan-400" />
          <span>Device Operator: <strong>{{ selectedPlayerName }}</strong></span>
        </div>

        <!-- Extracted Captain Responsibility & Player Join Card -->
        <ChampsCaptainAcceptanceCard
          :team-name="selectedTeamName"
          :team-side="selectedTeam"
          :is-captain-established="isCaptainEstablishedForSelectedTeam"
          :established-captain-name="establishedCaptainName"
          :selected-player-name="selectedPlayerName"
          :is-custom-player="isCustomPlayer"
          :custom-player-input="customPlayerInput"
          @accept-captain="handleAcceptCaptain"
          @join-as-player="handleJoinAsPlayer"
        />
      </div>
    </div>

    <!-- Pre-Match Sub & Promotion Modals -->
    <ChampsMidMatchSubModal
      v-if="selectedTeam"
      :is-open="isMidMatchSubOpen"
      :team-side="selectedTeam"
      :team-name="selectedTeamName"
      @close="isMidMatchSubOpen = false"
    />

    <ChampsPromoteSubModal
      v-if="selectedTeam"
      :is-open="isPromoteSubOpen"
      :team-side="selectedTeam"
      :team-name="selectedTeamName"
      @close="isPromoteSubOpen = false"
    />
  </div>
  </Teleport>
</template>
