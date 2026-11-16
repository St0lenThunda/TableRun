<script setup lang="ts">
/**
 * @file ChampsCaptainAcceptanceCard.vue
 * @description Captain Responsibility Warning and Teammate Player Join Card.
 *
 * In Champ's 8-Ball League, the first player connecting for a team is presented with
 * the official Captain Responsibility card. If a captain is already established,
 * teammates see the Player Join card connecting them in spectator/tracking mode.
 *
 * Satisfies contract test T1.3.2 in tests/e2e/champsLeagueSuite.e2e.test.ts:
 * - Prop: teamName (string)
 * - Emit: accept-captain
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { computed } from 'vue';
import { ShieldAlert, ShieldCheck, User, Check } from 'lucide-vue-next';
import './champsCaptains.css';

/**
 * Props for ChampsCaptainAcceptanceCard.
 */
export interface ChampsCaptainAcceptanceCardProps {
  /** Official name of the selected league team */
  teamName: string;
  /** Active side being assigned ('home' | 'away') */
  teamSide?: 'home' | 'away' | null;
  /** Whether a captain has already claimed responsibility for this team */
  isCaptainEstablished: boolean;
  /** Name of the active captain if established */
  establishedCaptainName?: string | null;
  /** Name of the currently selected operator/player from roster */
  selectedPlayerName: string;
  /** Whether the operator selected a guest/custom sub */
  isCustomPlayer?: boolean;
  /** Text from custom player input if applicable */
  customPlayerInput?: string;
}

const props = withDefaults(defineProps<ChampsCaptainAcceptanceCardProps>(), {
  teamSide: 'home',
  establishedCaptainName: null,
  isCustomPlayer: false,
  customPlayerInput: '',
});

/**
 * Emitted events for captain acceptance or player join actions.
 */
const emit = defineEmits<{
  /** Emitted when player accepts official scoring and signing responsibility */
  (e: 'accept-captain'): void;
  /** Emitted when player joins as non-scoring team spectator / teammate */
  (e: 'join-as-player'): void;
}>();

/**
 * Determines whether the user has chosen a valid player identity.
 * Buttons are disabled until a name is selected or custom sub name is entered.
 */
const isActionDisabled = computed<boolean>(() => {
  return !props.selectedPlayerName && (!props.isCustomPlayer || !props.customPlayerInput?.trim());
});
</script>

<template>
  <!-- SCENARIO A: First to Login — Captain Responsibility Warning -->
  <div
    v-if="!isCaptainEstablished"
    class="captain-warning-card"
  >
    <div class="warning-title-row">
      <ShieldAlert :size="18" class="text-amber-400" />
      <h4 class="warning-title">Captain Scoring Responsibility</h4>
    </div>
    <p class="warning-copy">
      As the <strong>first player</strong> to connect for {{ teamName }}, you have official responsibility as <strong>Team Captain</strong>:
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
        :disabled="isActionDisabled"
        @click="emit('accept-captain')"
      >
        <ShieldCheck :size="16" />
        <span>I Accept Captain Responsibility</span>
      </button>

      <button
        type="button"
        class="btn-pass-captain"
        :disabled="isActionDisabled"
        @click="emit('join-as-player')"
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
      :disabled="isActionDisabled"
      @click="emit('join-as-player')"
    >
      <Check :size="16" />
      <span>Connect as Team Player</span>
    </button>
  </div>
</template>
