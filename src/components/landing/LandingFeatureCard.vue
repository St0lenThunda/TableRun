<script setup lang="ts">
/**
 * @file LandingFeatureCard.vue
 * @description Single compact progressive-disclosure feature card for the Landing Page
 * (Approach 3). Displays only the Icon, Badge, Title, Tagline, and a 1-sentence hook
 * on the surface. Uses a native HTML `<details name="landing-feature-card">` disclosure
 * so tapping "Reveal 4 Technical Specs" smoothly expands capability bullets, a rulebook
 * callout, and an optional quick-action button without modal context switching.
 */

import {
  Swords,
  Grid,
  Timer,
  Trophy,
  Users,
  Banknote,
  Calculator,
  Scale,
  Gavel,
  Tv,
  Smartphone,
  QrCode,
  CheckCircle2,
  BookOpen,
  ArrowRight,
} from 'lucide-vue-next'
import type { LandingFeatureItem, LandingFeatureAction } from '../../data/landingFeatures'
import { useOwnerStore } from '../../stores/ownerStore'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()

defineProps<{
  feature: LandingFeatureItem
}>()

const emit = defineEmits<{
  (e: 'triggerAction', action: LandingFeatureAction): void
}>()

const ownerStore = useOwnerStore()

/** Map string icon keys from the data registry to Lucide Vue components */
const ICON_MAP: Record<string, any> = {
  swords: Swords,
  grid: Grid,
  timer: Timer,
  trophy: Trophy,
  users: Users,
  banknote: Banknote,
  calculator: Calculator,
  scale: Scale,
  gavel: Gavel,
  tv: Tv,
  smartphone: Smartphone,
  'qr-code': QrCode,
}
</script>

<template>
  <article
    class="feature-card"
    :class="`card-accent-${feature.badgeColor}`"
  >
    <div class="card-top">
      <div class="feature-icon-box" :class="`icon-${feature.badgeColor}`" aria-hidden="true">
        <component :is="ICON_MAP[feature.iconKey]" :size="20" />
      </div>
      <span class="feature-badge" :class="`badge-${feature.badgeColor}`">
        {{ feature.badgeText }}
      </span>
    </div>

    <h3 class="feature-title">{{ feature.title }}</h3>
    <p class="feature-tagline" :class="`tagline-${feature.badgeColor}`">{{ feature.tagline }}</p>
    <p class="feature-summary">{{ feature.summary }}</p>

    <!-- Native <details> Exclusive Accordion Disclosure -->
    <details class="feature-disclosure" name="landing-feature-card">
      <summary class="feature-reveal-summary" :class="`summary-${feature.badgeColor}`">
        <span class="summary-label-closed">
          {{ t('landing.features.revealSpecs', { count: feature.bulletPoints.length }) }}
        </span>
        <span class="summary-label-open">
          {{ t('landing.features.hideSpecs') }}
        </span>
      </summary>

      <div class="feature-reveal-body">
        <ul class="feature-bullets">
          <li v-for="(point, idx) in feature.bulletPoints" :key="idx">
            <CheckCircle2
              :size="14"
              class="bullet-check"
              :class="`check-${feature.badgeColor}`"
              aria-hidden="true"
            />
            <span>{{ point }}</span>
          </li>
        </ul>

        <div class="rulebook-callout" :class="`callout-${feature.badgeColor}`">
          <BookOpen :size="14" class="callout-icon" aria-hidden="true" />
          <span>{{ feature.rulebookNote }}</span>
        </div>

        <button
          v-if="feature.cta && (feature.cta.action !== 'open-league' || ownerStore.isLeagueEntitled)"
          type="button"
          class="feature-action-btn"
          :class="`btn-${feature.badgeColor}`"
          @click="emit('triggerAction', feature.cta.action)"
        >
          <span>{{ feature.cta.label }}</span>
          <ArrowRight :size="14" aria-hidden="true" />
        </button>
      </div>
    </details>
  </article>
</template>

