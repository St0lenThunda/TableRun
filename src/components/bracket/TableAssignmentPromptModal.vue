<script setup lang="ts">
/**
 * @file TableAssignmentPromptModal.vue
 * @description Accessible, glassmorphic modal prompted when a venue billiard table opens up
 * during a tournament where Automated Table Assignment is turned OFF.
 * Allows tournament directors to:
 * 1. 1-click assign the next priority ready match in the queue.
 * 2. Pick a specific waiting ready match to send to the open table.
 * 3. Switch between open tables if multiple tables are currently available.
 * 4. Leave the table open / unassigned.
 * 5. One-click switch to full Automated Assignment mode on the fly.
 */

import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useTableStore } from '../../stores/tableStore';
import { useBracketStore } from '../../stores/bracketStore';
import type { BilliardTable } from '../../db';
import type { Match } from '../../types/bracket';
import { useAppI18n } from '../../i18n';
import {
  Sparkles,
  Zap,
  Grid,
  X,
  CheckCircle,
  Clock,
  ArrowRight,
} from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  isOpen: boolean;
  tableId?: string | null;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const tableStore = useTableStore();
const bracketStore = useBracketStore();

const activeTableId = ref<string>('');

// Sync active table selection when prompt opens or tableId prop changes
watch(
  () => [props.isOpen, props.tableId],
  ([open, id]) => {
    if (open) {
      if (id && tableStore.tables.some((t) => t.id === id)) {
        activeTableId.value = String(id);
      } else if (tableStore.availableTables.length > 0) {
        activeTableId.value = tableStore.availableTables[0].id;
      }
    }
  },
  { immediate: true }
);

/** The target table currently selected for match assignment */
const selectedTable = computed<BilliardTable | null>(() => {
  return tableStore.tables.find((t) => t.id === activeTableId.value) || tableStore.availableTables[0] || null;
});

/** Top recommended match waiting in the ready queue */
const recommendedMatch = computed<Match | null>(() => {
  return bracketStore.readyQueue[0] ?? null;
});

/** Other ready matches waiting in queue */
const otherReadyMatches = computed<Match[]>(() => {
  return bracketStore.readyQueue.slice(1);
});

/** Assigns a specific match to the active table and closes prompt */
async function handleAssignMatch(matchId: string): Promise<void> {
  if (!selectedTable.value) return;
  await tableStore.assignMatchToTable(selectedTable.value.id, matchId);
  emit('close');
}

/** Assigns top recommended match to the active table */
async function handleAssignRecommended(): Promise<void> {
  if (!recommendedMatch.value || !selectedTable.value) return;
  await handleAssignMatch(recommendedMatch.value.id);
}

/** Opens floating table dock for drag-and-drop allocation and closes modal */
function handleOpenTableDock(): void {
  tableStore.isDockExpanded = true;
  emit('close');
}

/** Turns on Auto-Assign mode permanently and dispatches all open tables */
async function handleTurnOnAutoAssign(): Promise<void> {
  tableStore.setAutoAssign(true);
  emit('close');
}

