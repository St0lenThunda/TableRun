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
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed, watch } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import type { SelectableRosterPlayer } from '../engine/champsRosterPopulationEngine';
import ChampsTeamGrid from './ChampsTeamGrid.vue';
import ChampsRosterMemberPicker from './ChampsRosterMemberPicker.vue';
import ChampsCaptainAcceptanceCard from './ChampsCaptainAcceptanceCard.vue';
import ChampsLineupSetupStep from './ChampsLineupSetupStep.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import { ShieldAlert, ShieldCheck, Users, X, ArrowLeft, UserCheck, LogOut } from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const {
  hasSession, sessionPlayerName, sessionTeam, isCaptain,
  clearSession, closeTeamPicker, isTeamCaptainEstablished,
  getTeamCaptainName, selectLeagueTeamAndPopulate,
  claimCaptainSession, joinAsPlayerSession,
} = useChampsSession();

// Flow steps
const selectedTeam = ref<'home' | 'away' | null>(null);
const selectedPlayerName = ref<string>('');
const selectedPlayerId = ref<string | null>(null);
const customPlayerInput = ref<string>('');
const isCustomPlayer = ref<boolean>(false);
const isBuildingLineup = ref<boolean>(false);
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);

const activeHomeTeam = computed(() => store.activeSheet.homeTeam);
const activeAwayTeam = computed(() => store.activeSheet.awayTeam);

const selectedTeamName = computed(() => !selectedTeam.value ? '' : selectedTeam.value === 'home' ? activeHomeTeam.value.name : activeAwayTeam.value.name);

const isCaptainEstablishedForSelectedTeam = computed(() => Boolean(selectedTeam.value && isTeamCaptainEstablished(selectedTeam.value)));
const establishedCaptainName = computed(() => selectedTeam.value ? getTeamCaptainName(selectedTeam.value) : null);
const activeLineup = computed(() => !selectedTeam.value || selectedTeam.value === 'home' ? store.activeSheet.homeTeam.players : store.activeSheet.awayTeam.players);

const modalTitle = computed(() => {
  if (!selectedTeam.value) return t('league.champs.teamPicker.titleSelectTeam');
  if (isBuildingLineup.value) return t('league.champs.teamPicker.titleLineupSetup');
  return !isCaptainEstablishedForSelectedTeam.value
    ? t('league.champs.teamPicker.titleCaptainWarning')
    : t('league.champs.teamPicker.titleJoinPlayer');
});

const modalSubtitle = computed(() => {
  if (!selectedTeam.value) return t('league.champs.teamPicker.subSelectTeam');
  if (isBuildingLineup.value) return t('league.champs.teamPicker.subLineupSetup', { team: selectedTeamName.value });
  return !isCaptainEstablishedForSelectedTeam.value
    ? t('league.champs.teamPicker.subCaptainWarning')
    : t('league.champs.teamPicker.subJoinPlayer', { name: establishedCaptainName.value ?? '' });
});

/**
 * Handles picking an official league team from the clean 7-team grid.
 * Resolves the scheduled match fixture (Home vs Away, Table, Date) and populates lineups.
 *
 * @param teamName - Official league team name
 */
