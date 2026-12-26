<script setup lang="ts">
/**
 * @file PreFlightDrawModal.vue
 * @description Mobile-First Pre-Flight Draw Review & Placement Sheet (ADR-018).
 * Provides tournament directors a tactile, one-handed mobile interface to inspect
 * auto-seeded Round 1 pairings, tap-to-swap match positions, fix player typos/ratings,
 * and launch the tournament with a single thumb press.
 */

import { ref, computed } from 'vue';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import type { Match } from '../../types/bracket';
import {
  Sliders,
  X,
  ArrowUpDown,
  Edit3,
  Rocket,
  Users,
  Check,
  AlertCircle,
  HelpCircle,
} from 'lucide-vue-next';
import { hapticKeyTap } from '../../utils/hapticFeedback';
import { playBreakShotCrack } from '../../utils/audioSynthesizer';
import { useAppI18n, formatDisciplineLabel } from '../../i18n';
import './preFlightDrawModal.css';

const { t } = useAppI18n();

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const bracketStore = useBracketStore();
const tableStore = useTableStore();

/** All Round 1 matches in the Winners Bracket */
const round1Matches = computed(() =>
  bracketStore.matches.filter((m) => m.round === 1 && m.bracketType === 'WINNERS')
);

/** Active tournament aggregate */
const tournament = computed(() => bracketStore.activeTournament);

/** Whether a slot swap action is currently active in the store */
const isSwapActive = computed(() => !!bracketStore.pendingSlotSwap);

// Inline quick-editor state
const editingSlotKey = ref<string | null>(null);
const formName = ref('');
const formRating = ref<number | undefined>(undefined);
const formError = ref<string | null>(null);

/** Checks whether a specific match slot is the currently selected swap origin */
function isSourceSlot(matchId: string, slot: 1 | 2): boolean {
  return (
    bracketStore.pendingSlotSwap?.matchId === matchId &&
    bracketStore.pendingSlotSwap?.slot === slot
  );
}

/**
 * Handles tapping a competitor row or swap handle.
 * 1st tap: selects participant as swap source.
 * 2nd tap on another participant: executes instant slot swap with haptic pulse.
 * Tap on same participant: cancels swap.
 */
async function handleSlotClick(match: Match, slot: 1 | 2, event?: MouseEvent): Promise<void> {
  if (event) event.stopPropagation();
  hapticKeyTap();

  if (!bracketStore.pendingSlotSwap) {
    const participant = slot === 1 ? match.player1 : match.player2;
    const name = participant.player?.name ?? (participant.isBye ? t('common.bye') : t('bracket.slot'));
    bracketStore.initiateSlotSwap(match.id, slot, name);
  } else if (isSourceSlot(match.id, slot)) {
    bracketStore.cancelSlotSwap();
  } else {
    await bracketStore.executeSlotSwap(match.id, slot);
  }
}

/** Opens inline editor for a specific competitor slot */
function startInlineEdit(match: Match, slot: 1 | 2, event: MouseEvent): void {
  event.stopPropagation();
  const participant = slot === 1 ? match.player1 : match.player2;
  editingSlotKey.value = `${match.id}-${slot}`;
  formName.value = participant.player?.name || '';
  formRating.value = participant.player?.fargoRate || participant.player?.skillLevel || undefined;
  formError.value = null;
}

/** Cancels inline editor */
function cancelInlineEdit(): void {
  editingSlotKey.value = null;
  formError.value = null;
}

/** Commits inline correction or substitution */
async function commitInlineEdit(match: Match, slot: 1 | 2): Promise<void> {
  formError.value = null;
  const trimmed = formName.value.trim();
  if (!trimmed) {
    formError.value = t('bracket.preFlight.blankNameError');
    return;
  }

  const participant = slot === 1 ? match.player1 : match.player2;
  const existingPlayer = participant.player;

  if (existingPlayer) {
    // If name matches existing, simply update details
    if (existingPlayer.name === trimmed) {
      await bracketStore.updatePlayerDetails(existingPlayer.id, {
        name: trimmed,
        fargoRate: formRating.value,
        skillLevel: formRating.value,
      });
    } else {
      // Name changed: execute walk-in substitution
      await bracketStore.substitutePlayer(existingPlayer.id, {
        name: trimmed,
        fargoRate: formRating.value,
        skillLevel: formRating.value,
      });
    }
  }

  cancelInlineEdit();
}

/**
 * Finalizes draw review, plays break shot audio, and dispatches tournament tables.
 */
