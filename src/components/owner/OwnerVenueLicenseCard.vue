<script setup lang="ts">
/**
 * @file OwnerVenueLicenseCard.vue
 * @description Commercial License, League Suite Entitlement & Quick-Jump Console card
 * extracted from `OwnerVenuesTab.vue` to adhere strictly to the Anti-God Component Rule (< 500 lines).
 *
 * Displays:
 *   - Commercial License Tier, License Key, Monthly SaaS Rate, and Ad Share
 *   - League Night Suite (`#league`) Entitlement toggle with permanent Sanctuary
 *     Exemption badge for Champ's Billiards (`champs-billiards` / Champ's North)
 *   - Quick-Jump navigation buttons to Hardware, Billing, and Security tabs
 */

import { computed } from 'vue'
import { DollarSign, Tv, Shield, Trophy, Sparkles } from 'lucide-vue-next'
import { useOwnerStore } from '../../stores/ownerStore'
import { isChampsSanctuaryVenue } from '../../engine/license/licenseGuard'

const ownerStore = useOwnerStore()

const activeVenue = computed(() => ownerStore.activeVenue)

/** True when the active venue is Champ's North (`champs-billiards` / `champs-north`) */
const isSanctuaryExempt = computed(() =>
  isChampsSanctuaryVenue(activeVenue.value)
)

/** Toggles `leagueEnabled` for non-sanctuary venues */
async function toggleLeagueAccess() {
  const venue = activeVenue.value
  if (!venue || isSanctuaryExempt.value) return
  await ownerStore.updateVenue(venue.id, {
    leagueEnabled: !venue.leagueEnabled,
  })
}

/** Toggles `calcuttaEnabled` for separately purchased Calcutta addon */
async function toggleCalcuttaAccess() {
  const venue = activeVenue.value
  if (!venue) return
  await ownerStore.updateVenue(venue.id, {
    calcuttaEnabled: !venue.calcuttaEnabled,
  })
}
</script>

<template>
  <div>
    <!-- Commercial License & Revenue Terms -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title">
          <DollarSign :size="18" /> Commercial License &amp; League Entitlement
        </h3>
        <span
          class="owner-badge"
          :class="
            activeVenue?.subscriptionStatus === 'ACTIVE' ||
            activeVenue?.subscriptionStatus === 'LIFETIME'
              ? 'owner-badge-emerald'
              : 'owner-badge-amber'
          "
        >
          {{ activeVenue?.subscriptionStatus || 'ACTIVE' }}
        </span>
      </div>

      <div
        style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;"
      >
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            License Tier
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #f8fafc;">
            {{ activeVenue?.licenseTier || 'COMMERCIAL_ROOM' }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            License Key
          </div>
          <div
            style="font-size: 13px; font-family: monospace; font-weight: 600; margin-top: 4px; color: #60a5fa;"
          >
            {{ activeVenue?.licenseKey || 'TR-UNASSIGNED' }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            Monthly SaaS Rate
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #34d399;">
            ${{ activeVenue?.monthlyFee ?? 42 }}/mo
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            Default TD Fee / Ad Split
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #fbbf24;">
            ${{ activeVenue?.tdAdminFeeDefault ?? 5 }} TD • {{ activeVenue?.adRevSharePercent ?? 50 }}% Ad Share
          </div>
        </div>

        <!-- League Night Suite Entitlement Control -->
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            League Night Suite (#league)
          </div>
          <div style="margin-top: 6px;">
            <span
              v-if="isSanctuaryExempt"
              class="owner-badge owner-badge-amber"
              style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px;"
            >
              <Sparkles :size="13" />
              ★ Champ's North Sanctuary Exempt
            </span>

            <button
              v-else
              type="button"
              class="owner-btn"
              :class="activeVenue?.leagueEnabled ? 'owner-btn-primary' : 'owner-btn-secondary'"
              style="min-height: 44px; padding: 6px 12px; font-size: 12px;"
              @click="toggleLeagueAccess"
            >
              <Trophy :size="14" />
              <span>
                {{
                  activeVenue?.leagueEnabled
                    ? 'League Enabled (Paid)'
                    : 'Tournament Only (Click to Enable League)'
                }}
              </span>
            </button>

            <button
              type="button"
              class="owner-btn"
              :class="activeVenue?.calcuttaEnabled ? 'owner-btn-primary' : 'owner-btn-secondary'"
              style="min-height: 44px; padding: 6px 12px; font-size: 12px;"
              @click="toggleCalcuttaAccess"
            >
              <DollarSign :size="14" />
              <span>
                {{
                  activeVenue?.calcuttaEnabled
                    ? 'Calcutta Addon Purchased'
                    : 'Calcutta Locked (Click to Enable Addon)'
                }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick-Jump Console Modules -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title">Back-Office Console Modules</h3>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="justify-content: flex-start; padding: 14px 16px; height: auto; text-align: left;"
          @click="ownerStore.activeOwnerTab = 'HARDWARE'"
        >
          <Tv :size="20" color="#60a5fa" />
          <div>
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">
              Hardware &amp; Stock ({{ ownerStore.activeVenueHardware.length }} Deployed •
              {{ ownerStore.inStockHardware.length }} Stock)
            </div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              Warehouse stick inventory &amp; venue TV dongles
            </div>
          </div>
        </button>

        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="justify-content: flex-start; padding: 14px 16px; height: auto; text-align: left;"
          @click="ownerStore.activeOwnerTab = 'BILLING'"
        >
          <DollarSign :size="20" color="#34d399" />
          <div>
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">Commercial &amp; Billing</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              SaaS ledger, TD fees &amp; ad revenue
            </div>
          </div>
        </button>

        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="justify-content: flex-start; padding: 14px 16px; height: auto; text-align: left;"
          @click="ownerStore.activeOwnerTab = 'SECURITY'"
        >
          <Shield :size="20" color="#fbbf24" />
          <div>
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">Security &amp; Backup</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              Operator PIN &amp; JSON snapshot export
            </div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

