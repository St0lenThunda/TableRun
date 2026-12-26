<script setup lang="ts">
/**
 * @file OwnerStickAddModal.vue
 * @description Modal dialog for adding a new media stick to warehouse stock or provisioning it to the active venue.
 */

import { ref, watch } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import type { HardwareDeviceType, KioskBrowserType, HardwareStockStatus } from '../../types/owner';
import { useAppI18n } from '../../i18n';
import { CheckCircle2 } from 'lucide-vue-next';

const props = defineProps<{
  initialMode: HardwareStockStatus;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const ownerStore = useOwnerStore();

const draftStatus = ref<HardwareStockStatus>(props.initialMode);
const draftName = ref('');
const draftType = ref<HardwareDeviceType>('ONN_GOOGLE_TV');
const draftScreen = ref('');
const draftSerial = ref('');
const draftUnitCost = ref<number>(20);
const draftPreconfigured = ref<boolean>(true);
const draftBrowser = ref<KioskBrowserType>('TV_BRO');
const draftFeed = ref<'TOURNAMENT' | 'LEAGUE' | 'AUTO'>('AUTO');
const draftOverscan = ref<'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE'>('MINIMAL');
const draftNotes = ref('');

function initDraft(mode: HardwareStockStatus): void {
  draftStatus.value = mode;
  const nextNum = ownerStore.hardwareList.length + 1;
  draftSerial.value = `TR-STICK-${String(nextNum).padStart(3, '0')}`;
  if (mode === 'IN_STOCK') {
    draftName.value = t('owner.stickAdd.stockUnitName', { num: nextNum });
    draftScreen.value = t('owner.hardware.trunkReady');
    draftFeed.value = 'AUTO';
  } else {
    draftName.value = '';
    draftScreen.value = '';
    draftFeed.value = 'TOURNAMENT';
  }
  draftPreconfigured.value = true;
  draftUnitCost.value = 20;
  draftNotes.value = '';
}

watch(() => props.initialMode, initDraft, { immediate: true });

async function handleAddDevice(): Promise<void> {
  if (!draftName.value.trim()) return;

  const isStock = draftStatus.value === 'IN_STOCK';
  await ownerStore.createHardwareDevice({
    venueId: isStock ? 'IN_STOCK' : ownerStore.activeVenueId,
    status: draftStatus.value,
    name: draftName.value.trim(),
    deviceType: draftType.value,
    assignedScreen: draftScreen.value.trim() || (isStock ? t('owner.stickAdd.fallbackStock') : t('owner.stickAdd.fallbackBarTv')),
    serialNumber: draftSerial.value.trim() || undefined,
    unitCost: draftUnitCost.value || 20,
    preconfigured: draftPreconfigured.value,
    kioskBrowser: draftBrowser.value,
    defaultFeed: draftFeed.value,
    overscanMode: draftOverscan.value,
    notes: draftNotes.value.trim(),
  });

  emit('close');
}
</script>

<template>
  <div class="owner-pin-overlay">
    <div class="owner-pin-card" style="max-width: 460px; text-align: left;">
      <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">
        {{ draftStatus === 'IN_STOCK' ? t('owner.stickAdd.titleStock') : t('owner.stickAdd.titleDeploy') }}
      </h3>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.stickAdd.allocation') }}</label>
          <select v-model="draftStatus" class="owner-input">
            <option value="IN_STOCK">{{ t('owner.stickAdd.optStock') }}</option>
            <option value="DEPLOYED">{{ t('owner.stickAdd.optDeployed', { venue: ownerStore.activeVenue?.name || '' }) }}</option>
          </select>
        </div>
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.stickAdd.assetTag') }}</label>
          <input v-model="draftSerial" class="owner-input" placeholder="TR-STICK-005" />
        </div>
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.stickAdd.deviceNickname') }}</label>
        <input v-model="draftName" class="owner-input" :placeholder="t('owner.stickAdd.nicknamePlaceholder')" />
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 10px; width: 100%;">
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.stickAdd.hardwareModel') }}</label>
          <select v-model="draftType" class="owner-input">
            <option value="ONN_GOOGLE_TV">{{ t('owner.stickAdd.modelOnn') }}</option>
            <option value="FIRE_TV_STICK">{{ t('owner.stickAdd.modelFire') }}</option>
            <option value="CHROMECAST">{{ t('owner.stickAdd.modelChromecast') }}</option>
            <option value="SMART_TV_BROWSER">{{ t('owner.stickAdd.modelSmartTv') }}</option>
            <option value="IPAD_TABLET">{{ t('owner.stickAdd.modelIpad') }}</option>
            <option value="OTHER">{{ t('owner.stickAdd.modelOther') }}</option>
          </select>
        </div>
        <div class="owner-form-group">
          <label class="owner-label">{{ t('owner.stickAdd.unitCost') }}</label>
          <input v-model.number="draftUnitCost" type="number" class="owner-input" />
        </div>
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ draftStatus === 'IN_STOCK' ? t('owner.stickAdd.storageStatus') : t('owner.stickAdd.assignedLocation') }}</label>
        <input v-model="draftScreen" class="owner-input" :placeholder="t('owner.stickAdd.locationPlaceholder')" />
      </div>

      <div class="owner-form-group" style="width: 100%;">
        <label class="owner-label">{{ t('owner.stickAdd.notes') }}</label>
        <input v-model="draftNotes" class="owner-input" :placeholder="t('owner.stickAdd.notesPlaceholder')" />
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
        <button type="button" class="owner-btn owner-btn-secondary" @click="emit('close')">
          {{ t('owner.common.cancel') }}
        </button>
        <button type="button" class="owner-btn owner-btn-primary" @click="handleAddDevice">
          <CheckCircle2 :size="16" /> {{ draftStatus === 'IN_STOCK' ? t('owner.stickAdd.addToStockBtn') : t('owner.stickAdd.deployBtn') }}
        </button>
      </div>
    </div>
  </div>
</template>
