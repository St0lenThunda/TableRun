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

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import type { SelectableRosterPlayer } from '../engine/champsRosterPopulationEngine';
import ChampsTeamGrid from './ChampsTeamGrid.vue';
import ChampsRosterMemberPicker from './ChampsRosterMemberPicker.vue';
import ChampsLineupBuilder from './ChampsLineupBuilder.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  ArrowLeft,
  User,
  Check,
  LogOut,
} from 'lucide-vue-next';
import './champsCaptains.css';

defineProps<{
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
const builderTargetTeam = ref<'home' | 'away'>('home');

// Sub-modals for mid-match adjustments and dues promotion
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);

const activeHomeTeam = computed(() => store.activeSheet.homeTeam);
const activeAwayTeam = computed(() => store.activeSheet.awayTeam);

const selectedTeamName = computed(() => !selectedTeam.value ? '' : selectedTeam.value === 'home' ? activeHomeTeam.value.name : activeAwayTeam.value.name);
const builderTargetTeamName = computed(() => builderTargetTeam.value === 'home' ? activeHomeTeam.value.name : activeAwayTeam.value.name);
const homeTotalHandicap = computed(() => activeHomeTeam.value.players.reduce((sum, p) => sum + p.handicap, 0));
const awayTotalHandicap = computed(() => activeAwayTeam.value.players.reduce((sum, p) => sum + p.handicap, 0));

const handicapDifferentialText = computed(() => {
  const diff = Math.abs(homeTotalHandicap.value - awayTotalHandicap.value);
  if (diff === 0) return 'Even Matchup (0 bonus)';
  if (homeTotalHandicap.value < awayTotalHandicap.value) {
    return `${activeHomeTeam.value.name} receives +${diff} pts / round`;
  }
  return `${activeAwayTeam.value.name} receives +${diff} pts / round`;
});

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

  // If the chosen player or sub is not yet in the active 3-player match lineup,
  // automatically slot them into Slot 3 so they appear on the scoresheet and personal schedule
  const inLineup = activeLineup.value.some(
    (p) => p.name.toLowerCase().trim() === player.name.toLowerCase().trim(),
  );
  if (!inLineup && selectedTeam.value) {
    store.substitutePlayer(selectedTeam.value, 2, {
      id: player.id,
      name: player.name,
      handicap: player.handicap,
      isSub: player.isSub,
    });
  }
}

function handleAssignLineupSlot(slotIndex: number, player: SelectableRosterPlayer): void {
  if (!selectedTeam.value) return;
  store.substitutePlayer(selectedTeam.value, slotIndex, {
    id: player.id,
    name: player.name,
    handicap: player.handicap,
    isSub: player.isSub,
  });
  selectedPlayerName.value = player.name;
  selectedPlayerId.value = player.id;
  isCustomPlayer.value = player.isSub;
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
  handleAssignLineupSlot(2, newSub);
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

  builderTargetTeam.value = selectedTeam.value || 'home';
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

  claimCaptainSession(selectedTeam.value, name, selectedPlayerId.value);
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

  joinAsPlayerSession(selectedTeam.value, name, selectedPlayerId.value);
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
  builderTargetTeam.value = 'home';
}

