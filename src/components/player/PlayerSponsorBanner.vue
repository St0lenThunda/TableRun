<script setup lang="ts">
/**
 * @file PlayerSponsorBanner.vue
 * @description Ghostly 3D rotating showcase marquee for the Player Portal (#player).
 * Features an axis-revolving cylinder animation where content sweeps into razor-sharp focus
 * with ethereal luminous blur, holographic shimmer, and high-contrast stadium marquee aesthetics.
 */

import { ref } from 'vue';
import {
  Wrench,
  Pizza,
  Trophy,
  Beer,
  Car,
  Sparkles,
  Crown,
  Target,
  Megaphone,
  Phone,
  Tag,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Check,
  DollarSign,
} from 'lucide-vue-next';
import { useTvShowcase } from '../../composables/useTvShowcase';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();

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
} = useTvShowcase({ context: 'PORTAL' });

const copiedCode = ref<string | null>(null);

/** Maps icon names to Lucide components */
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

/** Copies promo code to clipboard with visual confirmation */
async function copyPromo(code: string) {
  try {
    await navigator.clipboard.writeText(code);
    copiedCode.value = code;
    setTimeout(() => {
      if (copiedCode.value === code) copiedCode.value = null;
    }, 2000);
  } catch {
    // Fallback if clipboard API restricted
  }
}
</script>

