<script setup lang="ts">
/**
 * @file ChampsMatrixView.vue
 * @description The Full 4-Round League Match Sheet Matrix.
 * Faithfully mirrors the layout and arithmetic of the official Champ's 8-Ball League paper sheet,
 * augmented with real-time automatic handicap bonus calculation, round tallies, and signature blocks.
 * Supports responsive mobile single-round carousel or full 4-round desktop matrix.
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { PlusCircle, UserCheck, Users } from 'lucide-vue-next';

const { t } = useAppI18n();
import ChampsCaptainStatusBar from './ChampsCaptainStatusBar.vue';
import ChampsViewModeBanner from './ChampsViewModeBanner.vue';
import ChampsMatrixTeamsStrip from './ChampsMatrixTeamsStrip.vue';
import ChampsMatrixRoundCard from './ChampsMatrixRoundCard.vue';
import ChampsMatchSummaryFooter from './ChampsMatchSummaryFooter.vue';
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
  if (props.readOnly) return true;
  if (store.isScorebookEditUnlocked) return false;
  if (store.isHistoricalView) return true;
  if (hasSession.value) {
    return !isCaptain.value || !isViewingOwnTable.value;
  }
  return false;
});

/**
 * Captain signatures are ONLY certified at the end of the match once all 4 rounds (12 racks) are scored.
 */
const isMatchFinished = computed(() => {
  return (
    sheet.value.status === 'completed' ||
    sheet.value.status === 'signed' ||
    sheet.value.rounds.every((r) => r.matchups.every((m) => m.homeScore !== null && m.awayScore !== null))
  );
});

// Modal control states
const isGuardModalOpen = ref<boolean>(false);
const isRoundAdjustOpen = ref<boolean>(false);
const isNewSheetOpen = ref<boolean>(false);
const isMidMatchSubOpen = ref<boolean>(false);
const isPromoteSubOpen = ref<boolean>(false);
const isLineupManagerOpen = ref<boolean>(false);
const headerManualOverride = ref<boolean | null>(null);
const adjustingRoundNumber = ref<number>(1);
const subTargetTeam = ref<'home' | 'away'>('home');

const hasScoredRacks = computed(() =>
  sheet.value.rounds.some((r) => r.matchups.some((m) => m.homeScore !== null || m.awayScore !== null)),
);
const isSheetHeaderExpanded = computed(() =>
  headerManualOverride.value !== null ? headerManualOverride.value : !hasScoredRacks.value,
);
function toggleSheetHeader(): void {
  headerManualOverride.value = !isSheetHeaderExpanded.value;
}

function handleTableChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  const num = Number(target.value);
  if (num && !isNaN(num)) store.setSheetTableNumber(num);
}

function openRoundAdjust(roundNumber: number): void { adjustingRoundNumber.value = roundNumber; isRoundAdjustOpen.value = true; }
function openMidMatchSub(roundNumber: number, team: 'home' | 'away'): void { adjustingRoundNumber.value = roundNumber; subTargetTeam.value = team; isMidMatchSubOpen.value = true; }
function openPromoteSub(team: 'home' | 'away'): void { subTargetTeam.value = team; isPromoteSubOpen.value = true; }

const selectedMobileRound = ref<number | 'ALL'>(0);

const displayedRounds = computed(() => {
  if (selectedMobileRound.value === 'ALL') {
    return sheet.value.rounds.map((round, rIdx) => ({ round, rIdx }));
  }
  const idx = typeof selectedMobileRound.value === 'number' ? selectedMobileRound.value : 0;
  const target = sheet.value.rounds[idx];
  return target ? [{ round: target, rIdx: idx }] : [];
});

function handleRackClick(roundIndex: number, rackIndex: number) {
  if (isEffectiveReadOnly.value) return;
  store.selectRack(roundIndex, rackIndex);
}
</script>

