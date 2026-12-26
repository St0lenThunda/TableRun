<script setup lang="ts">
/**
 * @file ScoreModal.vue
 * @description Tactile score-recording modal for tournament directors and players.
 * Supports real-time rack-by-rack score autosaving to Dexie and Bar TV signage,
 * while allowing matches to remain in-progress or finalize with winner progression.
 */

import { ref, computed, watch } from 'vue';
import type { Match } from '../../types/bracket';
import CompetitorScoreCard from './CompetitorScoreCard.vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useShotClockStore } from '../../stores/shotClockStore';
import { getEligibleSlotPlayers } from '../../engine/bracket';
import { X, CheckCircle, Timer, Users } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';
import './scoreModal.css';

const props = defineProps<{
  isOpen: boolean;
  match: Match | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'submit', payload: { matchId: string; score1: number; score2: number }): void;
}>();

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const shotClockStore = useShotClockStore();

function handleOpenShotClock() {
  if (props.match) {
    shotClockStore.openClock(props.match, props.match.tableName);
  }
}

const score1 = ref(0);
const score2 = ref(0);
const isLiveSaving = ref(false);
const errorMessage = ref<string | null>(null);
const isEditingPlayers = ref(false);

const slot1Options = computed(() =>
  props.match
    ? getEligibleSlotPlayers(
        bracketStore.matches,
        bracketStore.players,
        props.match,
        1,
        bracketStore.activeTournament?.format,
      )
    : [],
);

const slot2Options = computed(() =>
  props.match
    ? getEligibleSlotPlayers(
        bracketStore.matches,
        bracketStore.players,
        props.match,
        2,
        bracketStore.activeTournament?.format,
      )
    : [],
);

function getSlotSelectValue(slot: 1 | 2): string {
  if (!props.match) return '';
  const p = slot === 1 ? props.match.player1 : props.match.player2;
  if (p.isBye) return '__BYE__';
  return p.player?.id ?? '';
}

async function handleSlotPlayerChange(slot: 1 | 2, event: Event): Promise<void> {
  if (!props.match) return;
  const val = (event.target as HTMLSelectElement).value;
  if (val === '__BYE__') {
    await bracketStore.assignMatchSlot(props.match.id, slot, null, true);
  } else if (!val) {
    await bracketStore.assignMatchSlot(props.match.id, slot, null, false);
  } else {
    await bracketStore.assignMatchSlot(props.match.id, slot, val, false);
  }
}

// Sync initial scores when modal opens with a match
watch(
  () => props.match,
  (newMatch) => {
    if (newMatch) {
      score1.value = newMatch.player1.score;
      score2.value = newMatch.player2.score;
      errorMessage.value = null;
      isEditingPlayers.value =
        newMatch.status !== 'COMPLETED' && (!newMatch.player1.player || !newMatch.player2.player);
    }
  },
  { immediate: true }
);

const raceTo = computed(() => props.match?.player1.raceTo ?? 5);

/**
 * Persists the current rack scores to the database in real time.
 * Updates the bracket tree, Table Allocation shelf, and Bar TV displays immediately.
 */
async function syncLiveScore(): Promise<void> {
  if (!props.match) return;
  isLiveSaving.value = true;
  await bracketStore.updateLiveScore(props.match.id, score1.value, score2.value);
  isLiveSaving.value = false;
}

async function incrementScore(slot: 1 | 2): Promise<void> {
  if (slot === 1) score1.value++;
  else score2.value++;
  errorMessage.value = null;
  await syncLiveScore();
}

async function decrementScore(slot: 1 | 2): Promise<void> {
  if (slot === 1 && score1.value > 0) score1.value--;
  else if (slot === 2 && score2.value > 0) score2.value--;
  errorMessage.value = null;
  await syncLiveScore();
}

async function quickWin(slot: 1 | 2): Promise<void> {
  const target = raceTo.value;
  if (slot === 1) {
    score1.value = target;
    if (score2.value >= target) score2.value = target - 1;
  } else {
    score2.value = target;
    if (score1.value >= target) score1.value = target - 1;
  }
  errorMessage.value = null;
  await syncLiveScore();
}

/**
 * Validates whether the match can be finalized and concluded.
 */
function validateFinal(): boolean {
  const hasBye = Boolean(
    (props.match?.player1.player && props.match?.player2.isBye) ||
      (props.match?.player2.player && props.match?.player1.isBye),
  );
  if (!hasBye && score1.value === score2.value) {
    errorMessage.value = t('bracket.scoreModal.tieError');
    return false;
  }
  errorMessage.value = null;
  return true;
}

/** Closes modal while preserving real-time saved live scores and leaving match IN_PROGRESS */
async function handleCloseInProgress(): Promise<void> {
  if (props.match) {
    await bracketStore.updateLiveScore(props.match.id, score1.value, score2.value);
  }
  emit('close');
}

