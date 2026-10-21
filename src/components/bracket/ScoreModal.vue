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
import { X, CheckCircle, Timer } from 'lucide-vue-next';

const props = defineProps<{
  isOpen: boolean;
  match: Match | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'submit', payload: { matchId: string; score1: number; score2: number }): void;
}>();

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

// Sync initial scores when modal opens with a match
watch(
  () => props.match,
  (newMatch) => {
    if (newMatch) {
      score1.value = newMatch.player1.score;
      score2.value = newMatch.player2.score;
      errorMessage.value = null;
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
  if (score1.value === score2.value) {
    errorMessage.value = 'Match cannot end in a tie. One competitor must be declared winner to advance.';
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
          <!-- Header -->
          <div class="modal-header">
            <div>
              <div class="header-tags">
                <span class="match-code-tag">{{ match.code }}</span>
                <span class="race-tag">Race to {{ raceTo }}</span>
                <span v-if="match.tableName" class="table-tag">🎱 {{ match.tableName }}</span>
                <span class="live-sync-tag" :class="{ saving: isLiveSaving }">
                  <span class="live-dot" />
                  <span>{{ isLiveSaving ? 'Saving rack...' : 'Live Rack Autosaved' }}</span>
                </span>
              </div>
              <h3 class="modal-title">{{ match.label }}</h3>
            </div>

            <div class="header-right-actions">
              <button
                type="button"
                class="btn-open-clock"
                title="Launch Official 30s/60s Match Shot Clock"
                @click="handleOpenShotClock"
              >
                <Timer :size="13" />
                <span>Shot Clock</span>
              </button>

              <button
                type="button"
                class="close-btn"
                aria-label="Close"
                @click="handleCloseInProgress"
              >
                <X :size="20" />
              </button>
            </div>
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
              <span>VS</span>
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
              title="Keep match running on table with saved scores"
              @click="handleCloseInProgress"
            >
              Keep In Progress & Close
            </button>

            <button
              type="button"
              class="btn btn-submit"
              :disabled="score1 === score2"
              :title="score1 === score2 ? 'Scores cannot be tied to conclude match' : 'Conclude match, advance winner, and free table'"
              @click="handleSubmit"
            >
              <CheckCircle :size="16" />
              <span>Finalize Match & Advance</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 7, 18, 0.82);
  backdrop-filter: blur(12px);
  padding: 16px;
}

.score-modal-card {
  width: 100%;
  max-width: 580px;
  background: linear-gradient(135deg, rgba(22, 27, 44, 0.98), rgba(13, 17, 28, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 24px rgba(6, 182, 212, 0.15);
  padding: 24px;
  color: #f8fafc;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
}

.header-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 6px;
}

.match-code-tag {
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  border-radius: 6px;
}

.race-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-radius: 6px;
}

.modal-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #f1f5f9;
}

.close-btn {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  transition: all 0.2s;
  display: flex;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.header-right-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.table-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  background: rgba(6, 182, 212, 0.12);
  color: #38bdf8;
  border-radius: 6px;
}

.live-sync-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
  border-radius: 6px;
  transition: all 0.2s ease;
}

.live-sync-tag.saving {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
  border-color: rgba(6, 182, 212, 0.3);
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 6px #10b981;
  animation: live-pulse-dot 2s infinite ease-in-out;
}

.live-sync-tag.saving .live-dot {
  background: #06b6d4;
  box-shadow: 0 0 6px #06b6d4;
}

@keyframes live-pulse-dot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.85); }
}

.btn-open-clock {
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.3);
  color: #38bdf8;
  padding: 6px 10px;
  font-size: 11.5px;
  font-weight: 600;
  border-radius: 7px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: all 0.15s ease;
}

.btn-open-clock:hover {
  background: rgba(6, 182, 212, 0.22);
  color: #fff;
  border-color: rgba(6, 182, 212, 0.5);
}

.scoring-arena {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 16px;
  align-items: center;
  margin-bottom: 20px;
}

.vs-badge {
  font-family: var(--mono);
  font-size: 13px;
  font-weight: 800;
  color: #64748b;
  padding: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.04);
}

.error-banner {
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  font-size: 13px;
  margin-bottom: 16px;
  text-align: center;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.btn {
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 600;
  border-radius: 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  transition: all 0.2s;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-submit {
  background: linear-gradient(135deg, #06b6d4, #0284c7);
  color: #fff;
  box-shadow: 0 4px 16px rgba(6, 182, 212, 0.35);
}

.btn-submit:hover:not(:disabled) {
  filter: brightness(1.15);
  transform: translateY(-1px);
}

.btn-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  filter: grayscale(1);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
</style>
