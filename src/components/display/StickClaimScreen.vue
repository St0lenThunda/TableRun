<script setup lang="ts">
/**
 * @file StickClaimScreen.vue
 * @description Option 5 "tap to claim": what an unassigned stick shows when plugged into a
 * bar TV. Instead of typing a venue slug with a plastic remote on a ladder, the installer
 * scans this QR with their phone, which opens `#owner` straight to this stick's claim sheet.
 */

import { ref, watch, onMounted } from 'vue';
import QRCode from 'qrcode';
import { ScanLine } from 'lucide-vue-next';
import { useStickRuntime } from '../../composables/useStickRuntime';
import { buildStickClaimUrl } from '../../engine/license/licenseGuard';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const stick = useStickRuntime();
const qrDataUrl = ref('');

/** Renders the claim QR (white background, dark modules: best contrast for phone cameras). */
async function renderQr(): Promise<void> {
  const id = stick.identity.value?.stickId;
  if (!id || typeof window === 'undefined') return;
  try {
    qrDataUrl.value = await QRCode.toDataURL(buildStickClaimUrl(window.location.origin, id), {
      width: 280,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0a0d14', light: '#ffffff' },
    });
  } catch {
    // A QR failure just hides the image; the stick ID below still lets staff claim manually.
  }
}

onMounted(renderQr);
watch(() => stick.identity.value?.stickId, renderQr);
</script>

<template>
  <div class="stick-fullscreen" role="dialog" aria-labelledby="stick-claim-title">
    <div class="stick-card">
      <span class="stick-badge"><ScanLine :size="16" /> {{ t('display.stickClaimBadge') }}</span>
      <h1 id="stick-claim-title" class="stick-title">{{ t('display.stickClaimTitle') }}</h1>
      <p class="stick-sub">
        {{ t('display.stickClaimSub') }}
      </p>
      <img v-if="qrDataUrl" :src="qrDataUrl" class="stick-qr" :alt="t('display.stickClaimQrAlt')" />
      <div v-if="stick.identity.value" class="stick-id">{{ stick.identity.value.stickId }}</div>
      <button type="button" class="stick-btn" @click="stick.dismissClaim()">
        {{ t('display.stickClaimFallback') }}
      </button>
    </div>
  </div>
</template>
