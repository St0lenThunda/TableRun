<script setup lang="ts">
/**
 * @file LandingPricingSection.vue
 * @description Commercial "Anti-Subscription" Pricing & Turnkey Hardware Tier section
 * for the TableRun landing page. Mirrors `docs/vault/06 - Pricing & Monetization/Revenue Model.md`
 * with precision cost-anchored pricing ($0, $18, $24, $42, $385) and provides a clear
 * commercial conversion path for both Tournament Directors and Pool Hall / League Operators.
 *
 * Uses CSS Subgrid (`grid-template-rows: subgrid`) so header, price, audience, feature list,
 * and CTA footer align cleanly across all 4 cards regardless of copy length.
 */

import { computed } from 'vue'
import { ShieldCheck, CheckCircle2, Sparkles, Tv, Trophy } from 'lucide-vue-next'
import {
  LANDING_PRICING_PLEDGES,
  LANDING_PRICING_TIERS,
  type LandingPricingTier,
} from '../../data/landingFeatures'
import { useAppI18n } from '../../i18n'
import { localizePricingPledge, localizePricingTier } from './landingI18n'

const { t } = useAppI18n()

const localizedPledges = computed(() =>
  LANDING_PRICING_PLEDGES.map((p) => localizePricingPledge(p, t))
)

const localizedTiers = computed(() =>
  LANDING_PRICING_TIERS.map((tier) => localizePricingTier(tier, t))
)

const props = defineProps<{
  isLeagueEntitled?: boolean
}>()

const emit = defineEmits<{
  (e: 'createTournament'): void
  (e: 'openLeague'): void
  (e: 'scrollToCompare'): void
}>()

function handleTierAction(tier: LandingPricingTier) {
  if (tier.ctaAction === 'create-tournament') {
    emit('createTournament')
  } else if (tier.ctaAction === 'open-league') {
    if (props.isLeagueEntitled) {
      emit('openLeague')
    } else {
      // Unentitled visitors get routed to start a bracket or inspect the full spec/comparison
      emit('createTournament')
    }
  } else {
    emit('scrollToCompare')
  }
}

function getTierCtaLabel(tier: LandingPricingTier): string {
  if (tier.ctaAction === 'open-league' && !props.isLeagueEntitled) {
    return t('landing.pricing.startFreeTrial')
  }
  return tier.ctaLabel
}
</script>

<template>
  <section id="pricing" class="pricing-section">
    <div class="pricing-header">
      <div class="pricing-tag">{{ t('landing.pricing.tag') }}</div>
      <h2 class="pricing-title">{{ t('landing.pricing.title') }}</h2>
      <p class="pricing-desc">
        {{ t('landing.pricing.desc') }}
      </p>
    </div>

    <!-- The 3 Anti-Subscription Pledges -->
    <div class="pledge-strip" role="list" :aria-label="t('landing.pricing.pledgesAria')">
      <div
        v-for="pledge in localizedPledges"
        :key="pledge.id"
        role="listitem"
        class="pledge-card"
      >
        <div class="pledge-title-row">
          <ShieldCheck :size="16" class="pledge-icon" aria-hidden="true" />
          <strong class="pledge-title">{{ pledge.title }}</strong>
        </div>
        <p class="pledge-detail">{{ pledge.detail }}</p>
      </div>
    </div>

    <!-- 4-Tier Subgrid Pricing Cards -->
    <div class="pricing-cards-grid">
      <article
        v-for="tier in localizedTiers"
        :key="tier.id"
        class="pricing-card"
        :class="[
          `tier-accent-${tier.accentColor}`,
          { 'is-featured': tier.isFeatured },
        ]"
      >
        <header class="tier-header">
          <span class="tier-badge" :class="`badge-${tier.accentColor}`">
            {{ tier.badge }}
          </span>
          <h3 class="tier-name">{{ tier.name }}</h3>
        </header>

        <div class="tier-price-block">
          <div class="tier-price-line">
            <span class="tier-price-num">{{ tier.priceLabel }}</span>
            <span class="tier-cadence">{{ tier.cadenceLabel }}</span>
          </div>
          <span class="tier-sub-note">{{ tier.subPriceNote }}</span>
        </div>

        <p class="tier-audience">{{ tier.audience }}</p>

        <ul class="tier-features-list">
          <li
            v-for="bullet in tier.highlights"
            :key="bullet"
            class="tier-feature-item"
          >
            <CheckCircle2
              :size="15"
              class="tier-check-icon"
              :class="`check-${tier.accentColor}`"
              aria-hidden="true"
            />
            <span>{{ bullet }}</span>
          </li>
        </ul>

        <footer class="tier-footer">
          <button
            type="button"
            class="tier-cta-btn"
            :class="`btn-${tier.accentColor}`"
            @click="handleTierAction(tier)"
          >
            <Trophy v-if="tier.ctaAction === 'open-league' && isLeagueEntitled" :size="15" aria-hidden="true" />
            <Tv v-else-if="tier.ctaAction === 'scroll-compare'" :size="15" aria-hidden="true" />
            <Sparkles v-else :size="15" aria-hidden="true" />
            <span>{{ getTierCtaLabel(tier) }}</span>
          </button>
        </footer>
      </article>
    </div>
  </section>
