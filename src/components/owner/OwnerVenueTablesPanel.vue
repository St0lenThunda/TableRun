<script setup lang="ts">
/**
 * @file OwnerVenueTablesPanel.vue
 * @description Interactive Table Fleet editor for a venue profile.
 * Supports adding tables, inline editing (number, name, size, model, availability),
 * deleting tables, and applying bulk size/model presets.
 */

import { ref } from 'vue';
import type { VenueProfile, VenueTableItem } from '../../types/owner';
import { useAppI18n } from '../../i18n';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-vue-next';

const { t } = useAppI18n();

const props = defineProps<{
  venue: VenueProfile;
}>();

const emit = defineEmits<{
  (e: 'update-tables', tables: VenueTableItem[]): void;
}>();

const editingTableId = ref<string | null>(null);
const draftNumber = ref<number>(1);
const draftName = ref<string>('');
const draftSize = ref<VenueTableItem['size']>('9ft');
const draftModel = ref<string>('');
const draftAvailable = ref<boolean>(true);

function addTable(): void {
  const current = [...props.venue.tableInventory];
  const nextNumber = current.length > 0 ? Math.max(...current.map((t) => t.tableNumber)) + 1 : 1;
  const newTable: VenueTableItem = {
    id: `tbl-inv-${Date.now().toString(36)}`,
    tableNumber: nextNumber,
    name: t('owner.tables.defaultTableName', { number: nextNumber }),
    size: '9ft',
    model: 'Diamond Pro-Am',
    isAvailable: true,
  };
  current.push(newTable);
  emit('update-tables', current);
  startEdit(newTable);
}

function startEdit(table: VenueTableItem): void {
  editingTableId.value = table.id;
  draftNumber.value = table.tableNumber;
  draftName.value = table.name;
  draftSize.value = table.size;
  draftModel.value = table.model || '';
  draftAvailable.value = table.isAvailable;
}

function cancelEdit(): void {
  editingTableId.value = null;
}

function saveEdit(tableId: string): void {
  const updated = props.venue.tableInventory
    .map((tbl) =>
      tbl.id === tableId
        ? {
            ...tbl,
            tableNumber: Math.max(1, Number(draftNumber.value) || tbl.tableNumber),
            name: draftName.value.trim() || tableLabel(draftNumber.value),
            size: draftSize.value,
            model: draftModel.value.trim() || t('owner.tables.standardModel'),
            isAvailable: draftAvailable.value,
          }
        : tbl,
    )
    .sort((a, b) => a.tableNumber - b.tableNumber);
  emit('update-tables', updated);
  editingTableId.value = null;
}

function tableLabel(num: number): string {
  return t('owner.tables.defaultTableName', { number: num });
}

function toggleAvailability(table: VenueTableItem): void {
  const updated = props.venue.tableInventory.map((t) =>
    t.id === table.id ? { ...t, isAvailable: !t.isAvailable } : t,
  );
  emit('update-tables', updated);
}

function removeTable(tableId: string): void {
  if (editingTableId.value === tableId) editingTableId.value = null;
  const updated = props.venue.tableInventory.filter((t) => t.id !== tableId);
  emit('update-tables', updated);
}

function applyBulkPreset(size: VenueTableItem['size'], model: string): void {
  const updated = props.venue.tableInventory.map((t) => ({ ...t, size, model }));
  emit('update-tables', updated);
}
</script>

