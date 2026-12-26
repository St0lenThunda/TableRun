<script setup lang="ts">
/**
 * @file PlayerRosterTab.vue
 * @description Setup tab for managing registered tournament players and entry fee collection.
 * Supports rapid single-name entry for walk-in bar tournaments, bulk roster pasting,
 * optional FargoRate/APA skill levels when running rated/handicapped events,
 * and live entry fee financial collection tracking per player.
 * Enforces "all defaults on left side" with Free / Casual Event on the left.
 */

import { ref, computed, watch } from 'vue';
import { randomUuid } from '../../utils/randomId';
import type { Player } from '../../types/bracket';
import { DEFAULT_DEMO_PLAYERS } from '../../stores/bracketStore';
import { parseRosterText } from '../../engine/bracket';
import { Plus, Trash2, ClipboardPaste, Check, DollarSign, CheckCircle2, Clock } from 'lucide-vue-next';
import { playCashChink } from '../../utils/audioSynthesizer';
import { useSponsorStore } from '../../stores/sponsorStore';
import { useAppI18n } from '../../i18n';
import './playerRoster.css';
import './rosterFinancials.css';

const { t } = useAppI18n();

const props = withDefaults(
  defineProps<{
    isFlatRace?: boolean;
  }>(),
  {
    isFlatRace: false,
  }
);

const sponsorStore = useSponsorStore();

const players = defineModel<Player[]>('players', { required: true });
const trackFinancials = defineModel<boolean>('trackFinancials', { default: false });
const entryFee = defineModel<number>('entryFee', { default: 20 });

const newPlayerName = ref('');
const newPlayerFargo = ref<number | undefined>(650);
const newPlayerSkill = ref<number | undefined>(6);
/** Whether the player currently being keyed in has paid their entry fee */
const newPlayerPaid = ref(true);

/** Tracks which player ID is currently triggering a coin sparkle burst */
const sparklingPlayerId = ref<string | null>(null);
/** Glow pulse trigger for the live pot banner */
const isPotSparkling = ref(false);

// Paste modal/box state
const isPasteOpen = ref(false);
const pasteText = ref('');

// ==========================================
// FINANCIAL LEDGER COMPUTEDS & WATCHERS
// ==========================================

/** Number of registered players who have settled their entry fee */
const paidCount = computed(() => players.value.filter((p) => p.hasPaid).length);

/** Total gross cash collected from registered players */
const totalCollected = computed(() =>
  players.value.reduce((sum, p) => sum + (p.hasPaid ? (Number(entryFee.value) || 0) : 0), 0)
);

/** Projected gross purse if 100% of participants pay their entry fee */
const projectedPot = computed(() => players.value.length * (Number(entryFee.value) || 0));

/** Count of registered players with outstanding unpaid dues */
const unpaidCount = computed(() => players.value.length - paidCount.value);

/**
 * Whenever the buy-in / entry fee changes, synchronize all paid players
 * so their feePaid reflects the updated tournament buy-in amount.
 */
watch(
  entryFee,
  (newFee) => {
    const fee = Number(newFee) || 0;
    players.value.forEach((p) => {
      if (p.hasPaid) {
        p.feePaid = fee;
      }
    });
  },
  { immediate: true }
);

// ==========================================
// USER ACTIONS
// ==========================================

/** Adds a single walk-in player from the input row */
function addSinglePlayer() {
  if (!newPlayerName.value.trim()) return;
  players.value.push({
    id: `p-${randomUuid()}`,
    name: newPlayerName.value.trim(),
    fargoRate: props.isFlatRace ? undefined : newPlayerFargo.value,
    skillLevel: props.isFlatRace ? undefined : newPlayerSkill.value,
    seed: players.value.length + 1,
    hasPaid: trackFinancials.value ? newPlayerPaid.value : true,
    feePaid: trackFinancials.value && newPlayerPaid.value ? entryFee.value : 0,
  });
  newPlayerName.value = '';
}

/** Toggles individual player's entry fee payment status with procedural cash chime & sparkle animation */
function togglePaid(player: Player) {
  player.hasPaid = !player.hasPaid;
  if (player.hasPaid) {
    player.feePaid = entryFee.value;
    sparklingPlayerId.value = player.id;
    playCashChink();
    setTimeout(() => {
      sparklingPlayerId.value = null;
    }, 500);
  } else {
    player.feePaid = 0;
  }
}

/** 1-click bulk settlement for tournament directors to mark all players paid */
function markAllPaid() {
  playCashChink();
  isPotSparkling.value = true;
  setTimeout(() => {
    isPotSparkling.value = false;
  }, 600);

  players.value.forEach((p) => {
    p.hasPaid = true;
    p.feePaid = entryFee.value;
  });
}

function removePlayer(index: number) {
  players.value.splice(index, 1);
  players.value.forEach((p, i) => {
    p.seed = i + 1;
  });
}

