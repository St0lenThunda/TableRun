<script setup lang="ts">
/**
 * @file TvPairingScreen.vue
 * @description Full-screen pairing rendezvous broadcast display shown on an unpaired TV or Fire Stick.
 * Features:
 * - Center Stage: 6-digit numeric pairing code and QR code for the Director to claim on mobile.
 * - Bottom Docked Marquee: High-contrast stadium commercial showcase carousel of ads and league highlights.
 */

import { onMounted, ref, computed, watch } from 'vue';
import { useTvPairing } from '../../composables/useTvPairing';
import { useBracketStore } from '../../stores/bracketStore';
import QRCode from 'qrcode';
import { Tv, Sparkles, RefreshCw, QrCode, CheckCircle2 } from 'lucide-vue-next';
import TvShowcaseCarousel from './TvShowcaseCarousel.vue';

const emit = defineEmits<{
  (e: 'paired', channel: string): void;
}>();

const {
  pairingCode,
  formattedCode,
  isRequestingCode,
  pairStatus,
  pairedChannel,
  requestPairCode,
} = useTvPairing();

// Watch for successful pairing and notify parent container
watch(pairStatus, (status) => {
  if (status === 'PAIRED' && pairedChannel.value) {
    emit('paired', pairedChannel.value);
  }
});

const bracketStore = useBracketStore();
const qrDataUrl = ref<string>('');

const pairUrl = computed<string>(() => {
  if (typeof window === 'undefined' || !pairingCode.value) return '';
  const origin = window.location.origin;
  const pathname = window.location.pathname;
  return `${origin}${pathname}#bracket?pair=${pairingCode.value}`;
});