<style scoped>
.feature-card {
  background: linear-gradient(135deg, rgba(20, 26, 42, 0.85), rgba(12, 16, 26, 0.88));
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  backdrop-filter: blur(14px);
  transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.feature-card:hover {
  transform: translateY(-3px);
  border-color: rgba(56, 189, 248, 0.38);
  box-shadow: 0 18px 36px -10px rgba(0, 0, 0, 0.72);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.feature-icon-box {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-cyan { background: rgba(6, 182, 212, 0.15); color: #38bdf8; border: 1px solid rgba(6, 182, 212, 0.32); }
.icon-emerald { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.32); }
.icon-purple { background: rgba(139, 92, 246, 0.15); color: #c084fc; border: 1px solid rgba(139, 92, 246, 0.32); }
.icon-amber { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.32); }

.feature-badge {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  padding: 3px 8px;
  border-radius: 6px;
}

.badge-cyan { background: rgba(6, 182, 212, 0.14); color: #38bdf8; }
.badge-emerald { background: rgba(16, 185, 129, 0.14); color: #34d399; }
.badge-purple { background: rgba(139, 92, 246, 0.14); color: #c084fc; }
.badge-amber { background: rgba(245, 158, 11, 0.14); color: #fbbf24; }

.feature-title {
  font-size: 18px;
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 4px;
}

.feature-tagline {
  font-size: 12px;
  font-weight: 700;
  margin: 0 0 10px;
}

.tagline-cyan { color: #38bdf8; }
.tagline-emerald { color: #34d399; }
.tagline-purple { color: #c084fc; }
.tagline-amber { color: #fbbf24; }

.feature-summary {
  font-size: 13.5px;
  line-height: 1.55;
  color: #cbd5e1;
  margin: 0 0 16px;
}

.feature-disclosure {
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 12px;
  margin-top: auto;
}

.feature-reveal-summary {
  list-style: none;
  min-height: 46px;
  padding: 9px 14px;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.28);
  color: #f1f5f9;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  user-select: none;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.feature-reveal-summary.summary-cyan { border-color: rgba(56, 189, 248, 0.35); }
.feature-reveal-summary.summary-emerald { border-color: rgba(52, 211, 153, 0.35); }
.feature-reveal-summary.summary-purple { border-color: rgba(192, 132, 252, 0.35); }
.feature-reveal-summary.summary-amber { border-color: rgba(251, 191, 36, 0.35); }

.feature-reveal-summary::-webkit-details-marker {
  display: none;
}

/* Explicit directional cue via ::after as required when list-style: none is used */
.feature-reveal-summary::after {
  content: '+';
  font-family: var(--mono);
  font-size: 16px;
  font-weight: 900;
  line-height: 1;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #38bdf8;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.feature-disclosure[open] > .feature-reveal-summary {
  background: rgba(6, 182, 212, 0.18);
  border-color: #38bdf8;
}

.feature-disclosure[open] > .feature-reveal-summary::after {
  content: '−';
  background: rgba(56, 189, 248, 0.28);
  border-color: #38bdf8;
  color: #ffffff;
}

.feature-reveal-summary:hover {
  transform: translateY(-1px);
  background: rgba(30, 41, 59, 1);
  border-color: rgba(56, 189, 248, 0.65);
  color: #ffffff;
}

.summary-label-open {
  display: none;
}

.feature-disclosure[open] .summary-label-closed {
  display: none;
}

.feature-disclosure[open] .summary-label-open {
  display: inline;
  color: #f8fafc;
}

.feature-reveal-body {
  padding-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.feature-bullets {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feature-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  color: #e2e8f0;
  line-height: 1.45;
}

.bullet-check {
  margin-top: 2px;
  flex-shrink: 0;
}

.check-cyan { color: #38bdf8; }
.check-emerald { color: #34d399; }
.check-purple { color: #c084fc; }
.check-amber { color: #fbbf24; }

.rulebook-callout {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.45;
  color: #f1f5f9;
}

.callout-icon {
  margin-top: 2px;
  flex-shrink: 0;
}

.callout-cyan { background: rgba(6, 182, 212, 0.1); border: 1px solid rgba(6, 182, 212, 0.25); color: #bae6fd; }
.callout-emerald { background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.25); color: #a7f3d0; }
.callout-purple { background: rgba(139, 92, 246, 0.1); border: 1px solid rgba(139, 92, 246, 0.25); color: #e9d5ff; }
.callout-amber { background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.25); color: #fde68a; }

.feature-action-btn {
  min-height: 44px;
  padding: 9px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.18s ease;
}

.btn-cyan { background: rgba(6, 182, 212, 0.18); border: 1px solid rgba(6, 182, 212, 0.4); color: #38bdf8; }
.btn-emerald { background: rgba(16, 185, 129, 0.18); border: 1px solid rgba(16, 185, 129, 0.4); color: #34d399; }
.btn-purple { background: rgba(139, 92, 246, 0.18); border: 1px solid rgba(139, 92, 246, 0.4); color: #c084fc; }
.btn-amber { background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.4); color: #fbbf24; }

.feature-action-btn:hover {
  filter: brightness(1.18);
  color: #ffffff;
}
</style>

