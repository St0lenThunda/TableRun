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
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsSession } from '../composables/useChampsSession';
import { ShieldCheck, Eye, User, RotateCcw, Users, ArrowLeft, Zap, Pencil } from 'lucide-vue-next';
import './champsCaptains.css';

const emit = defineEmits<{ (e: 'openTeamPicker'): void }>();

const { t } = useAppI18n();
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
      ? t('league.champs.viewBanner.captainShort')
      : viewState.value === 'player'
      ? t('league.champs.viewBanner.playerShort')
      : viewState.value === 'historical'
      ? t('league.champs.viewBanner.historicalShort')
      : t('league.champs.viewBanner.spectatorShort');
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
          {{ store.isScorebookEditUnlocked ? t('league.champs.viewBanner.editUnlocked') : viewState === 'captain' ? t('league.champs.viewBanner.authorized') : t('league.champs.viewBanner.readOnly') }}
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
        <span>{{ t('league.champs.viewBanner.editSheet') }}</span>
      </button>
      <button
        type="button"
        class="banner-action-btn primary"
        @click="store.exitHistoricalView"
      >
        <RotateCcw :size="14" />
        <span>{{ t('league.champs.viewBanner.returnLiveMatch') }}</span>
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
              <span class="role-pill-badge captain">{{ t('league.champs.viewBanner.captainUpper') }}</span>
              <strong class="headline-entity">{{ myTeamName }} ({{ sessionPlayerName }})</strong>
              <span class="auth-pill authorized">{{ t('league.champs.viewBanner.scoringAuthorized') }}</span>
            </div>
            <p class="banner-explainer">
              {{ t('league.champs.viewBanner.captainExplainer', { table: currentTable }) }}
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
              <span class="role-pill-badge spectator">{{ t('league.champs.viewBanner.spectatorUpper') }}</span>
              <strong class="headline-entity">{{ t('league.champs.viewBanner.viewingTableReadOnly', { table: currentTable }) }}</strong>
              <span class="auth-pill locked">{{ t('league.champs.viewBanner.scoringLocked') }}</span>
            </div>
            <p class="banner-explainer">
              {{ t('league.champs.viewBanner.crossTableExplainer', { team: myTeamName, myTable: myCaptainTableNumber, table: currentTable }) }}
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
              <span class="role-pill-badge player">{{ t('league.champs.viewBanner.playerUpper') }}</span>
              <strong class="headline-entity">{{ sessionPlayerName }} • {{ myTeamName }}</strong>
              <span class="auth-pill locked">{{ t('league.champs.viewBanner.readOnly') }}</span>
            </div>
            <p class="banner-explainer">
              {{ t('league.champs.viewBanner.playerExplainer', { table: currentTable }) }}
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
              <span class="role-pill-badge historical">{{ t('league.champs.viewBanner.historicalUpper') }}</span>
              <strong class="headline-entity">{{ t('league.champs.viewBanner.weekArchiveTitle', { week: activeSheet.weekNumber || t('league.champs.viewBanner.archiveLabel'), table: currentTable }) }}</strong>
              <span class="auth-pill locked">{{ t('league.champs.viewBanner.finalized') }}</span>
            </div>
            <p class="banner-explainer">
              {{ t('league.champs.viewBanner.historicalExplainer') }}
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
              <span class="role-pill-badge unassigned">{{ t('league.champs.viewBanner.spectatorUpper') }}</span>
              <strong class="headline-entity">{{ t('league.champs.matrix.tableOption', { table: currentTable }) }}: {{ activeSheet.homeTeam.name }} vs {{ activeSheet.awayTeam.name }}</strong>
              <span class="auth-pill locked">{{ t('league.champs.viewBanner.unassignedDevice') }}</span>
            </div>
            <p class="banner-explainer">
              {{ t('league.champs.viewBanner.unassignedExplainerPre', { table: currentTable }) }}<em>{{ t('league.champs.roles.pickTeam') }}</em>{{ t('league.champs.viewBanner.unassignedExplainerPost') }}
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
          :title="t('league.champs.viewBanner.autoFillTitle')"
          @click="store.autoFillOpponentScores(sessionTeam || 'home')"
        >
          <Zap :size="14" class="text-amber-400" />
          <span>{{ t('league.champs.viewBanner.autoFillOpp') }}</span>
        </button>

        <button
          v-if="viewState !== 'captain' && !store.isScorebookEditUnlocked"
          type="button"
          class="banner-action-btn outline"
          :title="t('league.champs.viewBanner.editSheetTitle')"
          @click="store.unlockSheetForEditing()"
        >
          <Pencil :size="14" />
          <span>{{ t('league.champs.viewBanner.editSheet') }}</span>
        </button>

        <button
          v-if="viewState === 'historical' || store.historicalReturnSheet"
          type="button"
          class="banner-action-btn primary"
          :title="t('league.champs.viewBanner.returnLiveTitle')"
          @click="store.exitHistoricalView"
        >
          <RotateCcw :size="14" />
          <span>{{ t('league.champs.viewBanner.returnLiveMatch') }}</span>
        </button>

        <button
          v-else-if="viewState === 'cross-table-spectator'"
          type="button"
          class="banner-action-btn primary"
          :title="t('league.champs.viewBanner.backToMyTableTitle')"
          @click="handleReturnToMyTable"
        >
          <ArrowLeft :size="14" />
          <span>{{ t('league.champs.viewBanner.backToMyTable', { table: myCaptainTableNumber }) }}</span>
        </button>

        <button
          v-else
          type="button"
          class="banner-action-btn outline"
          :title="hasSession ? t('league.champs.viewBanner.switchRoleTitle') : t('league.champs.viewBanner.claimCaptainTitle')"
          @click="emit('openTeamPicker')"
        >
          <Users :size="14" />
          <span>{{ hasSession ? t('league.champs.roles.switchRole') : t('league.champs.roles.claimCaptain') }}</span>
        </button>
      </div>
    </div>

    <!-- Bottom Scoring Instruction Hint Ribbon -->
    <div v-show="isExpanded" class="banner-scoring-hint-ribbon">
      <Zap :size="13" class="text-amber-400" />
      <span v-if="viewState === 'captain'">
        <strong>{{ t('league.champs.viewBanner.hintCaptainStrong') }}</strong> {{ t('league.champs.viewBanner.hintCaptainPre') }} <strong>{{ t('league.champs.viewBanner.hintCaptainScore') }}</strong> {{ t('league.champs.viewBanner.hintCaptainMid') }} <strong>{{ t('league.champs.viewBanner.hintCaptainEdit') }}</strong> {{ t('league.champs.viewBanner.hintCaptainPost') }}
      </span>
      <span v-else>
        <strong>{{ t('league.champs.viewBanner.hintLiveStrong') }}</strong> {{ t('league.champs.viewBanner.hintLiveText', { table: currentTable }) }}
      </span>
    </div>
  </div>
</template>

