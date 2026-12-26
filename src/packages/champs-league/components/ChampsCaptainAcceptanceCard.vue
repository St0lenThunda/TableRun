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
import { useAppI18n } from '../../../i18n';
import { ShieldAlert, ShieldCheck, User, Check } from 'lucide-vue-next';
import './champsCaptains.css';

const { t } = useAppI18n();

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
      <h4 class="warning-title">{{ t('league.champs.acceptance.warningTitle') }}</h4>
    </div>
    <p class="warning-copy">
      {{ t('league.champs.acceptance.warningIntroPre') }}<strong>{{ t('league.champs.acceptance.warningIntroMid') }}</strong>{{ t('league.champs.acceptance.warningIntroPost', { team: teamName }) }}<strong>{{ t('league.champs.acceptance.warningTeamCaptain') }}</strong>:
    </p>
    <ul class="warning-list">
      <li>{{ t('league.champs.acceptance.ruleLineup') }}</li>
      <li>{{ t('league.champs.acceptance.ruleScoring') }}</li>
      <li>{{ t('league.champs.acceptance.ruleGuard') }}</li>
      <li>{{ t('league.champs.acceptance.ruleSign') }}</li>
    </ul>

    <div class="captain-actions-row">
      <button
        type="button"
        class="btn-accept-captain"
        :disabled="isActionDisabled"
        @click="emit('accept-captain')"
      >
        <ShieldCheck :size="16" />
        <span>{{ t('league.champs.acceptance.acceptBtn') }}</span>
      </button>

      <button
        type="button"
        class="btn-pass-captain"
        :disabled="isActionDisabled"
        @click="emit('join-as-player')"
      >
        <User :size="15" />
        <span>{{ t('league.champs.acceptance.passBtn') }}</span>
      </button>
    </div>
  </div>

  <!-- SCENARIO B: Captain Already Established — Join as Teammate / Player -->
  <div v-else class="player-join-card">
    <div class="join-info-header">
      <ShieldCheck :size="18" class="text-emerald-400" />
      <h4 class="join-title">{{ t('league.champs.roles.captainActive', { name: establishedCaptainName ?? '' }) }}</h4>
    </div>
    <p class="join-copy">
      <strong>{{ establishedCaptainName }}</strong> {{ t('league.champs.acceptance.joinCopyPre') }}
    </p>
    <p class="join-copy-sub">
      {{ t('league.champs.acceptance.joinSubPre') }}<strong>{{ t('league.champs.acceptance.joinSubStrong') }}</strong>{{ t('league.champs.acceptance.joinSubPost') }}
    </p>

    <button
      type="button"
      class="btn-confirm-player"
      :disabled="isActionDisabled"
      @click="emit('join-as-player')"
    >
      <Check :size="16" />
      <span>{{ t('league.champs.acceptance.connectBtn') }}</span>
    </button>
  </div>
</template>