function loadQuickPreset(count: number) {
  players.value = DEFAULT_DEMO_PLAYERS.slice(0, count).map((p, i) => ({
    ...p,
    id: `p-${Date.now()}-${i}`,
    seed: i + 1,
    hasPaid: true,
    feePaid: entryFee.value,
  }));
}

function handleToggleDemoMode() {
  const nextState = !sponsorStore.isDemoMode;
  sponsorStore.toggleDemoMode(nextState);
  if (nextState && players.value.length === 0) {
    loadQuickPreset(8);
  }
}

function handleBatchImport() {
  if (!pasteText.value.trim()) return;
  const parsed = parseRosterText(pasteText.value);
  if (parsed.length > 0) {
    players.value = parsed.map((p, i) => ({
      ...p,
      hasPaid: true,
      feePaid: entryFee.value,
      seed: i + 1,
    }));
    pasteText.value = '';
    isPasteOpen.value = false;
  }
}
</script>

<template>
  <div class="tab-pane">
    <!-- Tournament Financials & Prize Purse (Default Free on Left) -->
    <div class="financials-card">
      <label class="group-label">{{ t('setup.roster.financialsLabel') }}</label>
      <div class="radio-cards">
        <!-- DEFAULT ON LEFT: Free / Casual Event -->
        <label class="radio-card" :class="{ selected: trackFinancials === false }">
          <input v-model="trackFinancials" type="radio" :value="false" />
          <div class="radio-info">
            <strong>{{ t('setup.roster.freeTitle') }}</strong>
            <small>{{ t('setup.roster.freeDesc') }}</small>
          </div>
        </label>

        <!-- RIGHT: Track Financials & Prize Purse -->
        <label class="radio-card" :class="{ selected: trackFinancials === true }">
          <input v-model="trackFinancials" type="radio" :value="true" />
          <div class="radio-info">
            <strong>{{ t('setup.roster.paidTitle') }}</strong>
            <small>{{ t('setup.roster.paidDesc') }}</small>
          </div>
        </label>
      </div>

      <!-- Entry Fee Config Box (shown when trackFinancials is enabled) -->
      <div v-if="trackFinancials" class="financial-config-box">
        <div class="fee-row">
          <label for="t-entry-fee" class="fee-label">{{ t('setup.roster.entryFeeLabel') }}</label>
          <div class="input-with-symbol">
            <span class="currency-symbol">$</span>
            <input
              id="t-entry-fee"
              v-model.number="entryFee"
              type="number"
              min="0"
              max="1000"
              step="5"
              class="form-input fee-input"
              placeholder="20"
            />
          </div>
          <div class="fee-chips">
            <button
              v-for="amt in [10, 20, 25, 50]"
              :key="amt"
              type="button"
              class="fee-chip"
              :class="{ active: entryFee === amt }"
              @click="entryFee = amt"
            >
              ${{ amt }}
            </button>
          </div>
        </div>
        <div class="financial-hint">
          <DollarSign :size="12" class="text-emerald" />
          <span>{{ t('setup.roster.hint') }}</span>
        </div>
      </div>
    </div>

    <!-- Roster Presets & Action Toolbar -->
    <div class="roster-toolbar">
      <span class="roster-sub">
        {{ isFlatRace ? t('setup.roster.flatHelper') : t('setup.roster.ratedHelper') }}
      </span>
      <div class="quick-presets">
        <button
          type="button"
          class="btn-chip btn-paste-toggle"
          :class="{ active: isPasteOpen }"
          @click="isPasteOpen = !isPasteOpen"
        >
          <ClipboardPaste :size="13" />
          <span>{{ isPasteOpen ? t('setup.roster.closePaste') : t('setup.roster.pasteList') }}</span>
        </button>
        <button
          type="button"
          class="btn-chip"
          :class="{ highlight: sponsorStore.isDemoMode }"
          style="min-height: 44px;"
          @click="handleToggleDemoMode"
        >
          <span>{{ t('setup.roster.demoStatus', { state: sponsorStore.isDemoMode ? t('common.on') : t('common.off') }) }}</span>
        </button>
        <template v-if="sponsorStore.isDemoMode">
          <button type="button" class="btn-chip highlight" @click="loadQuickPreset(8)">{{ t('setup.roster.preset8') }}</button>
          <button type="button" class="btn-chip" @click="loadQuickPreset(16)">{{ t('setup.roster.preset16') }}</button>
          <button type="button" class="btn-chip" @click="loadQuickPreset(30)">{{ t('setup.roster.preset30') }}</button>
        </template>
        <button type="button" class="btn-chip danger" @click="players = []">{{ t('setup.roster.clearAll') }}</button>
      </div>
    </div>

    <!-- Live Pot & Settlement Banner (Displayed when financial tracking active) -->
    <div
      v-if="trackFinancials"
      class="financial-banner"
      :class="{
        'sparkle-active': isPotSparkling,
        'all-settled': unpaidCount === 0 && players.length > 0
      }"
    >
      <div class="pot-stats">
        <DollarSign :size="15" class="text-emerald" :class="{ 'sparkle-icon': isPotSparkling }" />
        <span class="pot-amount" :class="{ 'pot-glow': isPotSparkling }">${{ totalCollected }}</span>
        <span class="pot-progress">{{ t('setup.roster.collectedStats', { projected: projectedPot, paid: paidCount, total: players.length }) }}</span>
      </div>
      <button
        v-if="unpaidCount > 0"
        type="button"
        class="btn-chip emerald"
        :title="t('setup.roster.markAllPaidTitle')"
        @click="markAllPaid"
      >
        <Check :size="12" />
        <span>{{ t('setup.markAllPaidBtn', { fee: entryFee }) }}</span>
      </button>
    </div>

    <!-- Bulk Paste Box -->
    <div v-if="isPasteOpen" class="paste-drawer">
      <label class="paste-label">{{ t('setup.roster.pasteLabel') }}</label>
      <textarea
        v-model="pasteText"
        rows="4"
        :placeholder="t('setup.roster.pastePlaceholder')"
        class="paste-textarea"
      ></textarea>
      <div class="paste-actions">
        <button
          type="button"
          class="btn-import"
          :disabled="!pasteText.trim()"
          @click="handleBatchImport"
        >
          {{ t('setup.roster.importRoster') }}
        </button>
      </div>
    </div>

    <!-- Add Player Row -->
    <div class="add-player-row">
      <!-- Clean name input -->
      <input
        v-model="newPlayerName"
        type="text"
        :placeholder="isFlatRace ? t('setup.roster.walkInPlaceholder') : t('setup.roster.fullNamePlaceholder')"
        class="form-input flex-2"
        @keyup.enter="addSinglePlayer"
      />

      <!-- Rating inputs only shown in handicapped mode -->
      <template v-if="!isFlatRace">
        <input
          v-model.number="newPlayerFargo"
          type="number"
          :placeholder="t('setup.roster.fargoPlaceholder')"
          class="form-input flex-1"
          @keyup.enter="addSinglePlayer"
        />
        <input
          v-model.number="newPlayerSkill"
          type="number"
          :placeholder="t('setup.roster.slPlaceholder')"
          class="form-input flex-1"
          @keyup.enter="addSinglePlayer"
        />
      </template>

      <!-- Payment toggle for walk-in addition (only if tracking financials) -->
      <button
        v-if="trackFinancials"
        type="button"
        class="fee-toggle-btn"
        :class="newPlayerPaid ? 'is-paid' : 'is-unpaid'"
        :title="newPlayerPaid ? t('setup.roster.paidTitleTip') : t('setup.roster.unpaidTitleTip')"
        @click="newPlayerPaid = !newPlayerPaid"
      >
        <component :is="newPlayerPaid ? CheckCircle2 : Clock" :size="13" />
        <span>{{ newPlayerPaid ? t('setup.roster.paidAmount', { fee: entryFee }) : t('setup.roster.unpaid') }}</span>
      </button>

      <button
        type="button"
        class="btn-add-player"
        :disabled="!newPlayerName.trim()"
        @click="addSinglePlayer"
      >
        <Plus :size="16" />
        <span>{{ t('setup.roster.addBtn') }}</span>
      </button>
    </div>

    <!-- Roster Table List -->
    <div class="roster-list-box">
      <div v-if="players.length === 0" class="empty-roster">
        {{ t('setup.roster.emptyRoster') }}
      </div>

      <div
        v-for="(p, index) in players"
        :key="p.id"
        class="roster-item"
      >
        <span class="seed-num">#{{ index + 1 }}</span>
        <span class="p-name">{{ p.name }}</span>

        <!-- Rating tags only if they exist and not in flat race -->
        <span v-if="!isFlatRace && p.fargoRate" class="p-fargo">FR {{ p.fargoRate }}</span>
        <span v-if="!isFlatRace && p.skillLevel" class="p-skill">SL {{ p.skillLevel }}</span>

        <!-- Interactive Financial Status Pill (only if tracking financials) -->
        <button
          v-if="trackFinancials"
          type="button"
          class="paid-status-pill"
          :class="[
            p.hasPaid ? 'is-paid' : 'is-unpaid',
            { 'sparkle-pill': sparklingPlayerId === p.id }
          ]"
          :title="p.hasPaid ? t('setup.roster.clickMarkUnpaid') : t('setup.roster.clickMarkPaid')"
          @click="togglePaid(p)"
        >
          <component :is="p.hasPaid ? CheckCircle2 : Clock" :size="12" />
          <span>{{ p.hasPaid ? t('setup.roster.paidPill', { fee: entryFee }) : t('setup.roster.unpaid') }}</span>
        </button>

        <button
          type="button"
          class="btn-delete-item"
          :title="t('setup.roster.removePlayerTitle')"
          @click="removePlayer(index)"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>
  </div>
</template>
