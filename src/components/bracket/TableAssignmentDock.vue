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
  return match?.code ?? 'In Match';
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
                <span class="dock-tag">TABLE ALLOCATION SCHEDULER</span>
                <h3 class="dock-title">Venue Tables</h3>
              </div>

              <div class="dock-metrics">
                <span class="metric-badge available">
                  {{ tableStore.openTableCount }} Available
                </span>
                <span class="metric-badge active">
                  {{ tableStore.activeTables.length }} in Match
                </span>
              </div>
            </div>

            <div class="header-right">
              <!-- Quick Add Table Button -->
              <button
                v-if="bracketStore.canEditMatches"
                type="button"
                class="btn-add-table"
                title="Add another pool table to this competition"
                @click="tableStore.addNextTable()"
              >
                <Plus :size="14" />
                <span>Add Table</span>
              </button>

              <!-- Quick Auto-Assign Button -->
              <button
                type="button"
                class="btn-auto-assign"
                :disabled="bracketStore.readyQueue.length === 0 || tableStore.openTableCount === 0"
                :title="
                  bracketStore.readyQueue.length === 0
                    ? 'All playable matches assigned'
                    : tableStore.openTableCount === 0
                    ? 'All venue tables currently in match'
                    : `Instantly pair ${Math.min(bracketStore.readyQueue.length, tableStore.openTableCount)} ready matches to free tables`
                "
                @click="handleAutoAssign"
              >
                <Zap :size="13" />
                <span>Auto-Assign ({{ Math.min(bracketStore.readyQueue.length, tableStore.openTableCount) }} ready)</span>
              </button>

              <!-- Close Shelf Button -->
              <button
                type="button"
                class="btn-close-shelf"
                title="Close Table Shelf"
                @click="tableStore.isDockExpanded = false"
              >
                <X :size="15" />
                <span>Close</span>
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
                    title="Drag this table onto a Ready match"
                  />
                  <span class="table-num">#{{ table.tableNumber }}</span>
                  <span class="table-name">{{ table.size }}</span>
                </div>

                <div class="table-card-actions-right">
                  <span class="table-status-pill">
                    {{ table.status === 'IN_MATCH' ? getMatchCodeForTable(table.currentMatchId) : 'OPEN' }}
                  </span>
                  <button
                    v-if="bracketStore.canEditMatches && tableStore.tables.length > 1"
                    type="button"
                    class="btn-remove-table"
                    :title="`Remove Table #${table.tableNumber}`"
                    :aria-label="`Remove Table #${table.tableNumber}`"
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
                  <span class="in-match-text">Match in progress</span>
                  <button
                    type="button"
                    class="btn-release"
                    title="Release table back to Available"
                    @click.stop="tableStore.unassignTable(table.id)"
                  >
                    <XCircle :size="12" />
                    <span>Free</span>
                  </button>
                </div>

                <div v-else class="open-drop-hint">
                  <Sparkles :size="11" class="sparkle-icon" />
                  <span>Drag table or drop match</span>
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

<style scoped>
.table-shelf-container {
  position: fixed;
  top: 52px;
  left: 0;
  right: 0;
  z-index: 90;
  pointer-events: auto;
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7);
}

.table-shelf {
  background: rgba(14, 19, 32, 0.98);
  backdrop-filter: blur(20px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.7);
  padding: 12px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  user-select: none;
}

/* Slide Transition */
.shelf-slide-enter-active,
.shelf-slide-leave-active {
  transition: all 0.22s ease-out;
}
.shelf-slide-enter-from,
.shelf-slide-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.dock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-left { display: flex; align-items: center; gap: 14px; }
.dock-title-group { display: flex; flex-direction: column; gap: 1px; }
.dock-tag { font-size: 9px; font-weight: 800; letter-spacing: 0.8px; color: #06b6d4; text-transform: uppercase; }
.dock-title { margin: 0; font-size: 14px; font-weight: 700; color: #f8fafc; }

.dock-metrics { display: flex; gap: 6px; }
.metric-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 5px;
  font-family: var(--mono);
}
.metric-badge.available { background: rgba(16, 185, 129, 0.15); color: #34d399; }
.metric-badge.active { background: rgba(6, 182, 212, 0.15); color: #38bdf8; }

.header-right { display: flex; align-items: center; gap: 8px; }

.btn-add-table {
  min-width: 44px;
  min-height: 44px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}
.btn-add-table:hover { background: rgba(56, 189, 248, 0.25); }

.table-card-actions-right { display: inline-flex; align-items: center; gap: 4px; }
.btn-remove-table {
  min-width: 44px;
  min-height: 44px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #f87171;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.btn-remove-table:hover { background: rgba(239, 68, 68, 0.25); }

.btn-auto-assign {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #34d399;
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-auto-assign:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.28);
  transform: translateY(-1px);
}
.btn-auto-assign:disabled { opacity: 0.4; cursor: not-allowed; }

.btn-close-shelf {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  padding: 5px 10px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-close-shelf:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }

.tables-track {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.table-card {
  min-width: 145px;
  background: rgba(10, 14, 24, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: all 0.15s;
}
.table-card.is-draggable { cursor: grab; }
.table-card.status-available { border-color: rgba(16, 185, 129, 0.3); }
.table-card.status-available:hover {
  border-color: rgba(16, 185, 129, 0.6);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.2);
}
.table-card.status-in_match {
  border-color: rgba(6, 182, 212, 0.4);
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.08), rgba(18, 24, 38, 0.9));
}
.table-card.drag-over {
  border-color: #34d399;
  background: rgba(16, 185, 129, 0.2);
  transform: scale(1.02);
}

.table-card-top { display: flex; align-items: center; justify-content: space-between; }
.table-title-row { display: flex; align-items: center; gap: 5px; }
.drag-handle { color: #64748b; }
.table-num { font-size: 12px; font-weight: 700; color: #f1f5f9; }
.table-name { font-size: 9.5px; color: #94a3b8; font-weight: 600; }
.table-status-pill {
  font-family: var(--mono);
  font-size: 9.5px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
}
.table-card.status-available .table-status-pill { color: #34d399; background: rgba(16, 185, 129, 0.15); }
.table-card.status-in_match .table-status-pill { color: #38bdf8; background: rgba(6, 182, 212, 0.2); }

.table-card-body { font-size: 10px; }
.open-drop-hint { display: flex; align-items: center; gap: 3px; color: #64748b; }
.sparkle-icon { color: #10b981; }

.in-match-info { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.live-pulse-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 6px #38bdf8;
}
.in-match-text { color: #38bdf8; font-weight: 600; font-size: 9.5px; }
.btn-release {
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #f87171;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 9.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
}
.btn-release:hover { background: rgba(239, 68, 68, 0.25); }
</style>
