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
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()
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
          <DollarSign :size="18" /> {{ t('owner.license.title') }}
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
            {{ t('owner.license.licenseTier') }}
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #f8fafc;">
            {{ activeVenue?.licenseTier || 'COMMERCIAL_ROOM' }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            {{ t('owner.license.licenseKey') }}
          </div>
          <div
            style="font-size: 13px; font-family: monospace; font-weight: 600; margin-top: 4px; color: #60a5fa;"
          >
            {{ activeVenue?.licenseKey || t('owner.license.unassignedKey') }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            {{ t('owner.license.monthlyRate') }}
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #34d399;">
            ${{ activeVenue?.monthlyFee ?? 42 }}{{ t('owner.license.perMonth') }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            {{ t('owner.license.defaultTdSplit') }}
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #fbbf24;">
            {{ t('owner.license.tdSplitSummary', { tdFee: activeVenue?.tdAdminFeeDefault ?? 5, adSplit: activeVenue?.adRevSharePercent ?? 50 }) }}
          </div>
        </div>

        <!-- League Night Suite Entitlement Control -->
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">
            {{ t('owner.license.leagueSuite') }}
          </div>
          <div style="margin-top: 6px; display: flex; flex-wrap: wrap; gap: 6px;">
            <span
              v-if="isSanctuaryExempt"
              class="owner-badge owner-badge-amber"
              style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px;"
            >
              <Sparkles :size="13" />
              {{ t('owner.license.sanctuaryExempt') }}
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
                    ? t('owner.license.leagueEnabled')
                    : t('owner.license.leagueDisabled')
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
                    ? t('owner.license.calcuttaPurchased', { calcutta: t('glossary.calcutta') })
                    : t('owner.license.calcuttaLocked', { calcutta: t('glossary.calcutta') })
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
        <h3 class="owner-card-title">{{ t('owner.license.modulesTitle') }}</h3>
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
              {{ t('owner.license.hardwareTitle', { deployed: ownerStore.activeVenueHardware.length, stock: ownerStore.inStockHardware.length }) }}
            </div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              {{ t('owner.license.hardwareDesc') }}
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
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">{{ t('owner.license.billingTitle') }}</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              {{ t('owner.license.billingDesc') }}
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
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">{{ t('owner.license.securityTitle') }}</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">
              {{ t('owner.license.securityDesc') }}
            </div>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>

