<script setup lang="ts">
/**
 * @file OwnerSecurityTab.vue
 * @description Security and Data Sovereignty control center for venue operators.
 * Manages Master PIN credential rotation, 1-click portable JSON offline backups,
 * and database restoration without cloud dependencies.
 */

import { ref } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { ShieldAlert, Download, Upload, Key, CheckCircle2, Trash2 } from 'lucide-vue-next';
import { triggerHapticFeedback } from '../../utils/hapticFeedback';
import { purgeAllDevData } from '../../utils/devPurge';
import ConfirmModal from '../common/ConfirmModal.vue';

const ownerStore = useOwnerStore();

const currentPin = ref('');
const newPin = ref('');
const confirmNewPin = ref('');
const pinStatusMsg = ref('');
const pinStatusColor = ref('#34d399');

const importStatusMsg = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);

const isPurgeModalOpen = ref(false);
const isPurging = ref(false);

async function handlePurgeAllData(): Promise<void> {
  isPurging.value = true;
  triggerHapticFeedback('warning');
  await purgeAllDevData({ reload: true });
}

function handleChangePin(): void {
  pinStatusMsg.value = '';

  if (newPin.value !== confirmNewPin.value) {
    pinStatusMsg.value = 'New PIN and Confirm PIN do not match';
    pinStatusColor.value = '#ef4444';
    triggerHapticFeedback('warning');
    return;
  }

  if (newPin.value.length < 4) {
    pinStatusMsg.value = 'New PIN must be at least 4 digits';
    pinStatusColor.value = '#ef4444';
    triggerHapticFeedback('warning');
    return;
  }

  const success = ownerStore.updateOwnerPin(currentPin.value, newPin.value);
  if (success) {
    pinStatusMsg.value = 'Master PIN successfully updated!';
    pinStatusColor.value = '#34d399';
    currentPin.value = '';
    newPin.value = '';
    confirmNewPin.value = '';
    triggerHapticFeedback('success');
  } else {
    pinStatusMsg.value = 'Current PIN is incorrect';
    pinStatusColor.value = '#ef4444';
    triggerHapticFeedback('warning');
  }
}

function handleDownloadBackup(): void {
  const data = ownerStore.exportOwnerBackup();
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tablerun-owner-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  triggerHapticFeedback('success');
}

function triggerFileInput(): void {
  fileInputRef.value?.click();
}

async function handleFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;

  const file = input.files[0];
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const result = await ownerStore.importOwnerBackup(parsed);

    if (result.success) {
      importStatusMsg.value = result.message;
      triggerHapticFeedback('success');
    } else {
      importStatusMsg.value = result.message;
      triggerHapticFeedback('warning');
    }
  } catch (err) {
    importStatusMsg.value = 'Failed to parse JSON backup file';
    triggerHapticFeedback('warning');
  }

  input.value = '';
}
</script>

<template>
  <div>
    <div style="margin-bottom: 20px;">
      <h2 style="font-size: 20px; font-weight: 800; margin: 0;">Security & Data Sovereignty</h2>
      <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
        Master credential governance and 100% offline portable JSON data management.
      </p>
    </div>

    <!-- PIN Rotation Card -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title"><Key :size="18" /> Change Master Owner PIN</h3>
      </div>

      <div style="max-width: 440px;">
        <div class="owner-form-group">
          <label class="owner-label">Current Master PIN</label>
          <input
            v-model="currentPin"
            type="password"
            maxlength="8"
            class="owner-input"
            placeholder="Default is 9999"
          />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div class="owner-form-group">
            <label class="owner-label">New PIN</label>
            <input
              v-model="newPin"
              type="password"
              maxlength="8"
              class="owner-input"
              placeholder="4-8 digits"
            />
          </div>

          <div class="owner-form-group">
            <label class="owner-label">Confirm New PIN</label>
            <input
              v-model="confirmNewPin"
              type="password"
              maxlength="8"
              class="owner-input"
              placeholder="Confirm digits"
            />
          </div>
        </div>

        <div v-if="pinStatusMsg" style="margin-bottom: 12px; font-size: 12px; font-weight: 700;" :style="{ color: pinStatusColor }">
          {{ pinStatusMsg }}
        </div>

        <button
          type="button"
          class="owner-btn owner-btn-primary"
          @click="handleChangePin"
        >
          <CheckCircle2 :size="16" /> Update Master PIN
        </button>
      </div>
    </div>

    <!-- Offline Backup & Restore Card -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title"><Download :size="18" /> Offline Data Backup & Restore</h3>
      </div>

      <p style="font-size: 13px; color: #cbd5e1; max-width: 600px; line-height: 1.5; margin: 0 0 16px 0;">
        Export all multi-venue CRM profiles, deployed TV stick registries, and financial ledger history into a single portable, human-readable JSON file. Never depend on cloud servers.
      </p>

      <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          @click="handleDownloadBackup"
        >
          <Download :size="16" /> Download Complete JSON Backup
        </button>

        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          @click="triggerFileInput"
        >
          <Upload :size="16" /> Restore from JSON Backup
        </button>

        <input
          ref="fileInputRef"
          type="file"
          accept=".json"
          style="display: none;"
          @change="handleFileSelected"
        />
      </div>

      <div v-if="importStatusMsg" style="margin-top: 14px; font-size: 13px; font-weight: 700; color: #60a5fa;">
        {{ importStatusMsg }}
      </div>
    </div>

    <!-- Data Privacy Invariant Banner -->
    <div style="background: rgba(15, 23, 42, 0.4); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 10px; padding: 16px; display: flex; gap: 12px; align-items: flex-start; margin-bottom: 24px;">
      <ShieldAlert :size="20" color="#3b82f6" style="flex-shrink: 0; margin-top: 2px;" />
      <div style="font-size: 12px; color: #94a3b8; line-height: 1.5;">
        <strong style="color: #cbd5e1;">Zero Spectator Leakage Guarantee:</strong> All venue commercial records, hardware MAC addresses, Wi-Fi keys, and financial revenue transactions reside in isolated local database tables. They are severed before tournament state is synchronized over spectator channels.
      </div>
    </div>

    <!-- Factory Reset & Dev Data Purge Card -->
    <div class="owner-card" style="border-color: rgba(239, 68, 68, 0.3);">
      <div class="owner-card-header">
        <h3 class="owner-card-title" style="color: #f87171;"><Trash2 :size="18" /> Factory Reset &amp; Dev Data Purge</h3>
      </div>

      <p style="font-size: 13px; color: #cbd5e1; max-width: 600px; line-height: 1.5; margin: 0 0 16px 0;">
        Wipe all local tournaments, league match sheets, device session bindings, and paired TV channels from this device (IndexedDB + LocalStorage). Returns TableRun to factory zero-state.
      </p>

      <button
        type="button"
        class="owner-btn owner-btn-danger"
        :disabled="isPurging"
        @click="isPurgeModalOpen = true"
      >
        <Trash2 :size="16" /> {{ isPurging ? 'Purging Data...' : 'Purge All Dev Data & Reset' }}
      </button>
    </div>

    <!-- Confirmation Modal for Dev Data Purge -->
    <ConfirmModal
      :is-open="isPurgeModalOpen"
      title="Purge All Dev Data & Reset?"
      message="This will permanently wipe all local tournaments, league scoresheets, rosters, TV pairings, and cached data from this browser (IndexedDB + LocalStorage). This action cannot be undone."
      confirm-text="Wipe & Reset"
      cancel-text="Cancel"
      :is-destructive="true"
      @confirm="handlePurgeAllData"
      @cancel="isPurgeModalOpen = false"
    />
  </div>
</template>