<template>
  <div class="matrix-container">
    <!-- Persistent View Mode & Device Authorization Banner -->
    <ChampsViewModeBanner @open-team-picker="emit('openTeamPicker')" />

    <!-- Paper-Style Top Header Banner (Auto-collapses to Match HUD Pill once racks are scored) -->
    <div class="sheet-header-shell" :class="{ 'is-collapsed': !isSheetHeaderExpanded }">
      <button
        type="button"
        class="sheet-hud-toggle"
        :aria-expanded="isSheetHeaderExpanded"
        @click="toggleSheetHeader"
      >
        <span class="sheet-hud-summary">
          <span class="sheet-hud-table">{{ t('league.champs.matrix.tableShort', { table: sheet.tableNumber || 1 }) }}</span>
          <span class="sheet-hud-score">{{ sheet.totalMatchPoints.home }} - {{ sheet.totalMatchPoints.away }}</span>
          <span class="sheet-hud-title">{{ sheet.leagueTitle }}</span>
        </span>
        <span class="sheet-hud-right">
          <span class="status-pill" :class="sheet.status">
            {{ sheet.status === 'signed' ? t('league.champs.matrix.statusSigned') : sheet.status === 'completed' ? t('league.champs.matrix.statusCompleted') : t('league.champs.matrix.statusInProgress') }}
          </span>
          <span class="banner-chevron" aria-hidden="true">{{ isSheetHeaderExpanded ? '▼' : '▶' }}</span>
        </span>
      </button>

      <div v-show="isSheetHeaderExpanded" class="sheet-header">
      <div class="header-inputs-cluster">
        <div class="date-field">
          <label>{{ t('league.champs.matrix.dateLabel') }}</label>
          <input v-model="sheet.date" type="date" class="date-input" :disabled="isEffectiveReadOnly" />
        </div>
        <div class="table-field">
          <label>{{ t('league.champs.matrix.tableLabel') }}</label>
          <select
            :value="sheet.tableNumber || 1"
            class="table-select-input"
            :disabled="isEffectiveReadOnly"
            :title="t('league.champs.matrix.tableTitle')"
            @change="handleTableChange"
          >
            <option v-for="tNum in venueTableCount" :key="tNum" :value="tNum">{{ t('league.champs.matrix.tableOption', { table: tNum }) }}</option>
          </select>
        </div>
      </div>

      <div class="title-block">
        <h2 class="league-title">{{ sheet.leagueTitle }}</h2>
        <span class="sheet-subtitle">{{ t('league.champs.matrix.subtitle') }}</span>
      </div>

      <div class="status-indicator">
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet"
          :title="t('league.champs.matrix.newMatchTitle')"
          @click="isNewSheetOpen = true"
        >
          <PlusCircle :size="14" />
          <span>{{ t('league.champs.matrix.newMatchBtn') }}</span>
        </button>
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet btn-promote-action"
          :title="t('league.champs.matrix.promoteSubTitle')"
          @click="openPromoteSub('home')"
        >
          <UserCheck :size="14" />
          <span>{{ t('league.champs.matrix.promoteSubBtn') }}</span>
        </button>
        <button
          v-if="!isEffectiveReadOnly"
          type="button"
          class="btn-new-sheet btn-lineup-action"
          :class="{ active: isLineupManagerOpen }"
          :title="t('league.champs.matrix.lineupsTitle')"
          @click="isLineupManagerOpen = !isLineupManagerOpen"
        >
          <Users :size="14" />
          <span>{{ isLineupManagerOpen ? t('league.champs.matrix.hideLineups') : t('league.champs.matrix.lineups') }}</span>
        </button>
        <span
          v-if="isEffectiveReadOnly"
          class="status-pill read-only-pill"
        >
          {{ store.isHistoricalView ? t('league.champs.matrix.archiveReview') : t('league.champs.matrix.spectatorMode') }}
        </span>
        <span
          class="status-pill"
          :class="sheet.status"
        >
          {{ sheet.status === 'signed' ? t('league.champs.matrix.statusSigned') : sheet.status === 'completed' ? t('league.champs.matrix.statusCompleted') : t('league.champs.matrix.statusInProgress') }}
        </span>
      </div>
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
      @open-signature="(team: 'home' | 'away') => emit('openSignature', team)"
    />

    <!-- Expandable Team Lineups & Starters Manager Drawer -->
    <div v-if="isLineupManagerOpen" class="matrix-lineup-drawer-wrap">
      <ChampsLineupManager />
    </div>

    <!-- Team Rosters & Total Handicap Summary Strip -->
    <ChampsMatrixTeamsStrip
      :home-team="sheet.homeTeam"
      :away-team="sheet.awayTeam"
      :home-total-handicap="sheet.homeTotalHandicap"
      :away-total-handicap="sheet.awayTotalHandicap"
      :home-handicap-points="sheet.rounds[0]?.homeHandicapPoints || 0"
      :away-handicap-points="sheet.rounds[0]?.awayHandicapPoints || 0"
      :read-only="isEffectiveReadOnly"
      :is-lineup-manager-open="isLineupManagerOpen"
      @toggle-lineups="isLineupManagerOpen = !isLineupManagerOpen"
    />

    <!-- Mobile Round Switcher Bar (<768px Viewport) -->
    <div class="mobile-round-bar" role="tablist" :aria-label="t('league.champs.matrix.selectRoundAria')">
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
        <span>{{ t('league.champs.matrix.roundTab', { round: r.roundNumber }) }}</span>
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
        <span>{{ t('league.champs.matrix.all4') }}</span>
        <span class="round-tab-score">{{ t('league.champs.matrix.fullView') }}</span>
      </button>
    </div>

    <!-- 4 Round Grid Blocks -->
    <div class="rounds-stack">
      <ChampsMatrixRoundCard
        v-for="{ round, rIdx } in displayedRounds"
        :key="`round-${round.roundNumber}`"
        :round="round"
        :round-index="rIdx"
        :home-team="sheet.homeTeam"
        :away-team="sheet.awayTeam"
        :read-only="isEffectiveReadOnly"
        :active-rack-selection="store.activeRackSelection"
        @select-rack="handleRackClick"
        @adjust-lineup="openRoundAdjust"
        @sub-player="(rNum, side) => openMidMatchSub(rNum, side)"
      />
    </div>

    <!-- Official Match Summary & Dual Captain Signatures Footer (Certified at End of Match) -->
    <ChampsMatchSummaryFooter
      :sheet="sheet"
      :is-effective-read-only="isEffectiveReadOnly"
      :is-match-finished="isMatchFinished"
      :selected-mobile-round="selectedMobileRound"
      @open-signature="(team) => emit('openSignature', team)"
      @attest-paper="(team) => store.signSheet(team, t('league.champs.summaryFooter.paperAttestedValue'))"
      @submit-match="store.submitOfficialMatch()"
    />

    <!-- Printable Scorecard Branding Footer -->
    <div class="print-brand-tag">
      {{ t('league.champs.matrix.printBrand') }}
    </div>

    <!-- Modals: Changing of the Guard, Round Lineup Adjuster, and New Sheet -->
    <ChampsChangingOfTheGuardModal :is-open="isGuardModalOpen" @close="isGuardModalOpen = false" />
    <ChampsRoundLineupAdjusterModal :is-open="isRoundAdjustOpen" :round-number="adjustingRoundNumber" @close="isRoundAdjustOpen = false" />
    <ChampsNewSheetModal :is-open="isNewSheetOpen" @close="isNewSheetOpen = false" />
    <ChampsMidMatchSubModal :is-open="isMidMatchSubOpen" :team-side="subTargetTeam" :team-name="subTargetTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name" @close="isMidMatchSubOpen = false" />
    <ChampsPromoteSubModal :is-open="isPromoteSubOpen" :team-side="subTargetTeam" :team-name="subTargetTeam === 'home' ? sheet.homeTeam.name : sheet.awayTeam.name" @close="isPromoteSubOpen = false" />
  </div>
</template>
