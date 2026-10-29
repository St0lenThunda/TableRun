<script setup lang="ts">
/**
 * @file ChampsTeamPickerModal.vue
 * @description Team Selection, Player Identity, and Captain Responsibility Warning Modal.
 *
 * Implements:
 * 1. Team Picker: Select Home or Away team for the match.
 * 2. Player Selector: Choose name from roster or enter custom sub.
 * 3. First-to-Login Captain Responsibility Warning:
 *    If the player is 1 of the first two to connect, presents explicit warning
 *    that they carry scoring and signature authority for their team.
 * 4. Subsequent-to-Login Player Routing:
 *    If a captain is already established, routes player to the #player layout.
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import {
  getLeagueTeamRosters,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import ChampsRosterMemberPicker from './ChampsRosterMemberPicker.vue';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
  ChevronRight,
  ArrowLeft,
  Sparkles,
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
  isTeamCaptainEstablished,
  getTeamCaptainName,
  selectLeagueTeamAndPopulate,
  claimCaptainSession,
  joinAsPlayerSession,
} = useChampsSession();

// Local flow states
const selectedTeam = ref<'home' | 'away' | null>(null);
const selectedPlayerName = ref<string>('');
const selectedPlayerId = ref<string | null>(null);
const customPlayerInput = ref<string>('');
const isCustomPlayer = ref<boolean>(false);
const showMatchupPicker = ref<boolean>(false);

// New matchup picker states
const leagueRosters = computed(() => getLeagueTeamRosters());
const newHomeTeamName = ref<string>(store.activeSheet.homeTeam.name);
const newAwayTeamName = ref<string>(store.activeSheet.awayTeam.name);

const activeHomeTeam = computed(() => store.activeSheet.homeTeam);
const activeAwayTeam = computed(() => store.activeSheet.awayTeam);

const isCaptainEstablishedForSelectedTeam = computed(() => {
  if (!selectedTeam.value) return false;
  return isTeamCaptainEstablished(selectedTeam.value);
});

const establishedCaptainName = computed(() => {
  if (!selectedTeam.value) return null;
  return getTeamCaptainName(selectedTeam.value);
});

const activeLineup = computed(() => {
  if (!selectedTeam.value) return store.activeSheet.homeTeam.players;
  return selectedTeam.value === 'home'
    ? store.activeSheet.homeTeam.players
    : store.activeSheet.awayTeam.players;
});

function handleSelectTeam(team: 'home' | 'away'): void {
  selectedTeam.value = team;
  selectedPlayerName.value = '';
  selectedPlayerId.value = null;
  isCustomPlayer.value = false;
  customPlayerInput.value = '';
}

/**
 * Picks any team from the official league roster list, automatically populates
 * the match lineup for that team and its scheduled opponent, and opens the
 * player identity + captain responsibility warning screen.
 *
 * @param teamName - Selected league team name
 */
