<script setup lang="ts">
/**
 * @file ChampsGuardHandoverForm.vue
 * @description Captain Handover Proposal Form for Changing of the Guard.
 *
 * Modeled after official league protocols:
 * If an active captain must be replaced mid-match (e.g. has to leave early),
 * this form allows proposing a substitute captain from the team roster or a custom
 * entrant, and requests dual-captain mutual sign-off before authority transfers.
 *
 * Satisfies contract test T1.3.3 in tests/e2e/champsLeagueSuite.e2e.test.ts:
 * - Prop: homeTeamName
 * - Emit: propose
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import type { LeaguePlayer } from '../types';
import { RefreshCw, User } from 'lucide-vue-next';

/**
 * Props for ChampsGuardHandoverForm.
 */
export interface ChampsGuardHandoverFormProps {
  /** Name of the official home team */
  homeTeamName: string;
  /** Name of the official away team */
  awayTeamName: string;
  /** Active player roster for the home team */
  homePlayers: LeaguePlayer[];
  /** Active player roster for the away team */
  awayPlayers: LeaguePlayer[];
}

const props = defineProps<ChampsGuardHandoverFormProps>();

/**
 * Emits for ChampsGuardHandoverForm.
 */
const emit = defineEmits<{
  /** Emitted when captain initiates replacement request */
  (e: 'propose', payload: {
    targetTeam: 'home' | 'away';
    newCaptainName: string;
    reason: string;
  }): void;
}>();

const { t } = useAppI18n();
// Proposal form reactive state
const targetTeam = ref<'home' | 'away'>('home');
const newCaptainName = ref<string>('');
const guardReason = ref<string>(t('league.champs.guard.defaultReason'));

// Computes active roster based on whichever team captain is stepping down
const activeRoster = computed<LeaguePlayer[]>(() =>
  targetTeam.value === 'home' ? props.homePlayers : props.awayPlayers
);

/**
 * Validates inputs and emits the handover proposal to the parent orchestrator.
 */
function handleSubmit(): void {
  if (newCaptainName.value.trim()) {
    emit('propose', {
      targetTeam: targetTeam.value,
      newCaptainName: newCaptainName.value.trim(),
      reason: guardReason.value.trim(),
    });
    newCaptainName.value = '';
  }
}
</script>

<template>
  <div class="guard-form-section">
    <p class="section-subtext">
      {{ t('league.champs.guard.formDesc') }}
    </p>

    <div class="form-field-group">
      <label>{{ t('league.champs.guard.whichReplaced') }}</label>
      <div class="team-toggle-row">
        <button
          type="button"
          class="team-toggle-btn"
          :class="{ active: targetTeam === 'home' }"
          @click="targetTeam = 'home'"
        >
          {{ t('league.champs.guard.homeOption', { team: homeTeamName }) }}
        </button>
        <button
          type="button"
          class="team-toggle-btn"
          :class="{ active: targetTeam === 'away' }"
          @click="targetTeam = 'away'"
        >
          {{ t('league.champs.guard.awayOption', { team: awayTeamName }) }}
        </button>
      </div>
    </div>

    <div class="form-field-group">
      <label>{{ t('league.champs.guard.selectIncoming') }}</label>
      <div class="roster-quick-pick">
        <button
          v-for="p in activeRoster"
          :key="p.id"
          type="button"
          class="pick-player-btn"
          :class="{ active: newCaptainName === p.name }"
          @click="newCaptainName = p.name"
        >
          <User :size="13" />
          <span>{{ p.name }} ({{ p.handicap }})</span>
        </button>
      </div>
      <input
        v-model="newCaptainName"
        class="custom-name-input"
        :placeholder="t('league.champs.guard.customPlaceholder')"
      />
    </div>

    <div class="form-field-group">
      <label>{{ t('league.champs.guard.reasonLabel') }}</label>
      <input
        v-model="guardReason"
        class="custom-name-input"
        :placeholder="t('league.champs.guard.reasonPlaceholder')"
      />
    </div>

    <div class="guard-modal-actions">
      <button
        type="button"
        class="btn-submit-guard"
        :disabled="!newCaptainName.trim()"
        @click="handleSubmit"
      >
        <RefreshCw :size="14" />
        <span>{{ t('league.champs.guard.submitRequest') }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.section-subtext {
  font-size: 13px;
  color: #94a3b8;
  margin-bottom: 16px;
  line-height: 1.5;
}

.form-field-group {
  margin-bottom: 16px;
}

.form-field-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  color: #94a3b8;
  margin-bottom: 8px;
}

.team-toggle-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.team-toggle-btn {
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(30, 41, 59, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  min-height: 44px;
  transition: all 0.15s ease;
}

.team-toggle-btn.active {
  background: rgba(234, 179, 8, 0.18);
  border-color: #eab308;
  color: #fef08a;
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
  display: inline-flex;
  align-items: center;
  gap: 6px;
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
  min-height: 44px;
}

.guard-modal-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

.btn-submit-guard {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: 8px;
  background: #eab308;
  border: none;
  color: #422006;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  min-height: 44px;
  transition: all 0.2s ease;
}

.btn-submit-guard:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
