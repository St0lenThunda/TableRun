<script setup lang="ts">
/**
 * @file FirstNightGuideModal.vue
 * @description In-app 10-minute "Run Your First Night" onboarding checklist and 1-click backup modal.
 */

import { ref } from 'vue';
import { X, Sparkles, CheckCircle2, Download, Upload } from 'lucide-vue-next';
import { useBracketStore } from '../../stores/bracketStore';
import { downloadFullBackupJson, importFullTableRunBackup } from '../../utils/fullBackup';
import { useAppI18n } from '../../i18n';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const restoreStatus = ref('');

async function handleLaunchDemo(): Promise<void> {
  await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 2);
  emit('close');
}

async function handleBackupDownload(): Promise<void> {
  await downloadFullBackupJson();
  restoreStatus.value = t('commonModals.firstNight.backupDownloaded');
}

async function handleRestoreFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const text = await file.text();
  const res = await importFullTableRunBackup(text);
  restoreStatus.value = res.ok
    ? t('commonModals.firstNight.restoredMsg', { count: res.restoredRecords })
    : res.error || t('commonModals.firstNight.restoreFailed');
  input.value = '';
}
</script>

<template>
  <div v-if="isOpen" class="guide-backdrop" @click.self="emit('close')">
    <div class="guide-card" role="dialog" aria-modal="true" aria-labelledby="first-night-title">
      <div class="guide-header">
        <div>
          <span class="guide-kicker">{{ t('commonModals.firstNight.kicker') }}</span>
          <h3 id="first-night-title">{{ t('commonModals.firstNight.title') }}</h3>
        </div>
        <button type="button" class="guide-close-btn" :aria-label="t('commonModals.firstNight.closeAria')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <ol class="guide-steps">
        <li>
          <CheckCircle2 :size="16" class="text-emerald-400" />
          <div><strong>{{ t('commonModals.firstNight.step1Title') }}</strong>{{ t('commonModals.firstNight.step1Desc') }}</div>
        </li>
        <li>
          <CheckCircle2 :size="16" class="text-emerald-400" />
          <div><strong>{{ t('commonModals.firstNight.step2Title') }}</strong>{{ t('commonModals.firstNight.step2DescPre') }}<code>{{ t('commonModals.firstNight.step2DescCode') }}</code>{{ t('commonModals.firstNight.step2DescPost') }}</div>
        </li>
        <li>
          <CheckCircle2 :size="16" class="text-emerald-400" />
          <div><strong>{{ t('commonModals.firstNight.step3Title') }}</strong>{{ t('commonModals.firstNight.step3DescPre') }}<code>{{ t('commonModals.firstNight.step3DescCode') }}</code>{{ t('commonModals.firstNight.step3DescPost') }}</div>
        </li>
        <li>
          <CheckCircle2 :size="16" class="text-emerald-400" />
          <div><strong>{{ t('commonModals.firstNight.step4Title') }}</strong>{{ t('commonModals.firstNight.step4DescPre') }}<code>{{ t('commonModals.firstNight.step4DescCode') }}</code>{{ t('commonModals.firstNight.step4DescPost') }}</div>
        </li>
      </ol>

      <div class="guide-actions">
        <button type="button" class="guide-btn primary" @click="handleLaunchDemo">
          <Sparkles :size="16" />
          <span>{{ t('commonModals.firstNight.loadDemo') }}</span>
        </button>
        <button type="button" class="guide-btn secondary" @click="handleBackupDownload">
          <Download :size="16" />
          <span>{{ t('commonModals.firstNight.exportBackup') }}</span>
        </button>
        <label class="guide-btn secondary" style="cursor: pointer;">
          <Upload :size="16" />
          <span>{{ t('commonModals.firstNight.restoreJson') }}</span>
          <input type="file" accept="application/json,.json" style="display: none;" @change="handleRestoreFile" />
        </label>
      </div>

      <p v-if="restoreStatus" class="guide-status">{{ restoreStatus }}</p>
    </div>
  </div>
</template>

<style scoped>
.guide-backdrop {
  position: fixed;
  inset: 0;
  z-index: 130;
  background: rgba(2, 6, 23, 0.8);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.guide-card {
  width: 100%;
  max-width: 520px;
  background: #0f172a;
  border: 1px solid rgba(16, 185, 129, 0.4);
  border-radius: 16px;
  padding: 20px;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.guide-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.guide-kicker {
  font-size: 11px;
  font-weight: 800;
  color: #34d399;
  letter-spacing: 0.06em;
}
.guide-header h3 {
  margin: 2px 0 0;
  font-size: 1.15rem;
  font-weight: 800;
}
.guide-close-btn {
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.85);
  color: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.guide-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 0.86rem;
  color: #cbd5e1;
  line-height: 1.45;
}
.guide-steps li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: rgba(30, 41, 59, 0.5);
  padding: 10px 12px;
  border-radius: 10px;
}
.guide-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.guide-btn {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid transparent;
  cursor: pointer;
}
.guide-btn.primary {
  background: #10b981;
  color: #022c22;
  flex: 1;
}
.guide-btn.secondary {
  background: rgba(30, 41, 59, 0.9);
  border-color: rgba(148, 163, 184, 0.35);
  color: #f8fafc;
}
.guide-status {
  margin: 0;
  font-size: 0.8rem;
  color: #34d399;
  font-weight: 700;
}
</style>
