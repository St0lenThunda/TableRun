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
import { useAppI18n } from '../../i18n';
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

const { t } = useAppI18n();

const {
  pairingCode,
  formattedCode,
  isRequestingCode,
  pairStatus,
  pairedChannel,
  requestPairCode,
} = useTvPairing();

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
                <h2 class="title">{{ t('display.pairScreenHeading') }}</h2>
                <span class="live-kiosk-pill">
                  <span class="pulse-dot"></span>
                  {{ displayStore.effectiveTvFeed === 'LEAGUE' ? t('display.leagueNightSignage') : t('display.tvKiosk') }}
                </span>
              </div>
              <p class="subtitle">
                {{
                  displayStore.effectiveTvFeed === 'LEAGUE'
                    ? t('display.pairSubtitleLeague')
                    : t('display.pairSubtitleTourney')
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
              <span class="step-badge">{{ t('display.optionNumber', { number: 1 }) }}</span>
              <h3 class="wing-title">
                <Smartphone :size="14" />
                <span>{{ t('display.enterOnPhone') }}</span>
              </h3>
            </div>

            <!-- 6-Digit Display Code Box -->
            <div class="code-box-wrapper">
              <div v-if="isRequestingCode" class="code-loading">
                <RefreshCw :size="18" class="spin-icon" />
                <span>{{ t('display.generatingTvCode') }}</span>
              </div>
              <div v-else-if="pairStatus === 'PAIRED'" class="code-paired">
                <CheckCircle2 :size="20" class="text-emerald" />
                <span class="paired-text">{{ t('display.screenPairedLoading') }}</span>
              </div>
              <div v-else-if="pairStatus === 'EXPIRED'" class="code-expired">
                <span>{{ t('display.codeExpired') }}</span>
                <button type="button" class="btn-refresh" @click="handleRefresh">
                  <RefreshCw :size="13" />
                  <span>{{ t('display.getNewCode') }}</span>
                </button>
              </div>
              <div v-else class="code-box">
                <span class="code-number">{{ formattedCode }}</span>
              </div>
            </div>

            <!-- Concise 3-Step Guide -->
            <ol class="step-list">
              <li>{{ t('display.pairStep1Pre') }}<strong>{{ t('display.pairStep1Strong') }}</strong>{{ t('display.pairStep1Post') }}</li>
              <li>
                <span v-if="displayStore.effectiveTvFeed === 'LEAGUE'">
                  {{ t('display.pairStep2League', { action: t('display.pairStep2LeagueAction'), target: t('display.pairStep2LeagueTarget') }) }}
                </span>
                <span v-else>
                  {{ t('display.pairStep2Tourney', { menu: t('display.pairStep2TourneyMenu'), action: t('display.pairStep2TourneyAction') }) }}
                </span>
              </li>
              <li>{{ t('display.pairStep3') }}</li>
            </ol>
          </section>

          <!-- Divider: Vertical on widescreen, horizontal on mobile -->
          <div class="cockpit-divider">
            <div class="divider-line"></div>
            <span class="divider-pill">{{ t('display.orDivider') }}</span>
            <div class="divider-line"></div>
          </div>

          <!-- WING 2: Option 2 - Instant QR Camera Scan -->
          <section class="cockpit-wing wing-qr">
            <div class="wing-header">
              <span class="step-badge badge-qr">{{ t('display.optionNumber', { number: 2 }) }}</span>
              <h3 class="wing-title">
                <Camera :size="14" />
                <span>{{ t('display.scanQrCode') }}</span>
              </h3>
            </div>

            <div class="qr-box-wrapper">
              <div class="qr-container">
                <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t('display.scanToPairAlt')" class="qr-img" />
                <div v-else class="qr-placeholder">
                  <QrCode :size="28" />
                </div>
              </div>
              <div class="qr-instructions">
                <p class="qr-highlight">{{ t('display.instantCameraConnect') }}</p>
                <p class="qr-sub">{{ t('display.qrCameraSub') }}</p>
              </div>
            </div>
          </section>
        </div>

        <!-- Action Bar Footer: Demo Mode Trigger -->
        <footer class="card-footer-strip">
          <span class="footer-hint">{{ t('display.settingUpLater') }}</span>
          <button type="button" class="btn-demo" @click="handleStartDemo">
            <Sparkles :size="13" />
            <span>{{ t('display.launchDemoScoreboard') }}</span>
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