function handleUnassignAndReset(): void {
  clearSession(true);
  resetSelection();
}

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
            {{ isCaptain ? 'Captain' : 'Player' }} • {{ sessionTeam.toUpperCase() }}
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
      <div v-else-if="isBuildingLineup" class="lineup-builder-body">
        <div class="builder-nav-strip">
          <button type="button" class="btn-back-link" @click="isBuildingLineup = false">
            <ArrowLeft :size="13" />
            <span>Back to Player Picker</span>
          </button>

          <!-- Dual-Team Pre-Match Switcher Pills -->
          <div class="builder-team-switcher-pills" role="tablist" aria-label="Select team to configure lineup">
            <button
              type="button"
              role="tab"
              :aria-selected="builderTargetTeam === 'home'"
              class="builder-team-pill home"
              :class="{ active: builderTargetTeam === 'home' }"
              @click="builderTargetTeam = 'home'"
            >
              <span class="pill-side-tag">HOME</span>
              <span class="pill-name">{{ activeHomeTeam.name }}</span>
              <span class="pill-hdcp">Total: {{ homeTotalHandicap }}</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="builderTargetTeam === 'away'"
              class="builder-team-pill away"
              :class="{ active: builderTargetTeam === 'away' }"
              @click="builderTargetTeam = 'away'"
            >
              <span class="pill-side-tag">AWAY</span>
              <span class="pill-name">{{ activeAwayTeam.name }}</span>
              <span class="pill-hdcp">Total: {{ awayTotalHandicap }}</span>
            </button>
          </div>
        </div>

        <ChampsLineupBuilder
          :team-side="builderTargetTeam"
          :team-name="builderTargetTeamName"
          @open-mid-match-sub="isMidMatchSubOpen = true"
          @open-promote-sub="isPromoteSubOpen = true"
        />

        <!-- Bottom Action Bar to Lock Lineup and Start Match -->
        <div class="lineup-lock-footer">
          <div class="lineup-diff-summary" title="Per-round handicap differential bonus points">
            <span class="summary-label">Handicap Bonus:</span>
            <span class="summary-val">{{ handicapDifferentialText }}</span>
          </div>

          <button
            type="button"
            class="btn-lock-lineup-start"
            @click="handleFinalizeCaptainAndStartMatch"
          >
            <Check :size="18" />
            <span>Lock In Lineups &amp; Start Match</span>
          </button>
        </div>
      </div>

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

        <!-- Roster Members & Substitutes Selector Panel -->
        <ChampsRosterMemberPicker
          :team-name="selectedTeamName"
          :team-side="selectedTeam"
          :selected-player-name="selectedPlayerName"
          :selected-player-id="selectedPlayerId"
          :active-lineup="activeLineup"
          @select-player="handleSelectRosterPlayer"
          @assign-slot="handleAssignLineupSlot"
          @create-guest-sub="handleCreateGuestSub"
        />

        <!-- Identity Confirmation Indicator -->
        <div v-if="selectedPlayerName" class="chosen-identity-pill">
          <UserCheck :size="15" class="text-cyan-400" />
          <span>Device Operator: <strong>{{ selectedPlayerName }}</strong></span>
        </div>

        <!-- SCENARIO A: First to Login — Captain Responsibility Warning -->
        <div
          v-if="!isCaptainEstablishedForSelectedTeam"
          class="captain-warning-card"
        >
          <div class="warning-title-row">
            <ShieldAlert :size="18" class="text-amber-400" />
            <h4 class="warning-title">Captain Scoring Responsibility</h4>
          </div>
          <p class="warning-copy">
            As the <strong>first player</strong> to connect for {{ selectedTeamName }}, you have official responsibility as <strong>Team Captain</strong>:
          </p>
          <ul class="warning-list">
            <li>Setting tonight's 3-player lineup and handicaps</li>
            <li>Submitting and scoring live racks for your team</li>
            <li>Authorizing Changing of the Guard if you leave early</li>
            <li>Signing the official match scorecard at the end of the night</li>
          </ul>

          <div class="captain-actions-row">
            <button
              type="button"
              class="btn-accept-captain"
              :disabled="!selectedPlayerName && (!isCustomPlayer || !customPlayerInput.trim())"
              @click="handleAcceptCaptain"
            >
              <ShieldCheck :size="16" />
              <span>I Accept Captain Responsibility</span>
            </button>

            <button
              type="button"
              class="btn-pass-captain"
              :disabled="!selectedPlayerName && (!isCustomPlayer || !customPlayerInput.trim())"
              @click="handleJoinAsPlayer"
            >
              <User :size="15" />
              <span>I am just a Player (Pass Captaincy)</span>
            </button>
          </div>
        </div>

        <!-- SCENARIO B: Captain Already Established — Join as Teammate / Player -->
        <div v-else class="player-join-card">
          <div class="join-info-header">
            <ShieldCheck :size="18" class="text-emerald-400" />
            <h4 class="join-title">Captain Active: {{ establishedCaptainName }}</h4>
          </div>
          <p class="join-copy">
            <strong>{{ establishedCaptainName }}</strong> has already claimed Captain responsibility for this team and is managing the official scoresheet.
          </p>
          <p class="join-copy-sub">
            You will connect in <strong>Player Mode</strong> to track live match scores, see active table matchups, and view the full scoresheet in real time.
          </p>

          <button
            type="button"
            class="btn-confirm-player"
            :disabled="!selectedPlayerName && (!isCustomPlayer || !customPlayerInput.trim())"
            @click="handleJoinAsPlayer"
          >
            <Check :size="16" />
            <span>Connect as Team Player</span>
          </button>
        </div>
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
