<script setup lang="ts">
/**
 * @file TvPairingScreen.vue
 * @description Full-screen pairing rendezvous broadcast display shown on an unpaired TV or Fire Stick.
 *
 * Reorganized 2-Wing Cockpit Architecture:
 * - Option 1: 6-digit numeric pairing code and concise phone entry instructions.
 * - Option 2: High-contrast instant QR code camera scan.
 * - Bottom Docked: Commercial Ads Marquee Carousel & Sponsor Showcase.
 *
 * Engineered for zero scrolling across 1080p, 720p, 600p, and mobile viewports.
 */

import { onMounted, ref, computed, watch } from 'vue';
import { useTvPairing } from '../../composables/useTvPairing';
import { useBracketStore } from '../../stores/bracketStore';
import { useDisplayStore } from '../../stores/displayStore';
import { useSponsorStore } from '../../stores/sponsorStore';
import QRCode from 'qrcode';
import {
  Tv,
  Sparkles,
  RefreshCw,
  QrCode,
  CheckCircle2,
  Smartphone,
  Camera,
} from 'lucide-vue-next';
import TvShowcaseCarousel from './TvShowcaseCarousel.vue';
import TvSponsorTicker from './TvSponsorTicker.vue';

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
const displayStore = useDisplayStore();
const sponsorStore = useSponsorStore();
const qrDataUrl = ref<string>('');

const pairUrl = computed<string>(() => {
  if (typeof window === 'undefined' || !pairingCode.value) return '';
  const origin = window.location.origin;
  const pathname = window.location.pathname;
  const isLeague = displayStore.effectiveTvFeed === 'LEAGUE';
  const targetHash = isLeague ? '#league' : '#bracket';
  return `${origin}${pathname}?pair=${pairingCode.value}${targetHash}`;
});

watch(pairUrl, () => {
  updateQr();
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
    <!-- Center Stage: Non-scrolling Responsive Pairing Rendezvous Hub -->
    <main class="pairing-center-stage">
      <div class="pairing-card">
        <!-- Compact Header Strip: Title + Icon + Status Capsule -->
        <header class="card-header-strip">
          <div class="header-left-badge">
            <div class="card-icon-badge">
              <Tv :size="20" />
            </div>
            <div class="header-titles">
              <div class="title-row">
                <h2 class="title">Pair This Screen</h2>
                <span class="live-kiosk-pill">
                  <span class="pulse-dot"></span>
                  {{ displayStore.effectiveTvFeed === 'LEAGUE' ? 'League Night Signage' : 'TV Kiosk' }}
                </span>
              </div>
              <p class="subtitle">
                {{
                  displayStore.effectiveTvFeed === 'LEAGUE'
                    ? "Connect this television to live Champ's 8-Ball League in seconds without typing passwords."
                    : "Connect this television to a live tournament in seconds without typing passwords."
                }}
              </p>
            </div>
          </div>
        </header>

        <!-- Interactive 2-Wing Pairing Cockpit -->
        <div class="cockpit-grid">
          <!-- WING 1: Option 1 - Phone 6-Digit Code Entry -->
          <section class="cockpit-wing wing-code">
            <div class="wing-header">
              <span class="step-badge">Option 1</span>
              <h3 class="wing-title">
                <Smartphone :size="14" />
                <span>Enter on Phone</span>
              </h3>
            </div>

            <!-- 6-Digit Display Code Box -->
            <div class="code-box-wrapper">
              <div v-if="isRequestingCode" class="code-loading">
                <RefreshCw :size="18" class="spin-icon" />
                <span>Generating TV Code...</span>
              </div>
              <div v-else-if="pairStatus === 'PAIRED'" class="code-paired">
                <CheckCircle2 :size="20" class="text-emerald" />
                <span class="paired-text">Screen Paired! Loading...</span>
              </div>
              <div v-else-if="pairStatus === 'EXPIRED'" class="code-expired">
                <span>Code Expired</span>
                <button type="button" class="btn-refresh" @click="handleRefresh">
                  <RefreshCw :size="13" />
                  <span>Get New Code</span>
                </button>
              </div>
              <div v-else class="code-box">
                <span class="code-number">{{ formattedCode }}</span>
              </div>
            </div>

            <!-- Concise 3-Step Guide -->
            <ol class="step-list">
              <li>Open <strong>TableRun</strong> on phone.</li>
              <li>
                <span v-if="displayStore.effectiveTvFeed === 'LEAGUE'">
                  Tap <strong>Pair TV</strong> in <strong>#league</strong> suite.
                </span>
                <span v-else>
                  Tap <strong>🎱 Menu</strong> &rarr; <strong>Pair Bar TV</strong>.
                </span>
              </li>
              <li>Type the 6-digit code above.</li>
            </ol>
          </section>

          <!-- Divider: Vertical on widescreen, horizontal on mobile -->
          <div class="cockpit-divider">
            <div class="divider-line"></div>
            <span class="divider-pill">OR</span>
            <div class="divider-line"></div>
          </div>

          <!-- WING 2: Option 2 - Instant QR Camera Scan -->
          <section class="cockpit-wing wing-qr">
            <div class="wing-header">
              <span class="step-badge badge-qr">Option 2</span>
              <h3 class="wing-title">
                <Camera :size="14" />
                <span>Scan QR Code</span>
              </h3>
            </div>

            <div class="qr-box-wrapper">
              <div class="qr-container">
                <img v-if="qrDataUrl" :src="qrDataUrl" alt="Scan to pair TV" class="qr-img" />
                <div v-else class="qr-placeholder">
                  <QrCode :size="28" />
                </div>
              </div>
              <div class="qr-instructions">
                <p class="qr-highlight">Instant Camera Connect</p>
                <p class="qr-sub">Point phone camera to pair instantly with zero typing.</p>
              </div>
            </div>
          </section>
        </div>

        <!-- Action Bar Footer: Demo Mode Trigger -->
        <footer class="card-footer-strip">
          <span class="footer-hint">Setting up later?</span>
          <button type="button" class="btn-demo" @click="handleStartDemo">
            <Sparkles :size="13" />
            <span>Launch Demo Scoreboard</span>
          </button>
        </footer>
      </div>
    </main>

    <!-- Bottom Docked Commercial Ads Marquee Carousel / Sponsor Ticker -->
    <footer v-if="displayStore.isTvAdsVisible" class="tv-bottom-showcase-bar">
      <TvShowcaseCarousel />
    </footer>
    <footer v-else-if="sponsorStore.activeTickerSponsor" class="tv-bottom-showcase-bar">
      <TvSponsorTicker />
    </footer>
  </div>
</template>

<style scoped>
@import './tvPairing.css';
</style>
