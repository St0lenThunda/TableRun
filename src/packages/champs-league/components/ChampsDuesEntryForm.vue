<script setup lang="ts">
/**
 * @file ChampsDuesEntryForm.vue
 * @description Dues recording form for Champ's 8-Ball League.
 * All league business is strictly conducted in cash (Cash in Hand or Cash Envelopes).
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsDuesStore } from '../stores/champsDuesStore';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import type { DuesPaymentMethod, DuesCategory } from '../types';
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';
import {
  CHAMPS_CASH_METHODS,
  CHAMPS_TEAM_FEE_PRESETS,
  CHAMPS_PLAYER_FEE_PRESETS,
  CHAMPS_QUICK_NOTE_TAG_KEYS,
} from './champsDuesEntryPresets';
import { PlusCircle, DollarSign, Users, User, CheckCircle2 } from 'lucide-vue-next';
import './champsDuesEntryForm.css';

const props = defineProps<{ initialTeamNumber?: number }>();
const { t } = useAppI18n();
const duesStore = useChampsDuesStore();
const leagueStore = useChampsLeagueStore();

// Form state
const entryMode = ref<'team' | 'player'>('team');
const selectedTeamNumber = ref<number>(props.initialTeamNumber || 1);
const selectedPlayerName = ref<string>('');
const paymentAmount = ref<number>(20.0);
const paymentCategory = ref<DuesCategory>('WEEKLY_TEAM');
const selectedMethod = ref<DuesPaymentMethod>('CASH');
const paymentWeek = ref<number>(duesStore.currentWeek);
const paymentNotes = ref<string>('');
const successNotice = ref<string | null>(null);

const availableRosterPlayers = computed<string[]>(() => {
  const teamRoster = leagueStore.seasonStats.teamRosters.find(
    (t) => t.teamNumber === selectedTeamNumber.value
  );
  return teamRoster ? teamRoster.members.map((m) => m.playerName) : [];
});

function setPreset(val: number, cat: DuesCategory, defaultNote?: string): void {
  paymentAmount.value = val;
  paymentCategory.value = cat;
  if (defaultNote && !paymentNotes.value) {
    paymentNotes.value = defaultNote;
  }
}

function submitPayment(): void {
  if (paymentAmount.value <= 0) return;

  if (entryMode.value === 'team') {
    duesStore.recordTeamPayment(
      selectedTeamNumber.value,
      paymentAmount.value,
      selectedMethod.value,
      paymentWeek.value,
      paymentNotes.value,
      paymentCategory.value
    );
    successNotice.value = t('league.champs.dues.recordedTeamSuccess', {
      amount: paymentAmount.value.toFixed(2),
      num: selectedTeamNumber.value,
      team: CHAMPS_TEAM_DIRECTORY[selectedTeamNumber.value],
    });
  } else {
    const pName = selectedPlayerName.value.trim() || t('league.champs.dues.teamMemberFallback');
    duesStore.recordPlayerPayment(
      selectedTeamNumber.value,
      pName,
      paymentAmount.value,
      selectedMethod.value,
      paymentWeek.value,
      paymentNotes.value,
      paymentCategory.value
    );
    successNotice.value = t('league.champs.dues.recordedPlayerSuccess', {
      amount: paymentAmount.value.toFixed(2),
      player: pName,
      num: selectedTeamNumber.value,
    });
  }

  paymentNotes.value = '';
  setTimeout(() => {
    successNotice.value = null;
  }, 4000);
}

defineExpose({
  selectTeam: (teamNum: number) => {
    selectedTeamNumber.value = teamNum;
    selectedPlayerName.value = '';
    entryMode.value = 'team';
    paymentAmount.value = duesStore.weeklyTeamRate;
    paymentCategory.value = 'WEEKLY_TEAM';
  },
});
</script>

<template>
  <div class="entry-form-card">
    <div class="form-header">
      <h4 class="form-title">
        <PlusCircle class="w-4 h-4 text-emerald-400" />
        <span>{{ t('league.champs.dues.entryTitle') }}</span>
      </h4>

      <!-- Mode Toggle: Team vs Player -->
      <div class="mode-pills">
        <button
          type="button"
          class="mode-pill"
          :class="{ active: entryMode === 'team' }"
          @click="entryMode = 'team'"
        >
          <Users class="w-3.5 h-3.5" />
          <span>{{ t('league.champs.dues.byTeam') }}</span>
        </button>
        <button
          type="button"
          class="mode-pill"
          :class="{ active: entryMode === 'player' }"
          @click="entryMode = 'player'"
        >
          <User class="w-3.5 h-3.5" />
          <span>{{ t('league.champs.dues.byIndividual') }}</span>
        </button>
      </div>
    </div>

    <form class="form-body" @submit.prevent="submitPayment">
      <!-- Target Team Selector -->
      <div class="field-group">
        <label class="field-label">{{ t('league.champs.dues.targetTeam') }}</label>
        <select
          v-model="selectedTeamNumber"
          class="form-select"
          :aria-label="t('league.champs.dues.targetTeam')"
        >
          <option
            v-for="(name, num) in CHAMPS_TEAM_DIRECTORY"
            :key="num"
            :value="Number(num)"
          >
            #{{ num }} {{ name }}
          </option>
        </select>
      </div>

      <!-- Player Selector (Only in Player Mode) -->
      <div v-if="entryMode === 'player'" class="field-group">
        <label class="field-label">{{ t('league.champs.dues.teamMemberSub') }}</label>
        <div class="flex gap-2">
          <select
            v-if="availableRosterPlayers.length > 0"
            v-model="selectedPlayerName"
            class="form-select flex-1"
            :aria-label="t('league.champs.dues.rosterMemberAria')"
          >
            <option value="">{{ t('league.champs.dues.chooseMember') }}</option>
            <option
              v-for="p in availableRosterPlayers"
              :key="p"
              :value="p"
            >
              {{ p }}
            </option>
          </select>
          <input
            v-model="selectedPlayerName"
            type="text"
            class="form-input flex-1"
            :placeholder="t('league.champs.dues.customShooterPlaceholder')"
            :aria-label="t('league.champs.dues.customShooterAria')"
          />
        </div>
      </div>

      <!-- Payment Amount & Quick Presets -->
      <div class="field-group">
        <div class="flex justify-between items-center mb-1">
          <label class="field-label">{{ t('league.champs.dues.amountCash') }}</label>
          <div class="flex gap-1.5 flex-wrap">
            <template v-if="entryMode === 'team'">
              <button
                v-for="preset in CHAMPS_TEAM_FEE_PRESETS"
                :key="preset.labelKey"
                type="button"
                class="preset-btn"
                @click="setPreset(preset.amount, preset.category, t(preset.noteKey))"
              >
                {{ t(preset.labelKey) }}
              </button>
            </template>
            <template v-else>
              <button
                v-for="preset in CHAMPS_PLAYER_FEE_PRESETS"
                :key="preset.labelKey"
                type="button"
                class="preset-btn"
                @click="setPreset(preset.amount, preset.category, t(preset.noteKey))"
              >
                {{ t(preset.labelKey) }}
              </button>
            </template>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <input
            v-model.number="paymentAmount"
            type="number"
            step="0.01"
            min="0"
            class="form-input flex-1 font-mono font-bold text-base"
            :aria-label="t('league.champs.dues.amountAria')"
          />
          <div class="category-pill">
            {{ paymentCategory }}
          </div>
        </div>
      </div>

      <!-- Payment Method: Strictly Cash Channels -->
      <div class="field-group">
        <div class="flex justify-between items-center mb-1">
          <label class="field-label">{{ t('league.champs.dues.cashChannel') }}</label>
          <span class="cash-policy-badge">{{ t('league.champs.dues.strictlyCash') }}</span>
        </div>
        <div class="methods-grid">
          <button
            v-for="method in CHAMPS_CASH_METHODS"
            :key="method.id"
            type="button"
            class="method-btn"
            :class="{ active: selectedMethod === method.id }"
            @click="selectedMethod = method.id"
          >
            <span>{{ method.icon }}</span>
            <span>{{ t(method.labelKey) }}</span>
          </button>
        </div>
      </div>

      <!-- Week & Notes -->
      <div class="grid grid-cols-2 gap-2">
        <div class="field-group">
          <label class="field-label">{{ t('league.champs.dues.scheduledWeek') }}</label>
          <select
            v-model="paymentWeek"
            class="form-select"
            :aria-label="t('league.champs.dues.scheduledWeek')"
          >
            <option v-for="w in 14" :key="w" :value="w">
              {{ t('league.champs.dues.weekOption', { week: w }) }}
            </option>
          </select>
        </div>

        <div class="field-group">
          <label class="field-label">{{ t('league.champs.dues.envNotes') }}</label>
          <input
            v-model="paymentNotes"
            type="text"
            class="form-input"
            :placeholder="t('league.champs.dues.envNotesPlaceholder')"
            :aria-label="t('league.champs.dues.notesAria')"
          />
        </div>
      </div>

      <!-- Quick Cash Notes Tags -->
      <div class="cash-tags-row">
        <span class="text-xs text-slate-500 font-semibold mr-1">{{ t('league.champs.dues.quickTagsLabel') }}</span>
        <button
          v-for="tagKey in CHAMPS_QUICK_NOTE_TAG_KEYS"
          :key="tagKey"
          type="button"
          class="tag-btn"
          @click="paymentNotes = t(tagKey)"
        >
          {{ t(tagKey) }}
        </button>
      </div>

      <!-- Submit Button -->
      <button type="submit" class="submit-pay-btn">
        <DollarSign class="w-4 h-4" />
        <span>{{ t('league.champs.dues.submitCashBtn', { amount: paymentAmount.toFixed(2) }) }}</span>
      </button>

      <!-- Success Alert -->
      <div v-if="successNotice" class="success-banner">
        <CheckCircle2 class="w-4 h-4" />
        <span>{{ successNotice }}</span>
      </div>
    </form>
  </div>
</template>