/** Keyboard shortcuts: Enter to assign recommended, Escape to dismiss */
function handleKeyDown(event: KeyboardEvent): void {
  if (!props.isOpen) return;
  if (event.key === 'Escape') {
    emit('close');
  } else if (event.key === 'Enter' && recommendedMatch.value && !event.shiftKey) {
    event.preventDefault();
    handleAssignRecommended();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen && selectedTable"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="emit('close')"
      >
        <div class="prompt-modal-card">
          <!-- Header -->
          <div class="modal-header">
            <div class="header-info">
              <div class="header-badge">
                <Sparkles :size="13" />
                <span>{{ t('bracket.tablePrompt.badge') }}</span>
              </div>
              <h3 class="modal-title">
                {{ t('bracket.tablePrompt.tableAvailable', { table: selectedTable.name }) }}
              </h3>
              <p class="modal-sub">
                {{ t('bracket.tablePrompt.subtitle') }}
              </p>
            </div>

            <button
              type="button"
              class="close-btn"
              :aria-label="t('bracket.resetModal.closeDialog')"
              @click="emit('close')"
            >
              <X :size="18" />
            </button>
          </div>

          <!-- Multi-Table Switcher (when > 1 table is open) -->
          <div v-if="tableStore.availableTables.length > 1" class="open-tables-bar">
            <span class="open-tables-label">{{ t('bracket.tablePrompt.availableTablesCount', { count: tableStore.availableTables.length }) }}</span>
            <div class="table-pills">
              <button
                v-for="tbl in tableStore.availableTables"
                :key="tbl.id"
                type="button"
                class="table-pill"
                :class="{ active: tbl.id === activeTableId }"
                @click="activeTableId = tbl.id"
              >
                #{{ tbl.tableNumber }} ({{ tbl.size }})
              </button>
            </div>
          </div>

          <!-- Modal Body: Recommended Match -->
          <div class="modal-body">
            <div v-if="recommendedMatch" class="recommended-card">
              <div class="rec-header">
                <div class="rec-tag">
                  <Zap :size="12" />
                  <span>{{ t('bracket.tablePrompt.recommendedTag') }}</span>
                </div>
                <span class="match-bracket-badge">
                  {{ t('bracket.tablePrompt.bracketRound', { bracket: recommendedMatch.bracketType, round: recommendedMatch.round }) }}
                </span>
              </div>

              <!-- Head-to-Head Card -->
              <div class="rec-matchup">
                <div class="match-code-tag">{{ recommendedMatch.code }}</div>
                <div class="player-names">
                  <div class="p-row">
                    <span v-if="recommendedMatch.player1.player?.seed" class="p-seed">
                      #{{ recommendedMatch.player1.player.seed }}
                    </span>
                    <span class="p-name">{{ recommendedMatch.player1.player?.name || t('common.tbd') }}</span>
                  </div>
                  <span class="vs-divider">{{ t('common.vs') }}</span>
                  <div class="p-row">
                    <span v-if="recommendedMatch.player2.player?.seed" class="p-seed">
                      #{{ recommendedMatch.player2.player.seed }}
                    </span>
                    <span class="p-name">{{ recommendedMatch.player2.player?.name || t('common.tbd') }}</span>
                  </div>
                </div>
                <div class="race-tag">{{ t('common.raceTo', { count: recommendedMatch.player1.raceTo }) }}</div>
              </div>

              <!-- Primary Action CTA -->
              <button
                type="button"
                class="btn-primary-assign"
                @click="handleAssignRecommended"
              >
                <CheckCircle :size="16" />
                <span>{{ t('bracket.tablePrompt.assignBtn', { table: selectedTable.name }) }}</span>
              </button>
            </div>

            <!-- Fallback if no matches are waiting in queue -->
            <div v-else class="empty-queue-card">
              <Clock :size="24" class="text-amber" />
              <p class="empty-title">{{ t('bracket.tablePrompt.noReadyTitle') }}</p>
              <p class="empty-sub">
                {{ t('bracket.tablePrompt.noReadySub', { table: selectedTable.name }) }}
              </p>
            </div>

            <!-- Other Queued Matches in Queue -->
            <div v-if="otherReadyMatches.length > 0" class="other-matches-section">
              <div class="section-title-row">
                <span class="section-title">{{ t('bracket.tablePrompt.chooseOther', { count: otherReadyMatches.length }) }}</span>
              </div>
              <div class="other-matches-list">
                <div
                  v-for="om in otherReadyMatches"
                  :key="om.id"
                  class="other-match-row"
                >
                  <div class="om-info">
                    <span class="om-code">{{ om.code }}</span>
                    <span class="om-players">
                      {{ om.player1.player?.name || t('common.tbd') }} {{ t('common.vs') }} {{ om.player2.player?.name || t('common.tbd') }}
                    </span>
                    <span class="om-bracket">{{ om.bracketType === 'LOSERS' ? t('bracket.tablePrompt.losersRound', { round: om.round }) : t('bracket.tablePrompt.winnersRound', { round: om.round }) }}</span>
                  </div>
                  <button
                    type="button"
                    class="btn-assign-sub"
                    @click="handleAssignMatch(om.id)"
                  >
                    <span>{{ t('bracket.tablePrompt.sendToTable', { number: selectedTable.tableNumber }) }}</span>
                    <ArrowRight :size="12" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Footer Actions -->
          <div class="modal-footer">
            <div class="footer-left">
              <button
                type="button"
                class="btn-switch-auto"
                :title="t('bracket.tablePrompt.switchAutoTitle')"
                @click="handleTurnOnAutoAssign"
              >
                <Zap :size="13" class="text-emerald" />
                <span>{{ t('bracket.tablePrompt.switchAuto') }}</span>
              </button>
            </div>

            <div class="footer-buttons">
              <button
                type="button"
                class="btn btn-secondary"
                @click="emit('close')"
              >
                {{ t('bracket.tablePrompt.leaveOpen') }}
              </button>
              <button
                type="button"
                class="btn btn-dock"
                @click="handleOpenTableDock"
              >
                <Grid :size="14" />
                <span>{{ t('bracket.tablePrompt.openShelf') }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
@import './tableAssignmentPrompt.css';
</style>
