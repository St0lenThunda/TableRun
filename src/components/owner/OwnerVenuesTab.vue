<script setup lang="ts">
/**
 * @file OwnerVenuesTab.vue
 * @description Venue Profile CRM and Table Fleet inspector with tabbed sub-navigation:
 * 1) Overview (Facility & Contact + Network & League + Default Bar TV Language)
 * 2) Tables (Interactive Table Fleet editor)
 * 3) Billing & Kits (Commercial License, Addons & Console Shortcuts)
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { setOwnChannelId } from '../../services/syncChannel';
import { reconnectSyncChannel } from '../../services/syncService';
import type { VenueTableItem, CommercialLicenseTier, VenueSubscriptionStatus } from '../../types/owner';
import { useAppI18n, type SupportedLocale } from '../../i18n';
import { Building2, Plus, LayoutGrid, Sliders, ChevronDown, ChevronRight, Star } from 'lucide-vue-next';
import { listLeagueKits } from '../../leagues';
import { getLocalizedLeagueKit } from '../../leagues/kits/builtInKits';
import OwnerVenueLicenseCard from './OwnerVenueLicenseCard.vue';
import OwnerAllVenuesTable from './OwnerAllVenuesTable.vue';
import OwnerVenueOverviewPanel from './OwnerVenueOverviewPanel.vue';
import OwnerVenueTablesPanel from './OwnerVenueTablesPanel.vue';
import OwnerNewVenueModal from './OwnerNewVenueModal.vue';

const PINNED_STORAGE_KEY = 'tablerun_pinned_venues';

function loadPinnedVenues(): string[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PINNED_STORAGE_KEY) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const { t } = useAppI18n();
const ownerStore = useOwnerStore();

const activeVenue = computed(() => ownerStore.activeVenue);
const venueSubTab = ref<'overview' | 'tables' | 'billing'>('overview');
const isDirectoryOpen = ref(false);
const pinnedVenueIds = ref<string[]>(loadPinnedVenues());

const pinnedVenues = computed(() => {
  const set = new Set(pinnedVenueIds.value);
  return ownerStore.venues.filter((v) => set.has(v.id));
});

function togglePinVenue(venueId: string): void {
  const idx = pinnedVenueIds.value.indexOf(venueId);
  if (idx >= 0) {
    pinnedVenueIds.value.splice(idx, 1);
  } else {
    pinnedVenueIds.value.push(venueId);
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedVenueIds.value));
    }
  } catch {
    // Ignore storage errors
  }
}

function handleSelectVenue(venueId: string): void {
  ownerStore.setActiveVenue(venueId);
  isDirectoryOpen.value = false;
}

const isEditing = ref(false);
const copiedWifi = ref(false);
const showNewVenueModal = ref(false);

const draftName = ref('');
const draftSlug = ref('');
const draftAddress = ref('');
const draftContactName = ref('');
const draftContactPhone = ref('');
const draftContactEmail = ref('');
const draftWifiSsid = ref('');
const draftWifiPassword = ref('');
const draftLicenseTier = ref<CommercialLicenseTier>('COMMERCIAL_ROOM');
const draftSubscriptionStatus = ref<VenueSubscriptionStatus>('ACTIVE');
const draftLeagueEnabled = ref<boolean>(false);
const draftLeagueKitId = ref<string>('champs-8ball-10pt');
const draftDisplayLocale = ref<SupportedLocale>('en');
const availableLeagueKits = computed(() => listLeagueKits().map((kit) => getLocalizedLeagueKit(kit, t)));
const draftMonthlyFee = ref<number>(42);
const draftTdFee = ref<number>(5);
const draftAdSplit = ref<number>(50);
const draftNotes = ref('');

function startEditing(): void {
  if (!activeVenue.value) return;
  draftName.value = activeVenue.value.name;
  draftSlug.value = activeVenue.value.slug;
  draftAddress.value = activeVenue.value.address || '';
  draftContactName.value = activeVenue.value.contactName || '';
  draftContactPhone.value = activeVenue.value.contactPhone || '';
  draftContactEmail.value = activeVenue.value.contactEmail || '';
  draftWifiSsid.value = activeVenue.value.wifiSsid || '';
  draftWifiPassword.value = activeVenue.value.wifiPassword || '';
  draftLicenseTier.value = activeVenue.value.licenseTier || 'COMMERCIAL_ROOM';
  draftSubscriptionStatus.value = activeVenue.value.subscriptionStatus || 'ACTIVE';
  draftLeagueEnabled.value = Boolean(activeVenue.value.leagueEnabled);
  draftLeagueKitId.value = activeVenue.value.leagueKitId || 'champs-8ball-10pt';
  draftDisplayLocale.value = activeVenue.value.defaultDisplayLocale || 'en';
  draftMonthlyFee.value = activeVenue.value.monthlyFee ?? 42;
  draftTdFee.value = activeVenue.value.tdAdminFeeDefault ?? 5;
  draftAdSplit.value = activeVenue.value.adRevSharePercent ?? 50;
  draftNotes.value = activeVenue.value.notes || '';
  venueSubTab.value = 'overview';
  isEditing.value = true;
}

async function saveEditing(): Promise<void> {
  if (!activeVenue.value) return;
  const cleanSlug = draftSlug.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || activeVenue.value.slug;
  await ownerStore.updateVenue(activeVenue.value.id, {
    name: draftName.value.trim() || activeVenue.value.name,
    slug: cleanSlug,
    address: draftAddress.value.trim(),
    contactName: draftContactName.value.trim(),
    contactPhone: draftContactPhone.value.trim(),
    contactEmail: draftContactEmail.value.trim(),
    wifiSsid: draftWifiSsid.value.trim(),
    wifiPassword: draftWifiPassword.value.trim(),
    licenseTier: draftLicenseTier.value,
    subscriptionStatus: draftSubscriptionStatus.value,
    leagueEnabled: draftLeagueEnabled.value,
    leagueKitId: draftLeagueKitId.value,
    defaultDisplayLocale: draftDisplayLocale.value,
    monthlyFee: Number(draftMonthlyFee.value) || 0,
    tdAdminFeeDefault: Number(draftTdFee.value) || 0,
    adRevSharePercent: Number(draftAdSplit.value) || 0,
    notes: draftNotes.value.trim(),
  });
  await setOwnChannelId(cleanSlug);
  await reconnectSyncChannel(cleanSlug);
  isEditing.value = false;
}

function cancelEditing(): void {
  isEditing.value = false;
}

async function copyWifiCredentials(): Promise<void> {
  if (!activeVenue.value?.wifiSsid) return;
  const text = `SSID: ${activeVenue.value.wifiSsid}\nPassword: ${activeVenue.value.wifiPassword || ''}`;
  try {
    await navigator.clipboard.writeText(text);
    copiedWifi.value = true;
    setTimeout(() => { copiedWifi.value = false; }, 2000);
  } catch {
    // Ignore clipboard error
  }
}

async function handleUpdateTables(tables: VenueTableItem[]): Promise<void> {
  if (!activeVenue.value) return;
  await ownerStore.updateVenue(activeVenue.value.id, { tableInventory: tables });
}
</script>

<template>
  <div>
    <!-- Compact Venue Switcher & Pinned Favorites Bar -->
    <div class="owner-card" style="padding: 12px 16px; margin-bottom: 16px;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="owner-btn owner-btn-secondary" style="min-height: 44px; padding: 0 14px;" :aria-expanded="isDirectoryOpen" @click="isDirectoryOpen = !isDirectoryOpen">
            <component :is="isDirectoryOpen ? ChevronDown : ChevronRight" :size="16" />
            <span>{{ t('owner.venues.directoryCount', { count: ownerStore.venues.length }) }}</span>
          </button>
          <button v-for="pv in pinnedVenues" :key="pv.id" type="button" class="owner-btn" :class="pv.id === ownerStore.activeVenueId ? 'owner-btn-primary' : 'owner-btn-secondary'" style="min-height: 44px; padding: 0 12px; font-size: 12px;" @click="handleSelectVenue(pv.id)">
            <Star :size="13" color="#fbbf24" fill="#fbbf24" />
            <span>{{ pv.name }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Collapsible Searchable/Paginated Multi-Venue Directory -->
    <OwnerAllVenuesTable
      v-if="isDirectoryOpen"
      :venues="ownerStore.venues"
      :hardware-list="ownerStore.hardwareList"
      :active-venue-id="ownerStore.activeVenueId"
      :pinned-ids="pinnedVenueIds"
      @select-venue="handleSelectVenue"
      @toggle-pin="togglePinVenue"
      @seed-samples="ownerStore.seedSampleVenuesAndLedger"
    />

    <!-- Top Action Row -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">
          {{ activeVenue ? activeVenue.name : t('owner.venues.noActiveVenue') }}
        </h2>
        <div style="display: flex; gap: 8px; align-items: center; margin-top: 4px; flex-wrap: wrap;">
          <span class="owner-brand-badge">{{ activeVenue?.licenseTier || 'COMMUNITY' }}</span>
          <span style="font-size: 13px; color: #94a3b8;">
            {{ t('owner.venues.broadcastSlugLabel') }} <strong style="color: #60a5fa;">#{{ activeVenue?.slug }}</strong>
          </span>
        </div>
      </div>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button v-if="!isEditing" type="button" class="owner-btn owner-btn-secondary" style="min-height: 44px;" @click="startEditing">{{ t('owner.venues.editProfile') }}</button>
        <button v-else type="button" class="owner-btn owner-btn-primary" style="min-height: 44px;" @click="saveEditing">{{ t('owner.venues.saveChanges') }}</button>
        <button v-if="isEditing" type="button" class="owner-btn owner-btn-secondary" style="min-height: 44px;" @click="cancelEditing">{{ t('owner.common.cancel') }}</button>
        <button type="button" class="owner-btn owner-btn-amber" style="min-height: 44px;" @click="showNewVenueModal = true"><Plus :size="16" /> {{ t('owner.venues.addNewVenue') }}</button>
      </div>
    </div>

    <!-- Venue Details Sub-Navigation Tabs -->
    <div v-if="activeVenue" role="tablist" :aria-label="t('owner.venues.tabsAria')" style="display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;">
      <button type="button" role="tab" :aria-selected="venueSubTab === 'overview'" class="owner-btn" :class="venueSubTab === 'overview' ? 'owner-btn-primary' : 'owner-btn-secondary'" style="min-height: 44px; padding: 0 16px;" @click="venueSubTab = 'overview'">
        <Building2 :size="15" /> {{ t('owner.venues.tabOverview') }}
      </button>
      <button type="button" role="tab" :aria-selected="venueSubTab === 'tables'" class="owner-btn" :class="venueSubTab === 'tables' ? 'owner-btn-primary' : 'owner-btn-secondary'" style="min-height: 44px; padding: 0 16px;" @click="venueSubTab = 'tables'">
        <LayoutGrid :size="15" /> {{ t('owner.venues.tabTables', { count: activeVenue.tableInventory.length }) }}
      </button>
      <button type="button" role="tab" :aria-selected="venueSubTab === 'billing'" class="owner-btn" :class="venueSubTab === 'billing' ? 'owner-btn-primary' : 'owner-btn-secondary'" style="min-height: 44px; padding: 0 16px;" @click="venueSubTab = 'billing'">
        <Sliders :size="15" /> {{ t('owner.venues.tabBilling') }}
      </button>
    </div>

    <!-- Tab 1: Overview (Edit Form or 2-Card Read View) -->
    <template v-if="venueSubTab === 'overview'">
      <div v-if="isEditing" class="owner-card">
        <div class="owner-card-header">
          <h3 class="owner-card-title"><Building2 :size="18" /> {{ t('owner.venues.editFacilityTitle') }}</h3>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px;">
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.venueName') }}</label>
            <input v-model="draftName" class="owner-input" :placeholder="t('owner.venues.venueNamePlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.channelSlug') }}</label>
            <input v-model="draftSlug" class="owner-input" :placeholder="t('owner.venues.channelSlugPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.physicalAddress') }}</label>
            <input v-model="draftAddress" class="owner-input" :placeholder="t('owner.venues.physicalAddressPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.primaryContact') }}</label>
            <input v-model="draftContactName" class="owner-input" :placeholder="t('owner.venues.primaryContactPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.contactPhone') }}</label>
            <input v-model="draftContactPhone" class="owner-input" :placeholder="t('owner.venues.contactPhonePlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.contactEmail') }}</label>
            <input v-model="draftContactEmail" class="owner-input" :placeholder="t('owner.venues.contactEmailPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.wifiSsid') }}</label>
            <input v-model="draftWifiSsid" class="owner-input" :placeholder="t('owner.venues.wifiSsidPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.wifiPassword') }}</label>
            <input v-model="draftWifiPassword" class="owner-input" :placeholder="t('owner.venues.wifiPasswordPlaceholder')" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.licenseTier') }}</label>
            <select v-model="draftLicenseTier" class="owner-input">
              <option value="COMMUNITY">{{ t('owner.venues.tierCommunity') }}</option>
              <option value="COMMERCIAL_ROOM">{{ t('owner.venues.tierCommercial') }}</option>
              <option value="TOURNAMENT_PRO">{{ t('owner.venues.tierPro') }}</option>
              <option value="ENTERPRISE_MULTI">{{ t('owner.venues.tierEnterprise') }}</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.subscriptionStatus') }}</label>
            <select v-model="draftSubscriptionStatus" class="owner-input">
              <option value="ACTIVE">ACTIVE</option>
              <option value="TRIAL">TRIAL</option>
              <option value="DUE">DUE</option>
              <option value="PAST_DUE">PAST_DUE</option>
              <option value="LIFETIME">LIFETIME</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.monthlyFee') }}</label>
            <input v-model.number="draftMonthlyFee" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.defaultTdFee') }}</label>
            <input v-model.number="draftTdFee" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.adSplit') }}</label>
            <input v-model.number="draftAdSplit" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.leagueSuite') }}</label>
            <select v-model="draftLeagueEnabled" class="owner-input">
              <option :value="true">{{ t('owner.venues.leagueEnabledOpt') }}</option>
              <option :value="false">{{ t('owner.venues.leagueDisabledOpt') }}</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">{{ t('owner.venues.leagueKit') }}</label>
            <select v-model="draftLeagueKitId" class="owner-input">
              <option v-for="kit in availableLeagueKits" :key="kit.id" :value="kit.id">
                {{ kit.name }} ({{ kit.shortLabel }})
              </option>
            </select>
          </div>
          <div class="owner-form-group">
            <label for="venue-default-display-locale" class="owner-label">{{ t('owner.venues.defaultDisplayLocale') }}</label>
            <select id="venue-default-display-locale" v-model="draftDisplayLocale" class="owner-input" style="min-height: 44px;">
              <option value="en">{{ t('owner.venues.localeEnglish') }}</option>
              <option value="es">{{ t('owner.venues.localeSpanish') }}</option>
            </select>
          </div>
        </div>
        <div class="owner-form-group" style="margin-top: 10px;">
          <label class="owner-label">{{ t('owner.venues.operationalNotes') }}</label>
          <textarea v-model="draftNotes" class="owner-input" style="min-height: 80px; padding: 10px; resize: vertical;" :placeholder="t('owner.venues.operationalNotesPlaceholder')"></textarea>
        </div>
      </div>

      <OwnerVenueOverviewPanel v-else-if="activeVenue" :venue="activeVenue" :copied-wifi="copiedWifi" @copy-wifi="copyWifiCredentials" />
    </template>

    <OwnerVenueTablesPanel v-else-if="venueSubTab === 'tables' && activeVenue" :venue="activeVenue" @update-tables="handleUpdateTables" />
    <OwnerVenueLicenseCard v-else-if="venueSubTab === 'billing'" />
    <OwnerNewVenueModal :is-open="showNewVenueModal" @close="showNewVenueModal = false" />
  </div>
</template>
