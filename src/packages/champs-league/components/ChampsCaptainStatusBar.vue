<script setup lang="ts">
/**
 * @file ChampsCaptainStatusBar.vue
 * @description Master Dual-Captain Connection & Authorization Bar for Champ's 8-Ball League.
 *
 * Implements:
 * 1. Mutual dual-captain connection: requires the first 2 players to claim captain (Home & Away)
 *    to assume authoritative control of the scoresheet.
 * 2. Real-time visual feedback: distinct emerald/amber badges indicating connection status.
 * 3. Changing of the Guard trigger: allows initiating a captain replacement if someone leaves early.
 *
 * All touch buttons adhere strictly to the >= 44px touch target guidelines.
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from '../composables/useChampsCaptains';
import { useChampsSession } from '../composables/useChampsSession';
import { ShieldCheck, ShieldAlert, UserCheck, RefreshCw, X, Check, LogOut } from 'lucide-vue-next';
import './champsCaptains.css';

const { t } = useAppI18n();

const props = withDefaults(
  defineProps<{
    readOnly?: boolean;
  }>(),
  {
    readOnly: false,
  },
);

const emit = defineEmits<{
  (e: 'openChangingOfTheGuard'): void;
  (e: 'openTeamPicker'): void;
}>();

const store = useChampsLeagueStore();
const {
  homeCaptain,
  awayCaptain,
  areCaptainsConnected,
  claim,
} = useChampsCaptains();
const { hasSession, clearSession } = useChampsSession();

// Claiming modal / dropdown state
const claimingTeam = ref<'home' | 'away' | null>(null);
const claimPlayerName = ref<string>('');
const isExpanded = ref(false);

function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
}

/**
 * Initiates the claiming flow for either Home or Away captain.
 *
 * @param team - 'home' or 'away'
 */
function startClaim(team: 'home'): void;
function startClaim(team: 'away'): void;
function startClaim(team: 'home' | 'away'): void {
  claimingTeam.value = team;
  const roster = team === 'home' ? store.activeSheet.homeTeam.players : store.activeSheet.awayTeam.players;
  // Pre-select first roster player
  claimPlayerName.value = roster[0]?.name || '';
}

/**
 * Submits the captain claim and establishes scoresheet control.
 */
function submitClaim(): void {
  if (claimingTeam.value && claimPlayerName.value.trim()) {
    claim(claimingTeam.value, claimPlayerName.value.trim());
    claimingTeam.value = null;
    claimPlayerName.value = '';
  }
}

/**
 * Cancels claiming.
 */
function cancelClaim(): void {
  claimingTeam.value = null;
  claimPlayerName.value = '';
}
</script>

