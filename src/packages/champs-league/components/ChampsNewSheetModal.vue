<script setup lang="ts">
/**
 * @file ChampsNewSheetModal.vue
 * @description Modal for starting a new official Champ's 8-Ball League scoresheet.
 *
 * Implements the user requirement:
 * "when starting a new scoresheet all the league stats/handicaps should be automatical populate
 * (correct team/handicap vs correct team/handicap"
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  getLeagueTeamRosters,
  findTeamRoster,
  buildStartingTeam,
} from '../engine/champsRosterPopulationEngine';
import { calculateHandicapPoints } from '../engine/champsLeagueEngine';
import {
  PlusCircle,
  X,
  Check,
  Calendar,
} from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const store = useChampsLeagueStore();
const leagueRosters = getLeagueTeamRosters();

const selectedHomeTeam = ref<number>(6); // Default: Da Pooligans
const selectedAwayTeam = ref<number>(7); // Default: Alpha Cues
const matchDate = ref<string>(new Date().toISOString().split('T')[0]);

// Live computed starting rosters
const homeRosterPreview = computed(() => {
  const r = findTeamRoster(selectedHomeTeam.value);
  return r ? buildStartingTeam(r) : null;
});

const awayRosterPreview = computed(() => {
  const r = findTeamRoster(selectedAwayTeam.value);
  return r ? buildStartingTeam(r) : null;
});

// Live computed handicaps & differential
const homeTotalHdcp = computed(() => {
  return homeRosterPreview.value?.players.reduce((sum, p) => sum + p.handicap, 0) || 0;
});

const awayTotalHdcp = computed(() => {
  return awayRosterPreview.value?.players.reduce((sum, p) => sum + p.handicap, 0) || 0;
});

const hdcpDiff = computed(() => {
  return calculateHandicapPoints(homeTotalHdcp.value, awayTotalHdcp.value);
});

/**
 * Creates the new scoresheet with automatically populated teams, handicaps, and rounds.
 */
function handleCreate(): void {
  store.startNewScoresheet(selectedHomeTeam.value, selectedAwayTeam.value, matchDate.value);
  emit('close');
}
</script>

<template>
  <div v-if="props.isOpen" class="claim-inline-backdrop" @click.self="emit('close')">
    <div class="guard-modal-dialog" role="dialog" aria-modal="true">
      <div class="guard-modal-header">
        <div class="guard-header-title">
          <PlusCircle :size="18" class="text-emerald-400" />
          <h3>Start New Match Scoresheet</h3>
        </div>
        <button type="button" class="btn-close-modal" aria-label="Close" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <p class="section-subtext">
        Select the scheduled match teams. All official player rosters, skill handicaps, and round handicap differential points will populate automatically.
      </p>

      <!-- Match Date Picker -->
      <div class="form-field-group">
        <label>Match Date</label>
        <div class="date-row">
          <Calendar :size="16" class="text-cyan-400" />
          <input v-model="matchDate" type="date" class="custom-name-input date-input" />
        </div>
      </div>

      <!-- Team Selection Grid -->
      <div class="new-sheet-grid">
        <!-- Home Team Picker -->
        <div class="team-picker-card">
          <h4>Home Team</h4>
          <select v-model="selectedHomeTeam" class="team-dropdown">
            <option
              v-for="team in leagueRosters"
              :key="`home-${team.teamNumber}`"
              :value="team.teamNumber"
              :disabled="team.teamNumber === selectedAwayTeam"
            >
              #{{ team.teamNumber }} {{ team.teamName }}
            </option>
          </select>

          <!-- Auto-Populated Home Roster Preview -->
          <div v-if="homeRosterPreview" class="roster-preview-list">
            <div
              v-for="p in homeRosterPreview.players"
              :key="p.id"
              class="roster-preview-item"
            >
              <span>{{ p.name }}</span>
              <span class="hdcp-pill">Hdcp: {{ p.handicap }}</span>
            </div>
            <div class="preview-total-row">
              <span>Total Handicap:</span>
              <strong>{{ homeTotalHdcp }}</strong>
            </div>
          </div>
        </div>

        <!-- Away Team Picker -->
        <div class="team-picker-card">
          <h4>Away Team</h4>
          <select v-model="selectedAwayTeam" class="team-dropdown">
            <option
              v-for="team in leagueRosters"
              :key="`away-${team.teamNumber}`"
              :value="team.teamNumber"
              :disabled="team.teamNumber === selectedHomeTeam"
            >
              #{{ team.teamNumber }} {{ team.teamName }}
            </option>
          </select>

          <!-- Auto-Populated Away Roster Preview -->
          <div v-if="awayRosterPreview" class="roster-preview-list">
            <div
              v-for="p in awayRosterPreview.players"
              :key="p.id"
              class="roster-preview-item"
            >
              <span>{{ p.name }}</span>
              <span class="hdcp-pill">Hdcp: {{ p.handicap }}</span>
            </div>
            <div class="preview-total-row">
              <span>Total Handicap:</span>
              <strong>{{ awayTotalHdcp }}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Handicap Differential Callout -->
      <div class="diff-summary-banner">
        <span v-if="hdcpDiff.homeHandicapPoints > 0">
          Home receives <strong>+{{ hdcpDiff.homeHandicapPoints }}</strong> handicap points per round.
        </span>
        <span v-else-if="hdcpDiff.awayHandicapPoints > 0">
          Away receives <strong>+{{ hdcpDiff.awayHandicapPoints }}</strong> handicap points per round.
        </span>
        <span v-else>
          Even match — No handicap differential awarded.
        </span>
      </div>

      <div class="guard-modal-actions">
        <button type="button" class="btn-cancel-claim" @click="emit('close')">
          <span>Cancel</span>
        </button>
        <button type="button" class="btn-submit-guard" @click="handleCreate">
          <Check :size="14" />
          <span>Create Official Scoresheet</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.date-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.date-input {
  flex: 1;
  margin-bottom: 0;
}

.preview-total-row {
  display: flex;
  justify-content: space-between;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 6px;
  margin-top: 4px;
  font-size: 12px;
  color: #f8fafc;
}

.diff-summary-banner {
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.35);
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  color: #67e8f9;
  text-align: center;
  margin-bottom: 20px;
}
</style>
