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
        <span class="pg-cluster-label">Field Size:</span>
        <button
          v-for="cnt in ROI_FIELD_OPTIONS"
          :key="cnt"
          type="button"
          class="pg-chip-btn"
          :class="{ active: selectedFieldSize === cnt }"
          @click="setFieldSize(cnt)"
        >
          {{ cnt }} Players
        </button>
      </div>

      <div class="pg-control-cluster">
        <span class="pg-cluster-label">Avg Drink:</span>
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
        <span class="pg-cluster-label">TV Sponsors:</span>
        <button
          v-for="slots in SPONSOR_SLOT_OPTIONS"
          :key="slots"
          type="button"
          class="pg-chip-btn"
          :class="{ active: selectedSponsorSlots === slots }"
          @click="setSponsorSlots(slots)"
        >
          {{ slots }} Slots
        </button>
      </div>
    </div>

    <div class="pg-payout-grid">
      <div class="pg-kpi-box">
        <span class="pg-kpi-label">Bar &amp; Kitchen Ring (4hr Dwell)</span>
        <span class="pg-kpi-val" style="color: #38bdf8;">
          ${{ (roiSnapshot.beverageRing + roiSnapshot.kitchenRing).toLocaleString() }}
        </span>
        <span class="pg-kpi-sub">
          {{ roiSnapshot.totalPatrons }} patrons ({{ roiSnapshot.playerCount }}P + {{ roiSnapshot.spectatorCount }} guests) • ${{ roiSnapshot.beverageRing }} draft + ${{ roiSnapshot.kitchenRing }} food
        </span>
      </div>

      <div class="pg-kpi-box">
        <span class="pg-kpi-label">Table Fees + TV Ad Sponsors</span>
        <span class="pg-kpi-val" style="color: #c084fc;">
          ${{ (roiSnapshot.tableGreenFeeRevenue + roiSnapshot.weeklySponsorRevenue).toLocaleString() }} / wk
        </span>
        <span class="pg-kpi-sub">
          ${{ roiSnapshot.tableGreenFeeRevenue }} green fees + ${{ roiSnapshot.weeklySponsorRevenue }}/wk from {{ roiSnapshot.sponsorSlots }} local TV sponsors
        </span>
      </div>

      <div class="pg-kpi-box highlight-amber">
        <span class="pg-kpi-label">Total Gross Venue Lift</span>
        <span class="pg-kpi-val" style="color: #34d399;">
          ${{ roiSnapshot.perNightTotalLift.toLocaleString() }} / night
        </span>
        <span class="pg-kpi-sub">
          <strong>${{ roiSnapshot.monthlyTotalLift.toLocaleString() }}/mo</strong> •
          <strong>${{ roiSnapshot.annualTotalLift.toLocaleString() }}/yr</strong> (50 weeks)
        </span>
      </div>
    </div>

    <div class="pg-dispatch-bar">
      <span style="font-size: 11.5px; color: #cbd5e1;">
        <TrendingUp :size="13" style="vertical-align: -2px; color: #34d399; margin-right: 4px;" aria-hidden="true" />
        Eliminated players stay to watch the <strong>4K Bar TV Kiosk (#display)</strong> instead of leaving early.
      </span>
      <span style="font-size: 11.5px; color: #94a3b8;">
        <Tv :size="13" style="vertical-align: -2px; color: #38bdf8; margin-right: 4px;" aria-hidden="true" />
        100% Venue-Owned Ad Slots ($0/TV Fee)
      </span>
    </div>
  </div>
</template>

