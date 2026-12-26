<script setup lang="ts">
/**
 * @file QrShareModal.vue
 * @description Modal dialog that generates a high-contrast QR code for players to scan
 * on their mobile phones to view the live bracket, match calls, and table assignments.
 *
 * Automatically resolves the host machine's Wi-Fi LAN IP in development mode so
 * phone camera scans connect immediately without "localhost" connection errors.
 * Includes direct shortcut to Pair Bar TV screen.
 */

import { watch, onMounted } from 'vue'
import {
  X,
  QrCode,
  Copy,
  Check,
  Download,
  ExternalLink,
  Tv,
  Printer,
} from 'lucide-vue-next'
import { useQrStore } from '../../stores/qrStore'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { useQrTargetUrl } from '../../composables/useQrTargetUrl'
import { useTvPairing } from '../../composables/useTvPairing'
import { useAppI18n, formatDisciplineLabel } from '../../i18n'
import QrCodeFrame from './QrCodeFrame.vue'
import QrWifiHelper from './QrWifiHelper.vue'
import './qrShareModal.css'

const { t } = useAppI18n()
const qrStore = useQrStore()
const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const { openPairModal } = useTvPairing()

const {
  qrDataUrl,
  isCopied,
  overrideHost,
  isEditingHost,
  autoLanIp,
  isLocalhost,
  isUsingAutoLan,
  targetUrl,
  channelSlug,
  generateQrCode,
  handleCopyLink,
  handleDownloadImage,
  resetToAutoLan,
  refreshChannelSlug,
} = useQrTargetUrl()

watch(targetUrl, () => {
  if (qrStore.isOpen) generateQrCode()
})

watch(
  () => qrStore.isOpen,
  (open) => {
    if (open) {
      refreshChannelSlug()
      generateQrCode()
    }
  }
)

onMounted(() => {
  if (qrStore.isOpen) {
    refreshChannelSlug()
    generateQrCode()
  }
})

function handleDownload(): void {
  handleDownloadImage(bracketStore.activeTournament?.name || 'tablerun')
}

function handlePreviewPlayerView(): void {
  qrStore.closeModal()
  displayStore.togglePlayerMode(true)
}

function handleOpenPairing(): void {
  qrStore.closeModal()
  openPairModal()
}

/**
 * Opens the high-resolution printable table-tents and media station in a new tab.
 * Automatically forwards the active broadcast channel slug so physical QR codes embed the slug.
 */
function handleOpenTableTents(): void {
  const slug = channelSlug.value || 'tablerun';
  window.open(`/templates/printable-table-tents.html?channel=${encodeURIComponent(slug)}`, '_blank');
}

function handleClose(): void {
  qrStore.closeModal()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="qrStore.isOpen" class="qr-modal-backdrop" @click.self="handleClose">
        <div class="qr-modal-card" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title">
          <!-- Modal Header -->
          <div class="modal-header">
            <div class="header-title-group">
              <div class="icon-badge">
                <QrCode :size="18" />
              </div>
              <div>
                <h3 id="qr-modal-title" class="title">{{ t('commonModals.qrShare.title') }}</h3>
                <p class="subtitle">{{ t('commonModals.qrShare.subtitle') }}</p>
              </div>
            </div>
            <button type="button" class="btn-close" :aria-label="t('common.close')" @click="handleClose">
              <X :size="18" />
            </button>
          </div>

          <!-- QR Code Showcase Card -->
          <div class="qr-body">
            <QrCodeFrame :qr-data-url="qrDataUrl" :channel-slug="channelSlug" />

            <!-- Tournament Meta & Instructions -->
            <div class="meta-section">
              <div class="tournament-name">
                {{ bracketStore.activeTournament?.name || t('commonModals.qrShare.liveTournament') }}
              </div>
              <div class="tournament-specs">
                <span>{{ formatDisciplineLabel(bracketStore.activeTournament?.discipline || '8-BALL', t) }}</span>
                <span>•</span>
                <span>{{ t('commonModals.qrShare.raceTo', { count: bracketStore.activeTournament?.defaultRaceTo || 3 }) }}</span>
                <span>•</span>
                <span>{{ t('commonModals.qrShare.playersCount', { count: bracketStore.players.length }) }}</span>
              </div>

              <!-- URL Bar & Copy -->
              <div class="url-bar">
                <input
                  type="text"
                  readonly
                  :value="targetUrl"
                  class="url-input"
                  :title="t('commonModals.qrShare.urlTitle')"
                  @click="handleCopyLink"
                />
                <button
                  type="button"
                  class="btn-copy"
                  :class="{ copied: isCopied }"
                  @click="handleCopyLink"
                >
                  <Check v-if="isCopied" :size="14" />
                  <Copy v-else :size="14" />
                  <span>{{ isCopied ? t('commonModals.qrShare.copiedBtn') : t('commonModals.qrShare.copyBtn') }}</span>
                </button>
              </div>

              <!-- Wi-Fi Auto-Discovery Sub-Component -->
              <QrWifiHelper
                :is-localhost="isLocalhost"
                :is-using-auto-lan="isUsingAutoLan"
                :auto-lan-ip="autoLanIp"
                :override-host="overrideHost"
                :is-editing-host="isEditingHost"
                @update:override-host="overrideHost = $event"
                @update:is-editing-host="isEditingHost = $event"
                @reset="resetToAutoLan"
              />

              <!-- Bar TV Screen Pairing Shortcut -->
              <button
                type="button"
                class="btn-pair-shortcut"
                @click="handleOpenPairing"
              >
                <Tv :size="14" class="text-cyan" />
                <span>{{ t('commonModals.qrShare.pairShortcut') }}</span>
              </button>

              <!-- Printable Table Tents & Coasters Shortcut -->
              <button
                type="button"
                class="btn-print-shortcut"
                :title="t('commonModals.qrShare.printTitle')"
                @click="handleOpenTableTents"
              >
                <Printer :size="14" class="text-amber" />
                <span>{{ t('commonModals.qrShare.printShortcut') }}</span>
              </button>
            </div>
          </div>

          <!-- Modal Actions Footer -->
          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary"
              :title="t('commonModals.qrShare.downloadTitle')"
              @click="handleDownload"
            >
              <Download :size="14" />
              <span>{{ t('commonModals.qrShare.downloadBtn') }}</span>
            </button>

            <button
              type="button"
              class="btn-primary"
              :title="t('commonModals.qrShare.previewTitle')"
              @click="handlePreviewPlayerView"
            >
              <ExternalLink :size="14" />
              <span>{{ t('commonModals.qrShare.previewBtn') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
