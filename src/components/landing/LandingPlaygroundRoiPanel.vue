<script setup lang="ts">
/**
 * @file LandingPlaygroundRoiPanel.vue
 * @description Mode 5 of the Hero Interactive Playground: Bar Owner Tournament ROI
 * & Dwell-Time Calculator. Demonstrates how a 16–32 player weekly TableRun bracket
 * turns a slow Tuesday/Thursday night into $1,000+ in bar ring, food tickets,
 * table green fees, and local Bar TV sponsor revenue.
 *
 * Adheres strictly to Zero Component Math: all calculations are delegated to
 * `calculateVenueRoiSnapshot` in `src/engine/playground/landingPlayground.ts`.
 */

import { ref, computed } from 'vue'
import { TrendingUp, Tv } from 'lucide-vue-next'
import { calculateVenueRoiSnapshot } from '../../engine/playground/landingPlayground'
import { hapticKeyTap } from '../../utils/hapticFeedback'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()

const ROI_FIELD_OPTIONS = [16, 24, 32] as const
const DRINK_PRICE_OPTIONS = [5, 6, 7] as const
const SPONSOR_SLOT_OPTIONS = [2, 4, 6] as const

const selectedFieldSize = ref<number>(24)
const selectedDrinkPrice = ref<number>(6)
const selectedSponsorSlots = ref<number>(4)

const roiSnapshot = computed(() =>
  calculateVenueRoiSnapshot(
    selectedFieldSize.value,
    selectedDrinkPrice.value,
    selectedSponsorSlots.value
  )
)

function setFieldSize(count: number) {
  hapticKeyTap()
  selectedFieldSize.value = count
}

function setDrinkPrice(price: number) {
  hapticKeyTap()
  selectedDrinkPrice.value = price
}

function setSponsorSlots(slots: number) {
  hapticKeyTap()
  selectedSponsorSlots.value = slots
}
</script>

<template>
  <div class="pg-panel">
    <div class="pg-controls-row">
      <div class="pg-control-cluster">
        <span class="pg-cluster-label">{{ t('landing.playground.roi.fieldSize') }}</span>
        <button
          v-for="cnt in ROI_FIELD_OPTIONS"
          :key="cnt"
          type="button"
          class="pg-chip-btn"
          :class="{ active: selectedFieldSize === cnt }"
          @click="setFieldSize(cnt)"
        >
          {{ t('landing.playground.roi.playersCount', { count: cnt }) }}
        </button>
      </div>

      <div class="pg-control-cluster">
        <span class="pg-cluster-label">{{ t('landing.playground.roi.avgDrink') }}</span>
        <button
          v-for="price in DRINK_PRICE_OPTIONS"
          :key="price"
          type="button"
          class="pg-chip-btn"
          :class="{ active: selectedDrinkPrice === price }"
          @click="setDrinkPrice(price)"
        >
          ${{ price }}
        </button>
      </div>

      <div class="pg-control-cluster">
        <span class="pg-cluster-label">{{ t('landing.playground.roi.tvSponsors') }}</span>
        <button
          v-for="slots in SPONSOR_SLOT_OPTIONS"
          :key="slots"
          type="button"
          class="pg-chip-btn"
          :class="{ active: selectedSponsorSlots === slots }"
          @click="setSponsorSlots(slots)"
        >
          {{ t('landing.playground.roi.slotsCount', { count: slots }) }}
        </button>
      </div>
    </div>

    <div class="pg-payout-grid">
      <div class="pg-kpi-box">
        <span class="pg-kpi-label">{{ t('landing.playground.roi.barKitchenLabel') }}</span>
        <span class="pg-kpi-val" style="color: #38bdf8;">
          ${{ (roiSnapshot.beverageRing + roiSnapshot.kitchenRing).toLocaleString() }}
        </span>
        <span class="pg-kpi-sub">
          {{ t('landing.playground.roi.barKitchenSub', { patrons: roiSnapshot.totalPatrons, players: roiSnapshot.playerCount, guests: roiSnapshot.spectatorCount, bev: roiSnapshot.beverageRing, food: roiSnapshot.kitchenRing }) }}
        </span>
      </div>

      <div class="pg-kpi-box">
        <span class="pg-kpi-label">{{ t('landing.playground.roi.tableSponsorsLabel') }}</span>
        <span class="pg-kpi-val" style="color: #c084fc;">
          ${{ (roiSnapshot.tableGreenFeeRevenue + roiSnapshot.weeklySponsorRevenue).toLocaleString() }} {{ t('landing.playground.roi.perWeek') }}
        </span>
        <span class="pg-kpi-sub">
          {{ t('landing.playground.roi.tableSponsorsSub', { green: roiSnapshot.tableGreenFeeRevenue, sponsor: roiSnapshot.weeklySponsorRevenue, slots: roiSnapshot.sponsorSlots }) }}
        </span>
      </div>

      <div class="pg-kpi-box highlight-amber">
        <span class="pg-kpi-label">{{ t('landing.playground.roi.totalLiftLabel') }}</span>
        <span class="pg-kpi-val" style="color: #34d399;">
          ${{ roiSnapshot.perNightTotalLift.toLocaleString() }} {{ t('landing.playground.roi.perNight') }}
        </span>
        <span class="pg-kpi-sub">
          <strong>${{ roiSnapshot.monthlyTotalLift.toLocaleString() }}{{ t('landing.playground.roi.perMonth') }}</strong> •
          <strong>${{ roiSnapshot.annualTotalLift.toLocaleString() }}{{ t('landing.playground.roi.perYear') }}</strong>
        </span>
      </div>
    </div>

    <div class="pg-dispatch-bar">
      <span style="font-size: 11.5px; color: #cbd5e1;">
        <TrendingUp :size="13" style="vertical-align: -2px; color: #34d399; margin-right: 4px;" aria-hidden="true" />
        {{ t('landing.playground.roi.dwellPre') }} <strong>{{ t('landing.playground.roi.dwellStrong') }}</strong> {{ t('landing.playground.roi.dwellPost') }}
      </span>
      <span style="font-size: 11.5px; color: #94a3b8;">
        <Tv :size="13" style="vertical-align: -2px; color: #38bdf8; margin-right: 4px;" aria-hidden="true" />
        {{ t('landing.playground.roi.ownedSlots') }}
      </span>
    </div>
  </div>
</template>