<template>
  <div class="owner-card">
    <div class="owner-card-header" style="flex-wrap: wrap; gap: 10px;">
      <div>
        <h3 class="owner-card-title">
          {{ t('owner.tables.title', { count: venue.tableInventory.length }) }}
        </h3>
        <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">
          {{ t('owner.tables.subtitle') }}
        </p>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 8px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; padding: 0 12px; font-size: 12px;"
          @click="applyBulkPreset('7ft', 'Valley Barbox')"
        >
          {{ t('owner.tables.setAll7ft') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; padding: 0 12px; font-size: 12px;"
          @click="applyBulkPreset('9ft', 'Diamond Pro-Am')"
        >
          {{ t('owner.tables.setAll9ft') }}
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px; padding: 0 14px; font-size: 12px;"
          @click="addTable"
        >
          <Plus :size="15" /> {{ t('owner.tables.addTable') }}
        </button>
      </div>
    </div>

    <div
      v-if="venue.tableInventory.length === 0"
      style="padding: 24px; text-align: center; color: #94a3b8; font-size: 13px;"
    >
      {{ t('owner.tables.emptyPrefix') }} <strong>{{ t('owner.tables.addTable') }}</strong> {{ t('owner.tables.emptySuffix') }}
    </div>

    <div
      v-else
      style="display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 12px;"
    >
      <div
        v-for="table in venue.tableInventory"
        :key="table.id"
        style="background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px; padding: 14px;"
      >
        <!-- Inline Editor Mode -->
        <div v-if="editingTableId === table.id" style="display: flex; flex-direction: column; gap: 10px;">
          <div style="display: grid; grid-template-columns: 80px 1fr; gap: 8px;">
            <div>
              <label class="owner-label">{{ t('owner.tables.noLabel') }}</label>
              <input v-model.number="draftNumber" type="number" min="1" class="owner-input" />
            </div>
            <div>
              <label class="owner-label">{{ t('owner.tables.tableName') }}</label>
              <input v-model="draftName" class="owner-input" :placeholder="t('owner.tables.tableNamePlaceholder')" />
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 100px 1fr; gap: 8px;">
            <div>
              <label class="owner-label">{{ t('owner.tables.size') }}</label>
              <select v-model="draftSize" class="owner-input">
                <option value="7ft">7ft</option>
                <option value="8ft">8ft</option>
                <option value="9ft">9ft</option>
                <option value="10ft">10ft</option>
              </select>
            </div>
            <div>
              <label class="owner-label">{{ t('owner.tables.modelBrand') }}</label>
              <input v-model="draftModel" class="owner-input" :placeholder="t('owner.tables.modelPlaceholder')" />
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 4px;">
            <button
              type="button"
              class="owner-btn"
              :class="draftAvailable ? 'owner-btn-secondary' : 'owner-btn-amber'"
              style="min-height: 44px; padding: 0 12px; font-size: 12px;"
              @click="draftAvailable = !draftAvailable"
            >
              {{ draftAvailable ? t('owner.common.active') : t('owner.common.closed') }}
            </button>
            <div style="display: flex; gap: 8px;">
              <button
                type="button"
                class="owner-btn owner-btn-secondary"
                style="min-height: 44px; padding: 0 12px;"
                :aria-label="t('owner.tables.cancelEditAria')"
                @click="cancelEdit"
              >
                <X :size="15" />
              </button>
              <button
                type="button"
                class="owner-btn owner-btn-primary"
                style="min-height: 44px; padding: 0 14px; font-size: 12px;"
                @click="saveEdit(table.id)"
              >
                <Check :size="15" /> {{ t('owner.common.save') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Read Mode -->
        <div v-else style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
          <div>
            <div style="font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 8px;">
              <span>#{{ table.tableNumber }} · {{ table.name }}</span>
              <span style="font-size: 11px; background: rgba(59, 130, 246, 0.2); color: #93c5fd; padding: 2px 7px; border-radius: 6px;">
                {{ table.size }}
              </span>
            </div>
            <div style="font-size: 12px; color: #cbd5e1; margin-top: 4px;">
              {{ table.model || t('owner.tables.standardModel') }}
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 6px;">
            <button
              type="button"
              class="owner-btn"
              :class="table.isAvailable ? 'owner-btn-secondary' : 'owner-btn-amber'"
              style="min-height: 44px; padding: 0 12px; font-size: 12px;"
              @click="toggleAvailability(table)"
            >
              {{ table.isAvailable ? t('owner.common.active') : t('owner.common.closed') }}
            </button>
            <button
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-width: 44px; min-height: 44px; padding: 0 10px;"
              :aria-label="t('owner.tables.editTableAria')"
              @click="startEdit(table)"
            >
              <Pencil :size="15" />
            </button>
            <button
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-width: 44px; min-height: 44px; padding: 0 10px; color: #f87171;"
              :aria-label="t('owner.tables.deleteTableAria')"
              @click="removeTable(table.id)"
            >
              <Trash2 :size="15" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
