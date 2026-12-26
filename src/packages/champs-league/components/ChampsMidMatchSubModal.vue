<script setup lang="ts">
/**
 * @file ChampsMidMatchSubModal.vue
 * @description Dedicated modal for mid-match shooter substitutions in Champ's 8-Ball League.
 *
 * Specifically addresses the real-world pool hall scenario where a shooter thought missing
 * arrives late (e.g. Logan arrives after Bud already played Rounds 1 & 2), or an emergency
 * replacement occurs mid-match.
 *
 * Invariants:
 * 1. Prior completed rounds are permanently preserved with original scores & handicaps.
 * 2. Subsequent rounds have their lineup snapshot updated with the incoming player.
 * 3. Round handicap differentials and points recalculate automatically.
 * 4. Logs a detailed entry to the lineup audit log for captain transparency.
 * 5. Minimum 44x44px touch targets.
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { getTeamRosterSelectionPool, type SelectableRosterPlayer } from '../engine/champsRosterPopulationEngine';
import type { LeaguePlayer } from '../types';
import { ArrowRightLeft, X, User, Clock, Sparkles } from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{ isOpen: boolean; teamSide: 'home' | 'away'; teamName: string }>();
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'substitute', slotIndex: number, player: LeaguePlayer, effectiveRound: number, reason: string): void;
}>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();

// Form states
const selectedSlotIndex = ref<number>(2);
const selectedEnteringPlayerName = ref<string>('');
const selectedEnteringPlayerHdcp = ref<number>(7);
const isEnteringPlayerSub = ref<boolean>(false);
const effectiveRoundNumber = ref<number>(3);
const reasonInput = ref<string>(t('league.champs.midSub.defaultReason'));

// Active 3-player lineup for the selected team
const activeTeamLineup = computed(() => {
  return props.teamSide === 'home'
    ? store.activeSheet.homeTeam.players
    : store.activeSheet.awayTeam.players;
});

// Exiting player based on selected slot
const exitingPlayer = computed(() => {
  return activeTeamLineup.value[selectedSlotIndex.value];
});

// Selection pool for incoming player
const selectionPool = computed(() => getTeamRosterSelectionPool(props.teamName));

// Available incoming candidates (excluding exiting player)
const candidatePlayers = computed<SelectableRosterPlayer[]>(() => {
  return selectionPool.value.allSelectable.filter(
    (p) => p.name.toLowerCase() !== exitingPlayer.value?.name.toLowerCase(),
  );
});

function handleSelectEnteringPlayer(player: SelectableRosterPlayer): void {
  selectedEnteringPlayerName.value = player.name;
  selectedEnteringPlayerHdcp.value = player.handicap;
  isEnteringPlayerSub.value = player.isSub;
}

function handleConfirmSubstitution(): void {
  if (!selectedEnteringPlayerName.value) return;

  const entering: LeaguePlayer = {
    id: `sub-${Date.now()}`,
    name: selectedEnteringPlayerName.value,
    handicap: selectedEnteringPlayerHdcp.value,
    isSub: isEnteringPlayerSub.value,
  };

  store.substituteMidMatch(
    props.teamSide,
    selectedSlotIndex.value,
    entering,
    effectiveRoundNumber.value,
    reasonInput.value.trim() || t('league.champs.midSub.fallbackReason'),
  );

  emit('substitute', selectedSlotIndex.value, entering, effectiveRoundNumber.value, reasonInput.value);
  emit('close');
}
</script>

<template>
  <div v-if="isOpen" class="claim-inline-backdrop" @click.self="emit('close')">
    <div class="guard-modal-dialog mid-match-modal" role="dialog" aria-modal="true">
      <!-- Header -->
      <div class="guard-modal-header">
        <div class="guard-header-title">
          <ArrowRightLeft :size="18" class="text-amber-400" />
          <h3>{{ t('league.champs.midSub.title') }}</h3>
        </div>
        <button type="button" class="btn-close-modal" :aria-label="t('common.close')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <p class="section-subtext">
        {{ t('league.champs.midSub.subtitlePre') }} <strong>{{ teamName }}</strong> {{ t('league.champs.midSub.subtitlePost') }}
      </p>

      <!-- Step 1: Select Exiting Lineup Slot -->
      <div class="form-field-group">
        <label class="field-label">{{ t('league.champs.midSub.step1Label') }}</label>
        <div class="slots-choice-row">
          <button
            v-for="(player, idx) in activeTeamLineup"
            :key="`slot-${idx}`"
            type="button"
            class="slot-choice-btn"
            :class="{ active: selectedSlotIndex === idx }"
            @click="selectedSlotIndex = idx"
          >
            <span class="slot-tag">{{ t('league.champs.midSub.slotTag', { slot: idx + 1 }) }}</span>
            <span class="player-name">{{ player.name }}</span>
            <span class="player-hdcp">{{ t('league.champs.midSub.hdcpShort', { hdcp: player.handicap }) }}</span>
          </button>
        </div>
      </div>

      <!-- Step 2: Select Entering Replacement Shooter -->
      <div class="form-field-group">
        <label class="field-label">{{ t('league.champs.midSub.step2Label') }}</label>
        <div class="candidates-scroll-grid">
          <button
            v-for="cand in candidatePlayers"
            :key="cand.id"
            type="button"
            class="candidate-chip-btn"
            :class="{ active: selectedEnteringPlayerName === cand.name }"
            @click="handleSelectEnteringPlayer(cand)"
          >
            <User :size="14" />
            <span class="cand-name">{{ cand.name }}</span>
            <span class="cand-role" :class="cand.roleLabel.toLowerCase()">{{ cand.roleLabel === 'Starter' ? t('league.champs.rosterPicker.roleStarter') : cand.roleLabel === 'Sub' ? t('league.champs.rosterPicker.roleSub') : t('league.champs.rosterPicker.roleRoster') }}</span>
            <span class="cand-hdcp">{{ t('league.champs.midSub.hdcpShort', { hdcp: cand.handicap }) }}</span>
          </button>
        </div>
      </div>

      <!-- Step 3: Effective Round Selection -->
      <div class="form-field-group">
        <label class="field-label">{{ t('league.champs.midSub.step3Label') }}</label>
        <div class="rounds-choice-row">
          <button
            v-for="rNum in [2, 3, 4]"
            :key="`r-${rNum}`"
            type="button"
            class="round-choice-btn"
            :class="{ active: effectiveRoundNumber === rNum }"
            @click="effectiveRoundNumber = rNum"
          >
            <Clock :size="13" />
            <span>{{ t('league.champs.midSub.roundOnward', { round: rNum }) }}</span>
          </button>
        </div>
      </div>

      <!-- Substitution Impact Preview Card -->
      <div v-if="selectedEnteringPlayerName && exitingPlayer" class="sub-impact-preview-card">
        <div class="preview-badge-row">
          <Sparkles :size="14" class="text-amber-400" />
          <strong>{{ t('league.champs.midSub.impactTitle') }}</strong>
        </div>
        <div class="preview-schedule-flow">
          <div class="flow-step">
            <span class="step-label">{{ t('league.champs.midSub.roundsPreserved', { end: effectiveRoundNumber - 1 }) }}</span>
            <span class="step-desc">
              <strong>{{ exitingPlayer.name }}</strong> {{ t('league.champs.midSub.roundsPreservedDesc', { hdcp: exitingPlayer.handicap }) }}
            </span>
          </div>
          <div class="flow-step highlight">
            <span class="step-label">{{ t('league.champs.midSub.roundsActive', { start: effectiveRoundNumber }) }}</span>
            <span class="step-desc">
              <strong>{{ selectedEnteringPlayerName }}</strong> {{ t('league.champs.midSub.roundsActiveDesc', { hdcp: selectedEnteringPlayerHdcp }) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Reason for Audit Log -->
      <div class="form-field-group">
        <label class="field-label">{{ t('league.champs.midSub.reasonLabel') }}</label>
        <input
          v-model="reasonInput"
          type="text"
          class="custom-name-input"
          :placeholder="t('league.champs.midSub.reasonPlaceholder')"
        />
      </div>

      <!-- Action Buttons -->
      <div class="modal-actions-row">
        <button
          type="button"
          class="btn-confirm-action"
          :disabled="!selectedEnteringPlayerName"
          @click="handleConfirmSubstitution"
        >
          {{ t('league.champs.midSub.confirmBtn') }}
        </button>
        <button type="button" class="btn-cancel-action" @click="emit('close')">
          {{ t('common.cancel') }}
        </button>
      </div>
    </div>
  </div>
</template>

