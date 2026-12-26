<script setup lang="ts">
/**
 * @file VenueTablesTab.vue
 * @description Setup tab for configuring physical pool tables in the hall and table dispatch automation.
 * Enforces "all defaults on left side" with automated table assignment on the left.
 * Extracted to uphold the Spectral Suite Anti-God Component rule (<500 lines).
 */

import { ref } from 'vue';
import { useTableStore } from '../../stores/tableStore';
import { Plus, Trash2 } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const autoAssign = defineModel<boolean>('autoAssign', { default: true });
const tableStore = useTableStore();

const newTableNumber = ref(tableStore.tables.length + 1);
const newTableName = ref(t('setup.tables.defaultTableName', { number: tableStore.tables.length + 1 }));
const newTableSize = ref<'7ft' | '8ft' | '9ft'>('9ft');

async function handleAddTable() {
  await tableStore.addTable({
    tableNumber: newTableNumber.value,
    name: newTableName.value,
    size: newTableSize.value,
  });
  newTableNumber.value = tableStore.tables.length + 1;
  newTableName.value = `${t('common.table')} ${newTableNumber.value} (${newTableSize.value})`;
}

async function handleRemoveTable(tableId: string) {
  await tableStore.removeTable(tableId);
}

function formatTableStatus(status: string): string {
  switch (status) {
    case 'AVAILABLE':
      return t('setup.tableStatuses.AVAILABLE');
    case 'OPEN':
      return t('setup.tableStatuses.OPEN');
    case 'IN_MATCH':
      return t('setup.tableStatuses.IN_MATCH');
    case 'WARMUP':
      return t('setup.tableStatuses.WARMUP');
    case 'RESERVED':
      return t('setup.tableStatuses.RESERVED');
    case 'MAINTENANCE':
      return t('setup.tableStatuses.MAINTENANCE');
    default:
      return status;
  }
}
</script>

<template>
  <div class="tab-pane">
    <!-- Table Allocation Mode: Automated vs Manual Prompt (Default on Left) -->
    <div class="form-group">
      <label class="group-label">{{ t('setup.tables.modeLabel') }}</label>
      <div class="radio-cards">
        <!-- DEFAULT ON LEFT: Automated Table Assignment -->
        <label class="radio-card" :class="{ selected: autoAssign === true }">
          <input v-model="autoAssign" type="radio" :value="true" />
          <div class="radio-info">
            <strong>{{ t('setup.tables.autoTitle') }}</strong>
            <small>{{ t('setup.tables.autoDesc') }}</small>
          </div>
        </label>

        <!-- RIGHT: Prompt When Table Opens (Manual) -->
        <label class="radio-card" :class="{ selected: autoAssign === false }">
          <input v-model="autoAssign" type="radio" :value="false" />
          <div class="radio-info">
            <strong>{{ t('setup.tables.manualTitle') }}</strong>
            <small>{{ t('setup.tables.manualDesc') }}</small>
          </div>
        </label>
      </div>
    </div>

    <!-- Table Configuration Header -->
    <div class="roster-toolbar">
      <span class="roster-sub">{{ t('setup.tables.subHeader') }}</span>
    </div>

    <!-- Add Table Form -->
    <div class="add-table-row">
      <input
        v-model.number="newTableNumber"
        type="number"
        :placeholder="t('setup.tables.tableNumPlaceholder')"
        class="form-input w-20"
      />
      <input
        v-model="newTableName"
        type="text"
        :placeholder="t('setup.tables.tableNamePlaceholder')"
        class="form-input flex-2"
      />
      <select v-model="newTableSize" class="form-select flex-1">
        <option value="9ft">{{ t('setup.tables.size9ft') }}</option>
        <option value="8ft">{{ t('setup.tables.size8ft') }}</option>
        <option value="7ft">{{ t('setup.tables.size7ft') }}</option>
      </select>
      <button type="button" class="btn-add-table" @click="handleAddTable">
        <Plus :size="16" />
        <span>{{ t('setup.tables.addTableBtn') }}</span>
      </button>
    </div>

    <!-- Tables List -->
    <div class="roster-list-box">
      <div
        v-for="tbl in tableStore.tables"
        :key="tbl.id"
        class="roster-item"
      >
        <span class="seed-num">#{{ tbl.tableNumber }}</span>
        <span class="p-name">{{ tbl.name }}</span>
        <span class="table-size-badge">{{ tbl.size }}</span>
        <span class="table-status-tag" :class="tbl.status.toLowerCase()">
          {{ formatTableStatus(tbl.status) }}
        </span>
        <button
          type="button"
          class="btn-delete-item"
          :title="t('setup.tables.removeTableTitle')"
          @click="handleRemoveTable(tbl.id)"
        >
          <Trash2 :size="14" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tab-pane {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.group-label {
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.radio-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.radio-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: rgba(10, 14, 24, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.radio-card.selected {
  border-color: #06b6d4;
  background: rgba(6, 182, 212, 0.08);
}

.radio-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.radio-info strong {
  font-size: 13px;
  color: #f1f5f9;
}

.radio-info small {
  font-size: 11px;
  color: #94a3b8;
}

.roster-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.roster-sub {
  font-size: 12px;
  color: #94a3b8;
}

.add-table-row {
  display: flex;
  gap: 8px;
}

.flex-1 { flex: 1; }
.flex-2 { flex: 2; }
.w-20 { width: 70px; }

.form-input,
.form-select {
  background: rgba(10, 14, 24, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 9px 12px;
  color: #fff;
  font-size: 13px;
  transition: border-color 0.2s;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #06b6d4;
}

.btn-add-table {
  background: linear-gradient(135deg, #10b981, #059669);
  border: none;
  border-radius: 8px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.btn-add-table:hover {
  filter: brightness(1.15);
}

.roster-list-box {
  max-height: 240px;
  overflow-y: auto;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  background: rgba(10, 14, 24, 0.4);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.roster-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
  font-size: 13px;
}

.seed-num {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  min-width: 24px;
}

.p-name {
  flex: 1;
  font-weight: 500;
  color: #e2e8f0;
}

.table-size-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  margin-right: 8px;
}

.table-status-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  margin-right: 8px;
}

.table-status-tag.available {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

.table-status-tag.in_match {
  background: rgba(6, 182, 212, 0.15);
  color: #38bdf8;
}

.btn-delete-item {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.15s;
}

.btn-delete-item:hover {
  color: #f87171;
  background: rgba(239, 68, 68, 0.15);
}
</style>
