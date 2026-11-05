<script setup lang="ts">
/**
 * @file ChampsMatrixView.vue
 * @description The Full 4-Round League Match Sheet Matrix.
 * Faithfully mirrors the layout and arithmetic of the official Champ's 8-Ball League paper sheet,
 * augmented with real-time automatic handicap bonus calculation, round tallies, and signature blocks.
 * Supports responsive mobile single-round carousel or full 4-round desktop matrix.
 */

import { ref, computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import {
  PenTool,
  CheckCircle,
  PlusCircle,
  Sliders,
  ArrowRightLeft,
  UserCheck,
  Users,
} from 'lucide-vue-next';
import ChampsCaptainStatusBar from './ChampsCaptainStatusBar.vue';
import ChampsViewModeBanner from './ChampsViewModeBanner.vue';
import ChampsScoreCell from './ChampsScoreCell.vue';
import ChampsChangingOfTheGuardModal from './ChampsChangingOfTheGuardModal.vue';
import ChampsRoundLineupAdjusterModal from './ChampsRoundLineupAdjusterModal.vue';
import ChampsNewSheetModal from './ChampsNewSheetModal.vue';
import ChampsMidMatchSubModal from './ChampsMidMatchSubModal.vue';
import ChampsPromoteSubModal from './ChampsPromoteSubModal.vue';
import ChampsLineupApprovalModal from './ChampsLineupApprovalModal.vue';
import ChampsLineupManager from './ChampsLineupManager.vue';
import './champsMatrix.css';
import './champsCaptains.css';

const props = withDefaults(defineProps<{ readOnly?: boolean }>(), { readOnly: false });
const emit = defineEmits<{
  (e: 'openSignature', team: 'home' | 'away'): void;
  (e: 'openTeamPicker'): void;
}>();

const store = useChampsLeagueStore();
const { isCaptain, isViewingOwnTable, hasSession } = useChampsSession();
const sheet = computed(() => store.activeSheet);
const venueTableCount = computed(() => store.venueTableCount);

/**
 * Historical review or spectator lock:
 * When viewing historical archives or in readOnly mode, scoring and lineup actions are disabled.
 * When a session exists, only the designated table captain can mutate scores and lineups.
 */
const isEffectiveReadOnly = computed(() => {
  if (props.readOnly || store.isHistoricalView) return true;
  if (hasSession.value) {
    return !isCaptain.value || !isViewingOwnTable.value;
  }
  return false;
});

// Modal control states
const isGuardModalOpen = ref<boolean>(false);
const isRoundAdjustOpen = ref<boolean>(false);
const isNewSheetOpen = ref<boolean>(false);
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);
const isLineupManagerOpen = ref<boolean>(false);
const adjustingRoundNumber = ref<number>(1);
const subTargetTeam = ref<'home' | 'away'>('home');

function handleTableChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  const num = Number(target.value);
  if (num && !isNaN(num)) {
    store.setSheetTableNumber(num);
  }
}

function openRoundAdjust(roundNumber: number): void {
  adjustingRoundNumber.value = roundNumber;
  isRoundAdjustOpen.value = true;
}

function openMidMatchSub(roundNumber: number, team: 'home' | 'away'): void {
  adjustingRoundNumber.value = roundNumber;
  subTargetTeam.value = team;
  isMidMatchSubOpen.value = true;
}

function openPromoteSub(team: 'home' | 'away'): void {
  subTargetTeam.value = team;
  isPromoteSubOpen.value = true;
}

const selectedMobileRound = ref<number | 'ALL'>(0);

const displayedRounds = computed(() => {
  if (selectedMobileRound.value === 'ALL') {
    return sheet.value.rounds.map((round, rIdx) => ({ round, rIdx }));
  }
  const idx = typeof selectedMobileRound.value === 'number' ? selectedMobileRound.value : 0;
  const target = sheet.value.rounds[idx];
  return target ? [{ round: target, rIdx: idx }] : [];
});

function getPlayer(team: 'home' | 'away', index: number) {
  const target = team === 'home' ? sheet.value.homeTeam : sheet.value.awayTeam;
  return target.players[index] || { name: 'Player', handicap: 5 };
}

function handleRackClick(roundIndex: number, rackIndex: number) {
  if (isEffectiveReadOnly.value) return;
  store.selectRack(roundIndex, rackIndex);
}
</script>

