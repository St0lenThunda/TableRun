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
  generateQrCode,
  handleCopyLink,
  handleDownloadImage,
  resetToAutoLan,
} = useQrTargetUrl()

watch(targetUrl, () => {
  if (qrStore.isOpen) generateQrCode()
})

watch(
  () => qrStore.isOpen,
  (open) => {
    if (open) generateQrCode()
  }
)

onMounted(() => {
  if (qrStore.isOpen) generateQrCode()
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
 */
function handleOpenTableTents(): void {
  window.open('/templates/printable-table-tents.html', '_blank')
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
            <QrCodeFrame :qr-data-url="qrDataUrl" />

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

<style scoped>
.qr-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(4, 7, 14, 0.85);
  backdrop-filter: blur(14px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  padding: 1.5rem;
}

.qr-modal-card {
  width: 100%;
  max-width: 440px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(6, 182, 212, 0.35);
  border-radius: 18px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(6, 182, 212, 0.2);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem 1.25rem 0.75rem 1.25rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.header-title-group {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.icon-badge {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(6, 182, 212, 0.15);
  color: #06b6d4;
  border: 1px solid rgba(6, 182, 212, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #f8fafc;
}

.subtitle {
  margin: 0.15rem 0 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

.btn-close {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 0.35rem;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.btn-close:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.08);
}

.qr-body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

.meta-section {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.tournament-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: #f1f5f9;
  text-align: center;
}

.tournament-specs {
  display: flex;
  gap: 0.4rem;
  font-size: 0.74rem;
  color: #64748b;
  font-weight: 600;
}

.url-bar {
  width: 100%;
  margin-top: 0.25rem;
  display: flex;
  background: rgba(2, 6, 23, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  overflow: hidden;
}

.url-input {
  flex: 1;
  background: transparent;
  border: none;
  padding: 0.55rem 0.75rem;
  font-size: 0.75rem;
  font-family: 'JetBrains Mono', monospace;
  color: #38bdf8;
  outline: none;
}

.btn-copy {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.55rem 0.85rem;
  background: rgba(255, 255, 255, 0.07);
  border: none;
  border-left: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-copy:hover { background: rgba(255, 255, 255, 0.15); color: #ffffff; }
.btn-copy.copied { background: rgba(16, 185, 129, 0.2); color: #34d399; }

.btn-pair-shortcut {
  width: 100%;
  margin-top: 0.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.5rem 0.75rem;
  background: rgba(6, 182, 212, 0.08);
  border: 1px dashed rgba(6, 182, 212, 0.35);
  border-radius: 8px;
  color: #bae6fd;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-pair-shortcut:hover {
  background: rgba(6, 182, 212, 0.16);
  border-style: solid;
  color: #ffffff;
}

.btn-print-shortcut {
  width: 100%;
  margin-top: 0.35rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.5rem 0.75rem;
  background: rgba(245, 158, 11, 0.08);
  border: 1px dashed rgba(245, 158, 11, 0.35);
  border-radius: 8px;
  color: #fde68a;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-print-shortcut:hover {
  background: rgba(245, 158, 11, 0.16);
  border-style: solid;
  color: #ffffff;
}

.text-amber {
  color: #f59e0b;
}

.modal-footer {
  padding: 0.85rem 1.25rem;
  background: rgba(2, 6, 23, 0.5);
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  display: flex;
  gap: 0.65rem;
}

.btn-secondary {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.6rem 0.9rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: #e2e8f0;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-secondary:hover { background: rgba(255, 255, 255, 0.12); color: #ffffff; }

.btn-primary {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.6rem 0.9rem;
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  border: none;
  border-radius: 8px;
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);
  transition: all 0.15s ease;
}
.btn-primary:hover { filter: brightness(1.15); transform: translateY(-1px); }

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
