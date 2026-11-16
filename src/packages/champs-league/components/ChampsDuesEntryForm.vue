<script setup lang="ts">
/**
 * @file ChampsDuesEntryForm.vue
 * @description Dues recording form for Champ's 8-Ball League.
 * All league business is strictly conducted in cash (Cash in Hand or Cash Envelopes).
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useChampsDuesStore } from '../stores/champsDuesStore';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import type { DuesPaymentMethod, DuesCategory } from '../types';
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';
import {
  PlusCircle,
  DollarSign,
  Users,
  User,
  CheckCircle2,
} from 'lucide-vue-next';
import './champsDuesEntryForm.css';

const props = defineProps<{
  initialTeamNumber?: number;
}>();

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

const cashMethods: Array<{ id: DuesPaymentMethod; label: string; icon: string }> = [
  { id: 'CASH', label: 'Cash in Hand', icon: '💵' },
  { id: 'CASH_ENVELOPE', label: 'Cash Envelope', icon: '✉️' },
];

interface FeePreset {
  label: string;
  amount: number;
  category: DuesCategory;
  note: string;
}

const teamPresets: FeePreset[] = [
  { label: '$20 (1 Wk)', amount: 20.0, category: 'WEEKLY_TEAM', note: '$15 players + $5 table' },
  { label: '$40 (2 Wk)', amount: 40.0, category: 'WEEKLY_TEAM', note: '2 Wks dues ($40)' },
  { label: '$5 (Table)', amount: 5.0, category: 'TABLE_FEE', note: 'Team table fee ($5)' },
  { label: '$105 (3 Starts)', amount: 105.0, category: 'PLAYER_START', note: '3 starters start fee' },
];

const playerPresets: FeePreset[] = [
  { label: '$5 (Night)', amount: 5.0, category: 'PLAYER_WEEKLY', note: 'Player night dues ($5)' },
  { label: '$35 (Start Fee)', amount: 35.0, category: 'PLAYER_START', note: 'Player start fee ($35)' },
  { label: '$10 (Sub Fee)', amount: 10.0, category: 'SUB_START', note: 'Sub 1st-time fee ($10)' },
  { label: '$20 (Team)', amount: 20.0, category: 'WEEKLY_TEAM', note: 'Full team envelope' },
];

const quickTags = ['$20 Bill (Exact)', 'Two $10 Bills', 'Behind Bar Box', 'Handed to TD'];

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
    successNotice.value = `Recorded $${paymentAmount.value.toFixed(2)} cash for #${selectedTeamNumber.value} ${CHAMPS_TEAM_DIRECTORY[selectedTeamNumber.value]}`;
  } else {
    const pName = selectedPlayerName.value.trim() || 'Team Member';
    duesStore.recordPlayerPayment(
      selectedTeamNumber.value,
      pName,
      paymentAmount.value,
      selectedMethod.value,
      paymentWeek.value,
      paymentNotes.value,
      paymentCategory.value
    );
    successNotice.value = `Recorded $${paymentAmount.value.toFixed(2)} cash from ${pName} (#${selectedTeamNumber.value})`;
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
        <span>Record Dues Payment</span>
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
          <span>By Team</span>
        </button>
        <button
          type="button"
          class="mode-pill"
          :class="{ active: entryMode === 'player' }"
          @click="entryMode = 'player'"
        >
          <User class="w-3.5 h-3.5" />
          <span>By Individual</span>
        </button>
      </div>
    </div>

    <form class="form-body" @submit.prevent="submitPayment">
      <!-- Target Team Selector -->
      <div class="field-group">
        <label class="field-label">Target Team</label>
        <select
          v-model="selectedTeamNumber"
          class="form-select"
          aria-label="Target Team"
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
        <label class="field-label">Team Member / Sub</label>
        <div class="flex gap-2">
          <select
            v-if="availableRosterPlayers.length > 0"
            v-model="selectedPlayerName"
            class="form-select flex-1"
            aria-label="Roster Member"
          >
            <option value="">-- Choose Roster Member --</option>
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
            placeholder="Or type custom shooter / sub name"
            aria-label="Custom Shooter Name"
          />
        </div>
      </div>

      <!-- Payment Amount & Quick Presets -->
      <div class="field-group">
        <div class="flex justify-between items-center mb-1">
          <label class="field-label">Amount ($ Cash)</label>
          <div class="flex gap-1.5 flex-wrap">
            <template v-if="entryMode === 'team'">
              <button
                v-for="preset in teamPresets"
                :key="preset.label"
                type="button"
                class="preset-btn"
                @click="setPreset(preset.amount, preset.category, preset.note)"
              >
                {{ preset.label }}
              </button>
            </template>
            <template v-else>
              <button
                v-for="preset in playerPresets"
                :key="preset.label"
                type="button"
                class="preset-btn"
                @click="setPreset(preset.amount, preset.category, preset.note)"
              >
                {{ preset.label }}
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
            aria-label="Payment Amount"
          />
          <div class="category-pill">
            {{ paymentCategory }}
          </div>
        </div>
      </div>

      <!-- Payment Method: Strictly Cash Channels -->
      <div class="field-group">
        <div class="flex justify-between items-center mb-1">
          <label class="field-label">Cash Channel</label>
          <span class="cash-policy-badge">💵 Strictly Cash Policy</span>
        </div>
        <div class="methods-grid">
          <button
            v-for="method in cashMethods"
            :key="method.id"
            type="button"
            class="method-btn"
            :class="{ active: selectedMethod === method.id }"
            @click="selectedMethod = method.id"
          >
            <span>{{ method.icon }}</span>
            <span>{{ method.label }}</span>
          </button>
        </div>
      </div>

      <!-- Week & Notes -->
      <div class="grid grid-cols-2 gap-2">
        <div class="field-group">
          <label class="field-label">Scheduled Week</label>
          <select
            v-model="paymentWeek"
            class="form-select"
            aria-label="Scheduled Week"
          >
            <option v-for="w in 14" :key="w" :value="w">
              Week {{ w }}
            </option>
          </select>
        </div>

        <div class="field-group">
          <label class="field-label">Envelope # / Notes</label>
          <input
            v-model="paymentNotes"
            type="text"
            class="form-input"
            placeholder="e.g. Env #14 or 2x$10"
            aria-label="Payment Notes"
          />
        </div>
      </div>

      <!-- Quick Cash Notes Tags -->
      <div class="cash-tags-row">
        <span class="text-xs text-slate-500 font-semibold mr-1">Quick Tags:</span>
        <button
          v-for="tag in quickTags"
          :key="tag"
          type="button"
          class="tag-btn"
          @click="paymentNotes = tag"
        >
          {{ tag }}
        </button>
      </div>

      <!-- Submit Button -->
      <button type="submit" class="submit-pay-btn">
        <DollarSign class="w-4 h-4" />
        <span>Record Cash Payment (${{ paymentAmount.toFixed(2) }})</span>
      </button>

      <!-- Success Alert -->
      <div v-if="successNotice" class="success-banner">
        <CheckCircle2 class="w-4 h-4" />
        <span>{{ successNotice }}</span>
      </div>
    </form>
  </div>
</template>
