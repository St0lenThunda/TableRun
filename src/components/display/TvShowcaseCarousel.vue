<script setup lang="ts">
/**
 * @file TvShowcaseCarousel.vue
 * @description Ghostly 3D rotating marquee billboard for the 4K Bar TV screen.
 * Features a 3D axis-revolving cylinder transition bringing content into razor-sharp focus
 * from an ethereal blur, with holographic scanning beams, interleaved league honors, and generous bottom padding.
 */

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
} from 'lucide-vue-next';
import { useTvShowcase } from '../../composables/useTvShowcase';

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
    aria-label="Commercial Sponsor and League Honors Marquee"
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
                <span>+${{ activeSlide.sponsorData.addedMoneyContribution }} ADDED</span>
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
            <!-- Sponsor Offer Bar -->
            <div v-if="activeSlide.type === 'SPONSOR'" class="promo-callout-strip">
              <div v-if="activeSlide.tag" class="promo-code-card">
                <Tag :size="13" />
                <span class="code-label">PROMO:</span>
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
                :title="isPaused ? 'Resume rotation' : 'Pause on this slide'"
                @click.stop="togglePlayPause"
              >
                <Play v-if="isPaused" :size="11" />
                <Pause v-else :size="11" />
                <span>{{ isPaused ? 'PAUSED' : 'AUTO' }}</span>
              </button>
            </div>

            <div class="arrow-buttons">
              <button
                type="button"
                class="arrow-btn"
                aria-label="Previous slide"
                title="Previous slide"
                @click.stop="prevSlide"
              >
                <ChevronLeft :size="16" />
              </button>
              <button
                type="button"
                class="arrow-btn"
                aria-label="Next slide"
                title="Next slide"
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
                :aria-label="`Jump to slide ${idx + 1}`"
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
/* Color variables for unified theming */
.stadium-marquee-banner.gold { --neon: #fbbf24; --neon-dim: rgba(251, 191, 36, 0.4); }
.stadium-marquee-banner.amber { --neon: #fb923c; --neon-dim: rgba(249, 115, 22, 0.4); }
.stadium-marquee-banner.cyan { --neon: #38bdf8; --neon-dim: rgba(56, 189, 248, 0.4); }
.stadium-marquee-banner.emerald { --neon: #34d399; --neon-dim: rgba(52, 211, 153, 0.4); }
.stadium-marquee-banner.purple { --neon: #c084fc; --neon-dim: rgba(192, 132, 252, 0.4); }

/* High-Contrast Stadium Marquee Banner with Optimized Compact Vertical Padding (10% height reduction) */
.stadium-marquee-banner {
  width: 100%; position: relative;
  background: linear-gradient(90deg, #181206 0%, #221808 25%, #191206 50%, #241908 75%, #181206 100%);
  border-top: 2px solid var(--neon, #f59e0b);
  border-bottom: 2px solid var(--neon, #f59e0b);
  box-shadow: 0 -8px 30px var(--neon-dim, rgba(245, 158, 11, 0.4)), 0 0 50px rgba(0, 0, 0, 0.9);
  padding: 0.65rem 1.75rem 0.85rem 1.75rem;
  overflow: hidden; box-sizing: border-box;
}

/* Hologram Scanning Light Beam & Scanline Textures */
.holo-shimmer-beam {
  position: absolute; top: 0; bottom: 0; width: 260px;
  background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.05) 30%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.05) 70%, transparent 100%);
  transform: skewX(-25deg);
  animation: beamSweep 4.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
  pointer-events: none; z-index: 5;
}
.holo-scanlines {
  position: absolute; inset: 0;
  background: repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px);
  pointer-events: none; opacity: 0.6;
}
.marquee-top-edge {
  position: absolute; top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, transparent, #ffffff, var(--neon, #f59e0b), transparent);
  box-shadow: 0 0 10px var(--neon, #f59e0b);
}

/* 3D Perspective Stage */
.marquee-3d-stage {
  perspective: 1200px; perspective-origin: 50% 50%;
  transform-style: preserve-3d; width: 100%;
}
.marquee-content-grid {
  display: flex; align-items: center; justify-content: space-between;
  gap: 1.5rem; width: 100%; transform-style: preserve-3d;
}

/* ZONE 1: Badge & Logo */
.zone-badge-logo { display: flex; align-items: center; gap: 1rem; flex-shrink: 0; }
.badge-row { display: flex; flex-direction: column; gap: 4px; }
.marquee-category-pill {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 9px; border-radius: 9999px;
  font-size: 10px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase;
  background: var(--neon, #fbbf24); color: #000;
  box-shadow: 0 0 12px var(--neon-dim, rgba(251, 191, 36, 0.6));
}
.live-dot { width: 6px; height: 6px; border-radius: 50%; background: #000; animation: pulseDot 1.2s infinite; }
.marquee-added-money {
  display: inline-flex; align-items: center; gap: 3px; padding: 2px 7px;
  border-radius: 4px; font-size: 9px; font-weight: 900; background: #10b981; color: #000;
}
.icon-halo-box {
  width: 44px; height: 44px; border-radius: 10px;
  display: flex; align-items: center; justify-content: center;
  background: #000; border: 2px solid var(--neon, #f59e0b); color: var(--neon, #f59e0b);
  box-shadow: 0 0 16px var(--neon-dim, rgba(245, 158, 11, 0.5));
}
.floating-icon { animation: ghostFloat 3s ease-in-out infinite; }
.sponsor-img-logo { width: 100%; height: 100%; object-fit: contain; border-radius: 8px; }

/* ZONE 2: Headline */
.zone-headline { flex: 1; min-width: 0; }
.ad-title {
  margin: 0; font-size: 1.3rem; font-weight: 900; color: #ffffff;
  letter-spacing: -0.01em; line-height: 1.15;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8), 0 0 20px var(--neon-dim, transparent);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.ad-subtitle {
  margin: 2px 0 0 0; font-size: 0.8rem; font-weight: 600; color: #cbd5e1; line-height: 1.25;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

/* ZONE 3: Offers & Stats */
.zone-showcase { flex: 1.6; min-width: 0; }
.promo-callout-strip {
  display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;
  background: rgba(0, 0, 0, 0.65); border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 6px 12px; border-radius: 8px;
  min-width: 0; overflow: hidden;
}
.promo-code-card {
  display: inline-flex; align-items: center; gap: 6px;
  background: #fbbf24; color: #000; font-weight: 900; font-size: 11px;
  padding: 3px 9px; border-radius: 6px; flex-shrink: 0;
}
.code-highlight { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.05em; }
.contact-card { display: inline-flex; align-items: center; gap: 5px; color: #e2e8f0; font-size: 12px; font-weight: 700; flex-shrink: 0; }
.deal-text { font-size: 11px; color: #94a3b8; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.league-stats-strip { width: 100%; }
.stat-highlight-pill {
  background: rgba(0, 0, 0, 0.6); border: 1.5px solid var(--neon, #f59e0b);
  border-radius: 8px; padding: 6px 12px; box-shadow: 0 0 15px var(--neon-dim, transparent);
}
.stat-main-text { font-size: 0.9rem; font-weight: 800; color: #ffffff; letter-spacing: 0.02em; }

/* ZONE 4: Controls */
.zone-controls { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; }
.slide-status { display: flex; align-items: center; gap: 8px; }
.slide-fraction { font-size: 11px; font-weight: 800; color: var(--neon, #fbbf24); font-variant-numeric: tabular-nums; }
.btn-pause-pill {
  display: inline-flex; align-items: center; gap: 4px;
  background: rgba(255, 255, 255, 0.15); border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff; padding: 3px 8px; border-radius: 6px; font-size: 10px; font-weight: 800; cursor: pointer;
}
.btn-pause-pill.paused { background: #f59e0b; color: #000; }
.arrow-buttons { display: flex; gap: 6px; }
.arrow-btn {
  width: 30px; height: 30px; border-radius: 6px;
  background: rgba(255, 255, 255, 0.12); border: 1px solid rgba(255, 255, 255, 0.25);
  color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.arrow-btn:hover { background: var(--neon, #fbbf24); color: #000; }
.dots-row { display: flex; gap: 5px; }
.dot-indicator {
  width: 7px; height: 7px; border-radius: 9999px;
  background: rgba(255, 255, 255, 0.3); border: none; cursor: pointer; padding: 0;
}
.dot-indicator.active { width: 18px; background: var(--neon, #fbbf24); box-shadow: 0 0 8px var(--neon, #fbbf24); }

/* Laser Progress & 3D Ghostly Cylinder Animations */
.laser-track { position: absolute; bottom: 0; left: 0; right: 0; height: 4px; background: rgba(0, 0, 0, 0.5); }
.laser-fill { height: 100%; background: var(--neon, #fbbf24); box-shadow: 0 0 10px var(--neon, #fbbf24); transition: width 0.1s linear; }

.ghostly-cylinder-enter-active, .ghostly-cylinder-leave-active {
  transition: all 0.6s cubic-bezier(0.16, 1, 0.3, 1);
  transform-style: preserve-3d; backface-visibility: hidden;
}
.ghostly-cylinder-enter-from {
  opacity: 0; transform: rotateX(75deg) translateZ(-80px) translateY(25px) scale(0.9);
  filter: blur(10px) brightness(2.2);
}
.ghostly-cylinder-leave-to {
  opacity: 0; transform: rotateX(-75deg) translateZ(-80px) translateY(-25px) scale(0.9);
  filter: blur(10px) brightness(2.2);
}

@keyframes beamSweep {
  0% { transform: translateX(-300px) skewX(-25deg); }
  60%, 100% { transform: translateX(1800px) skewX(-25deg); }
}
@keyframes ghostFloat {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-3px) rotate(2deg); }
}
@keyframes pulseDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.35; transform: scale(0.8); }
}

/* Compact Height & Mobile Viewport Responsive Rules */
@media (max-height: 700px) {
  .stadium-marquee-banner {
    padding: 0.4rem 1.25rem 0.5rem 1.25rem;
  }
  .icon-halo-box {
    width: 36px;
    height: 36px;
  }
  .ad-title {
    font-size: 1.15rem;
  }
  .ad-subtitle {
    font-size: 0.72rem;
  }
  .promo-callout-strip {
    padding: 4px 10px;
    gap: 6px;
  }
  .arrow-btn {
    width: 26px;
    height: 26px;
  }
}

@media (max-height: 480px) {
  .stadium-marquee-banner {
    padding: 0.2rem 0.75rem 0.3rem 0.75rem;
  }
  .icon-halo-box {
    width: 28px;
    height: 28px;
  }
  .ad-title {
    font-size: 0.95rem;
  }
  .ad-subtitle {
    display: none;
  }
  .zone-controls {
    display: none;
  }
}

@media (max-width: 768px) {
  .stadium-marquee-banner {
    padding: 0.45rem 1rem 0.55rem 1rem;
  }
  .marquee-content-grid {
    gap: 0.65rem;
  }
  .icon-halo-box {
    width: 38px;
    height: 38px;
  }
  .zone-controls {
    display: none;
  }
  .zone-showcase {
    display: none;
  }
  .zone-headline {
    min-width: 0;
    flex: 1;
  }
  .ad-title {
    font-size: 1.05rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ad-subtitle {
    font-size: 0.72rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
</style>
