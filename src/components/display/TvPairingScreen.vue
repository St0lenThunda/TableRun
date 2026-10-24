<script setup lang="ts">
/**
 * @file TvPairingScreen.vue
 * @description Full-screen pairing rendezvous screen shown on an unpaired TV display or Fire Stick.
 * Displays a 6-digit numeric pairing code and QR code for the Director to claim on their phone.
 */

import { onMounted, ref, computed } from 'vue';
import { useTvPairing } from '../../composables/useTvPairing';
import { useBracketStore } from '../../stores/bracketStore';
import QRCode from 'qrcode';
import { Tv, Sparkles, RefreshCw, QrCode } from 'lucide-vue-next';

const {
  pairingCode,
  formattedCode,
  isRequestingCode,
  pairStatus,
  requestPairCode,
} = useTvPairing();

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
      width: 280,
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
    <div class="pairing-header">
      <div class="ball-icon"><span>8</span></div>
      <div class="brand-info">
        <h1 class="brand-title">TableRun</h1>
        <span class="brand-tag">4K Bar TV Signage Kiosk</span>
      </div>
    </div>

    <!-- Central Pairing Showcase -->
    <div class="pairing-card">
      <div class="card-icon-badge">
        <Tv :size="28" />
      </div>

      <div class="pairing-instructions">
        <h2 class="title">Pair This Screen</h2>
        <p class="subtitle">
          Connect this television to a live tournament in 10 seconds without typing passwords.
        </p>
      </div>

      <!-- 6-Digit Display Code Box -->
      <div class="code-box-wrapper">
        <div v-if="isRequestingCode" class="code-loading">
          <RefreshCw :size="24" class="spin-icon" />
          <span>Generating TV Code...</span>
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
          <h3 class="method-title">Enter Code on Director Phone</h3>
          <ol class="step-list">
            <li>Open <strong>TableRun</strong> on your Director phone.</li>
            <li>Tap the <strong>🎱 8-Ball Menu</strong> and select <strong>Pair Bar TV</strong>.</li>
            <li>Type the 6-digit code shown above.</li>
          </ol>
        </div>

        <div class="method-divider">
          <span>OR</span>
        </div>

        <!-- Method 2: Instant Camera Scan -->
        <div class="method-col qr-col">
          <div class="step-badge">Option 2</div>
          <h3 class="method-title">Scan QR with Phone Camera</h3>
          <div class="qr-container">
            <img v-if="qrDataUrl" :src="qrDataUrl" alt="Scan to pair TV" class="qr-img" />
            <div v-else class="qr-placeholder">
              <QrCode :size="32" />
            </div>
          </div>
          <span class="qr-caption">Instant pairing with zero typing</span>
        </div>
      </div>

      <!-- Demo Shortcut Footer -->
      <div class="card-footer">
        <span class="footer-hint">Setting up for a tournament later?</span>
        <button type="button" class="btn-demo" @click="handleStartDemo">
          <Sparkles :size="14" />
          <span>Launch Demo 8-Ball Scoreboard</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tv-pairing-root {
  position: fixed;
  inset: 0;
  background: radial-gradient(circle at 50% 20%, #0d1527 0%, #060913 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  color: #f8fafc;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  z-index: 9999;
}

.pairing-header {
  position: absolute;
  top: 2rem;
  left: 2.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.ball-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #334155, #000000);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.7), inset 0 2px 4px rgba(255, 255, 255, 0.3);
}

.ball-icon span {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  color: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 900;
}

.brand-title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  background: linear-gradient(135deg, #ffffff 40%, #06b6d4 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.brand-tag {
  font-size: 0.75rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.pairing-card {
  width: 100%;
  max-width: 720px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(6, 182, 212, 0.3);
  border-radius: 24px;
  padding: 2.5rem 3rem;
  box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(6, 182, 212, 0.15);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  backdrop-filter: blur(16px);
}

.card-icon-badge {
  width: 58px;
  height: 58px;
  border-radius: 16px;
  background: rgba(6, 182, 212, 0.15);
  border: 1px solid rgba(6, 182, 212, 0.35);
  color: #06b6d4;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.25rem;
}

.title {
  margin: 0;
  font-size: 1.85rem;
  font-weight: 900;
  color: #ffffff;
}

.subtitle {
  margin: 0.4rem 0 1.5rem 0;
  font-size: 0.92rem;
  color: #94a3b8;
  max-width: 500px;
}

.code-box-wrapper {
  margin-bottom: 2rem;
  width: 100%;
  display: flex;
  justify-content: center;
}

.code-box {
  background: rgba(2, 6, 23, 0.9);
  border: 2px solid rgba(6, 182, 212, 0.5);
  border-radius: 16px;
  padding: 1rem 2.5rem;
  box-shadow: 0 8px 30px rgba(6, 182, 212, 0.25);
}

.code-number {
  font-family: 'JetBrains Mono', monospace;
  font-size: 2.75rem;
  font-weight: 900;
  color: #38bdf8;
  letter-spacing: 0.15em;
  text-shadow: 0 0 20px rgba(56, 189, 248, 0.5);
}

.code-loading, .code-expired {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 1rem;
  color: #94a3b8;
  padding: 1rem 2rem;
}

.btn-refresh {
  background: #0284c7;
  color: #ffffff;
  border: none;
  padding: 0.4rem 0.8rem;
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
  gap: 1.5rem;
  padding: 1.5rem 0;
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
  font-size: 0.65rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
  margin-bottom: 0.5rem;
}

.method-title {
  margin: 0 0 0.6rem 0;
  font-size: 0.88rem;
  font-weight: 700;
  color: #e2e8f0;
  text-align: center;
}

.step-list {
  margin: 0;
  padding-left: 1.2rem;
  font-size: 0.76rem;
  color: #94a3b8;
  line-height: 1.5;
}

.step-list strong {
  color: #ffffff;
}

.method-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 800;
}

.qr-col {
  align-items: center;
  text-align: center;
}

.qr-container {
  padding: 0.4rem;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
}

.qr-img {
  width: 110px;
  height: 110px;
  display: block;
}

.qr-placeholder {
  width: 110px;
  height: 110px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #0f172a;
}

.qr-caption {
  margin-top: 0.4rem;
  font-size: 0.68rem;
  color: #64748b;
}

.card-footer {
  margin-top: 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.footer-hint {
  font-size: 0.78rem;
  color: #64748b;
}

.btn-demo {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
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
</style>
