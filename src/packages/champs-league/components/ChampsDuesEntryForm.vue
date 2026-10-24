<script setup lang="ts">
/**
 * @file ChampsDuesEntryForm.vue
 * @description Dues recording form for Champ's 8-Ball League.
 * All league business is strictly conducted in cash (Cash in Hand or Cash Envelopes).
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

    <form @submit.prevent="submitPayment" class="form-body">
      <!-- Team Selection -->
      <div class="field-group">
        <label class="field-label">Target Team</label>
        <select v-model="selectedTeamNumber" class="form-select">
          <option
            v-for="acc in duesStore.teamAccounts"
            :key="acc.teamNumber"
            :value="acc.teamNumber"
          >
            #{{ acc.teamNumber }} {{ acc.teamName }} ({{ acc.balanceOwed <= 0 ? 'Paid' : `Owes $${acc.balanceOwed.toFixed(2)}` }})
          </option>
        </select>
      </div>

      <!-- Individual Player Selection (Only in player mode) -->
      <div v-if="entryMode === 'player'" class="field-group">
        <label class="field-label">Shooter / Player Name</label>
        <div class="flex gap-2">
          <select v-model="selectedPlayerName" class="form-select flex-1">
            <option value="">-- Select Rostered Player --</option>
            <option v-for="p in availableRosterPlayers" :key="p" :value="p">
              {{ p }}
            </option>
          </select>
          <input
            v-model="selectedPlayerName"
            type="text"
            placeholder="Or type sub name"
            class="form-input flex-1"
          />
        </div>
      </div>

      <!-- Payment Amount & Presets -->
      <div class="field-group">
        <div class="flex justify-between items-center mb-1">
          <label class="field-label">Payment Amount ($)</label>
          <!-- Quick Presets -->
          <div class="flex gap-1 flex-wrap">
            <button
              v-for="p in (entryMode === 'team' ? teamPresets : playerPresets)"
              :key="p.label"
              type="button"
              class="preset-btn"
              @click="setPreset(p.amount, p.category, p.note)"
            >
              {{ p.label }}
            </button>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <input
            v-model.number="paymentAmount"
            type="number"
            step="0.01"
            min="1.00"
            class="form-input font-mono text-base font-bold text-emerald-400 flex-1"
            required
          />
          <span class="category-pill">
            {{ paymentCategory === 'WEEKLY_TEAM' ? 'Weekly Envelope' : paymentCategory === 'PLAYER_START' ? 'Season Start ($35)' : paymentCategory === 'SUB_START' ? 'Sub Fee ($10)' : paymentCategory === 'PLAYER_WEEKLY' ? 'Player Night ($5)' : 'Table Fee ($5)' }}
          </span>
        </div>
      </div>

      <!-- Cash Handling Channel -->
      <div class="field-group">
        <div class="flex items-center justify-between mb-1">
          <label class="field-label">Cash Handling Mode</label>
          <span class="cash-policy-badge">
            💵 Strictly Cash League
          </span>
        </div>
        <div class="methods-grid">
          <button
            v-for="m in cashMethods"
            :key="m.id"
            type="button"
            class="method-btn"
            :class="{ active: selectedMethod === m.id }"
            @click="selectedMethod = m.id"
          >
            <span>{{ m.icon }}</span>
            <span>{{ m.label }}</span>
          </button>
        </div>
      </div>

      <!-- Week & Notes -->
      <div class="grid grid-cols-2 gap-2">
        <div class="field-group">
          <label class="field-label">League Week</label>
          <input
            v-model.number="paymentWeek"
            type="number"
            min="1"
            max="14"
            class="form-input text-center font-bold"
          />
        </div>
        <div class="field-group">
          <label class="field-label">Envelope # / Cash Note</label>
          <input
            v-model="paymentNotes"
            type="text"
            placeholder="e.g. Env #12, $20 bill"
            class="form-input text-xs"
          />
        </div>
      </div>

      <!-- Quick Cash Tags -->
      <div class="cash-tags-row">
        <span class="text-[10px] text-slate-500 font-semibold">Quick Note:</span>
        <button
          v-for="t in quickTags"
          :key="t"
          type="button"
          class="tag-btn"
          @click="paymentNotes = t"
        >
          {{ t }}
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

<style scoped>
.entry-form-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.form-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  padding-bottom: 0.5rem;
}

.form-title { display: flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; font-weight: 800; color: #f1f5f9; margin: 0; }
.mode-pills { display: flex; gap: 0.25rem; }
.mode-pill {
  display: flex; align-items: center; gap: 0.3rem; background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1); color: #94a3b8; padding: 0.2rem 0.5rem;
  border-radius: 4px; font-size: 0.7rem; font-weight: 700; cursor: pointer;
}
.mode-pill.active { background: #0284c7; border-color: #38bdf8; color: #fff; }
.form-body { display: flex; flex-direction: column; gap: 0.65rem; }
.field-group { display: flex; flex-direction: column; gap: 0.25rem; }
.field-label { font-size: 0.65rem; font-weight: 800; color: #94a3b8; text-transform: uppercase; }
.form-select, .form-input {
  background: rgba(10, 14, 24, 0.8); border: 1px solid rgba(255, 255, 255, 0.12);
  color: #f1f5f9; font-size: 0.75rem; border-radius: 6px; padding: 0.4rem 0.6rem; outline: none;
}
.form-select:focus, .form-input:focus { border-color: #38bdf8; }
.preset-btn {
  background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8; font-size: 0.65rem; font-weight: 700; padding: 0.1rem 0.4rem;
  border-radius: 3px; cursor: pointer;
}
.preset-btn:hover { color: #fff; border-color: #38bdf8; }
.category-pill {
  font-size: 0.65rem; font-weight: 700; color: #38bdf8; background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25); padding: 0.25rem 0.5rem; border-radius: 4px; white-space: nowrap;
}

.cash-policy-badge {
  font-size: 0.65rem;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.25);
  padding: 0.15rem 0.45rem;
  border-radius: 9999px;
}

.methods-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.4rem;
}

.cash-tags-row {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-wrap: wrap;
  padding: 0.1rem 0;
}

.tag-btn {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  font-size: 0.65rem;
  font-weight: 600;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  cursor: pointer;
}

.tag-btn:hover {
  background: rgba(16, 185, 129, 0.15);
  border-color: rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.method-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.45rem 0.5rem;
  border-radius: 5px;
  cursor: pointer;
}

.method-btn.active {
  background: rgba(16, 185, 129, 0.2);
  border-color: #10b981;
  color: #34d399;
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.15);
}

.submit-pay-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: linear-gradient(135deg, #059669, #10b981);
  border: none;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 800;
  padding: 0.55rem;
  border-radius: 6px;
  cursor: pointer;
  margin-top: 0.25rem;
}

.submit-pay-btn:hover {
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.4);
}

.success-banner {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: #34d399;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.4rem 0.6rem;
  border-radius: 4px;
}
</style>