function handlePickLeagueTeam(teamName: string): void {
  const side = selectLeagueTeamAndPopulate(teamName);
  handleSelectTeam(side);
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

function handleAcceptCaptain(): void {
  if (!selectedTeam.value) return;
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  claimCaptainSession(selectedTeam.value, name, selectedPlayerId.value);
  emit('close');
}

function handleJoinAsPlayer(): void {
  if (!selectedTeam.value) return;
  const name = isCustomPlayer.value && customPlayerInput.value.trim()
    ? customPlayerInput.value.trim()
    : selectedPlayerName.value;
  if (!name) return;

  joinAsPlayerSession(selectedTeam.value, name, selectedPlayerId.value);
  emit('close');
}

function handleApplyNewMatchup(): void {
  if (newHomeTeamName.value === newAwayTeamName.value) return;
  store.startNewScoresheet(newHomeTeamName.value, newAwayTeamName.value);
  showMatchupPicker.value = false;
  selectedTeam.value = null;
}

function resetSelection(): void {
  selectedTeam.value = null;
  selectedPlayerName.value = '';
  selectedPlayerId.value = null;
  isCustomPlayer.value = false;
  customPlayerInput.value = '';
}
</script>

<template>
  <div v-if="isOpen" class="guard-modal-backdrop" @click.self="hasSession ? emit('close') : undefined">
    <div class="team-picker-modal-card" role="dialog" aria-modal="true" aria-label="League Team & Role Picker">
      <!-- Header -->
      <div class="guard-modal-header">
        <div class="header-left">
          <div class="guard-icon-wrap" :class="{ warning: selectedTeam && !isCaptainEstablishedForSelectedTeam }">
            <Users v-if="!selectedTeam" :size="20" />
            <ShieldAlert v-else-if="!isCaptainEstablishedForSelectedTeam" :size="20" />
            <ShieldCheck v-else :size="20" />
          </div>
          <div>
            <h3 class="guard-modal-title">
              {{ !selectedTeam ? 'League Night • Select Your Team' : !isCaptainEstablishedForSelectedTeam ? 'Captain Responsibility Warning' : 'Join Match as Player' }}
            </h3>
            <p class="guard-modal-subtitle">
              {{ !selectedTeam ? 'Connect your device to tonight\'s official match sheet' : !isCaptainEstablishedForSelectedTeam ? 'You are 1 of the first two to connect for this match' : `Captain ${establishedCaptainName} is active for this team` }}
            </p>
          </div>
        </div>

        <button
          v-if="hasSession"
          type="button"
          class="btn-close-modal"
          aria-label="Close"
          @click="emit('close')"
        >
          <X :size="18" />
        </button>
      </div>

      <!-- STEP 1: Team Picker Screen -->
      <div v-if="!selectedTeam" class="team-picker-body">
        <!-- New Matchup Selector Button -->
        <div class="matchup-toggle-row">
          <button
            type="button"
            class="btn-matchup-toggle"
            @click="showMatchupPicker = !showMatchupPicker"
          >
            <Sparkles :size="13" class="text-amber-400" />
            <span>{{ showMatchupPicker ? 'Hide Matchup Setup' : 'Need different teams? Pick from Schedule' }}</span>
          </button>
        </div>

        <!-- Collapsible Matchup Setup -->
        <div v-if="showMatchupPicker" class="matchup-picker-tray">
          <div class="picker-pair-grid">
            <div class="team-select-group">
              <label>Home Team:</label>
              <select v-model="newHomeTeamName" class="select-team-dropdown">
                <option v-for="t in leagueRosters" :key="`home-${t.teamName}`" :value="t.teamName">
                  #{{ t.teamNumber }} {{ t.teamName }}
                </option>
              </select>
            </div>
            <div class="team-select-group">
              <label>Away Team:</label>
              <select v-model="newAwayTeamName" class="select-team-dropdown">
                <option v-for="t in leagueRosters" :key="`away-${t.teamName}`" :value="t.teamName">
                  #{{ t.teamNumber }} {{ t.teamName }}
                </option>
              </select>
            </div>
          </div>
          <button
            type="button"
            class="btn-apply-matchup"
            :disabled="newHomeTeamName === newAwayTeamName"
            @click="handleApplyNewMatchup"
          >
            Apply Match Teams & Populate Lineup
          </button>
        </div>

        <!-- Primary Team Cards: Home vs Away -->
        <div class="teams-choice-grid">
          <!-- Home Team Card -->
          <div
            class="team-choice-card home"
            role="button"
            tabindex="0"
            @click="handleSelectTeam('home')"
          >
            <div class="card-top-tag home-tag">HOME TEAM</div>
            <div class="card-team-title">{{ activeHomeTeam.name }}</div>
            <div class="card-hdcp-tag">Total Handicap: {{ store.activeSheet.homeTotalHandicap }}</div>

            <!-- Captain Status Badge -->
            <div class="card-captain-status">
              <span v-if="isTeamCaptainEstablished('home')" class="cap-status-pill claimed">
                <ShieldCheck :size="13" />
                <span>Captain: {{ getTeamCaptainName('home') }}</span>
              </span>
              <span v-else class="cap-status-pill unclaimed">
                <ShieldAlert :size="13" />
                <span>Captain Unclaimed (1st to login leads)</span>
              </span>
            </div>

            <div class="card-roster-preview">
              <span v-for="p in activeHomeTeam.players" :key="p.name" class="roster-pill">
                {{ p.name }} ({{ p.handicap }})
              </span>
            </div>

            <button type="button" class="btn-select-team home">
              <span>Select {{ activeHomeTeam.name }}</span>
              <ChevronRight :size="15" />
            </button>
          </div>

          <!-- Away Team Card -->
          <div
            class="team-choice-card away"
            role="button"
            tabindex="0"
            @click="handleSelectTeam('away')"
          >
            <div class="card-top-tag away-tag">AWAY TEAM</div>
            <div class="card-team-title">{{ activeAwayTeam.name }}</div>
            <div class="card-hdcp-tag">Total Handicap: {{ store.activeSheet.awayTotalHandicap }}</div>

            <!-- Captain Status Badge -->
            <div class="card-captain-status">
              <span v-if="isTeamCaptainEstablished('away')" class="cap-status-pill claimed">
                <ShieldCheck :size="13" />
                <span>Captain: {{ getTeamCaptainName('away') }}</span>
              </span>
              <span v-else class="cap-status-pill unclaimed">
                <ShieldAlert :size="13" />
                <span>Captain Unclaimed (1st to login leads)</span>
              </span>
            </div>

            <div class="card-roster-preview">
              <span v-for="p in activeAwayTeam.players" :key="p.name" class="roster-pill">
                {{ p.name }} ({{ p.handicap }})
              </span>
            </div>

            <button type="button" class="btn-select-team away">
              <span>Select {{ activeAwayTeam.name }}</span>
              <ChevronRight :size="15" />
            </button>
          </div>
        </div>

        <!-- 1-Tap All League Teams Strip (Auto-Populates Scheduled Matchup & Lineup) -->
        <div class="all-league-teams-strip">
          <span class="all-teams-label">Or pick any team to auto-load their scheduled match &amp; lineup:</span>
          <div class="all-teams-pills">
            <button
              v-for="t in leagueRosters"
              :key="`quick-team-${t.teamNumber}`"
              type="button"
              class="quick-team-pill"
              :class="{
                'is-active-match':
                  t.teamName === activeHomeTeam.name || t.teamName === activeAwayTeam.name,
              }"
              @click="handlePickLeagueTeam(t.teamName)"
            >
              <span class="quick-team-num">#{{ t.teamNumber }}</span>
              <span class="quick-team-name">{{ t.teamName }}</span>
            </button>
          </div>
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
          <strong class="banner-team-name">{{ selectedTeam === 'home' ? activeHomeTeam.name : activeAwayTeam.name }}</strong>
        </div>

        <!-- Roster Members & Substitutes Selector Panel -->
        <ChampsRosterMemberPicker
          :team-name="selectedTeam === 'home' ? activeHomeTeam.name : activeAwayTeam.name"
          :team-side="selectedTeam"
          :selected-player-name="selectedPlayerName"
          :selected-player-id="selectedPlayerId"
          :active-lineup="activeLineup"
          @select-player="handleSelectRosterPlayer"
          @assign-slot="handleAssignLineupSlot"
          @create-guest-sub="handleCreateGuestSub"
        />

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
            As the <strong>first player</strong> to connect for {{ selectedTeam === 'home' ? activeHomeTeam.name : activeAwayTeam.name }}, you have official responsibility as <strong>Team Captain</strong>:
          </p>
          <ul class="warning-list">
            <li>Submitting and scoring live racks for your team</li>
            <li>Approving round matchup lineup adjustments</li>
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
  </div>
</template>
