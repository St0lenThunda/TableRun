<script setup lang="ts">
/**
 * @file TableAssignmentDock.vue
 * @description Floating Venue Billiard Tables Shelf supporting drag-and-drop match assignments.
 * Slides down smoothly over the bracket canvas on demand to preserve maximum vertical space.
 */

import { ref } from 'vue';
import { useTableStore } from '../../stores/tableStore';
import { useBracketStore } from '../../stores/bracketStore';
import type { BilliardTable } from '../../db';
import {
  Sparkles,
  GripVertical,
  XCircle,
  Zap,
  X,
  Plus,
  Trash2,
} from 'lucide-vue-next';
import TableQuickView from './TableQuickView.vue';
import { useAppI18n } from '../../i18n';
import './tableAssignmentDock.css';

const { t } = useAppI18n();
const tableStore = useTableStore();
const bracketStore = useBracketStore();
const draggedOverTableId = ref<string | null>(null);
const isDraggingTable = ref(false);
const tableDragCounters = new Map<string, number>();

function handleTableDragStart(event: DragEvent, table: BilliardTable) {
  if (!bracketStore.canEditMatches) return;
  if (table.status !== 'AVAILABLE') return;
  isDraggingTable.value = true;
  tableStore.dragActivePayload = { type: 'TABLE', id: table.id };

  if (event.dataTransfer) {
    const payload = {
      type: 'TABLE',
      tableId: table.id,
      tableName: table.name,
    };
    const jsonStr = JSON.stringify(payload);
    event.dataTransfer.setData('text/plain', jsonStr);
    event.dataTransfer.setData('application/json', jsonStr);
    event.dataTransfer.effectAllowed = 'copyMove';
  }
}

function handleTableDragEnd() {
  tableStore.dragActivePayload = null;
  // Delay clearing drag state so mouseup click doesn't trigger openTableQuickView
  setTimeout(() => {
    isDraggingTable.value = false;
  }, 120);
}

function handleTableCardClick(table: BilliardTable) {
  if (isDraggingTable.value) return;
  tableStore.openTableQuickView(table.id);
}

function handleDragEnter(_event: DragEvent, table: BilliardTable) {
  if (table.status === 'AVAILABLE') {
    const count = (tableDragCounters.get(table.id) || 0) + 1;
    tableDragCounters.set(table.id, count);
    draggedOverTableId.value = table.id;
  }
}

function handleDragOver(event: DragEvent, table: BilliardTable) {
  if (table.status === 'AVAILABLE') {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    draggedOverTableId.value = table.id;
  }
}

function handleDragLeave(table: BilliardTable) {
  const count = (tableDragCounters.get(table.id) || 1) - 1;
  tableDragCounters.set(table.id, Math.max(0, count));
  if (count <= 0 && draggedOverTableId.value === table.id) {
    draggedOverTableId.value = null;
  }
}

async function handleDropOnTable(event: DragEvent, table: BilliardTable) {
  event.preventDefault();
  draggedOverTableId.value = null;
  tableDragCounters.set(table.id, 0);

  if (table.status !== 'AVAILABLE') return;

  // Primary source of truth: reactive store payload
  let matchId: string | null = null;
  if (tableStore.dragActivePayload?.type === 'MATCH') {
    matchId = tableStore.dragActivePayload.id;
  }

  // Fallback to dataTransfer if available
  if (!matchId && event.dataTransfer) {
    try {
      const rawData =
        event.dataTransfer.getData('application/json') ||
        event.dataTransfer.getData('text/plain');
      if (rawData) {
        const data = JSON.parse(rawData);
        if (data.type === 'MATCH' && data.matchId) {
          matchId = data.matchId;
        }
      }
    } catch {
      // Ignore invalid JSON payloads
    }
  }

  if (matchId) {
    await tableStore.assignMatchToTable(table.id, matchId);
  }
}

async function handleAutoAssign() {
  await tableStore.autoAssignReadyMatches();
}

function getMatchCodeForTable(matchId: string | null): string {
  if (!matchId) return '';
  const match = bracketStore.matches.find((m) => m.id === matchId);
  return match?.code ?? t('bracket.tableDock.inMatchFallback');
}
</script>

