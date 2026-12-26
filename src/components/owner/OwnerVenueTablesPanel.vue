<script setup lang="ts">
/**
 * @file OwnerVenueTablesPanel.vue
 * @description Interactive Table Fleet editor for a venue profile.
 * Supports adding tables, inline editing (number, name, size, model, availability),
 * deleting tables, and applying bulk size/model presets.
 */

import { ref } from 'vue';
import type { VenueProfile, VenueTableItem } from '../../types/owner';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-vue-next';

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
    name: `Table ${nextNumber}`,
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
    .map((t) =>
      t.id === tableId
        ? {
            ...t,
            tableNumber: Math.max(1, Number(draftNumber.value) || t.tableNumber),
            name: draftName.value.trim() || `Table ${draftNumber.value}`,
            size: draftSize.value,
            model: draftModel.value.trim() || 'Standard Pool Table',
            isAvailable: draftAvailable.value,
          }
        : t,
    )
    .sort((a, b) => a.tableNumber - b.tableNumber);
  emit('update-tables', updated);
  editingTableId.value = null;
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
          Physical Table Fleet ({{ venue.tableInventory.length }} Tables)
        </h3>
        <p style="margin: 4px 0 0; font-size: 12px; color: #94a3b8;">
          Edit table numbers, sizes, models, and active floor status.
        </p>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 8px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; padding: 0 12px; font-size: 12px;"
          @click="applyBulkPreset('7ft', 'Valley Barbox')"
        >
          Set All 7ft Barbox
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; padding: 0 12px; font-size: 12px;"
          @click="applyBulkPreset('9ft', 'Diamond Pro-Am')"
        >
          Set All 9ft Diamond
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px; padding: 0 14px; font-size: 12px;"
          @click="addTable"
        >
          <Plus :size="15" /> Add Table
        </button>
      </div>
    </div>

    <div
      v-if="venue.tableInventory.length === 0"
      style="padding: 24px; text-align: center; color: #94a3b8; font-size: 13px;"
    >
      No tables configured yet. Click <strong>Add Table</strong> to build the floor fleet.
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
              <label class="owner-label">No.</label>
              <input v-model.number="draftNumber" type="number" min="1" class="owner-input" />
            </div>
            <div>
              <label class="owner-label">Table Name</label>
              <input v-model="draftName" class="owner-input" placeholder="e.g. Diamond Arena 1" />
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 100px 1fr; gap: 8px;">
            <div>
              <label class="owner-label">Size</label>
              <select v-model="draftSize" class="owner-input">
                <option value="7ft">7ft</option>
                <option value="8ft">8ft</option>
                <option value="9ft">9ft</option>
                <option value="10ft">10ft</option>
              </select>
            </div>
            <div>
              <label class="owner-label">Model / Brand</label>
              <input v-model="draftModel" class="owner-input" placeholder="e.g. Diamond Pro-Am" />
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
              {{ draftAvailable ? 'Active' : 'Closed' }}
            </button>
            <div style="display: flex; gap: 8px;">
              <button
                type="button"
                class="owner-btn owner-btn-secondary"
                style="min-height: 44px; padding: 0 12px;"
                aria-label="Cancel table edit"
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
                <Check :size="15" /> Save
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
              {{ table.model || 'Standard Pool Table' }}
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
              {{ table.isAvailable ? 'Active' : 'Closed' }}
            </button>
            <button
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-width: 44px; min-height: 44px; padding: 0 10px;"
              aria-label="Edit table"
              @click="startEdit(table)"
            >
              <Pencil :size="15" />
            </button>
            <button
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-width: 44px; min-height: 44px; padding: 0 10px; color: #f87171;"
              aria-label="Delete table"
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
