<script setup lang="ts">
/**
 * @file TvSponsorTicker.vue
 * @description Sleek horizontal broadcast ticker strip displayed on Bar TV Kiosk (#display).
 * Smoothly cycles through active venue and tournament sponsors.
 */

import { computed, onMounted, onUnmounted } from 'vue';
import { useSponsorStore } from '../../stores/sponsorStore';
import { useAppI18n } from '../../i18n';
import { ShieldCheck, Tag, Trophy } from 'lucide-vue-next';

const { t } = useAppI18n();
const sponsorStore = useSponsorStore();

let tickerIntervalId: number | null = null;

onMounted(() => {
  tickerIntervalId = setInterval(() => {
    sponsorStore.rotateNext('TV_TICKER');
  }, 10000) as unknown as number;
});

onUnmounted(() => {
  if (tickerIntervalId !== null) {
    clearInterval(tickerIntervalId);
  }
});

const currentSponsor = computed(() => sponsorStore.activeTickerSponsor);
</script>

<template>
  <div v-if="currentSponsor" class="tv-ticker-strip">
    <div class="ticker-badge">
      <ShieldCheck :size="12" class="text-cyan" />
      <span>{{ t('display.venueSponsor') }}</span>
    </div>

    <div class="ticker-content">
      <span class="ticker-name">{{ currentSponsor.businessName }}</span>
      <span class="ticker-dot">•</span>
      <span class="ticker-tagline">{{ currentSponsor.tagline }}</span>

      <span v-if="currentSponsor.promoCode" class="ticker-promo">
        <Tag :size="10" />
        {{ currentSponsor.promoCode }}
      </span>

      <span v-if="currentSponsor.addedMoneyContribution" class="ticker-added">
        <Trophy :size="10" />
        {{ t('display.addedMoneyLabel', { amount: currentSponsor.addedMoneyContribution }) }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.tv-ticker-strip {
  height: 32px;
  background: rgba(6, 10, 20, 0.95);
  border-top: 1px solid rgba(56, 189, 248, 0.2);
  display: flex;
  align-items: center;
  padding: 0 28px;
  gap: 14px;
  overflow: hidden;
  user-select: none;
}

.ticker-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.6px;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  padding: 2px 7px;
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.25);
  flex-shrink: 0;
}

.text-cyan {
  color: #38bdf8;
}

.ticker-content {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: #cbd5e1;
  white-space: nowrap;
  animation: fadeIn 0.4s ease-in-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(2px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.ticker-name {
  font-weight: 800;
  color: #f1f5f9;
}

.ticker-dot {
  color: rgba(255, 255, 255, 0.2);
}

.ticker-tagline {
  color: #94a3b8;
  font-weight: 500;
}

.ticker-promo {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 800;
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.15);
  padding: 1px 6px;
  border-radius: 3px;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.ticker-added {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 800;
  color: #34d399;
  background: rgba(16, 185, 129, 0.15);
  padding: 1px 6px;
  border-radius: 3px;
  border: 1px solid rgba(16, 185, 129, 0.3);
}
</style>
