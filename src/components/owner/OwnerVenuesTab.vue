<script setup lang="ts">
/**
 * @file OwnerVenuesTab.vue
 * @description Venue Profile CRM and Table Fleet inspector with tabbed sub-navigation:
 * 1) Overview (Facility & Contact + Network & League)
 * 2) Tables (Interactive Table Fleet editor)
 * 3) Billing & Kits (Commercial License, Addons & Console Shortcuts)
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { setOwnChannelId } from '../../services/syncChannel';
import { reconnectSyncChannel } from '../../services/syncService';
import type { VenueTableItem, CommercialLicenseTier, VenueSubscriptionStatus } from '../../types/owner';
import { Building2, Plus, CheckCircle2, LayoutGrid, Sliders, ChevronDown, ChevronRight, Star } from 'lucide-vue-next';
import { listLeagueKits } from '../../leagues';
import OwnerVenueLicenseCard from './OwnerVenueLicenseCard.vue';
import OwnerAllVenuesTable from './OwnerAllVenuesTable.vue';
import OwnerVenueOverviewPanel from './OwnerVenueOverviewPanel.vue';
import OwnerVenueTablesPanel from './OwnerVenueTablesPanel.vue';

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

// Local draft for editing active venue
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
const availableLeagueKits = computed(() => listLeagueKits());
const draftMonthlyFee = ref<number>(42);
const draftTdFee = ref<number>(5);
const draftAdSplit = ref<number>(50);
const draftNotes = ref('');

// Draft for new venue creation
const newVenueName = ref('');
const newVenueSlug = ref('');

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

async function handleCreateVenue(): Promise<void> {
  if (!newVenueName.value.trim()) return;
  const slug = newVenueSlug.value.trim().toLowerCase() || newVenueName.value.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const created = await ownerStore.createVenue({
    name: newVenueName.value.trim(),
    slug,
  });
  ownerStore.setActiveVenue(created.id);
  newVenueName.value = '';
  newVenueSlug.value = '';
  showNewVenueModal.value = false;
}
</script>

<template>
  <div>
    <!-- Compact Venue Switcher & Pinned Favorites Bar -->
    <div class="owner-card" style="padding: 12px 16px; margin-bottom: 16px;">
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 44px; padding: 0 14px;"
            :aria-expanded="isDirectoryOpen"
            @click="isDirectoryOpen = !isDirectoryOpen"
          >
            <component :is="isDirectoryOpen ? ChevronDown : ChevronRight" :size="16" />
            <span>Directory ({{ ownerStore.venues.length }} Venues)</span>
          </button>

          <button
            v-for="pv in pinnedVenues"
            :key="pv.id"
            type="button"
            class="owner-btn"
            :class="pv.id === ownerStore.activeVenueId ? 'owner-btn-primary' : 'owner-btn-secondary'"
            style="min-height: 44px; padding: 0 12px; font-size: 12px;"
            @click="handleSelectVenue(pv.id)"
          >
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
          {{ activeVenue ? activeVenue.name : 'No Active Venue' }}
        </h2>
        <div style="display: flex; gap: 8px; align-items: center; margin-top: 4px; flex-wrap: wrap;">
          <span class="owner-brand-badge">{{ activeVenue?.licenseTier || 'COMMUNITY' }}</span>
          <span style="font-size: 13px; color: #94a3b8;">
            Broadcast Slug: <strong style="color: #60a5fa;">#{{ activeVenue?.slug }}</strong>
          </span>
        </div>
      </div>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button
          v-if="!isEditing"
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="startEditing"
        >
          Edit Venue Profile
        </button>
        <button
          v-else
          type="button"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px;"
          @click="saveEditing"
        >
          Save Changes
        </button>
        <button
          v-if="isEditing"
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px;"
          @click="cancelEditing"
        >
          Cancel
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          style="min-height: 44px;"
          @click="showNewVenueModal = true"
        >
          <Plus :size="16" /> Add New Venue
        </button>
      </div>
    </div>

    <!-- Venue Details Sub-Navigation Tabs -->
    <div
      v-if="activeVenue"
      role="tablist"
      aria-label="Venue detail sections"
      style="display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap;"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="venueSubTab === 'overview'"
        class="owner-btn"
        :class="venueSubTab === 'overview' ? 'owner-btn-primary' : 'owner-btn-secondary'"
        style="min-height: 44px; padding: 0 16px;"
        @click="venueSubTab = 'overview'"
      >
        <Building2 :size="15" /> Overview
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="venueSubTab === 'tables'"
        class="owner-btn"
        :class="venueSubTab === 'tables' ? 'owner-btn-primary' : 'owner-btn-secondary'"
        style="min-height: 44px; padding: 0 16px;"
        @click="venueSubTab = 'tables'"
      >
        <LayoutGrid :size="15" /> Tables ({{ activeVenue.tableInventory.length }})
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="venueSubTab === 'billing'"
        class="owner-btn"
        :class="venueSubTab === 'billing' ? 'owner-btn-primary' : 'owner-btn-secondary'"
        style="min-height: 44px; padding: 0 16px;"
        @click="venueSubTab = 'billing'"
      >
        <Sliders :size="15" /> Billing &amp; Kits
      </button>
    </div>

    <!-- Tab 1: Overview (Edit Form or 2-Card Read View) -->
    <template v-if="venueSubTab === 'overview'">
      <div v-if="isEditing" class="owner-card">
        <div class="owner-card-header">
          <h3 class="owner-card-title"><Building2 :size="18" /> Edit Facility Profile</h3>
        </div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px;">
          <div class="owner-form-group">
            <label class="owner-label">Venue Name</label>
            <input v-model="draftName" class="owner-input" placeholder="e.g. Corner Pocket Tavern" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Channel Slug</label>
            <input v-model="draftSlug" class="owner-input" placeholder="e.g. corner-pocket" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Physical Address</label>
            <input v-model="draftAddress" class="owner-input" placeholder="e.g. 100 Main St, Chicago, IL" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Primary Contact / Manager</label>
            <input v-model="draftContactName" class="owner-input" placeholder="e.g. John Doe (Owner)" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Contact Phone</label>
            <input v-model="draftContactPhone" class="owner-input" placeholder="e.g. (312) 555-0123" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Contact Email</label>
            <input v-model="draftContactEmail" class="owner-input" placeholder="e.g. contact@venue.com" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Venue Wi-Fi SSID</label>
            <input v-model="draftWifiSsid" class="owner-input" placeholder="e.g. BarGuest_5G" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Venue Wi-Fi Password</label>
            <input v-model="draftWifiPassword" class="owner-input" placeholder="e.g. secretpassword" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Commercial License Tier</label>
            <select v-model="draftLicenseTier" class="owner-input">
              <option value="COMMUNITY">COMMUNITY (Free up to 16 players / 4 tables)</option>
              <option value="COMMERCIAL_ROOM">COMMERCIAL_ROOM ($42/mo Pro)</option>
              <option value="TOURNAMENT_PRO">TOURNAMENT_PRO ($68/mo Full Hall)</option>
              <option value="ENTERPRISE_MULTI">ENTERPRISE_MULTI ($115/mo Fleet)</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Subscription Status</label>
            <select v-model="draftSubscriptionStatus" class="owner-input">
              <option value="ACTIVE">ACTIVE</option>
              <option value="TRIAL">TRIAL</option>
              <option value="DUE">DUE</option>
              <option value="PAST_DUE">PAST_DUE</option>
              <option value="LIFETIME">LIFETIME</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Monthly SaaS Fee ($)</label>
            <input v-model.number="draftMonthlyFee" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Default TD Admin Fee ($)</label>
            <input v-model.number="draftTdFee" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Local Ad Revenue Split (%)</label>
            <input v-model.number="draftAdSplit" type="number" class="owner-input" />
          </div>
          <div class="owner-form-group">
            <label class="owner-label">League Night Suite (#league)</label>
            <select v-model="draftLeagueEnabled" class="owner-input">
              <option :value="true">ENABLED (Paid League Tier / Sanctuary)</option>
              <option :value="false">DISABLED (Tournament Only)</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Associated League Rule Kit</label>
            <select v-model="draftLeagueKitId" class="owner-input">
              <option v-for="kit in availableLeagueKits" :key="kit.id" :value="kit.id">
                {{ kit.name }} ({{ kit.shortLabel }})
              </option>
            </select>
          </div>
        </div>
        <div class="owner-form-group" style="margin-top: 10px;">
          <label class="owner-label">Operational Notes</label>
          <textarea
            v-model="draftNotes"
            class="owner-input"
            style="min-height: 80px; padding: 10px; resize: vertical;"
            placeholder="Door codes, shift hours, maintenance notes..."
          ></textarea>
        </div>
      </div>

      <OwnerVenueOverviewPanel
        v-else-if="activeVenue"
        :venue="activeVenue"
        :copied-wifi="copiedWifi"
        @copy-wifi="copyWifiCredentials"
      />
    </template>

    <!-- Tab 2: Tables Fleet Editor -->
    <OwnerVenueTablesPanel
      v-else-if="venueSubTab === 'tables' && activeVenue"
      :venue="activeVenue"
      @update-tables="handleUpdateTables"
    />

    <!-- Tab 3: Billing, Addons & Console Modules -->
    <OwnerVenueLicenseCard v-else-if="venueSubTab === 'billing'" />

    <!-- New Venue Modal -->
    <div v-if="showNewVenueModal" class="owner-pin-overlay">
      <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">Create New Venue Profile</h3>
        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Venue / Bar Name</label>
          <input v-model="newVenueName" class="owner-input" placeholder="e.g. Southside Billiards" />
        </div>
        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Channel Vanity Slug</label>
          <input v-model="newVenueSlug" class="owner-input" placeholder="e.g. southside-billiards" />
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
          <button type="button" class="owner-btn owner-btn-secondary" style="min-height: 44px;" @click="showNewVenueModal = false">
            Cancel
          </button>
          <button type="button" class="owner-btn owner-btn-primary" style="min-height: 44px;" @click="handleCreateVenue">
            <CheckCircle2 :size="16" /> Create Venue
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
