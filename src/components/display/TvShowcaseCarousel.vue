<script setup lang="ts">
/**
 * @file TvShowcaseCarousel.vue
 * @description Ghostly 3D rotating marquee billboard for the 4K Bar TV screen.
 * Features a 3D axis-revolving cylinder transition bringing content into razor-sharp focus
 * from an ethereal blur, with holographic scanning beams, interleaved league honors, and generous bottom padding.
 */

import { onMounted, watch } from 'vue';
import {
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Crown,
  Trophy,
  Target,
  Megaphone,
  Wrench,
  Pizza,
  Beer,
  Car,
  Tag,
  Phone,
  DollarSign,
  QrCode,
} from 'lucide-vue-next';
import { useTvShowcase } from '../../composables/useTvShowcase';
import { useQrTargetUrl } from '../../composables/useQrTargetUrl';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const { qrDataUrl, generateQrCode, targetUrl } = useQrTargetUrl();

onMounted(() => {
  generateQrCode();
});

watch(targetUrl, () => {
  generateQrCode();
});

const {
  slides,
  activeSlide,
  currentIndex,
  isPaused,
  progressPercent,
  nextSlide,
  prevSlide,
  goToSlide,
  togglePlayPause,
  pauseRotation,
  resumeRotation,
} = useTvShowcase({ context: 'TV' });

/** Maps icon names to Lucide icon components */
function resolveIcon(name?: string) {
  switch (name) {
    case 'Crown': return Crown;
    case 'Trophy': return Trophy;
    case 'Target': return Target;
    case 'Megaphone': return Megaphone;
    case 'Wrench': return Wrench;
    case 'Pizza': return Pizza;
    case 'Beer': return Beer;
    case 'Car': return Car;
    default: return Sparkles;
  }
}
</script>

<template>
  <div
    class="stadium-marquee-banner"
    :class="activeSlide.badgeColor"
    role="region"
    :aria-label="t('display.marqueeRegionAria')"
    @mouseenter="pauseRotation"
    @mouseleave="resumeRotation"
  >
    <!-- Ethereal Holographic Scanning Beam & Scanlines -->
    <div class="holo-shimmer-beam"></div>
    <div class="holo-scanlines"></div>
    <div class="marquee-top-edge"></div>

    <!-- 3D Perspective Stage for Ghostly Axis Rotation -->
    <div class="marquee-3d-stage">
      <Transition name="ghostly-cylinder" mode="out-in">
        <div :key="activeSlide.id" class="marquee-content-grid">
          <!-- ZONE 1: Marquee Badge & Floating Radiant Icon Orb -->
          <div class="zone-badge-logo">
            <div class="badge-row">
              <span class="marquee-category-pill" :class="activeSlide.badgeColor">
                <span class="live-dot"></span>
                <component :is="resolveIcon(activeSlide.iconName)" :size="12" />
                <span>{{ activeSlide.badge }}</span>
              </span>
              <span
                v-if="activeSlide.sponsorData?.addedMoneyContribution"
                class="marquee-added-money"
              >
                <DollarSign :size="11" />
                <span>{{ t('display.addedMoneyBadge', { amount: activeSlide.sponsorData.addedMoneyContribution }) }}</span>
              </span>
            </div>

            <div class="icon-halo-box" :class="activeSlide.badgeColor">
              <img
                v-if="activeSlide.sponsorData?.logoDataUrl"
                :src="activeSlide.sponsorData.logoDataUrl"
                :alt="activeSlide.title"
                class="sponsor-img-logo"
              />
              <component :is="resolveIcon(activeSlide.iconName)" v-else :size="22" class="floating-icon" />
            </div>
          </div>

          <!-- ZONE 2: High-Visibility Headline & Tagline -->
          <div class="zone-headline">
            <h2 class="ad-title">{{ activeSlide.title }}</h2>
            <p v-if="activeSlide.subtitle" class="ad-subtitle">
              {{ activeSlide.subtitle }}
            </p>
          </div>

          <!-- ZONE 3: Maximal Use Horizontal Offer / Stats Showcase -->
          <div class="zone-showcase">
            <!-- TableRun Official QR Connect Banner -->
            <div v-if="activeSlide.showTournamentQr" class="tablerun-qr-showcase-strip">
              <div class="showcase-qr-box">
                <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t('display.scanQrAlt')" class="showcase-qr-img" />
                <QrCode v-else :size="24" class="text-cyan-400" />
              </div>
              <div class="showcase-qr-details">
                <div class="showcase-qr-badge">
                  <span class="beacon-pulse"></span>
                  <span>{{ t('display.pointCameraConnect') }}</span>
                  <span class="showcase-astp-tag">{{ t('display.astpShort') }}</span>
                </div>
                <span class="deal-text">{{ activeSlide.description }}</span>
              </div>
            </div>

            <!-- Sponsor Offer Bar -->
            <div v-else-if="activeSlide.type === 'SPONSOR'" class="promo-callout-strip">
              <div v-if="activeSlide.tag" class="promo-code-card">
                <Tag :size="13" />
                <span class="code-label">{{ t('display.promoLabel') }}</span>
                <span class="code-highlight">{{ activeSlide.tag }}</span>
              </div>
              <div v-if="activeSlide.contactInfo" class="contact-card">
                <Phone :size="12" />
                <span>{{ activeSlide.contactInfo }}</span>
              </div>
              <span class="deal-text">{{ activeSlide.description }}</span>
            </div>

            <!-- League Highlights / Awards Callout -->
            <div v-else class="league-stats-strip">
              <div class="stat-highlight-pill" :class="activeSlide.badgeColor">
                <span class="stat-main-text">{{ activeSlide.description }}</span>
              </div>
            </div>
          </div>

          <!-- ZONE 4: Controls & Slide Counter -->
          <div class="zone-controls">
            <div class="slide-status">
              <span class="slide-fraction">{{ currentIndex + 1 }} / {{ slides.length }}</span>
              <button
                type="button"
                class="btn-pause-pill"
                :class="{ paused: isPaused }"
                :title="isPaused ? t('display.resumeSlideTitle') : t('display.pauseSlideTitle')"
                @click.stop="togglePlayPause"
              >
                <Play v-if="isPaused" :size="11" />
                <Pause v-else :size="11" />
                <span>{{ isPaused ? t('common.paused').toUpperCase() : t('common.auto') }}</span>
              </button>
            </div>

            <div class="arrow-buttons">
              <button
                type="button"
                class="arrow-btn"
                :aria-label="t('display.previousSlide')"
                :title="t('display.previousSlide')"
                @click.stop="prevSlide"
              >
                <ChevronLeft :size="16" />
              </button>
              <button
                type="button"
                class="arrow-btn"
                :aria-label="t('display.nextSlide')"
                :title="t('display.nextSlide')"
                @click.stop="nextSlide"
              >
                <ChevronRight :size="16" />
              </button>
            </div>

            <!-- Dot Indicators -->
            <div class="dots-row">
              <button
                v-for="(slide, idx) in slides"
                :key="slide.id"
                type="button"
                class="dot-indicator"
                :class="{ active: idx === currentIndex }"
                :aria-label="t('display.jumpToSlide', { index: idx + 1 })"
                @click.stop="goToSlide(idx)"
              ></button>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <!-- Laser Progress Track Countdown Line -->
    <div class="laser-track">
      <div
        class="laser-fill"
        :class="activeSlide.badgeColor"
        :style="{ width: `${progressPercent}%` }"
      ></div>
    </div>
  </div>
</template>

<style scoped>
@import './tvShowcaseCarousel.css';
</style>
