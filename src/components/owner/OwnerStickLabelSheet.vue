<script setup lang="ts">
/**
 * @file OwnerStickLabelSheet.vue
 * @description Printable box-label sheet. Each label carries a QR code that encodes the
 * stick's provisioning URL (`?stick=<serial>&k=<key>#display`). At home, scanning it (or
 * opening it in the stick's kiosk browser) is the ONE step that teaches the stick who it is;
 * the stick then checks itself in and flips to "Flashed & Ready" in inventory.
 */

import { ref, watch } from 'vue';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-vue-next';
import type { HardwareDevice } from '../../types/owner';
import { useOwnerStore } from '../../stores/ownerStore';
import { buildStickProvisionUrl } from '../../engine/license/licenseGuard';
import { resolveShareOrigin } from '../../utils/shareOrigin';
import './ownerStick.css';

const props = defineProps<{ devices: HardwareDevice[]; title: string }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const ownerStore = useOwnerStore();

/** Label model: serial text + rendered QR data URL. */
interface LabelItem {
  id: string;
  serial: string;
  qr: string;
}
const labels = ref<LabelItem[]>([]);

/** Renders one QR per device (ensuring legacy devices get a key first). */
async function buildLabels(): Promise<void> {
  const origin = resolveShareOrigin();
  const next: LabelItem[] = [];
  for (const device of props.devices) {
    const key = await ownerStore.ensureStickKey(device.id);
    if (!key || !device.serialNumber) continue;
    const url = buildStickProvisionUrl(origin, device.serialNumber, key);
    next.push({
      id: device.id,
      serial: device.serialNumber,
      // errorCorrectionLevel 'M' (~15% recoverable) survives a scuffed sticker.
      qr: await QRCode.toDataURL(url, { width: 300, margin: 1, errorCorrectionLevel: 'M' }),
    });
  }
  labels.value = next;
}

watch(() => props.devices, buildLabels, { immediate: true });

/** Opens the browser print dialog; `ownerStick.css` prints only the label grid. */
function printLabels(): void {
  window.print();
}
</script>

<template>
  <div class="owner-pin-overlay" role="dialog" aria-label="Stick box labels">
    <div class="owner-pin-card stick-print-area" style="max-width: 720px; width: 100%; text-align: left">
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 8px">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0">{{ title }}</h3>
        <button type="button" class="owner-btn owner-btn-secondary" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>
      <p style="font-size: 12px; color: #cbd5e1; margin: 0 0 12px">
        Stick one label on each box. To prep a stick: plug it into any TV, open the kiosk browser, and scan or open
        the label's link once. It will register itself and show <strong>Flashed &amp; Ready</strong> here.
      </p>

      <div class="stick-label-grid">
        <div v-for="label in labels" :key="label.id" class="stick-label">
          <img :src="label.qr" :alt="`Provisioning QR for ${label.serial}`" />
          <span class="stick-label-serial">{{ label.serial }}</span>
          <span class="stick-label-hint">Scan once to activate</span>
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 14px">
        <button type="button" class="owner-btn owner-btn-secondary" @click="emit('close')">Done</button>
        <button type="button" class="owner-btn owner-btn-primary" @click="printLabels">
          <Printer :size="16" /> Print Labels
        </button>
      </div>
    </div>
  </div>
</template>

