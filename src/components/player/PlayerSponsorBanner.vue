<script setup lang="ts">
/**
 * @file PlayerSponsorBanner.vue
 * @description Mobile-optimized sponsor banner card displayed on Player Portal (#player).
 * Features direct call/text buttons, promotional discount codes, and local venue specials.
 */

import { computed } from 'vue';
import { useSponsorStore } from '../../stores/sponsorStore';
import {
  Wrench,
  Pizza,
  Trophy,
  Beer,
  Car,
  Sparkles,
  Phone,
  Tag,
  ExternalLink,
  ChevronRight,
} from 'lucide-vue-next';

const sponsorStore = useSponsorStore();

const sponsor = computed(() => sponsorStore.activePlayerPortalSponsor);

const iconComponent = computed(() => {
  if (!sponsor.value) return Sparkles;
  switch (sponsor.value.presetIcon) {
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

function handleNext() {
  sponsorStore.rotateNext('PLAYER_PORTAL');
}
</script>

<template>
  <div v-if="sponsor" class="player-sponsor-banner" @click="handleNext">
    <div class="banner-top">
      <div class="badge-row">
        <span class="sponsor-pill">OFFICIAL SPONSOR</span>
        <span v-if="sponsor.addedMoneyContribution" class="added-money-tag">
          +${{ sponsor.addedMoneyContribution }} Added Money
        </span>
      </div>
      <button
        v-if="sponsorStore.playerPortalSponsors.length > 1"
        type="button"
        class="btn-cycle"
        title="Next Sponsor"
      >
        <span>Next</span>
        <ChevronRight :size="12" />
      </button>
    </div>

    <div class="banner-body">
      <div class="icon-box">
        <img
          v-if="sponsor.logoDataUrl"
          :src="sponsor.logoDataUrl"
          :alt="sponsor.businessName"
          class="sponsor-logo-img"
        />
        <component :is="iconComponent" v-else :size="20" class="sponsor-icon" />
      </div>

      <div class="sponsor-details">
        <h4 class="sponsor-title">{{ sponsor.businessName }}</h4>
        <p class="sponsor-slogan">{{ sponsor.tagline }}</p>
      </div>
    </div>

    <div class="banner-actions">
      <a
        v-if="sponsor.contactInfo && sponsor.contactInfo.startsWith('(')"
        :href="`tel:${sponsor.contactInfo.replace(/[^0-9]/g, '')}`"
        class="action-btn call-btn"
        @click.stop
      >
        <Phone :size="12" />
        <span>{{ sponsor.contactInfo }}</span>
      </a>

      <div v-if="sponsor.promoCode" class="action-btn promo-btn" @click.stop>
        <Tag :size="12" />
        <span>Code: {{ sponsor.promoCode }}</span>
      </div>

      <a
        v-if="sponsor.targetUrl"
        :href="sponsor.targetUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="action-btn link-btn"
        @click.stop
      >
        <span>Visit</span>
        <ExternalLink :size="11" />
      </a>
    </div>
  </div>
</template>

<style scoped>
.player-sponsor-banner {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(10, 15, 30, 0.98) 100%);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
  transition: all 0.15s ease;
}

.player-sponsor-banner:hover {
  border-color: rgba(56, 189, 248, 0.4);
}

.banner-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.badge-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sponsor-pill {
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.5px;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.added-money-tag {
  font-size: 9px;
  font-weight: 800;
  color: #34d399;
  background: rgba(16, 185, 129, 0.12);
  padding: 1px 6px;
  border-radius: 4px;
}

.btn-cycle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  padding: 2px 4px;
}

.btn-cycle:hover {
  color: #f1f5f9;
}

.banner-body {
  display: flex;
  align-items: center;
  gap: 10px;
}

.icon-box {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sponsor-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 8px;
}

.sponsor-icon {
  color: #38bdf8;
}

.sponsor-details {
  flex: 1;
}

.sponsor-title {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #f1f5f9;
}

.sponsor-slogan {
  margin: 2px 0 0 0;
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.3;
}

.banner-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 6px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 5px;
  text-decoration: none;
  cursor: pointer;
}

.call-btn {
  background: rgba(255, 255, 255, 0.08);
  color: #f1f5f9;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.promo-btn {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.link-btn {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
}
</style>
