<script setup lang="ts">
/**
 * @file OwnerAdminView.vue
 * @description Master container shell for the TableRun Owner Admin Suite (#owner / #admin).
 * Houses multi-venue CRM, streaming stick fleet management, commercial financial ledgers,
 * and Master PIN security guards.
 */

import { onMounted } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { useDisplayStore } from '../../stores/displayStore';
import { setOwnerTvPreview } from '../../composables/useStickRuntime';
import OwnerPinModal from './OwnerPinModal.vue';
import OwnerVenuesTab from './OwnerVenuesTab.vue';
import OwnerHardwareTab from './OwnerHardwareTab.vue';
import OwnerFinancialsTab from './OwnerFinancialsTab.vue';
import OwnerSalesKitTab from './OwnerSalesKitTab.vue';
import OwnerSecurityTab from './OwnerSecurityTab.vue';
import OwnerStickClaimModal from './OwnerStickClaimModal.vue';
import { Building2, Tv, DollarSign, Shield, Lock, ArrowLeft, Briefcase } from 'lucide-vue-next';
import './ownerAdmin.css';

const ownerStore = useOwnerStore();
const displayStore = useDisplayStore();

onMounted(async () => {
  await ownerStore.initOwnerStore();
});

function handleExit(): void {
  displayStore.toggleOwnerMode(false);
}

function handleLock(): void {
  setOwnerTvPreview(false);
  ownerStore.lockOwner();
}

function handlePreviewTv(): void {
  setOwnerTvPreview(true);
  displayStore.toggleOwnerMode(false);
  displayStore.toggleTvMode(true);
}

function handleVenueChange(event: Event): void {
  const target = event.target as HTMLSelectElement;
  if (target && target.value) {
    ownerStore.setActiveVenue(target.value);
  }
}
</script>

<template>
  <div class="owner-admin-container">
    <!-- Security PIN Barrier (If unauthenticated) -->
    <OwnerPinModal v-if="!ownerStore.isOwnerAuthenticated" />

    <!-- Authenticated Back-Office Mission Control -->
    <template v-else>
      <!-- Top Navigation Header -->
      <header class="owner-header">
        <div class="owner-brand">
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 38px; padding: 0 12px;"
            @click="handleExit"
            aria-label="Back to App"
          >
            <ArrowLeft :size="16" /> Back to App
          </button>

          <div style="display: flex; align-items: center; gap: 8px;">
            <h1 class="owner-title">TableRun</h1>
            <span class="owner-brand-badge">OWNER ADMIN</span>
          </div>
        </div>

        <!-- Venue Selector Dropdown -->
        <div class="venue-selector-container">
          <span class="venue-selector-label">Venue:</span>
          <select
            :value="ownerStore.activeVenueId"
            class="venue-select-dropdown"
            @change="handleVenueChange"
          >
            <option
              v-for="venue in ownerStore.venues"
              :key="venue.id"
              :value="venue.id"
            >
              {{ venue.name }} ({{ venue.slug }})
            </option>
          </select>
        </div>

        <!-- Header Actions -->
        <div class="owner-header-actions">
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 44px; padding: 0 12px;"
            title="Preview Bar TV (#display) from this authenticated owner session"
            @click="handlePreviewTv"
          >
            <Tv :size="15" /> Preview TV
          </button>

          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 44px; padding: 0 12px;"
            @click="handleLock"
          >
            <Lock :size="14" /> Lock Session
          </button>
        </div>
      </header>

      <!-- Navigation Tabs Strip -->
      <nav class="owner-nav-tabs">
        <button
          type="button"
          class="owner-tab-btn"
          :class="{ active: ownerStore.activeOwnerTab === 'VENUES' }"
          @click="ownerStore.activeOwnerTab = 'VENUES'"
        >
          <Building2 :size="16" /> 🏢 Venues & CRM
        </button>

        <button
          type="button"
          class="owner-tab-btn"
          :class="{ active: ownerStore.activeOwnerTab === 'HARDWARE' }"
          @click="ownerStore.activeOwnerTab = 'HARDWARE'"
        >
          <Tv :size="16" /> 📺 Hardware &amp; Stock ({{ ownerStore.activeVenueHardware.length }} Deployed • {{ ownerStore.inStockHardware.length }} Stock)
        </button>

        <button
          type="button"
          class="owner-tab-btn"
          :class="{ active: ownerStore.activeOwnerTab === 'BILLING' }"
          @click="ownerStore.activeOwnerTab = 'BILLING'"
        >
          <DollarSign :size="16" /> 💵 Commercial & Billing
        </button>

        <button
          type="button"
          class="owner-tab-btn"
          :class="{ active: ownerStore.activeOwnerTab === 'SALES' }"
          @click="ownerStore.activeOwnerTab = 'SALES'"
        >
          <Briefcase :size="16" /> 💼 Sales Kit
        </button>

        <button
          type="button"
          class="owner-tab-btn"
          :class="{ active: ownerStore.activeOwnerTab === 'SECURITY' }"
          @click="ownerStore.activeOwnerTab = 'SECURITY'"
        >
          <Shield :size="16" /> ⚙️ Security & Backup
        </button>
      </nav>

      <!-- Main Tab Body Content -->
      <main class="owner-main-body">
        <OwnerVenuesTab v-if="ownerStore.activeOwnerTab === 'VENUES'" />
        <OwnerHardwareTab v-else-if="ownerStore.activeOwnerTab === 'HARDWARE'" />
        <OwnerFinancialsTab v-else-if="ownerStore.activeOwnerTab === 'BILLING'" />
        <OwnerSalesKitTab v-else-if="ownerStore.activeOwnerTab === 'SALES'" />
        <OwnerSecurityTab v-else-if="ownerStore.activeOwnerTab === 'SECURITY'" />
      </main>

      <!-- Tap-to-claim sheet: opens after PIN unlock when a stick QR was scanned -->
      <OwnerStickClaimModal v-if="ownerStore.pendingClaimStickId" />
    </template>
  </div>
</template>