/** Finalizes match result, concludes match, frees table, and advances winner */
function handleSubmit(): void {
  if (!props.match || !validateFinal()) return;
  emit('submit', {
    matchId: props.match.id,
    score1: score1.value,
    score2: score2.value,
  });
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen && match"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="handleCloseInProgress"
      >
        <div class="score-modal-card">
          <!-- Mobile Pull/Drag Sheet Handle -->
          <div class="mobile-sheet-handle" aria-hidden="true"></div>

          <!-- Header -->
          <div class="modal-header">
            <div>
              <div class="header-tags">
                <span class="match-code-tag">{{ match.code }}</span>
                <span class="race-tag">{{ t('common.raceTo', { count: raceTo }) }}</span>
                <span v-if="match.tableName" class="table-tag">🎱 {{ match.tableName }}</span>
                <span class="live-sync-tag" :class="{ saving: isLiveSaving }">
                  <span class="live-dot" />
                  <span>{{ isLiveSaving ? t('bracket.scoreModal.savingRack') : t('bracket.scoreModal.liveAutosaved') }}</span>
                </span>
              </div>
              <h3 class="modal-title">{{ match.label }}</h3>
            </div>

            <div class="header-right-actions">
              <button
                v-if="match.status !== 'COMPLETED'"
                type="button"
                class="btn-open-clock"
                :title="isEditingPlayers ? t('bracket.scoreModal.doneEditTitle') : t('bracket.scoreModal.editPlayersTitle')"
                @click="isEditingPlayers = !isEditingPlayers"
              >
                <Users :size="13" />
                <span>{{ isEditingPlayers ? t('bracket.scoreModal.donePlayers') : t('bracket.scoreModal.editPlayers') }}</span>
              </button>

              <button
                type="button"
                class="btn-open-clock"
                :title="t('bracket.scoreModal.shotClockTitle')"
                @click="handleOpenShotClock"
              >
                <Timer :size="13" />
                <span>{{ t('bracket.scoreModal.shotClock') }}</span>
              </button>

              <button
                type="button"
                class="close-btn"
                :aria-label="t('common.close')"
                @click="handleCloseInProgress"
              >
                <X :size="20" />
              </button>
            </div>
          </div>

          <!-- Optional Matchup Slot Editor (for mirroring Rounds 2+ or fixing draws) -->
          <div
            v-if="isEditingPlayers && match.status !== 'COMPLETED'"
            style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 10px 14px; margin-bottom: 10px; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 12px;"
          >
            <label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: #94a3b8;">
              <span>{{ t('bracket.scoreModal.slot1Label') }}</span>
              <select
                :value="getSlotSelectValue(1)"
                style="min-height: 44px; padding: 6px 10px; border-radius: 8px; background: #020617; color: #f8fafc; border: 1px solid rgba(255,255,255,0.16); font-size: 13px; font-weight: 600;"
                @change="handleSlotPlayerChange(1, $event)"
              >
                <option value="">{{ t('bracket.scoreModal.tbdWaiting') }}</option>
                <option value="__BYE__">{{ t('common.bye') }}</option>
                <option v-for="p in slot1Options" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </label>
            <label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 700; color: #94a3b8;">
              <span>{{ t('bracket.scoreModal.slot2Label') }}</span>
              <select
                :value="getSlotSelectValue(2)"
                style="min-height: 44px; padding: 6px 10px; border-radius: 8px; background: #020617; color: #f8fafc; border: 1px solid rgba(255,255,255,0.16); font-size: 13px; font-weight: 600;"
                @change="handleSlotPlayerChange(2, $event)"
              >
                <option value="">{{ t('bracket.scoreModal.tbdWaiting') }}</option>
                <option value="__BYE__">{{ t('common.bye') }}</option>
                <option v-for="p in slot2Options" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </label>
          </div>

          <!-- Scoring Arena -->
          <div class="scoring-arena">
            <!-- Player 1 -->
            <CompetitorScoreCard
              :player="match.player1.player"
              :slot-number="1"
              :score="score1"
              :race-to="raceTo"
              :is-leading="score1 > score2"
              :is-victor="score1 >= raceTo"
              @increment="incrementScore(1)"
              @decrement="decrementScore(1)"
              @quick-win="quickWin(1)"
            />

            <!-- VS Badge -->
            <div class="vs-badge">
              <span>{{ t('common.vs') }}</span>
            </div>

            <!-- Player 2 -->
            <CompetitorScoreCard
              :player="match.player2.player"
              :slot-number="2"
              :score="score2"
              :race-to="raceTo"
              :is-leading="score2 > score1"
              :is-victor="score2 >= raceTo"
              @increment="incrementScore(2)"
              @decrement="decrementScore(2)"
              @quick-win="quickWin(2)"
            />
          </div>

          <!-- Error Alert -->
          <div v-if="errorMessage" class="error-banner">
            {{ errorMessage }}
          </div>

          <!-- Footer Actions -->
          <div class="modal-footer">
            <button
              type="button"
              class="btn btn-secondary"
              :title="t('bracket.scoreModal.keepInProgressTitle')"
              @click="handleCloseInProgress"
            >
              {{ t('bracket.scoreModal.keepInProgress') }}
            </button>

            <button
              type="button"
              class="btn btn-submit"
              :disabled="score1 === score2"
              :title="score1 === score2 ? t('bracket.scoreModal.finalizeDisabledTitle') : t('bracket.scoreModal.finalizeTitle')"
              @click="handleSubmit"
            >
              <CheckCircle :size="16" />
              <span>{{ t('bracket.scoreModal.finalizeMatch') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
