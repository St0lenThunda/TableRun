<script setup lang="ts">
/**
 * @file VictoryCardPreviewModal.vue
 * @description Glassmorphic preview modal for the rendered 1080x1920 Victory Card PNG
 * with one-tap Share / Save PNG and Close controls (>= 44x44px touch targets).
 */

import { ref, watch, onUnmounted } from 'vue';
import {
  renderVictoryCardPng,
  shareOrDownloadVictoryCard,
  type TournamentVictorySummary,
} from '../../engine/payout/victorySummary';
import OrnateFiligreeFrame from '../common/OrnateFiligreeFrame.vue';
import { X, Share2, Download, Check } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

const props = defineProps<{
  isOpen: boolean;
  summary: TournamentVictorySummary;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const previewUrl = ref<string | null>(null);
const actionFeedback = ref<string | null>(null);
const isBusy = ref(false);
const isTouchDevice =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));

function revokePreview(): void {
  if (previewUrl.value && typeof URL !== 'undefined') {
    URL.revokeObjectURL(previewUrl.value);
  }
  previewUrl.value = null;
}

watch(
  () => [props.isOpen, props.summary] as const,
  async ([open]) => {
    if (!open) {
      revokePreview();
      return;
    }
    revokePreview();
    const blob = await renderVictoryCardPng(props.summary);
    if (blob && typeof URL !== 'undefined') {
      previewUrl.value = URL.createObjectURL(blob);
    }
  },
  { immediate: true },
);

onUnmounted(() => {
  revokePreview();
});

async function handleDownloadOrShare(): Promise<void> {
  if (isBusy.value) return;
  isBusy.value = true;
  try {
    const result = await shareOrDownloadVictoryCard(props.summary);
    if (result === 'shared') actionFeedback.value = t('payout.victory.sharedFeedback');
    else if (result === 'downloaded') actionFeedback.value = t('payout.victory.downloadedFeedback');
    setTimeout(() => {
      actionFeedback.value = null;
    }, 2500);
  } finally {
    isBusy.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="victory-preview-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="t('payout.victory.modalAria')"
        @click.self="emit('close')"
      >
        <div class="victory-preview-modal">
          <OrnateFiligreeFrame />

          <header class="victory-preview-header">
            <div>
              <h3 class="victory-preview-title">{{ t('payout.victory.title') }}</h3>
              <p class="victory-preview-sub">{{ t('payout.victory.subtitle') }}</p>
            </div>
            <button
              type="button"
              class="victory-close-btn"
              :aria-label="t('payout.victory.closeAria')"
              @click="emit('close')"
            >
              <X :size="18" />
            </button>
          </header>

          <div class="victory-preview-stage">
            <img
              v-if="previewUrl"
              :src="previewUrl"
              :alt="t('payout.victory.renderedAlt')"
              class="victory-poster-img"
            />
            <div v-else class="victory-poster-loading">{{ t('payout.victory.rendering') }}</div>
          </div>

          <footer class="victory-preview-actions">
            <button type="button" class="victory-secondary-btn" @click="emit('close')">
              {{ t('common.close') }}
            </button>
            <button
              type="button"
              class="victory-primary-btn"
              :disabled="isBusy"
              @click="handleDownloadOrShare"
            >
              <Check v-if="actionFeedback" :size="16" />
              <Share2 v-else-if="isTouchDevice" :size="16" />
              <Download v-else :size="16" />
              <span>{{ actionFeedback || t('payout.victory.saveShareBtn') }}</span>
            </button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.victory-preview-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(6, 10, 20, 0.84);
  backdrop-filter: blur(10px);
}

.victory-preview-modal {
  position: relative;
  width: min(580px, 100%);
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  border-radius: 0;
  border: none;
  background: rgba(10, 17, 34, 0.98);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.82);
  overflow: visible;
}

.victory-preview-header {
  padding: 24px 32px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.victory-preview-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #f8fafc;
}

.victory-preview-sub {
  margin: 2px 0 0;
  font-size: 0.78rem;
  color: #94a3b8;
}

.victory-close-btn {
  min-width: 44px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(30, 41, 59, 0.8);
  color: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.victory-preview-stage {
  padding: 18px 32px;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  align-items: center;
  background: rgba(6, 10, 20, 0.65);
}

.victory-poster-img {
  width: min(440px, 100%);
  aspect-ratio: 1 / 1;
  object-fit: contain;
  border-radius: 0;
  border: none;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
}

.victory-poster-loading {
  padding: 48px 16px;
  color: #cbd5e1;
  font-weight: 600;
}

.victory-preview-actions {
  padding: 14px 32px 24px;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.victory-secondary-btn,
.victory-primary-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 16px;
  border-radius: 10px;
  font-weight: 800;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

.victory-secondary-btn {
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(30, 41, 59, 0.9);
  color: #e2e8f0;
}

.victory-primary-btn {
  border: 1px solid rgba(250, 204, 21, 0.6);
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.24), rgba(234, 179, 8, 0.14));
  color: #fde047;
}
</style>
