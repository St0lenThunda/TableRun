<script setup lang="ts">
/**
 * @file TvTournamentQrDock.vue
 * @description Permanent high-contrast TableRun promotional banner and QR connect portal
 * for 4K Bar TV and League displays.
 *
 * Allows pool hall patrons and players to point their mobile camera at the overhead TV
 * at any time to open the live tournament bracket, table calls, and haptic pagers without
 * installing any app. Includes an interactive click/tap zoom modal for close-up scanning.
 */

import { ref, computed, onMounted, watch } from 'vue';
import { useQrTargetUrl } from '../../composables/useQrTargetUrl';
import { useBracketStore } from '../../stores/bracketStore';
import { useAppI18n } from '../../i18n';
import {
  QrCode,
  Sparkles,
  Smartphone,
  X,
  Copy,
  Check,
} from 'lucide-vue-next';
import './tvTournamentQrDock.css';

interface Props {
  /** Visual density mode: 'compact' for tight headers, 'default' for On-Deck strip, 'pill' for floating capsules */
  variant?: 'compact' | 'default' | 'pill';
  /** Primary headline text displayed on the dock */
  title?: string;
  /** Subtitle or action prompt */
  subtitle?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'default',
  title: undefined,
  subtitle: undefined,
});

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const { targetUrl, qrDataUrl, generateQrCode, handleCopyLink, isCopied } = useQrTargetUrl();

const resolvedTitle = computed(() => props.title ?? t('display.qrDockTitle'));
const resolvedSubtitle = computed(() => props.subtitle ?? t('display.qrDockSubtitle'));

/** Controls the visibility of the high-resolution close-up QR modal */
const isZoomModalOpen = ref<boolean>(false);

onMounted(() => {
  generateQrCode();
});

watch(targetUrl, () => {
  generateQrCode();
});
</script>

<template>
  <div class="tv-qr-dock-wrapper">
    <!-- Permanent Interactive Dock on TV Display -->
    <div
      class="tv-qr-dock"
      :class="[`is-${variant}`]"
      role="button"
      tabindex="0"
      :aria-label="t('display.qrDockAria', { url: targetUrl })"
      :title="t('display.qrDockTooltip', { url: targetUrl })"
      @click="isZoomModalOpen = true"
      @keydown.enter="isZoomModalOpen = true"
    >
      <!-- QR Code Matrix Box with Holographic Scanning Radar -->
      <div class="dock-qr-frame">
        <img
          v-if="qrDataUrl"
          :src="qrDataUrl"
          :alt="t('display.qrDockScanAlt')"
          class="dock-qr-img"
        />
        <div v-else class="dock-qr-placeholder">
          <QrCode :size="20" class="text-cyan-400" />
        </div>
        <div class="scan-radar-ring"></div>
      </div>

      <!-- Promotional Branding & Action Prompt -->
      <div class="dock-content-col">
        <div class="dock-badge-row">
          <span class="dock-brand-pill">
            <span class="beacon-dot"></span>
            <span>⚡ TableRun</span>
          </span>
          <span class="dock-live-tag">{{ t('display.liveBracketTag') }}</span>
        </div>

        <div class="dock-title-row">
          <span class="dock-title-text">{{ resolvedTitle }}</span>
        </div>

        <div class="dock-sub-row">
          <span class="dock-sub-text">{{ resolvedSubtitle }}</span>
          <span class="dock-astp-pill" :title="t('display.astpFull')">{{ t('display.astpShort') }}</span>
        </div>
      </div>
    </div>

    <!-- Teleport Full-Screen Zoom Modal (For Close-Up Scanning or Direct Link Copy) -->
    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="isZoomModalOpen"
          class="tv-qr-modal-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="t('display.qrModalAria')"
          @click.self="isZoomModalOpen = false"
        >
          <div class="tv-qr-modal-card">
            <!-- Dismiss Button (WCAG 2.5.5 Compliant 44x44px Target) -->
            <button
              type="button"
              class="tv-qr-close-btn"
              :aria-label="t('display.closeQrModal')"
              @click="isZoomModalOpen = false"
            >
              <X :size="20" />
            </button>

            <!-- Brand Header -->
            <div class="modal-header-brand">
              <Sparkles :size="14" class="text-cyan-400" />
              <span>{{ t('display.qrNetworkHeader') }}</span>
            </div>

            <h2 class="modal-title">
              {{ bracketStore.activeTournament?.name || t('display.qrModalDefaultTitle') }}
            </h2>
            <p class="modal-subtitle">
              {{ t('display.qrModalSubtitle') }}
            </p>

            <!-- Jumbo 240x240px Scannable Matrix -->
            <div class="modal-qr-frame">
              <img
                v-if="qrDataUrl"
                :src="qrDataUrl"
                :alt="t('display.qrEnlargedAlt')"
                class="modal-qr-img"
              />
              <div v-else class="dock-qr-placeholder">
                <QrCode :size="80" class="text-cyan-400" />
              </div>
            </div>

            <!-- Zero-Friction Instructions -->
            <div class="modal-instructions-pill">
              <Smartphone :size="15" />
              <span>{{ t('display.qrNoAppNeeded') }}</span>
            </div>

            <!-- Shareable URL Box with 1-Tap Copy -->
            <div class="modal-link-box">
              <span class="link-text" :title="targetUrl">{{ targetUrl }}</span>
              <button
                type="button"
                class="btn-copy-link"
                :class="{ 'is-copied': isCopied }"
                @click="handleCopyLink"
              >
                <Check v-if="isCopied" :size="14" />
                <Copy v-else :size="14" />
                <span>{{ isCopied ? t('common.copied') : t('common.copy') }}</span>
              </button>
            </div>

            <!-- Signature ASTP Brand Attribution -->
            <div class="modal-astp-provenance">
              {{ t('display.astpProvenance') }}
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
