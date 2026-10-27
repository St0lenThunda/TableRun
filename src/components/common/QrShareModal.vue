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
import QrCodeFrame from './QrCodeFrame.vue'
import QrWifiHelper from './QrWifiHelper.vue'
import './qrShareModal.css'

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
                <h3 id="qr-modal-title" class="title">Player Phone Bracket</h3>
                <p class="subtitle">Players scan to follow live matches, tables, and scores</p>
              </div>
            </div>
            <button type="button" class="btn-close" aria-label="Close" @click="handleClose">
              <X :size="18" />
            </button>
          </div>

          <!-- QR Code Showcase Card -->
          <div class="qr-body">
            <QrCodeFrame :qr-data-url="qrDataUrl" :channel-slug="channelSlug" />

            <!-- Tournament Meta & Instructions -->
            <div class="meta-section">
              <div class="tournament-name">
                {{ bracketStore.activeTournament?.name || 'Live Tournament' }}
              </div>
              <div class="tournament-specs">
                <span>{{ bracketStore.activeTournament?.discipline || '8-BALL' }}</span>
                <span>•</span>
                <span>Race to {{ bracketStore.activeTournament?.defaultRaceTo || 3 }}</span>
                <span>•</span>
                <span>{{ bracketStore.players.length }} Players</span>
              </div>

              <!-- URL Bar & Copy -->
              <div class="url-bar">
                <input
                  type="text"
                  readonly
                  :value="targetUrl"
                  class="url-input"
                  title="Player phone portal link"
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
                  <span>{{ isCopied ? 'Copied!' : 'Copy' }}</span>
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
                <span>Need to pair an overhead TV display? Use 6-Digit Screen Code &rarr;</span>
              </button>

              <!-- Printable Table Tents & Coasters Shortcut -->
              <button
                type="button"
                class="btn-print-shortcut"
                title="Print 4x6 Acrylic Table Tents, Foldables & Beer Coasters"
                @click="handleOpenTableTents"
              >
                <Printer :size="14" class="text-amber" />
                <span>Print Table Tents & Coasters (4x6 Acrylic, Foldables & Coasters) &rarr;</span>
              </button>
            </div>
          </div>

          <!-- Modal Actions Footer -->
          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary"
              title="Download high-res QR image for printing"
              @click="handleDownload"
            >
              <Download :size="14" />
              <span>Download Image</span>
            </button>

            <button
              type="button"
              class="btn-primary"
              title="Preview player phone view in this browser"
              @click="handlePreviewPlayerView"
            >
              <ExternalLink :size="14" />
              <span>Preview Phone View</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
