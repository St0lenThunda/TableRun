<script setup lang="ts">
/**
 * @file OwnerAllVenuesTable.vue
 * @description Side-by-side multi-venue comparison table inside the Owner Admin Venues tab.
 * Shows license tier, monthly fee, subscription status, league access, table count,
 * and deployed TV sticks for every registered venue, with 1-tap switching.
 */

import type { HardwareDevice, VenueProfile } from '../../types/owner';
import { Building2, Sparkles } from 'lucide-vue-next';

const props = defineProps<{
  venues: VenueProfile[];
  hardwareList: HardwareDevice[];
  activeVenueId: string;
}>();

const emit = defineEmits<{
  (e: 'selectVenue', venueId: string): void;
  (e: 'seedSamples'): void;
}>();

function getStickCount(venueId: string): number {
  return props.hardwareList.filter((d) => d.venueId === venueId).length;
}
</script>

<template>
  <div class="owner-card" style="margin-bottom: 20px;">
    <div class="owner-card-header" style="flex-wrap: wrap; gap: 10px;">
      <h3 class="owner-card-title">
        <Building2 :size="18" /> All Registered Venues ({{ venues.length }})
      </h3>
      <button
        type="button"
        class="owner-btn owner-btn-secondary"
        style="min-height: 44px;"
        @click="emit('seedSamples')"
      >
        <Sparkles :size="15" /> Sample Venues
      </button>
    </div>

    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
        <thead>
          <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.08); color: #94a3b8; font-size: 11px; text-transform: uppercase;">
            <th style="padding: 10px 12px;">Venue</th>
            <th style="padding: 10px 12px;">Tier / Fee</th>
            <th style="padding: 10px 12px;">Status</th>
            <th style="padding: 10px 12px;">League</th>
            <th style="padding: 10px 12px;">Tables</th>
            <th style="padding: 10px 12px;">TV Sticks</th>
            <th style="padding: 10px 12px; text-align: right;">Action</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="v in venues"
            :key="v.id"
            style="border-bottom: 1px solid rgba(255, 255, 255, 0.04);"
            :style="v.id === activeVenueId ? { background: 'rgba(56, 189, 248, 0.08)' } : undefined"
          >
            <td style="padding: 12px; font-weight: 700; color: #f8fafc;">
              <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span>{{ v.name }}</span>
                <span
                  v-if="v.id === activeVenueId"
                  style="font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 999px; background: rgba(56, 189, 248, 0.2); color: #38bdf8;"
                >
                  ACTIVE
                </span>
              </div>
              <div style="font-size: 11px; color: #60a5fa; font-family: monospace;">#{{ v.slug }}</div>
            </td>
            <td style="padding: 12px; color: #e2e8f0; white-space: nowrap;">
              <div style="font-weight: 700;">{{ v.licenseTier }}</div>
              <div style="font-size: 11px; color: #94a3b8;">${{ v.monthlyFee }}/mo</div>
            </td>
            <td style="padding: 12px; white-space: nowrap;">
              <span
                style="font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 4px;"
                :style="{
                  background: v.subscriptionStatus === 'ACTIVE' || v.subscriptionStatus === 'LIFETIME'
                    ? 'rgba(52, 211, 153, 0.15)'
                    : 'rgba(251, 191, 36, 0.15)',
                  color: v.subscriptionStatus === 'ACTIVE' || v.subscriptionStatus === 'LIFETIME'
                    ? '#34d399'
                    : '#fbbf24',
                }"
              >
                {{ v.subscriptionStatus }}
              </span>
            </td>
            <td style="padding: 12px; font-weight: 700; white-space: nowrap;" :style="{ color: v.leagueEnabled ? '#34d399' : '#94a3b8' }">
              {{ v.leagueEnabled ? 'Enabled' : 'Disabled' }}
            </td>
            <td style="padding: 12px; color: #cbd5e1; font-weight: 700;">
              {{ v.tableInventory?.length || 0 }}
            </td>
            <td style="padding: 12px; color: #cbd5e1; font-weight: 700;">
              {{ getStickCount(v.id) }}
            </td>
            <td style="padding: 12px; text-align: right; white-space: nowrap;">
              <button
                type="button"
                class="owner-tab-btn"
                style="min-height: 44px; padding: 0 12px;"
                :disabled="v.id === activeVenueId"
                @click="emit('selectVenue', v.id)"
              >
                {{ v.id === activeVenueId ? 'Selected' : 'Inspect' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
