<script setup lang="ts">
/**
 * @file QrCodeFrame.vue
 * @description High-contrast white placard frame for camera scanning of tournament QR codes.
 * Displays the active tournament channel slug in retro computer font at the top.
 */

import { Smartphone } from 'lucide-vue-next'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()

defineProps<{
  qrDataUrl: string
  channelSlug?: string
}>()
</script>

<template>
  <div class="qr-code-frame">
    <!-- Channel Slug in retro computer font at the top: no prompt, no background, pure black text -->
    <div v-if="channelSlug" class="placard-slug-tag" :title="t('commonModals.qrFrame.slugTitle')">
      {{ channelSlug }}
    </div>

    <img
      v-if="qrDataUrl"
      :src="qrDataUrl"
      :alt="t('commonModals.qrFrame.qrAlt')"
      class="qr-image"
    />
    <div v-else class="qr-placeholder">{{ t('commonModals.qrFrame.generating') }}</div>

    <div class="scan-pill">
      <Smartphone :size="12" />
      <span>{{ t('commonModals.qrFrame.scanWithCamera') }}</span>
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

.placard-slug-tag {
  margin-bottom: 0.5rem;
  font-family: 'Courier New', Courier, Monaco, 'Lucida Console', 'JetBrains Mono', monospace;
  font-size: 0.85rem;
  font-weight: 800;
  color: #000000;
  letter-spacing: 0.05em;
  text-align: center;
  max-width: 230px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  user-select: all;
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