<template>
  <div
    class="captain-status-bar"
    :class="{ 'is-collapsed': !isExpanded && !claimingTeam }"
    role="region"
    :aria-label="t('league.champs.captainBar.regionAria')"
  >
    <button
      type="button"
      class="captain-collapsed-toggle"
      :aria-expanded="isExpanded || !!claimingTeam"
      @click="toggleExpanded"
    >
      <span class="captain-collapsed-summary">
        <ShieldCheck v-if="areCaptainsConnected" :size="15" class="text-emerald-400" />
        <ShieldAlert v-else :size="15" class="text-amber-400" />
        <span>
          {{ t('league.champs.roles.home') }}: <strong>{{ homeCaptain?.name || t('league.champs.roles.unclaimed') }}</strong> · {{ t('league.champs.roles.away') }}: <strong>{{ awayCaptain?.name || t('league.champs.roles.unclaimed') }}</strong>
        </span>
      </span>
      <span class="captain-collapsed-right">
        <span class="captain-conn-badge" :class="areCaptainsConnected ? 'connected' : 'waiting'">
          {{ areCaptainsConnected ? t('league.champs.captainBar.connected') : t('league.champs.captainBar.waiting') }}
        </span>
        <span class="banner-chevron" aria-hidden="true">{{ isExpanded || claimingTeam ? '▼' : '▶' }}</span>
      </span>
    </button>

    <div v-show="isExpanded || !!claimingTeam" class="captain-status-bar-body">
      <!-- Home Captain Card -->
    <div class="captain-card home">
      <div v-if="homeCaptain" class="captain-pill home claimed">
        <ShieldCheck :size="18" class="text-cyan-400" />
        <div>
          <span class="captain-role-tag">{{ t('league.champs.roles.homeCaptain') }}</span>
          <div class="captain-name">{{ homeCaptain.name }}</div>
        </div>
      </div>
      <button
        v-else-if="!readOnly"
        type="button"
        class="btn-claim-captain"
        @click="startClaim('home')"
      >
        <UserCheck :size="16" />
        <span>{{ t('league.champs.captainBar.claimHome') }}</span>
      </button>
      <div v-else class="captain-pill home unclaimed">
        <ShieldAlert :size="16" class="text-slate-400" />
        <span class="text-xs text-slate-400">{{ t('league.champs.roles.captainUnclaimed') }}</span>
      </div>
    </div>

    <!-- Center Connection Hub & Changing of the Guard Trigger -->
    <div class="captain-center-hub">
      <div
        class="captain-conn-indicator"
        :class="{ waiting: !areCaptainsConnected }"
      >
        <ShieldCheck v-if="areCaptainsConnected" :size="14" />
        <ShieldAlert v-else :size="14" />
        <span>
          {{ areCaptainsConnected ? t('league.champs.captainBar.dualConnected') : t('league.champs.captainBar.waitingCaptains') }}
        </span>
      </div>

      <!-- Changing of the Guard Action (Captains) vs Switch Profile (Players) -->
      <button
        v-if="!readOnly"
        type="button"
        class="btn-changing-guard"
        :title="t('league.champs.captainBar.changingOfGuardTitle')"
        @click="emit('openChangingOfTheGuard')"
      >
        <RefreshCw :size="13" />
        <span>{{ t('league.champs.captainBar.changingOfGuard') }}</span>
      </button>
      <button
        v-else
        type="button"
        class="btn-changing-guard"
        :title="t('league.champs.captainBar.switchProfileTitle')"
        @click="emit('openTeamPicker')"
      >
        <RefreshCw :size="13" />
        <span>{{ t('league.champs.roles.switchProfile') }}</span>
      </button>

      <!-- Unassign / Sign Out Trigger -->
      <button
        v-if="hasSession"
        type="button"
        class="btn-unassign-guard"
        :title="t('league.champs.captainBar.unassignTitle')"
        @click="clearSession(true)"
      >
        <LogOut :size="13" class="text-rose-400" />
        <span>{{ t('league.champs.captainBar.unassignDevice') }}</span>
      </button>
    </div>

    <!-- Away Captain Card -->
    <div class="captain-card away">
      <div v-if="awayCaptain" class="captain-pill away claimed">
        <ShieldCheck :size="18" class="text-amber-400" />
        <div>
          <span class="captain-role-tag">{{ t('league.champs.roles.awayCaptain') }}</span>
          <div class="captain-name">{{ awayCaptain.name }}</div>
        </div>
      </div>
      <button
        v-else-if="!readOnly"
        type="button"
        class="btn-claim-captain"
        @click="startClaim('away')"
      >
        <UserCheck :size="16" />
        <span>{{ t('league.champs.captainBar.claimAway') }}</span>
      </button>
      <div v-else class="captain-pill away unclaimed">
        <ShieldAlert :size="16" class="text-slate-400" />
        <span class="text-xs text-slate-400">{{ t('league.champs.roles.captainUnclaimed') }}</span>
      </div>
    </div>
    </div>

    <!-- Inline Quick Claim Dialog (Teleported or overlaid) -->
    <div
      v-if="claimingTeam"
      class="claim-inline-backdrop"
      @click.self="cancelClaim"
    >
      <div class="claim-dialog-box">
        <h4>{{ t('league.champs.captainBar.claimTitle', { side: claimingTeam === 'home' ? t('league.champs.roles.home') : t('league.champs.roles.away') }) }}</h4>
        <p class="claim-subtext">
          {{ t('league.champs.captainBar.claimSubtext', { team: claimingTeam === 'home' ? store.activeSheet.homeTeam.name : store.activeSheet.awayTeam.name }) }}
        </p>

        <div class="roster-quick-pick">
          <button
            v-for="p in (claimingTeam === 'home' ? store.activeSheet.homeTeam.players : store.activeSheet.awayTeam.players)"
            :key="p.id"
            type="button"
            class="pick-player-btn"
            :class="{ active: claimPlayerName === p.name }"
            @click="claimPlayerName = p.name"
          >
            {{ p.name }} ({{ p.handicap }})
          </button>
        </div>

        <input
          v-model="claimPlayerName"
          class="custom-name-input"
          :placeholder="t('league.champs.captainBar.customNamePlaceholder')"
        />

        <div class="claim-dialog-actions">
          <button type="button" class="btn-cancel-claim" @click="cancelClaim">
            <X :size="14" />
            <span>{{ t('common.cancel') }}</span>
          </button>
          <button
            type="button"
            class="btn-confirm-claim"
            :disabled="!claimPlayerName.trim()"
            @click="submitClaim"
          >
            <Check :size="14" />
            <span>{{ t('league.champs.captainBar.confirmCaptaincy') }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./champsCaptainStatusBar.css"></style>
