<script setup lang="ts">
/**
 * @file QrShareModal.vue
 * @description Modal dialog that generates a high-contrast QR code for players to scan
 * on their mobile phones to view the live bracket, match calls, and table assignments.
 */

import { ref, computed, watch, onMounted } from 'vue'
import QRCode from 'qrcode'
import {
  X,
  QrCode,
  Copy,
  Check,
  Download,
  ExternalLink,
  Wifi,
} from 'lucide-vue-next'
import { useQrStore } from '../../stores/qrStore'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { logger } from '../../utils/logger'
import { buildChannelShareUrl } from '../../services/syncChannel'
import QrCodeFrame from './QrCodeFrame.vue'

const qrStore = useQrStore()
const bracketStore = useBracketStore()
const displayStore = useDisplayStore()

const qrDataUrl = ref<string>('')
const isCopied = ref<boolean>(false)
const overrideHost = ref<string>('')
const isEditingHost = ref<boolean>(false)

/**
 * Computes the full URL encoded into the QR code for player phones.
 */
const targetUrl = computed(() => {
  if (typeof window === 'undefined') return 'http://localhost:5173/?channel=demo#player'

  const protocol = window.location.protocol
  const port = window.location.port ? `:${window.location.port}` : ''
  const pathname = window.location.pathname

  const base = overrideHost.value.trim()
    ? `${protocol}//${overrideHost.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '')}${port}${pathname}`
    : `${window.location.origin}${pathname}`

  return buildChannelShareUrl(base, 'player')
})

const isLocalhost = computed(() => {
  if (typeof window === 'undefined') return false
  return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
})

async function generateQrCode(): Promise<void> {
  try {
    qrDataUrl.value = await QRCode.toDataURL(targetUrl.value, {
      width: 400,
      margin: 2,
      color: {
        dark: '#0a0e17',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
  } catch (err) {
    logger.error('Failed to generate QR code:', err)
  }
}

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

async function handleCopyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(targetUrl.value)
    isCopied.value = true
    setTimeout(() => {
      isCopied.value = false
    }, 2000)
  } catch (err) {
    logger.error('Failed to copy player link:', err)
  }
}

function handleDownloadImage(): void {
  if (!qrDataUrl.value) return
  const a = document.createElement('a')
  a.href = qrDataUrl.value
  const tournamentSlug = (bracketStore.activeTournament?.name || 'tablerun')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
  a.download = `${tournamentSlug}-player-qr.png`
  a.click()
}

function handlePreviewPlayerView(): void {
  qrStore.closeModal()
  displayStore.togglePlayerMode(true)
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

              <!-- Venue Wi-Fi / Localhost Helper -->
              <div v-if="isLocalhost" class="wifi-hint">
                <Wifi :size="13" class="wifi-icon" />
                <div class="wifi-text">
                  <span>Running on localhost. To allow player phones on bar Wi-Fi to scan:</span>
                  <button
                    v-if="!isEditingHost"
                    type="button"
                    class="btn-edit-ip"
                    @click="isEditingHost = true"
                  >
                    Enter Wi-Fi IP (e.g. 192.168.1.50)
                  </button>
                  <div v-else class="ip-edit-row">
                    <input
                      v-model="overrideHost"
                      type="text"
                      placeholder="192.168.1.x"
                      class="ip-input"
                    />
                    <button type="button" class="btn-apply-ip" @click="isEditingHost = false">
                      Apply
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Actions Footer -->
          <div class="modal-footer">
            <button
              type="button"
              class="btn-secondary"
              title="Download high-res QR image for printing"
              @click="handleDownloadImage"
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

.wifi-hint {
  width: 100%;
  margin-top: 0.25rem;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.55rem 0.75rem;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.25);
  border-radius: 8px;
  font-size: 0.7rem;
  color: #fde68a;
  line-height: 1.3;
}
.wifi-icon { flex-shrink: 0; margin-top: 0.1rem; color: #fbbf24; }
.wifi-text { flex: 1; display: flex; flex-direction: column; gap: 0.3rem; }
.btn-edit-ip { background: none; border: none; padding: 0; color: #38bdf8; text-decoration: underline; cursor: pointer; font-size: 0.7rem; text-align: left; }
.ip-edit-row { display: flex; gap: 0.35rem; }
.ip-input {
  flex: 1;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: #ffffff;
  padding: 0.2rem 0.4rem;
  font-size: 0.7rem;
  font-family: 'JetBrains Mono', monospace;
}
.btn-apply-ip { background: #0284c7; color: #ffffff; border: none; border-radius: 4px; padding: 0.2rem 0.5rem; font-size: 0.68rem; font-weight: 700; cursor: pointer; }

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
