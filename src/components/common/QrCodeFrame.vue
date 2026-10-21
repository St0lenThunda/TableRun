<script setup lang="ts">
/**
 * @file QrCodeFrame.vue
 * @description High-contrast white placard frame for camera scanning of tournament QR codes.
 */

import { Smartphone } from 'lucide-vue-next'

defineProps<{
  qrDataUrl: string
}>()
</script>

<template>
  <div class="qr-code-frame">
    <img
      v-if="qrDataUrl"
      :src="qrDataUrl"
      alt="Scan QR code for player bracket"
      class="qr-image"
    />
    <div v-else class="qr-placeholder">Generating QR...</div>
    <div class="scan-pill">
      <Smartphone :size="12" />
      <span>Scan with Camera</span>
    </div>
  </div>
</template>

<style scoped>
.qr-code-frame {
  position: relative;
  padding: 0.85rem;
  background: #ffffff;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(6, 182, 212, 0.4);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.qr-image {
  width: 220px;
  height: 220px;
  display: block;
}

.qr-placeholder {
  width: 220px;
  height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #0a0e17;
  font-weight: 600;
  font-size: 0.85rem;
}

.scan-pill {
  margin-top: 0.6rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  font-weight: 700;
  color: #082f49;
  background: #e0f2fe;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  letter-spacing: 0.02em;
}
</style>
