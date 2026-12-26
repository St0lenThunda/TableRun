<script setup lang="ts">
/**
 * @file TvSponsorCard.vue
 * @description Broadcast-grade high-contrast sponsor spotlight card for Bar TV Kiosk (#display).
 * Occupies open table slots or dedicated sponsor showcases on overhead venue screens.
 */

import { computed } from 'vue';
import type { VenueSponsor } from '../../types/sponsor';
import { useAppI18n } from '../../i18n';
import {
  Wrench,
  Pizza,
  Trophy,
  Beer,
  Car,
  Sparkles,
  Phone,
  Tag,
  ShieldCheck,
} from 'lucide-vue-next';

const props = defineProps<{
  sponsor: VenueSponsor;
}>();

const { t } = useAppI18n();

const iconComponent = computed(() => {
  switch (props.sponsor.presetIcon) {
    case 'Wrench':
      return Wrench;
    case 'Pizza':
      return Pizza;
    case 'Trophy':
      return Trophy;
    case 'Beer':
      return Beer;
    case 'Car':
      return Car;
    default:
      return Sparkles;
  }
});

const categoryLabel = computed(() => {
  switch (props.sponsor.category) {
    case 'CUE_REPAIR':
      return t('display.sponsorCatCueRepair');
    case 'CUSTOM_CUES':
      return t('display.sponsorCatCustomCues');
    case 'FOOD_DRINK':
      return t('display.sponsorCatFoodDrink');
    case 'VENUE_SPECIALS':
      return t('display.sponsorCatVenueSpecials');
    case 'TRADES_AUTO':
      return t('display.sponsorCatTradesAuto');
    default:
      return t('display.sponsorCatDefault');
  }
});
</script>

<template>
  <div class="tv-sponsor-card">
    <!-- Top Meta Strip -->
    <div class="card-top-bar">
      <div class="sponsor-pill">
        <ShieldCheck :size="12" class="shield-icon" />
        <span>{{ t('display.officialSponsor') }}</span>
      </div>
      <span class="category-tag">{{ categoryLabel }}</span>
    </div>

    <!-- Main Content Area -->
    <div class="card-body">
      <!-- Logo or Large Vector Preset Icon -->
      <div class="logo-wrapper">
        <img
          v-if="sponsor.logoDataUrl"
          :src="sponsor.logoDataUrl"
          :alt="sponsor.businessName"
          class="custom-logo"
        />
        <div v-else class="icon-orb">
          <component :is="iconComponent" :size="32" class="orb-icon" />
        </div>
      </div>

      <!-- Business Name & Tagline -->
      <div class="business-info">
        <h3 class="business-name">{{ sponsor.businessName }}</h3>
        <p class="tagline">{{ sponsor.tagline }}</p>
      </div>
    </div>

    <!-- Bottom Promo & Contact Strip -->
    <div class="card-footer">
      <div v-if="sponsor.contactInfo" class="contact-pill">
        <Phone :size="12" />
        <span>{{ sponsor.contactInfo }}</span>
      </div>

      <div v-if="sponsor.promoCode" class="promo-pill">
        <Tag :size="12" />
        <span>{{ t('display.promoCodePill', { code: sponsor.promoCode }) }}</span>
      </div>

      <div v-if="sponsor.addedMoneyContribution" class="added-money-pill">
        <Trophy :size="12" />
        <span>{{ t('display.addedMoneyBadge', { amount: sponsor.addedMoneyContribution }) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tv-sponsor-card {
  background: linear-gradient(145deg, rgba(15, 23, 42, 0.95) 0%, rgba(10, 15, 30, 0.98) 100%);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 12px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 200px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5), inset 0 0 20px rgba(56, 189, 248, 0.05);
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.tv-sponsor-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, #38bdf8, #818cf8, #f59e0b);
}

.card-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sponsor-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.6px;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.shield-icon {
  color: #38bdf8;
}

.category-tag {
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: #94a3b8;
  text-transform: uppercase;
}

.card-body {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 14px 0;
}

.logo-wrapper {
  flex-shrink: 0;
}

.custom-logo {
  width: 64px;
  height: 64px;
  object-fit: contain;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  padding: 4px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.icon-orb {
  width: 58px;
  height: 58px;
  border-radius: 12px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(15, 23, 42, 0.4) 100%);
  border: 1px solid rgba(56, 189, 248, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.orb-icon {
  color: #38bdf8;
}

.business-info {
  flex: 1;
}

.business-name {
  margin: 0 0 4px 0;
  font-size: 18px;
  font-weight: 900;
  color: #f8fafc;
  letter-spacing: -0.3px;
}

.tagline {
  margin: 0;
  font-size: 13px;
  color: #cbd5e1;
  line-height: 1.35;
  font-weight: 500;
}

.card-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.contact-pill,
.promo-pill,
.added-money-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 6px;
}

.contact-pill {
  background: rgba(255, 255, 255, 0.08);
  color: #f1f5f9;
}

.promo-pill {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.added-money-pill {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}
</style>