async function handleLockAndStart(): Promise<void> {
  hapticKeyTap();
  playBreakShotCrack();

  emit('close');
  bracketStore.closePreFlightReview();

  if (tableStore.autoAssignEnabled && tableStore.availableTables.length > 0) {
    await tableStore.autoAssignReadyMatches();
  }

  bracketStore.showNotification(t('bracket.notifications.drawLocked'));
}

function handleOpenRoster(): void {
  bracketStore.openRosterModal();
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="preflight-modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="emit('close')"
      >
        <div class="preflight-modal-card">
          <!-- Header -->
          <div class="preflight-header">
            <div class="preflight-header-left">
              <div class="preflight-icon-box">
                <Sliders :size="18" />
              </div>
              <div class="preflight-titles">
                <span class="preflight-badge">{{ t('bracket.preFlight.badge') }}</span>
                <h2 class="preflight-title">
                  {{ tournament?.name || t('bracket.preFlight.defaultTitle') }}
                </h2>
                <span class="preflight-subtitle">
                  {{
                    t('bracket.preFlight.subtitle', {
                      count: round1Matches.length,
                      discipline: formatDisciplineLabel(tournament?.discipline || '8-BALL', t),
                      race: tournament?.defaultRaceTo || 3,
                    })
                  }}
                </span>
              </div>
            </div>

            <button
              type="button"
              class="preflight-close-btn"
              :title="t('bracket.preFlight.closeTitle')"
              @click="emit('close')"
            >
              <X :size="20" />
            </button>
          </div>

          <!-- Tip / Guidance Bar -->
          <div class="preflight-tip-bar">
            <HelpCircle :size="14" class="tip-icon" />
            <span>
              <strong>{{ t('bracket.preFlight.tipBold') }}</strong> {{ t('bracket.preFlight.tipText') }}
            </span>
          </div>

          <!-- Round 1 Match Pairings Stream -->
          <div class="preflight-pairings-stream">
            <div
              v-for="match in round1Matches"
              :key="match.id"
              class="preflight-match-card"
            >
              <!-- Micro Header -->
              <div class="match-micro-header">
                <span class="match-code-tag">{{ match.code }}</span>
                <span v-if="match.player1.isBye || match.player2.isBye" class="bye-advancement-pill">
                  {{ t('bracket.preFlight.byeAdvancement') }}
                </span>
              </div>

              <!-- Competitor 1 -->
              <div
                class="preflight-competitor-row"
                :class="{
                  'is-swap-source': isSourceSlot(match.id, 1),
                  'is-swap-candidate': isSwapActive && !isSourceSlot(match.id, 1),
                }"
                @click="handleSlotClick(match, 1)"
              >
                <div class="competitor-info-col">
                  <span class="competitor-seed-badge">
                    #{{ match.player1.player?.seed ?? '—' }}
                  </span>

                  <div class="competitor-name-wrap">
                    <span class="competitor-name" :class="{ 'is-bye': match.player1.isBye }">
                      {{ match.player1.player?.name ?? (match.player1.isBye ? t('bracket.preFlight.byeAutoWin') : t('bracket.preFlight.openSlot')) }}
                    </span>
                    <span v-if="match.player1.player?.fargoRate" class="competitor-rating">
                      FR {{ match.player1.player.fargoRate }}
                    </span>
                  </div>
                </div>

                <div class="competitor-actions">
                  <!-- Quick Edit Button (if player exists) -->
                  <button
                    v-if="match.player1.player"
                    type="button"
                    class="btn-preflight-edit"
                    :title="t('bracket.preFlight.editTitle')"
                    @click="startInlineEdit(match, 1, $event)"
                  >
                    <Edit3 :size="13" />
                  </button>

                  <!-- Swap Handle Button -->
                  <button
                    type="button"
                    class="btn-preflight-swap"
                    :class="{ 'is-active-swap': isSourceSlot(match.id, 1) }"
                    :title="isSourceSlot(match.id, 1) ? t('bracket.preFlight.cancelSwapTitle') : t('bracket.preFlight.swapTitle')"
                    @click="handleSlotClick(match, 1, $event)"
                  >
                    <ArrowUpDown :size="13" />
                  </button>
                </div>
              </div>

              <!-- Inline Editor for Slot 1 -->
              <div
                v-if="editingSlotKey === `${match.id}-1`"
                class="preflight-inline-editor"
              >
                <div class="inline-form-row">
                  <input
                    v-model="formName"
                    type="text"
                    class="inline-form-input"
                    :placeholder="t('bracket.preFlight.playerNamePlaceholder')"
                    autofocus
                  />
                  <input
                    v-model.number="formRating"
                    type="number"
                    class="inline-form-input"
                    :placeholder="t('bracket.preFlight.ratingPlaceholder')"
                  />
                </div>
                <div v-if="formError" class="editor-error-msg">
                  <AlertCircle :size="12" />
                  <span>{{ formError }}</span>
                </div>
                <div class="inline-actions-group">
                  <button type="button" class="btn-inline-cancel" @click="cancelInlineEdit">
                    {{ t('common.cancel') }}
                  </button>
                  <button type="button" class="btn-inline-save" @click="commitInlineEdit(match, 1)">
                    <Check :size="13" />
                    <span>{{ t('common.save') }}</span>
                  </button>
                </div>
              </div>

              <!-- VS Divider -->
              <div class="match-vs-divider"></div>

              <!-- Competitor 2 -->
              <div
                class="preflight-competitor-row"
                :class="{
                  'is-swap-source': isSourceSlot(match.id, 2),
                  'is-swap-candidate': isSwapActive && !isSourceSlot(match.id, 2),
                }"
                @click="handleSlotClick(match, 2)"
              >
                <div class="competitor-info-col">
                  <span class="competitor-seed-badge">
                    #{{ match.player2.player?.seed ?? '—' }}
                  </span>

                  <div class="competitor-name-wrap">
                    <span class="competitor-name" :class="{ 'is-bye': match.player2.isBye }">
                      {{ match.player2.player?.name ?? (match.player2.isBye ? t('bracket.preFlight.byeAutoWin') : t('bracket.preFlight.openSlot')) }}
                    </span>
                    <span v-if="match.player2.player?.fargoRate" class="competitor-rating">
                      FR {{ match.player2.player.fargoRate }}
                    </span>
                  </div>
                </div>

                <div class="competitor-actions">
                  <!-- Quick Edit Button (if player exists) -->
                  <button
                    v-if="match.player2.player"
                    type="button"
                    class="btn-preflight-edit"
                    :title="t('bracket.preFlight.editTitle')"
                    @click="startInlineEdit(match, 2, $event)"
                  >
                    <Edit3 :size="13" />
                  </button>

                  <!-- Swap Handle Button -->
                  <button
                    type="button"
                    class="btn-preflight-swap"
                    :class="{ 'is-active-swap': isSourceSlot(match.id, 2) }"
                    :title="isSourceSlot(match.id, 2) ? t('bracket.preFlight.cancelSwapTitle') : t('bracket.preFlight.swapTitle')"
                    @click="handleSlotClick(match, 2, $event)"
                  >
                    <ArrowUpDown :size="13" />
                  </button>
                </div>
              </div>

              <!-- Inline Editor for Slot 2 -->
              <div
                v-if="editingSlotKey === `${match.id}-2`"
                class="preflight-inline-editor"
              >
                <div class="inline-form-row">
                  <input
                    v-model="formName"
                    type="text"
                    class="inline-form-input"
                    :placeholder="t('bracket.preFlight.playerNamePlaceholder')"
                    autofocus
                  />
                  <input
                    v-model.number="formRating"
                    type="number"
                    class="inline-form-input"
                    :placeholder="t('bracket.preFlight.ratingPlaceholder')"
                  />
                </div>
                <div v-if="formError" class="editor-error-msg">
                  <AlertCircle :size="12" />
                  <span>{{ formError }}</span>
                </div>
                <div class="inline-actions-group">
                  <button type="button" class="btn-inline-cancel" @click="cancelInlineEdit">
                    {{ t('common.cancel') }}
                  </button>
                  <button type="button" class="btn-inline-save" @click="commitInlineEdit(match, 2)">
                    <Check :size="13" />
                    <span>{{ t('common.save') }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Sticky Bottom Action Dock (Thumb Reach) -->
          <div class="preflight-footer-dock">
            <button
              type="button"
              class="btn-dock-roster"
              :title="t('bracket.preFlight.fullRosterTitle')"
              @click="handleOpenRoster"
            >
              <Users :size="14" />
              <span>{{ t('bracket.preFlight.fullRoster') }}</span>
            </button>

            <button
              type="button"
              class="btn-dock-start"
              :title="t('bracket.preFlight.lockAndStartTitle')"
              @click="handleLockAndStart"
            >
              <Rocket :size="16" />
              <span>{{ t('bracket.preFlight.lockAndStart') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

