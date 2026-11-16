<script setup lang="ts">
/**
 * @file ChampsNewSheetModal.vue
 * @description Modal for starting a new official Champ's 8-Ball League scoresheet.
 *
 * Implements the user requirement:
 * "when starting a new scoresheet all the league stats/handicaps should be automatical populate
 * (correct team/handicap vs correct team/handicap"
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed, watch } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import {
  getLeagueTeamRosters,
  getTeamRosterSelectionPool,
  type SelectableRosterPlayer,
} from '../engine/champsRosterPopulationEngine';
import { calculateHandicapPoints } from '../engine/champsLeagueEngine';
import type { LeaguePlayer } from '../types';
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
const venueTableCount = computed(() => store.venueTableCount);
const leagueRosters = getLeagueTeamRosters();

const selectedHomeTeam = ref<number>(6); // Default: Da Pooligans
const selectedAwayTeam = ref<number>(7); // Default: Alpha Cues
const matchDate = ref<string>(new Date().toISOString().split('T')[0]);
const selectedTable = ref<number>(1);

// Pools of all members and subs
const homePool = computed(() => getTeamRosterSelectionPool(selectedHomeTeam.value));
const awayPool = computed(() => getTeamRosterSelectionPool(selectedAwayTeam.value));

// Lineup slot selections
const homeSlots = ref<[string, string, string]>(['', '', '']);
const awaySlots = ref<[string, string, string]>(['', '', '']);

// Pre-fill starting 3 when team changes
watch(
  () => selectedHomeTeam.value,
  () => {
    const p = homePool.value.allSelectable;
    homeSlots.value = [p[0]?.name || '', p[1]?.name || '', p[2]?.name || ''];
  },
  { immediate: true },
);

watch(
  () => selectedAwayTeam.value,
  () => {
    const p = awayPool.value.allSelectable;
    awaySlots.value = [p[0]?.name || '', p[1]?.name || '', p[2]?.name || ''];
  },
  { immediate: true },
);

function resolvePlayer(pool: SelectableRosterPlayer[], name: string, fallbackIdx: number): LeaguePlayer {
  const match = pool.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (match) {
    return {
      id: match.id,
      name: match.name,
      handicap: match.handicap,
      isSub: match.isSub,
    };
  }
  return {
    id: `player-${fallbackIdx}`,
    name: name || `Shooter ${fallbackIdx}`,
    handicap: 7,
  };
}

// Live computed starting rosters
const homeRosterPlayers = computed<[LeaguePlayer, LeaguePlayer, LeaguePlayer]>(() => [
  resolvePlayer(homePool.value.allSelectable, homeSlots.value[0], 1),
  resolvePlayer(homePool.value.allSelectable, homeSlots.value[1], 2),
  resolvePlayer(homePool.value.allSelectable, homeSlots.value[2], 3),
]);

const awayRosterPlayers = computed<[LeaguePlayer, LeaguePlayer, LeaguePlayer]>(() => [
  resolvePlayer(awayPool.value.allSelectable, awaySlots.value[0], 1),
  resolvePlayer(awayPool.value.allSelectable, awaySlots.value[1], 2),
  resolvePlayer(awayPool.value.allSelectable, awaySlots.value[2], 3),
]);

// Live computed handicaps & differential
const homeTotalHdcp = computed(() => {
  return homeRosterPlayers.value.reduce((sum, p) => sum + p.handicap, 0);
});

const awayTotalHdcp = computed(() => {
  return awayRosterPlayers.value.reduce((sum, p) => sum + p.handicap, 0);
});

const hdcpDiff = computed(() => {
  return calculateHandicapPoints(homeTotalHdcp.value, awayTotalHdcp.value);
});

const isOverwriteModalOpen = ref<boolean>(false);

const hasExistingScores = computed(() => {
  return store.activeSheet.rounds.some((r) =>
    r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null)
  );
});

/**
 * Creates the new scoresheet with automatically populated teams, handicaps, and rounds.
 */
function handleCreate(): void {
  if (hasExistingScores.value) {
    isOverwriteModalOpen.value = true;
  } else {
    executeCreate();
  }
}

function executeCreate(): void {
  store.startNewScoresheet(
    selectedHomeTeam.value,
    selectedAwayTeam.value,
    matchDate.value,
    homeRosterPlayers.value,
    awayRosterPlayers.value,
    undefined,
    undefined,
    selectedTable.value,
  );
  isOverwriteModalOpen.value = false;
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

      <!-- Match Date & Venue Table Selector -->
      <div class="date-table-duo-row">
        <div class="form-field-group">
          <label>Match Date</label>
          <div class="date-row">
            <Calendar :size="16" class="text-cyan-400" />
            <input v-model="matchDate" type="date" class="custom-name-input date-input" />
          </div>
        </div>

        <div class="form-field-group table-picker-group">
          <label>Venue Table</label>
          <select v-model.number="selectedTable" class="custom-name-input table-picker-select">
            <option v-for="t in venueTableCount" :key="t" :value="t">
              Table {{ t }}
            </option>
          </select>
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

          <!-- Auto-Populated Home Roster / Sub Selectors -->
          <div class="roster-preview-list">
            <div
              v-for="slotIdx in [0, 1, 2]"
              :key="`home-slot-${slotIdx}`"
              class="roster-preview-item slot-select-item"
            >
              <span class="slot-mini-label">Slot {{ slotIdx + 1 }}:</span>
              <select v-model="homeSlots[slotIdx]" class="slot-select-dropdown">
                <optgroup label="Official Team Members">
                  <option
                    v-for="m in homePool.members"
                    :key="`h-m-${m.name}`"
                    :value="m.name"
                  >
                    {{ m.name }} (Hdcp {{ m.handicap }})
                  </option>
                </optgroup>
                <optgroup label="Substitutes & Fill-Ins">
                  <option
                    v-for="s in homePool.subs"
                    :key="`h-s-${s.name}`"
                    :value="s.name"
                  >
                    {{ s.name }} [SUB] (Hdcp {{ s.handicap }})
                  </option>
                </optgroup>
              </select>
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

          <!-- Auto-Populated Away Roster / Sub Selectors -->
          <div class="roster-preview-list">
            <div
              v-for="slotIdx in [0, 1, 2]"
              :key="`away-slot-${slotIdx}`"
              class="roster-preview-item slot-select-item"
            >
              <span class="slot-mini-label">Slot {{ slotIdx + 1 }}:</span>
              <select v-model="awaySlots[slotIdx]" class="slot-select-dropdown">
                <optgroup label="Official Team Members">
                  <option
                    v-for="m in awayPool.members"
                    :key="`a-m-${m.name}`"
                    :value="m.name"
                  >
                    {{ m.name }} (Hdcp {{ m.handicap }})
                  </option>
                </optgroup>
                <optgroup label="Substitutes & Fill-Ins">
                  <option
                    v-for="s in awayPool.subs"
                    :key="`a-s-${s.name}`"
                    :value="s.name"
                  >
                    {{ s.name }} [SUB] (Hdcp {{ s.handicap }})
                  </option>
                </optgroup>
              </select>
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

      <!-- Overwrite Confirmation Modal -->
      <ConfirmModal
        :is-open="isOverwriteModalOpen"
        title="Overwrite Active Match Scoresheet?"
        message="An active match is already in progress with recorded scores on this table. Starting a new scoresheet will overwrite the active match. Do you want to proceed?"
        confirm-text="Overwrite Match"
        cancel-text="Keep Active Match"
        :is-destructive="true"
        @confirm="executeCreate"
        @cancel="isOverwriteModalOpen = false"
      />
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