</template>

<style scoped>
.pricing-section {
  max-width: 1140px;
  margin: 0 auto;
  padding: 24px 24px 56px;
}

.pricing-header {
  text-align: center;
  max-width: 720px;
  margin: 0 auto 28px;
}

.pricing-tag {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #34d399;
  margin-bottom: 8px;
}

.pricing-title {
  font-size: clamp(24px, 3.5vw, 36px);
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.6px;
  margin: 0 0 12px;
}

.pricing-desc {
  font-size: 15px;
  line-height: 1.6;
  color: #cbd5e1;
  margin: 0;
}

.pledge-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 28px;
}

.pledge-card {
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(52, 211, 153, 0.25);
  border-radius: 14px;
  padding: 14px 18px;
  backdrop-filter: blur(12px);
}

.pledge-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.pledge-icon {
  color: #34d399;
  flex-shrink: 0;
}

.pledge-title {
  font-size: 13.5px;
  font-weight: 800;
  color: #f8fafc;
}

.pledge-detail {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: #cbd5e1;
}

.pricing-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(245px, 1fr));
  gap: 18px;
  align-items: stretch;
}

.pricing-card {
  display: grid;
  grid-row: span 5;
  grid-template-rows: subgrid;
  row-gap: 14px;
  background: linear-gradient(160deg, rgba(17, 24, 39, 0.92), rgba(9, 13, 22, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 18px;
  padding: 22px 20px;
  box-shadow: 0 16px 36px -12px rgba(0, 0, 0, 0.7);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.pricing-card:hover {
  transform: translateY(-3px);
}

.pricing-card.tier-accent-cyan:hover { border-color: rgba(56, 189, 248, 0.55); }
.pricing-card.tier-accent-emerald:hover { border-color: rgba(52, 211, 153, 0.55); }
.pricing-card.tier-accent-amber:hover { border-color: rgba(251, 191, 36, 0.65); }
.pricing-card.tier-accent-purple:hover { border-color: rgba(192, 132, 252, 0.55); }

.pricing-card.is-featured {
  border-color: rgba(251, 191, 36, 0.55);
  box-shadow:
    0 20px 44px -10px rgba(0, 0, 0, 0.85),
    0 0 28px rgba(245, 158, 11, 0.16);
  background: linear-gradient(160deg, rgba(30, 27, 18, 0.92), rgba(12, 15, 26, 0.96));
}

.tier-header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.tier-badge {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.8px;
  padding: 4px 9px;
  border-radius: 999px;
}

.badge-cyan { background: rgba(6, 182, 212, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); }
.badge-emerald { background: rgba(16, 185, 129, 0.16); color: #34d399; border: 1px solid rgba(52, 211, 153, 0.35); }
.badge-amber { background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(251, 191, 36, 0.45); }
.badge-purple { background: rgba(139, 92, 246, 0.16); color: #c084fc; border: 1px solid rgba(192, 132, 252, 0.35); }

.tier-name {
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: #f8fafc;
}

.tier-price-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.tier-price-line {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.tier-price-num {
  font-family: var(--mono);
  font-size: 32px;
  font-weight: 900;
  color: #ffffff;
  letter-spacing: -1px;
}

.tier-cadence {
  font-size: 13px;
  font-weight: 700;
  color: #94a3b8;
}

.tier-sub-note {
  font-size: 11.5px;
  font-weight: 600;
  color: #38bdf8;
}

.tier-audience {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: #cbd5e1;
}

.tier-features-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.tier-feature-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #e2e8f0;
}

.tier-check-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.check-cyan { color: #38bdf8; }
.check-emerald { color: #34d399; }
.check-amber { color: #fbbf24; }
.check-purple { color: #c084fc; }

.tier-footer {
  display: flex;
  align-items: flex-end;
  padding-top: 6px;
}

.tier-cta-btn {
  width: 100%;
  min-height: 46px;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.tier-cta-btn:active {
  transform: scale(0.97);
}

.btn-cyan {
  background: rgba(6, 182, 212, 0.16);
  border-color: rgba(56, 189, 248, 0.45);
  color: #38bdf8;
}
.btn-cyan:hover { background: rgba(6, 182, 212, 0.28); color: #ffffff; }

.btn-emerald {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.45);
  color: #34d399;
}
.btn-emerald:hover { background: rgba(16, 185, 129, 0.28); color: #ffffff; }

.btn-amber {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.34), rgba(217, 119, 6, 0.28));
  border-color: #fbbf24;
  color: #ffffff;
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.25);
}
.btn-amber:hover { filter: brightness(1.12); }

.btn-purple {
  background: rgba(139, 92, 246, 0.16);
  border-color: rgba(192, 132, 252, 0.45);
  color: #c084fc;
}
.btn-purple:hover { background: rgba(139, 92, 246, 0.28); color: #ffffff; }
</style>

