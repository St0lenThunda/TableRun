<script setup lang="ts">
/**
 * @file ChampsViewModeBanner.vue
 * @description Persistent View Mode & Device Authorization Banner for Champ's 8-Ball League.
 *
 * Implements explicit visual role clarity so poolside operators instantly know:
 * 1. What role this device holds (Captain, Player, Spectator, or Historical Review).
 * 2. Whether scoring and lineup changes are authorized or locked.
 * 3. Exactly how and where scores are entered on the match sheet.
 */

import { computed, ref } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import {
  ShieldCheck,
  Eye,
  User,
  RotateCcw,
  Users,
  ArrowLeft,
  Zap,
  Pencil,
} from 'lucide-vue-next';
import './champsCaptains.css';

const emit = defineEmits<{
  (e: 'openTeamPicker'): void;
}>();

const store = useChampsLeagueStore();
const {
  hasSession,
  isCaptain,
  isPlayer,
  sessionTeam,
  sessionPlayerName,
  myCaptainTableNumber,
  isViewingOwnTable,
  myCaptainFixtureId,
} = useChampsSession();

const activeSheet = computed(() => store.activeSheet);
const currentTable = computed(() => activeSheet.value.tableNumber || 1);

/**
 * Resolves the display role state of this device.
 */
const viewState = computed<'captain' | 'cross-table-spectator' | 'player' | 'historical' | 'unassigned-spectator'>(() => {
  if (store.isHistoricalView) return 'historical';
  if (!hasSession.value) return 'unassigned-spectator';
  if (isPlayer.value) return 'player';
  if (isCaptain.value && isViewingOwnTable.value) return 'captain';
  if (myCaptainFixtureId.value && !isViewingOwnTable.value) return 'cross-table-spectator';
  return 'unassigned-spectator';
});


const myTeamName = computed(() => {
  if (!sessionTeam.value) return '';
  return sessionTeam.value === 'home' ? activeSheet.value.homeTeam.name : activeSheet.value.awayTeam.name;
});

const headerText = computed(() => {
  const roleLabel =
    viewState.value === 'captain'
      ? '🛡️ Captain View'
      : viewState.value === 'player'
      ? '👤 Player View'
      : viewState.value === 'historical'
      ? '📜 Historical View'
      : '👁️ Spectator View';
  const parts = [roleLabel];
  if (myTeamName.value) parts.push(myTeamName.value);
  if (sessionPlayerName.value) parts.push(sessionPlayerName.value);
  return parts.join(' • ');
});

const isExpanded = ref(false);
function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
}

function handleReturnToMyTable(): void {
  if (myCaptainFixtureId.value) {
    store.switchActiveFixture(myCaptainFixtureId.value);
  }
}
</script>