<template>
  <div class="matrix-container">
    <!-- Persistent View Mode & Device Authorization Banner -->
    <ChampsViewModeBanner @open-team-picker="emit('openTeamPicker')" />

    <!-- Paper-Style Top Header Banner -->
    <div class="sheet-header">
      <div class="header-inputs-cluster">
        <div class="date-field">
          <label>Date:</label>
          <input v-model="sheet.date" type="date" class="date-input" :disabled="isEffectiveReadOnly" />
        </div>
        <div class="table-field">
          <label>Table:</label>
          <select
            :value="sheet.tableNumber || 1"
            class="table-select-input"
            :disabled="isEffectiveReadOnly"
            title="Adjust table assignment for this match"
            @change="handleTableChange"
          >
            <option v-for="t in venueTableCount" :key="t" :value="t">Table {{ t }}</option>
          </select>
        </div>
      </div>

      <div class="title-block">
        <h2 class="league-title">{{ sheet.leagueTitle }}</h2>
        <span class="sheet-subtitle">Official 3-Player · 4-Round · 10-Point Match Sheet</span>
      </div>

      <div class="status-indicator">
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet"
          title="Start new official scoresheet with automatically populated rosters & handicaps"
          @click="isNewSheetOpen = true"
        >
          <PlusCircle :size="14" />
          <span>New Match</span>
        </button>
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet btn-promote-action"
          title="Promote a substitute to official permanent roster and record dues adjustment"
          @click="openPromoteSub('home')"
        >
          <UserCheck :size="14" />
          <span>Promote Sub</span>
        </button>
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet btn-lineup-action"
          :class="{ active: isLineupManagerOpen }"
          title="Open or close the Team Lineups & Starters manager"
          @click="isLineupManagerOpen = !isLineupManagerOpen"
        >
          <Users :size="14" />
          <span>{{ isLineupManagerOpen ? 'Hide Lineups' : 'Lineups' }}</span>
        </button>
        <span
          v-if="isEffectiveReadOnly"
          class="status-pill read-only-pill"
        >
          {{ store.isHistoricalView ? 'Archive Review' : 'Spectator Mode' }}
        </span>
        <span
          class="status-pill"
          :class="sheet.status"
        >
          {{ sheet.status === 'signed' ? 'Official · Signed' : sheet.status === 'completed' ? 'All Racks Scored' : 'In Progress' }}
        </span>
      </div>
    </div>

    <!-- Master Dual-Captain Connection & Authorization Bar -->
    <ChampsCaptainStatusBar
      :read-only="isEffectiveReadOnly"
      @open-changing-of-the-guard="isGuardModalOpen = true"
      @open-team-picker="emit('openTeamPicker')"
    />

    <!-- Prominent Lineup Reorder Dual-Captain Approval Banner -->
    <ChampsLineupApprovalModal
      @open-signature="(team) => emit('openSignature', team)"
    />

    <!-- Expandable Team Lineups & Starters Manager Drawer -->
    <div v-if="isLineupManagerOpen" class="matrix-lineup-drawer-wrap">
      <ChampsLineupManager />
    </div>

    <!-- Team Rosters & Total Handicap Summary Strip -->
    <div class="teams-strip">
      <div class="team-meta home">
        <input
          v-model="sheet.homeTeam.name"
          class="team-name-input"
          placeholder="Home Team Name"
          :disabled="isEffectiveReadOnly"
        />
        <div class="handicap-total-box">
          <span class="label">Team Total Handicap:</span>
          <span class="value">{{ sheet.homeTotalHandicap }}</span>
        </div>
      </div>

      <div class="vs-divider">
        <span>VS</span>
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-lineup-toggle"
          :class="{ active: isLineupManagerOpen }"
          title="Toggle Team Lineup Manager"
          @click="isLineupManagerOpen = !isLineupManagerOpen"
        >
          <Users :size="12" />
          <span>{{ isLineupManagerOpen ? 'Close Lineups' : 'Lineups' }}</span>
        </button>
        <div v-if="sheet.rounds[0].awayHandicapPoints > 0" class="hdcp-diff-callout away">
          Away receives +{{ sheet.rounds[0].awayHandicapPoints }} / round
        </div>
        <div v-else-if="sheet.rounds[0].homeHandicapPoints > 0" class="hdcp-diff-callout home">
          Home receives +{{ sheet.rounds[0].homeHandicapPoints }} / round
        </div>
      </div>

      <div class="team-meta away">
        <input
          v-model="sheet.awayTeam.name"
          class="team-name-input"
          placeholder="Away Team Name"
          :disabled="isEffectiveReadOnly"
        />
        <div class="handicap-total-box">
          <span class="label">Team Total Handicap:</span>
          <span class="value">{{ sheet.awayTotalHandicap }}</span>
        </div>
      </div>
    </div>

    <!-- Mobile Round Switcher Bar (<768px Viewport) -->
    <div class="mobile-round-bar" role="tablist" aria-label="Select Round to View">
      <button
        v-for="(r, idx) in sheet.rounds"
        :key="`round-tab-${idx}`"
        type="button"
        role="tab"
        :aria-selected="selectedMobileRound === idx"
        class="round-tab-btn"
        :class="{ active: selectedMobileRound === idx }"
        @click="selectedMobileRound = idx"
      >
        <span>Round {{ r.roundNumber }}</span>
        <span class="round-tab-score">
          {{ r.homeTotalRoundPoints }} - {{ r.awayTotalRoundPoints }}
        </span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="selectedMobileRound === 'ALL'"
        class="round-tab-btn"
        :class="{ active: selectedMobileRound === 'ALL' }"
        @click="selectedMobileRound = 'ALL'"
      >
        <span>All 4</span>
        <span class="round-tab-score">Full View</span>
      </button>
    </div>

    <!-- 4 Round Grid Blocks -->
    <div class="rounds-stack">
      <div
        v-for="{ round, rIdx } in displayedRounds"
        :key="`round-${round.roundNumber}`"
        class="round-block"
      >
        <!-- Round Action & Break Indicator Header Bar -->
        <div class="round-block-bar">
          <div class="round-num-title">
            <span class="round-label">Round {{ round.roundNumber }}</span>
            <span class="break-notice">
              {{ round.homeBreaks ? `${sheet.homeTeam.name} Breaks` : `${sheet.awayTeam.name} Breaks` }}
            </span>
          </div>
          <div class="round-actions-group">
            <button
              v-if="!isEffectiveReadOnly"
              type="button"
              class="btn-round-adjust-lineup"
              :title="`Adjust player pairings for Round ${round.roundNumber} with dual captain approval`"
              @click="openRoundAdjust(round.roundNumber)"
            >
              <Sliders :size="13" />
              <span>Pairings</span>
            </button>
            <button
              v-if="!isEffectiveReadOnly"
              type="button"
              class="btn-round-adjust-lineup btn-sub-action"
              :title="`Mid-match player substitution starting Round ${round.roundNumber} forward (e.g. late arrival or emergency)`"
              @click="openMidMatchSub(round.roundNumber, 'home')"
            >
              <ArrowRightLeft :size="13" />
              <span>Sub Player</span>
            </button>
          </div>
        </div>

        <!-- Home Half Table -->
        <div class="round-half home-half">
          <div class="half-header">
            <span class="role-tag">{{ round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
            <span class="col-hdcp">Handicap</span>
            <span class="col-pts">Points</span>
            <span class="col-badges">10-0 · ERO · 8OB</span>
          </div>

          <div
            v-for="(matchup, mIdx) in round.matchups"
            :key="`home-${rIdx}-${mIdx}`"
            class="matchup-row"
            :class="{ active: store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx }"
            @click="handleRackClick(rIdx, mIdx)"
          >
            <div class="player-col">
              <span class="player-name">{{ getPlayer('home', matchup.homePlayerIndex).name }}</span>
            </div>
            <div class="hdcp-col">
              {{ getPlayer('home', matchup.homePlayerIndex).handicap }}
            </div>
            <div class="score-col">
              <ChampsScoreCell
                :score="matchup.homeScore"
                team="home"
                :read-only="isEffectiveReadOnly"
                :is-active="store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx"
                @click="handleRackClick(rIdx, mIdx)"
              />
            </div>
            <div class="badges-col">
              <span v-if="matchup.homeBadges.isTenZero" class="mini-badge ten">10-0</span>
              <span v-if="matchup.homeBadges.isERO" class="mini-badge ero">ERO</span>
              <span v-if="matchup.homeBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
            </div>
          </div>

          <!-- Round Footer -->
          <div class="round-footer home-footer">
            <div class="hdcp-bonus" v-if="round.homeHandicapPoints > 0">
              +{{ round.homeHandicapPoints }} Handicap
            </div>
            <div class="round-points-tally">
              <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
              <span class="tally-score" :class="{ winner: round.winner === 'home' }">
                {{ round.homeTotalRoundPoints }}
              </span>
            </div>
          </div>
        </div>

        <!-- Away Half Table -->
        <div class="round-half away-half">
          <div class="half-header">
            <span class="role-tag">{{ !round.homeBreaks ? 'Break | Lineup' : 'Rack | Match' }}</span>
            <span class="col-hdcp">Handicap</span>
            <span class="col-pts">Points</span>
            <span class="col-badges">10-0 · ERO · 8OB</span>
          </div>

          <div
            v-for="(matchup, mIdx) in round.matchups"
            :key="`away-${rIdx}-${mIdx}`"
            class="matchup-row"
            :class="{ active: store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx }"
            @click="handleRackClick(rIdx, mIdx)"
          >
            <div class="player-col">
              <span class="player-name">{{ getPlayer('away', matchup.awayPlayerIndex).name }}</span>
            </div>
            <div class="hdcp-col">
              {{ getPlayer('away', matchup.awayPlayerIndex).handicap }}
            </div>
            <div class="score-col">
              <ChampsScoreCell
                :score="matchup.awayScore"
                team="away"
                :read-only="isEffectiveReadOnly"
                :is-active="store.activeRackSelection?.roundIndex === rIdx && store.activeRackSelection?.rackIndex === mIdx"
                @click="handleRackClick(rIdx, mIdx)"
              />
            </div>
            <div class="badges-col">
              <span v-if="matchup.awayBadges.isTenZero" class="mini-badge ten">10-0</span>
              <span v-if="matchup.awayBadges.isERO" class="mini-badge ero">ERO</span>
              <span v-if="matchup.awayBadges.isEightBallBreak" class="mini-badge eight">8OB</span>
            </div>
          </div>

          <!-- Round Footer -->
          <div class="round-footer away-footer">
            <div class="hdcp-bonus" v-if="round.awayHandicapPoints > 0">
              +{{ round.awayHandicapPoints }} Handicap
            </div>
            <div class="round-points-tally">
              <span class="tally-label">Round {{ round.roundNumber }} Points:</span>
              <span class="tally-score" :class="{ winner: round.winner === 'away' }">
                {{ round.awayTotalRoundPoints }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Match Summary & Dual Captain Signatures Footer -->
    <div class="match-summary-footer">
      <div class="summary-half home-summary">
        <div class="totals-grid">
          <div class="total-row"><span class="label">Total Match Points:</span><span class="total-val">{{ sheet.totalMatchPoints.home }}</span></div>
          <div class="total-row"><span class="label">Total Round Wins:</span><span class="total-val">{{ sheet.totalRoundWins.home }}</span></div>
        </div>

        <div class="signature-box" :class="{ 'read-only': isEffectiveReadOnly }" @click="!isEffectiveReadOnly && emit('openSignature', 'home')">
          <div class="sig-label">Home Captain Signature</div>
          <div v-if="sheet.homeCaptainSignature" class="signed-display">
            <CheckCircle class="w-4 h-4 text-emerald-400" />
            <span>{{ sheet.homeCaptainSignature.startsWith('data:') ? 'Signature Verified' : sheet.homeCaptainSignature }}</span>
          </div>
          <div v-else class="unsigned-cta">
            <PenTool class="w-4 h-4" />
            <span>{{ isEffectiveReadOnly ? 'Awaiting Signature' : 'Click to Sign' }}</span>
          </div>
        </div>
      </div>

      <div class="summary-half away-summary">
        <div class="totals-grid">
          <div class="total-row"><span class="label">Total Match Points:</span><span class="total-val">{{ sheet.totalMatchPoints.away }}</span></div>
          <div class="total-row"><span class="label">Total Round Wins:</span><span class="total-val">{{ sheet.totalRoundWins.away }}</span></div>
        </div>

        <div class="signature-box" :class="{ 'read-only': isEffectiveReadOnly }" @click="!isEffectiveReadOnly && emit('openSignature', 'away')">
          <div class="sig-label">Away Captain Signature</div>
          <div v-if="sheet.awayCaptainSignature" class="signed-display">
            <CheckCircle class="w-4 h-4 text-emerald-400" />
            <span>{{ sheet.awayCaptainSignature.startsWith('data:') ? 'Signature Verified' : sheet.awayCaptainSignature }}</span>
          </div>
          <div v-else class="unsigned-cta">
            <PenTool class="w-4 h-4" />
            <span>{{ isEffectiveReadOnly ? 'Awaiting Signature' : 'Click to Sign' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Printable Scorecard Branding Footer -->
    <div class="print-brand-tag">
      TableRun • ASTP - Another Stolen Thunda Product
    </div>

    <!-- Modals: Changing of the Guard, Round Lineup Adjuster, and New Sheet -->
    <ChampsChangingOfTheGuardModal :is-open="isGuardModalOpen" @close="isGuardModalOpen = false" />
    <ChampsRoundLineupAdjusterModal :is-open="isRoundAdjustOpen" :round-number="adjustingRoundNumber" @close="isRoundAdjustOpen = false" />
    <ChampsNewSheetModal :is-open="isNewSheetOpen" @close="isNewSheetOpen = false" />
    <ChampsMidMatchSubModal :is-open="isMidMatchSubOpen" :team-side="subTargetTeam" :team-name="subTargetTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name" @close="isMidMatchSubOpen = false" />
    <ChampsPromoteSubModal :is-open="isPromoteSubOpen" :team-side="subTargetTeam" :team-name="subTargetTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name" @close="isPromoteSubOpen = false" />
  </div>
</template>
