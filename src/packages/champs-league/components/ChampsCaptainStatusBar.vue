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
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from '../composables/useChampsCaptains';
import { useChampsSession } from '../composables/useChampsSession';
import {
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  RefreshCw,
  X,
  Check,
  LogOut,
} from 'lucide-vue-next';
import './champsCaptains.css';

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
    aria-label="Dual Captain Authorization Status"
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
          Home: <strong>{{ homeCaptain?.name || 'Unclaimed' }}</strong> · Away: <strong>{{ awayCaptain?.name || 'Unclaimed' }}</strong>
        </span>
      </span>
      <span class="captain-collapsed-right">
        <span class="captain-conn-badge" :class="areCaptainsConnected ? 'connected' : 'waiting'">
          {{ areCaptainsConnected ? 'Connected' : 'Waiting' }}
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
          <span class="captain-role-tag">Home Captain</span>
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
        <span>Claim Home Captain</span>
      </button>
      <div v-else class="captain-pill home unclaimed">
        <ShieldAlert :size="16" class="text-slate-400" />
        <span class="text-xs text-slate-400">Captain Unclaimed</span>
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
          {{ areCaptainsConnected ? 'Dual Captains Connected' : 'Waiting for Captains' }}
        </span>
      </div>

      <!-- Changing of the Guard Action (Captains) vs Switch Profile (Players) -->
      <button
        v-if="!readOnly"
        type="button"
        class="btn-changing-guard"
        title="Replace an active captain if they have to leave early"
        @click="emit('openChangingOfTheGuard')"
      >
        <RefreshCw :size="13" />
        <span>Changing of the Guard</span>
      </button>
      <button
        v-else
        type="button"
        class="btn-changing-guard"
        title="Switch Team or Player Profile"
        @click="emit('openTeamPicker')"
      >
        <RefreshCw :size="13" />
        <span>Switch Profile</span>
      </button>

      <!-- Unassign / Sign Out Trigger -->
      <button
        v-if="hasSession"
        type="button"
        class="btn-unassign-guard"
        title="Sign out and unassign this device so you can start clean as a new device"
        @click="clearSession(true)"
      >
        <LogOut :size="13" class="text-rose-400" />
        <span>Unassign Device</span>
      </button>
    </div>

    <!-- Away Captain Card -->
    <div class="captain-card away">
      <div v-if="awayCaptain" class="captain-pill away claimed">
        <ShieldCheck :size="18" class="text-amber-400" />
        <div>
          <span class="captain-role-tag">Away Captain</span>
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
        <span>Claim Away Captain</span>
      </button>
      <div v-else class="captain-pill away unclaimed">
        <ShieldAlert :size="16" class="text-slate-400" />
        <span class="text-xs text-slate-400">Captain Unclaimed</span>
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
        <h4>Claim {{ claimingTeam === 'home' ? 'Home' : 'Away' }} Captaincy</h4>
        <p class="claim-subtext">
          Confirm your name or select from the {{ claimingTeam === 'home' ? store.activeSheet.homeTeam.name : store.activeSheet.awayTeam.name }} roster:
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
          placeholder="Or type custom captain name..."
        />

        <div class="claim-dialog-actions">
          <button type="button" class="btn-cancel-claim" @click="cancelClaim">
            <X :size="14" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            class="btn-confirm-claim"
            :disabled="!claimPlayerName.trim()"
            @click="submitClaim"
          >
            <Check :size="14" />
            <span>Confirm Captaincy</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.claim-inline-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(8px);
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
}

.claim-dialog-box {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 14px;
  padding: 20px;
  max-width: 420px;
  width: 90vw;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
  color: #f8fafc;
}

.claim-dialog-box h4 {
  margin: 0 0 6px 0;
  font-size: 16px;
  font-weight: 700;
  color: #67e8f9;
}

.claim-subtext {
  font-size: 13px;
  color: #94a3b8;
  margin: 0 0 14px 0;
}

.roster-quick-pick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.pick-player-btn {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
  transition: all 0.15s ease;
}

.pick-player-btn.active {
  background: rgba(6, 182, 212, 0.25);
  border-color: #06b6d4;
  color: #67e8f9;
}

.custom-name-input {
  width: 100%;
  box-sizing: border-box;
  background: #1e293b;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #ffffff;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 14px;
  margin-bottom: 16px;
  min-height: 44px;
}

.claim-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.btn-cancel-claim {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
}

.btn-confirm-claim {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 6px;
  background: #06b6d4;
  border: none;
  color: #082f49;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  min-height: 44px;
}

.btn-confirm-claim:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