<template>
  <div
    class="portal-marquee-card"
    :class="activeSlide.badgeColor"
    role="region"
    :aria-label="t('display.marqueeRegionAria')"
    @mouseenter="pauseRotation"
    @mouseleave="resumeRotation"
  >
    <!-- Holographic Scanning Beam & Marquee Top Glow -->
    <div class="holo-shimmer-beam"></div>
    <div class="marquee-top-glow"></div>

    <!-- Top Bar: Category Pill & Broadcaster Controls -->
    <div class="card-top-row">
      <div class="badge-group">
        <span class="marquee-pill" :class="activeSlide.badgeColor">
          <component :is="resolveIcon(activeSlide.iconName)" :size="10" />
          <span>{{ activeSlide.badge }}</span>
        </span>
        <span
          v-if="activeSlide.sponsorData?.addedMoneyContribution"
          class="added-money-chip"
        >
          <DollarSign :size="10" />
          <span>{{ t('display.addedMoneyBadge', { amount: activeSlide.sponsorData.addedMoneyContribution }) }}</span>
        </span>
      </div>

      <div class="controls-group">
        <span class="slide-indicator">{{ currentIndex + 1 }}/{{ slides.length }}</span>
        <button
          type="button"
          class="pause-pill-btn"
          :class="{ paused: isPaused }"
          :title="isPaused ? t('display.resumeSlideTitle') : t('display.pauseSlideTitle')"
          @click.stop="togglePlayPause"
        >
          <Play v-if="isPaused" :size="9" />
          <Pause v-else :size="9" />
          <span>{{ isPaused ? t('common.paused').toUpperCase() : t('common.auto') }}</span>
        </button>
      </div>
    </div>

    <!-- 3D Perspective Stage for Ghostly Axis Rotation -->
    <div class="card-3d-stage">
      <Transition name="ghostly-cylinder" mode="out-in">
        <div :key="activeSlide.id" class="card-body">
          <div class="headline-row">
            <div class="logo-box" :class="activeSlide.badgeColor">
              <img
                v-if="activeSlide.sponsorData?.logoDataUrl"
                :src="activeSlide.sponsorData.logoDataUrl"
                :alt="activeSlide.title"
                class="sponsor-logo"
              />
              <component :is="resolveIcon(activeSlide.iconName)" v-else :size="18" class="floating-icon" />
            </div>

            <div class="text-block">
              <h4 class="marquee-title">{{ activeSlide.title }}</h4>
              <p v-if="activeSlide.subtitle" class="marquee-subtitle">
                {{ activeSlide.subtitle }}
              </p>
            </div>
          </div>

          <!-- Highlight Deal / Stats Strip -->
          <div class="deal-strip" :class="activeSlide.badgeColor">
            <span class="deal-text">{{ activeSlide.description }}</span>
          </div>

          <!-- High-Contrast Action Buttons (For Sponsors) -->
          <div v-if="activeSlide.type === 'SPONSOR'" class="action-buttons-strip">
            <a
              v-if="activeSlide.contactInfo && activeSlide.contactInfo.includes('(')"
              :href="`tel:${activeSlide.contactInfo.replace(/[^0-9]/g, '')}`"
              class="action-pill call-pill"
              @click.stop
            >
              <Phone :size="11" />
              <span>{{ t('player.call') }}</span>
            </a>

            <button
              v-if="activeSlide.tag"
              type="button"
              class="action-pill promo-pill"
              :title="t('player.copyCodeTitle', { code: activeSlide.tag })"
              @click.stop="copyPromo(activeSlide.tag)"
            >
              <Check v-if="copiedCode === activeSlide.tag" :size="11" />
              <Tag v-else :size="11" />
              <span>{{ copiedCode === activeSlide.tag ? t('player.copiedExclaim') : t('player.codeLabel', { code: activeSlide.tag }) }}</span>
            </button>

            <a
              v-if="activeSlide.targetUrl"
              :href="activeSlide.targetUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="action-pill visit-pill"
              @click.stop
            >
              <span>{{ t('player.visit') }}</span>
              <ExternalLink :size="10" />
            </a>
          </div>
        </div>
      </Transition>
    </div>

    <!-- Footer: Nav Arrows & Dot Track -->
    <div class="card-bottom-row">
      <button
        type="button"
        class="nav-btn"
        :aria-label="t('display.previousSlide')"
        @click.stop="prevSlide"
      >
        <ChevronLeft :size="13" />
      </button>

      <div class="dots-track">
        <button
          v-for="(slide, idx) in slides"
          :key="slide.id"
          type="button"
          class="dot-pill"
          :class="{ active: idx === currentIndex }"
          :aria-label="t('display.jumpToSlide', { index: idx + 1 })"
          @click.stop="goToSlide(idx)"
        ></button>
      </div>

      <button
        type="button"
        class="nav-btn"
        :aria-label="t('display.nextSlide')"
        @click.stop="nextSlide"
      >
        <ChevronRight :size="13" />
      </button>
    </div>

    <!-- Laser Progress Countdown Line -->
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
/* Color variables for unified, fast theming */
.portal-marquee-card.gold { --neon: #fbbf24; --neon-dim: rgba(251, 191, 36, 0.4); }
.portal-marquee-card.amber { --neon: #fb923c; --neon-dim: rgba(249, 115, 22, 0.4); }
.portal-marquee-card.cyan { --neon: #38bdf8; --neon-dim: rgba(56, 189, 248, 0.4); }
.portal-marquee-card.emerald { --neon: #34d399; --neon-dim: rgba(52, 211, 153, 0.4); }
.portal-marquee-card.purple { --neon: #c084fc; --neon-dim: rgba(192, 132, 252, 0.4); }

/* High-Contrast Stadium Marquee for Mobile with Generous Bottom Padding */
.portal-marquee-card {
  width: 100%; position: relative;
  background: linear-gradient(135deg, #181206 0%, #261906 50%, #151108 100%);
  border-top: 2px solid var(--neon, #f59e0b);
  border-bottom: 2px solid var(--neon, #f59e0b);
  box-shadow: 0 -4px 20px var(--neon-dim, rgba(245, 158, 11, 0.35)), 0 4px 15px rgba(0, 0, 0, 0.7);
  padding: 10px 14px calc(28px + env(safe-area-inset-bottom, 0px)) 14px;
  display: flex; flex-direction: column; gap: 7px;
  overflow: hidden; box-sizing: border-box;
}

/* Hologram Scanning Light Beam */
.holo-shimmer-beam {
  position: absolute; top: 0; bottom: 0; width: 160px;
  background: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.05) 30%, rgba(255,255,255,0.25) 50%, rgba(255,255,255,0.05) 70%, transparent 100%);
  transform: skewX(-25deg);
  animation: mobileBeamSweep 4s cubic-bezier(0.4, 0, 0.2, 1) infinite;
  pointer-events: none; z-index: 5;
}
.marquee-top-glow {
  position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, transparent, #ffffff, var(--neon, #f59e0b), transparent);
  box-shadow: 0 0 8px var(--neon, #f59e0b);
}

.card-top-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.badge-group { display: flex; align-items: center; gap: 5px; }
.marquee-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px;
  border-radius: 9999px; font-size: 9px; font-weight: 900; letter-spacing: 0.05em; text-transform: uppercase;
  background: var(--neon, #fbbf24); color: #000;
  box-shadow: 0 0 8px var(--neon-dim, rgba(251, 191, 36, 0.5));
}
.added-money-chip {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px 6px;
  border-radius: 4px; font-size: 8px; font-weight: 900; background: #10b981; color: #000;
}
.controls-group { display: flex; align-items: center; gap: 6px; }
.slide-indicator { font-size: 9px; font-weight: 800; color: var(--neon, #fbbf24); font-variant-numeric: tabular-nums; }
.pause-pill-btn {
  display: inline-flex; align-items: center; gap: 3px;
  background: rgba(255, 255, 255, 0.15); border: 1px solid rgba(255, 255, 255, 0.25);
  color: #fff; padding: 2px 6px; border-radius: 4px; font-size: 8px; font-weight: 800; cursor: pointer;
}
.pause-pill-btn.paused { background: #f59e0b; color: #000; }

/* 3D Perspective Stage */
.card-3d-stage {
  perspective: 900px; perspective-origin: 50% 50%;
  transform-style: preserve-3d; width: 100%;
}
.card-body { display: flex; flex-direction: column; gap: 5px; transform-style: preserve-3d; }
.headline-row { display: flex; align-items: center; gap: 8px; }
.logo-box {
  width: 36px; height: 36px; border-radius: 8px;
  background: #000; border: 1.5px solid var(--neon, #f59e0b); color: var(--neon, #f59e0b);
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  box-shadow: 0 0 10px var(--neon-dim, transparent);
}
.floating-icon { animation: ghostFloat 3s ease-in-out infinite; }
.sponsor-logo { width: 100%; height: 100%; object-fit: contain; border-radius: 7px; }
.text-block { flex: 1; min-width: 0; }
.marquee-title {
  margin: 0; font-size: 13px; font-weight: 900; color: #ffffff;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8), 0 0 12px var(--neon-dim, transparent);
}
.marquee-subtitle {
  margin: 1px 0 0 0; font-size: 10px; font-weight: 600; color: #cbd5e1;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.deal-strip {
  background: rgba(0, 0, 0, 0.6); border: 1px solid var(--neon, #f59e0b);
  border-radius: 6px; padding: 4px 8px; box-shadow: 0 0 10px var(--neon-dim, transparent);
}
.deal-text { font-size: 10px; font-weight: 700; color: #ffffff; display: block; line-height: 1.3; }
.action-buttons-strip { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.action-pill {
  display: inline-flex; align-items: center; gap: 3px;
  font-size: 9px; font-weight: 900; padding: 2px 7px; border-radius: 4px;
  text-decoration: none; cursor: pointer; border: none;
}
.call-pill { background: #ffffff; color: #000; }
.promo-pill { background: #fbbf24; color: #000; font-family: 'JetBrains Mono', monospace; box-shadow: 0 0 6px rgba(251, 191, 36, 0.4); }
.visit-pill { background: #38bdf8; color: #000; }

/* Bottom Nav */
.card-bottom-row { display: flex; align-items: center; justify-content: space-between; padding-top: 3px; }
.nav-btn {
  width: 22px; height: 22px; border-radius: 4px;
  background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.dots-track { display: flex; gap: 4px; }
.dot-pill {
  width: 5px; height: 5px; border-radius: 9999px;
  background: rgba(255, 255, 255, 0.3); border: none; padding: 0; cursor: pointer;
}
.dot-pill.active { width: 14px; background: var(--neon, #fbbf24); box-shadow: 0 0 6px var(--neon, #fbbf24); }

/* Laser progress */
.laser-track { position: absolute; bottom: 0; left: 0; right: 0; height: 2.5px; background: rgba(0, 0, 0, 0.6); }
.laser-fill { height: 100%; background: var(--neon, #fbbf24); box-shadow: 0 0 8px var(--neon, #fbbf24); transition: width 0.1s linear; }

/* 3D Ghostly Axis-Rotating Cylinder */
.ghostly-cylinder-enter-active, .ghostly-cylinder-leave-active {
  transition: all 0.55s cubic-bezier(0.16, 1, 0.3, 1);
  transform-style: preserve-3d; backface-visibility: hidden;
}
.ghostly-cylinder-enter-from {
  opacity: 0; transform: rotateX(70deg) translateZ(-60px) translateY(18px) scale(0.92);
  filter: blur(8px) brightness(2);
}
.ghostly-cylinder-leave-to {
  opacity: 0; transform: rotateX(-70deg) translateZ(-60px) translateY(-18px) scale(0.92);
  filter: blur(8px) brightness(2);
}

@keyframes mobileBeamSweep {
  0% { transform: translateX(-200px) skewX(-25deg); }
  60%, 100% { transform: translateX(500px) skewX(-25deg); }
}
@keyframes ghostFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-2px); }
}
</style>