<template>
  <Teleport to="body">
    <Transition name="shelf-slide">
      <div
        v-if="tableStore.isDockExpanded"
        class="table-shelf-container"
      >
        <div class="table-shelf">
          <!-- Dock Header Bar -->
          <div class="dock-header">
            <div class="header-left">
              <div class="dock-title-group">
                <span class="dock-tag">{{ t('bracket.tableDock.schedulerTag') }}</span>
                <h3 class="dock-title">{{ t('bracket.tableDock.venueTables') }}</h3>
              </div>

              <div class="dock-metrics">
                <span class="metric-badge available">
                  {{ t('bracket.tableDock.availableCount', { count: tableStore.openTableCount }) }}
                </span>
                <span class="metric-badge active">
                  {{ t('bracket.tableDock.inMatchCount', { count: tableStore.activeTables.length }) }}
                </span>
              </div>
            </div>

            <div class="header-right">
              <!-- Quick Add Table Button -->
              <button
                v-if="bracketStore.canEditMatches"
                type="button"
                class="btn-add-table"
                :title="t('bracket.tableDock.addTableTitle')"
                @click="tableStore.addNextTable()"
              >
                <Plus :size="14" />
                <span>{{ t('bracket.tableDock.addTable') }}</span>
              </button>

              <!-- Quick Auto-Assign Button -->
              <button
                type="button"
                class="btn-auto-assign"
                :disabled="bracketStore.readyQueue.length === 0 || tableStore.openTableCount === 0"
                :title="
                  bracketStore.readyQueue.length === 0
                    ? t('bracket.tableDock.allAssignedTitle')
                    : tableStore.openTableCount === 0
                    ? t('bracket.tableDock.allInMatchTitle')
                    : t('bracket.tableDock.readyToAssignTitle', { count: Math.min(bracketStore.readyQueue.length, tableStore.openTableCount) })
                "
                @click="handleAutoAssign"
              >
                <Zap :size="13" />
                <span>{{ t('bracket.tableDock.autoAssignCount', { count: Math.min(bracketStore.readyQueue.length, tableStore.openTableCount) }) }}</span>
              </button>

              <!-- Close Shelf Button -->
              <button
                type="button"
                class="btn-close-shelf"
                :title="t('bracket.tableDock.closeShelfTitle')"
                @click="tableStore.isDockExpanded = false"
              >
                <X :size="15" />
                <span>{{ t('common.close') }}</span>
              </button>
            </div>
          </div>

          <!-- Tables Carousel / Row -->
          <div class="tables-track">
            <div
              v-for="table in tableStore.tables"
              :key="table.id"
              class="table-card"
              :class="[
                `status-${table.status.toLowerCase()}`,
                {
                  'drag-over': draggedOverTableId === table.id,
                  'is-draggable': bracketStore.canEditMatches && table.status === 'AVAILABLE',
                }
              ]"
              :draggable="bracketStore.canEditMatches && table.status === 'AVAILABLE'"
              @click="handleTableCardClick(table)"
              @dragstart="(e) => handleTableDragStart(e, table)"
              @dragend="handleTableDragEnd"
              @dragenter="(e) => handleDragEnter(e, table)"
              @dragover="(e) => handleDragOver(e, table)"
              @dragleave="() => handleDragLeave(table)"
              @drop="(e) => handleDropOnTable(e, table)"
            >
              <!-- Card Header -->
              <div class="table-card-top">
                <div class="table-title-row">
                  <GripVertical
                    v-if="table.status === 'AVAILABLE'"
                    :size="13"
                    class="drag-handle"
                    :title="t('bracket.tableDock.dragTableTitle')"
                  />
                  <span class="table-num">#{{ table.tableNumber }}</span>
                  <span class="table-name">{{ table.size }}</span>
                </div>

                <div class="table-card-actions-right">
                  <span class="table-status-pill">
                    {{ table.status === 'IN_MATCH' ? getMatchCodeForTable(table.currentMatchId) : t('bracket.tableDock.openPill') }}
                  </span>
                  <button
                    v-if="bracketStore.canEditMatches && tableStore.tables.length > 1"
                    type="button"
                    class="btn-remove-table"
                    :title="t('bracket.tableDock.removeTableTitle', { number: table.tableNumber })"
                    :aria-label="t('bracket.tableDock.removeTableTitle', { number: table.tableNumber })"
                    @click.stop="tableStore.removeTable(table.id)"
                  >
                    <Trash2 :size="13" />
                  </button>
                </div>
              </div>

              <!-- Card Body -->
              <div class="table-card-body">
                <div v-if="table.status === 'IN_MATCH'" class="in-match-info">
                  <span class="live-pulse-dot"></span>
                  <span class="in-match-text">{{ t('bracket.tableDock.matchInProgress') }}</span>
                  <button
                    type="button"
                    class="btn-release"
                    :title="t('bracket.tableDock.releaseTableTitle')"
                    @click.stop="tableStore.unassignTable(table.id)"
                  >
                    <XCircle :size="12" />
                    <span>{{ t('bracket.tableDock.free') }}</span>
                  </button>
                </div>

                <div v-else class="open-drop-hint">
                  <Sparkles :size="11" class="sparkle-icon" />
                  <span>{{ t('bracket.tableDock.dragOrDrop') }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Table Quick View Modal Drawer -->
        <TableQuickView />
      </div>
    </Transition>
  </Teleport>
</template>