<template>
  <div
    class="champs-view-mode-banner"
    :class="[viewState, { 'is-collapsed': !isExpanded }]"
    role="status"
    aria-live="polite"
  >
    <button
      type="button"
      class="banner-collapsed-header"
      :aria-expanded="isExpanded"
      @click="toggleExpanded"
    >
      <span class="banner-collapsed-title">{{ headerText }}</span>
      <span class="banner-collapsed-right">
        <span class="auth-pill" :class="viewState === 'captain' || store.isScorebookEditUnlocked ? 'authorized' : 'locked'">
          {{ store.isScorebookEditUnlocked ? 'Edit Unlocked' : viewState === 'captain' ? 'Authorized' : 'Read-Only' }}
        </span>
        <span class="banner-chevron" aria-hidden="true">{{ isExpanded ? '▼' : '▶' }}</span>
      </span>
    </button>

    <!-- Surface Edit & Return shortcuts immediately when reviewing historical/other-team sheets -->
    <div v-if="viewState === 'historical' || store.historicalReturnSheet" class="banner-actions-cluster" style="padding: 4px 8px 6px;">
      <button
        v-if="!store.isScorebookEditUnlocked"
        type="button"
        class="banner-action-btn outline"
        @click="store.unlockSheetForEditing()"
      >
        <Pencil :size="14" />
        <span>Edit Sheet</span>
      </button>
      <button
        type="button"
        class="banner-action-btn primary"
        @click="store.exitHistoricalView"
      >
        <RotateCcw :size="14" />
        <span>Return to Live Match</span>
      </button>
    </div>

    <div v-show="isExpanded" class="banner-main-row">
      <!-- Left: Icon & Role Badge Cluster -->
      <div class="banner-identity-cluster">
        <!-- 1. Captain View -->
        <template v-if="viewState === 'captain'">
          <div class="banner-icon-badge captain">
            <ShieldCheck :size="18" class="text-cyan-400" />
          </div>
          <div class="banner-text-block">
            <div class="banner-headline">
              <span class="role-pill-badge captain">🛡️ CAPTAIN VIEW</span>
              <strong class="headline-entity">{{ myTeamName }} ({{ sessionPlayerName }})</strong>
              <span class="auth-pill authorized">Scoring Authorized</span>
            </div>
            <p class="banner-explainer">
              Authorized for Table {{ currentTable }}: Tap any rack row below to open the quick-score pad.
            </p>
          </div>
        </template>

        <!-- 2. Cross-Table Spectator View (Captain visiting another table) -->
        <template v-else-if="viewState === 'cross-table-spectator'">
          <div class="banner-icon-badge spectator">
            <Eye :size="18" class="text-amber-400" />
          </div>
          <div class="banner-text-block">
            <div class="banner-headline">
              <span class="role-pill-badge spectator">👁️ SPECTATOR VIEW</span>
              <strong class="headline-entity">Viewing Table {{ currentTable }} (Read-Only)</strong>
              <span class="auth-pill locked">Scoring Locked</span>
            </div>
            <p class="banner-explainer">
              You are Captain of {{ myTeamName }} on Table {{ myCaptainTableNumber }}. Only captains of Table {{ currentTable }} can score this match.
            </p>
          </div>
        </template>

        <!-- 3. Player View -->
        <template v-else-if="viewState === 'player'">
          <div class="banner-icon-badge player">
            <User :size="18" class="text-sky-400" />
          </div>
          <div class="banner-text-block">
            <div class="banner-headline">
              <span class="role-pill-badge player">👤 PLAYER VIEW</span>
              <strong class="headline-entity">{{ sessionPlayerName }} • {{ myTeamName }}</strong>
              <span class="auth-pill locked">Read-Only</span>
            </div>
            <p class="banner-explainer">
              Viewing Table {{ currentTable }} scorecard. Individual schedule & lineup stats update in real time.
            </p>
          </div>
        </template>

        <!-- 4. Historical Archive View -->
        <template v-else-if="viewState === 'historical'">
          <div class="banner-icon-badge historical">
            <RotateCcw :size="18" class="text-purple-400" />
          </div>
          <div class="banner-text-block">
            <div class="banner-headline">
              <span class="role-pill-badge historical">📜 HISTORICAL ARCHIVE</span>
              <strong class="headline-entity">Week {{ activeSheet.weekNumber || 'Archive' }} · Table {{ currentTable }}</strong>
              <span class="auth-pill locked">Finalized</span>
            </div>
            <p class="banner-explainer">
              Official signed scoresheet archive. Scores and signatures are sealed.
            </p>
          </div>
        </template>

        <!-- 5. Unassigned / Guest Spectator View -->
        <template v-else>
          <div class="banner-icon-badge spectator">
            <Eye :size="18" class="text-slate-400" />
          </div>
          <div class="banner-text-block">
            <div class="banner-headline">
              <span class="role-pill-badge unassigned">👁️ SPECTATOR VIEW</span>
              <strong class="headline-entity">Table {{ currentTable }}: {{ activeSheet.homeTeam.name }} vs {{ activeSheet.awayTeam.name }}</strong>
              <span class="auth-pill locked">Unassigned Device</span>
            </div>
            <p class="banner-explainer">
              Scores update live from Table {{ currentTable }}. Tap <em>Pick Team</em> to claim captaincy and score this match.
            </p>
          </div>
        </template>
      </div>

      <!-- Right: Action Shortcuts -->
      <div class="banner-actions-cluster">
        <button
          v-if="viewState === 'captain' || store.isScorebookEditUnlocked"
          type="button"
          class="banner-action-btn outline"
          title="Auto-fill inferred opponent scores across entered racks (<10 -> 10, 10 -> 0)"
          @click="store.autoFillOpponentScores(sessionTeam || 'home')"
        >
          <Zap :size="14" class="text-amber-400" />
          <span>Auto-Fill Opp</span>
        </button>

        <button
          v-if="viewState !== 'captain' && !store.isScorebookEditUnlocked"
          type="button"
          class="banner-action-btn outline"
          title="Unlock this past week or other team scoresheet for editing & cross-device sync"
          @click="store.unlockSheetForEditing()"
        >
          <Pencil :size="14" />
          <span>Edit Sheet</span>
        </button>

        <button
          v-if="viewState === 'historical' || store.historicalReturnSheet"
          type="button"
          class="banner-action-btn primary"
          title="Return to tonight's live match scorecard"
          @click="store.exitHistoricalView"
        >
          <RotateCcw :size="14" />
          <span>Return to Live Match</span>
        </button>

        <button
          v-else-if="viewState === 'cross-table-spectator'"
          type="button"
          class="banner-action-btn primary"
          title="Return to your assigned table match"
          @click="handleReturnToMyTable"
        >
          <ArrowLeft :size="14" />
          <span>Back to My Table {{ myCaptainTableNumber }}</span>
        </button>

        <button
          v-else
          type="button"
          class="banner-action-btn outline"
          :title="hasSession ? 'Switch team or captain role' : 'Select your team & claim captain scoring authority'"
          @click="emit('openTeamPicker')"
        >
          <Users :size="14" />
          <span>{{ hasSession ? 'Switch Role' : 'Claim Captain' }}</span>
        </button>
      </div>
    </div>

    <!-- Bottom Scoring Instruction Hint Ribbon -->
    <div v-show="isExpanded" class="banner-scoring-hint-ribbon">
      <Zap :size="13" class="text-amber-400" />
      <span v-if="viewState === 'captain'">
        <strong>Poolside Scoring:</strong> Tap any rack row below with the dashed <strong>[+ Score]</strong> box or pencil <strong>[✎ Edit]</strong> to enter points. Official captain signatures unlock at the end of the match after Round 4.
      </span>
      <span v-else>
        <strong>Live Scorecard:</strong> Real-time match scores sync automatically from poolside devices. Scoring is locked to Table {{ currentTable }}'s active team captains.
      </span>
    </div>
  </div>
</template>