function handlePickLeagueTeam(teamName: string, matchDate?: string): void {
  const side = selectLeagueTeamAndPopulate(teamName, matchDate);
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
 * Step 1: Device operator selection binds the device session immediately
 * without altering active starting slots (Slots 1, 2, 3), then advances to Lineup Hub.
 */
function handleAcceptCaptain(): void {
  if (!selectedTeam.value) return;
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  const fixtureId = store.activeSheet.fixtureId || `W${store.activeSheet.weekNumber || 10}-T${store.activeSheet.tableNumber || 1}`;
  const tableNumber = store.activeSheet.tableNumber || 1;

  // Step 1: Bind device session only; keep picker modal open to transition into Lineup Hub
  claimCaptainSession(selectedTeam.value, name, selectedPlayerId.value, fixtureId, tableNumber, false);

  // Transition to Step 2: Lineup Hub
  isBuildingLineup.value = true;
}

/**
 * Locks in tonight's starting lineup arrangements, closes the team picker, and starts match.
 */
function handleFinalizeCaptainAndStartMatch(): void {
  // Defensive check: ensure session is committed if not already established
  if (!hasSession.value && selectedTeam.value) {
    const name = isCustomPlayer.value && customPlayerInput.value.trim()
      ? customPlayerInput.value.trim()
      : selectedPlayerName.value;
    if (name) {
      const fixtureId = store.activeSheet.fixtureId || `W${store.activeSheet.weekNumber || 10}-T${store.activeSheet.tableNumber || 1}`;
      const tableNumber = store.activeSheet.tableNumber || 1;
      claimCaptainSession(selectedTeam.value, name, selectedPlayerId.value, fixtureId, tableNumber, true);
    }
  }

  isBuildingLineup.value = false;
  closeTeamPicker();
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

const isUnassignModalOpen = ref<boolean>(false);

function handleTriggerUnassign(): void {
  isUnassignModalOpen.value = true;
}

function handleConfirmUnassign(): void {
  clearSession(true);
  resetSelection();
  isUnassignModalOpen.value = false;
}

/**
 * Watcher: Whenever the modal opens without an active device session,
 * reset to Step 1 (the clean 7-team selection grid) so the user starts fresh.
 * If opened with an active captain session, pre-populate selected team and go straight to Lineup Hub.
 */
watch(
  [() => props.isOpen, hasSession],
  ([open, sessionActive]) => {
    if (open && !sessionActive) {
      resetSelection();
    } else if (open && sessionActive && isCaptain.value && !selectedTeam.value) {
      selectedTeam.value = sessionTeam.value;
      selectedPlayerName.value = sessionPlayerName.value;
      isBuildingLineup.value = true;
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
        :aria-label="t('league.champs.teamPicker.ariaLabel')"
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
            :aria-label="t('common.close')"
            @click="handleDismiss"
          >
            <X :size="20" />
          </button>
        </div>

      <!-- Current Device Assignment Banner with Unassign Button -->
      <div v-if="hasSession" class="device-assignment-status-banner">
        <div class="assignment-meta">
          <span class="assignment-label">{{ t('league.champs.teamPicker.assignedAs') }}</span>
          <strong class="assignment-name">{{ sessionPlayerName }}</strong>
          <span class="assignment-badge" :class="sessionTeam">
            {{ isCaptain ? t('league.champs.roles.captain') : t('league.champs.roles.player') }} • {{ sessionTeam === 'home' ? t('league.champs.roles.homeUpper') : t('league.champs.roles.awayUpper') }}
          </span>
        </div>
        <button
          type="button"
          class="btn-unassign-device-action"
          :title="t('league.champs.teamPicker.unassignTitle')"
          @click="handleTriggerUnassign"
        >
          <LogOut :size="13" />
          <span>{{ t('league.champs.teamPicker.unassignBtn') }}</span>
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
          <span>{{ t('league.champs.teamPicker.backToTeams') }}</span>
        </button>

        <div class="selected-team-banner" :class="selectedTeam">
          <span class="banner-team-role">{{ selectedTeam === 'home' ? t('league.champs.teamPicker.homeTeamLabel') : t('league.champs.teamPicker.awayTeamLabel') }}</span>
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
          <span>{{ t('league.champs.teamPicker.deviceOperator') }} <strong>{{ selectedPlayerName }}</strong></span>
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

    <!-- Unassign Device Confirmation Modal -->
    <ConfirmModal
      :is-open="isUnassignModalOpen"
      :title="t('league.champs.confirm.unassignTitle')"
      :message="t('league.champs.confirm.unassignMsg')"
      :confirm-text="t('league.champs.confirm.unassignConfirm')"
      :cancel-text="t('league.champs.confirm.unassignCancel')"
      :is-destructive="true"
      @confirm="handleConfirmUnassign"
      @cancel="isUnassignModalOpen = false"
    />
  </div>
  </Teleport>
</template>