async function updateQr(): Promise<void> {
  if (!pairUrl.value) return;
  try {
    qrDataUrl.value = await QRCode.toDataURL(pairUrl.value, {
      width: 240,
      margin: 1,
      color: { dark: '#0a0d14', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    });
  } catch {
    // Ignore QR generation errors
  }
}

onMounted(async () => {
  await requestPairCode();
  await updateQr();
});

async function handleRefresh(): Promise<void> {
  await requestPairCode();
  await updateQr();
}

async function handleStartDemo(): Promise<void> {
  await bracketStore.initDemoTournament('DOUBLE_ELIMINATION', 8, '8-BALL', 3);
}
</script>

<template>
  <div class="tv-pairing-root">
    <!-- Brand Top Ribbon -->
    <header class="pairing-header">
      <div class="ball-icon"><span>8</span></div>
      <div class="brand-info">
        <h1 class="brand-title">TableRun</h1>
        <span class="brand-tag">4K Bar TV Signage Kiosk</span>
      </div>
    </header>

    <!-- Center Stage: Pairing Rendezvous Box -->
    <main class="pairing-center-stage">
      <div class="pairing-card">
        <div class="card-icon-badge">
          <Tv :size="26" />
        </div>

        <div class="pairing-instructions">
          <h2 class="title">Pair This Screen</h2>
          <p class="subtitle">
            Connect this television to a live tournament in seconds without typing passwords.
          </p>
        </div>

        <!-- 6-Digit Display Code Box -->
        <div class="code-box-wrapper">
          <div v-if="isRequestingCode" class="code-loading">
            <RefreshCw :size="22" class="spin-icon" />
            <span>Generating TV Code...</span>
          </div>
          <div v-else-if="pairStatus === 'PAIRED'" class="code-paired">
            <CheckCircle2 :size="24" class="text-emerald" />
            <span class="paired-text">Screen Paired Successfully!</span>
          </div>
          <div v-else-if="pairStatus === 'EXPIRED'" class="code-expired">
            <span>Code Expired</span>
            <button type="button" class="btn-refresh" @click="handleRefresh">
              <RefreshCw :size="14" />
              <span>Get New Code</span>
            </button>
          </div>
          <div v-else class="code-box">
            <span class="code-number">{{ formattedCode }}</span>
          </div>
        </div>

        <!-- Dual Pairing Method Split -->
        <div class="methods-grid">
          <!-- Method 1: Phone Director Code Entry -->
          <div class="method-col">
            <div class="step-badge">Option 1</div>
            <h3 class="method-title">Enter on Phone</h3>
            <ol class="step-list">
              <li>Open <strong>TableRun</strong> on phone.</li>
              <li>Tap <strong>🎱 8-Ball Menu</strong> &rarr; <strong>Pair Bar TV</strong>.</li>
              <li>Type the 6-digit code above.</li>
            </ol>
          </div>

          <div class="method-divider">
            <span>OR</span>
          </div>

          <!-- Method 2: Instant Camera Scan -->
          <div class="method-col qr-col">
            <div class="step-badge">Option 2</div>
            <h3 class="method-title">Scan QR Code</h3>
            <div class="qr-container">
              <img v-if="qrDataUrl" :src="qrDataUrl" alt="Scan to pair TV" class="qr-img" />
              <div v-else class="qr-placeholder">
                <QrCode :size="28" />
              </div>
            </div>
            <span class="qr-caption">Instant zero-type pairing</span>
          </div>
        </div>

        <!-- Demo Shortcut Footer -->
        <div class="card-footer">
          <span class="footer-hint">Setting up later?</span>
          <button type="button" class="btn-demo" @click="handleStartDemo">
            <Sparkles :size="13" />
            <span>Launch Demo Scoreboard</span>
          </button>
        </div>
      </div>
    </main>

    <!-- Bottom Docked Commercial Ads & Player Highlights Marquee Carousel -->
    <footer class="tv-bottom-showcase-bar">
      <TvShowcaseCarousel />
    </footer>
  </div>
</template>

<style scoped>
.tv-pairing-root {
  position: fixed;
  inset: 0;
  background: radial-gradient(circle at 50% 25%, #0d1527 0%, #060913 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  z-index: 9999;
  overflow: hidden;
}

.pairing-header {
  position: absolute;
  top: 1.5rem;
  left: 2rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  z-index: 20;
}

.ball-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #334155, #000000);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.7);
}

.ball-icon span {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  color: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 900;
}

.brand-title {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 800;
  background: linear-gradient(135deg, #ffffff 40%, #06b6d4 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-tag {
  font-size: 0.72rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* Center Stage */
.pairing-center-stage {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4.5rem 2rem 1.5rem 2rem;
  z-index: 10;
}

.pairing-card {
  width: 100%;
  max-width: 680px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(6, 182, 212, 0.35);
  border-radius: 20px;
  padding: 1.75rem 2.25rem;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 35px rgba(6, 182, 212, 0.15);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  backdrop-filter: blur(16px);
}

.card-icon-badge {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
  color: #06b6d4;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.75rem;
}

.title {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 900;
  color: #ffffff;
}

.subtitle {
  margin: 0.3rem 0 1rem 0;
  font-size: 0.85rem;
  color: #94a3b8;
  max-width: 440px;
}

.code-box-wrapper {
  margin-bottom: 1.25rem;
  width: 100%;
  display: flex;
  justify-content: center;
}

.code-box {
  background: rgba(2, 6, 23, 0.95);
  border: 2px solid rgba(6, 182, 212, 0.5);
  border-radius: 12px;
  padding: 0.75rem 2rem;
  box-shadow: 0 8px 25px rgba(6, 182, 212, 0.25);
}

.code-number {
  font-family: 'JetBrains Mono', monospace;
  font-size: 2.4rem;
  font-weight: 900;
  color: #38bdf8;
  letter-spacing: 0.15em;
  text-shadow: 0 0 18px rgba(56, 189, 248, 0.5);
}

.code-loading, .code-expired {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.9rem;
  color: #94a3b8;
  padding: 0.75rem 1.5rem;
}

.code-paired {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 1.05rem;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.4);
  border-radius: 12px;
  padding: 0.75rem 1.75rem;
  box-shadow: 0 0 24px rgba(16, 185, 129, 0.25);
}

.text-emerald { color: #10b981; }

.btn-refresh {
  background: #0284c7;
  color: #ffffff;
  border: none;
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.methods-grid {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 1.25rem;
  padding: 1rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.method-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: left;
}

.step-badge {
  font-size: 0.6rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  padding: 0.15rem 0.45rem;
  border-radius: 9999px;
  margin-bottom: 0.35rem;
}

.method-title {
  margin: 0 0 0.4rem 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: #e2e8f0;
  text-align: center;
}

.step-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.72rem;
  color: #94a3b8;
  line-height: 1.4;
}

.step-list strong {
  color: #ffffff;
}

.method-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
  font-size: 0.7rem;
  font-weight: 800;
}

.qr-col {
  align-items: center;
  text-align: center;
}

.qr-container {
  padding: 0.3rem;
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
}

.qr-img {
  width: 90px;
  height: 90px;
  display: block;
}

.qr-placeholder {
  width: 90px;
  height: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #0f172a;
}

.qr-caption {
  margin-top: 0.3rem;
  font-size: 0.64rem;
  color: #64748b;
}

.card-footer {
  margin-top: 1rem;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  flex-wrap: wrap;
  justify-content: center;
}

.footer-hint {
  font-size: 0.72rem;
  color: #64748b;
}

.btn-demo {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  transition: all 0.15s ease;
}

.btn-demo:hover {
  background: rgba(255, 255, 255, 0.15);
  color: #ffffff;
}

.spin-icon {
  animation: spin 1.5s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Bottom Docked Marquee Bar */
.tv-bottom-showcase-bar {
  width: 100%;
  flex-shrink: 0;
  z-index: 50;
}
</style>
