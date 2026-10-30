<script setup lang="ts">
/**
 * @file OwnerVenuesTab.vue
 * @description Venue Profile CRM and Table Fleet inventory inspector.
 * Allows operators to manage facility contact details, Wi-Fi credentials,
 * broadcast channel vanity slugs, and physical table allocations.
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { setOwnChannelId } from '../../services/syncChannel';
import { reconnectSyncChannel } from '../../services/syncService';
import type { VenueTableItem, CommercialLicenseTier, VenueSubscriptionStatus } from '../../types/owner';
import { Building2, Wifi, Copy, Plus, Trash2, CheckCircle2, Tv, DollarSign, Shield } from 'lucide-vue-next';

const ownerStore = useOwnerStore();

const activeVenue = computed(() => ownerStore.activeVenue);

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
  draftMonthlyFee.value = activeVenue.value.monthlyFee ?? 42;
  draftTdFee.value = activeVenue.value.tdAdminFeeDefault ?? 5;
  draftAdSplit.value = activeVenue.value.adRevSharePercent ?? 50;
  draftNotes.value = activeVenue.value.notes || '';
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

async function addTable(): Promise<void> {
  if (!activeVenue.value) return;
  const currentTables = [...activeVenue.value.tableInventory];
  const nextNumber = currentTables.length > 0 ? Math.max(...currentTables.map((t) => t.tableNumber)) + 1 : 1;
  const newTable: VenueTableItem = {
    id: `tbl-inv-${Date.now().toString(36)}`,
    tableNumber: nextNumber,
    name: `Table ${nextNumber}`,
    size: '9ft',
    model: 'Diamond Pro-Am',
    isAvailable: true,
  };
  currentTables.push(newTable);
  await ownerStore.updateVenue(activeVenue.value.id, { tableInventory: currentTables });
}

async function removeTable(tableId: string): Promise<void> {
  if (!activeVenue.value) return;
  const currentTables = activeVenue.value.tableInventory.filter((t) => t.id !== tableId);
  await ownerStore.updateVenue(activeVenue.value.id, { tableInventory: currentTables });
}

async function toggleTableAvailability(table: VenueTableItem): Promise<void> {
  if (!activeVenue.value) return;
  const currentTables = activeVenue.value.tableInventory.map((t) =>
    t.id === table.id ? { ...t, isAvailable: !t.isAvailable } : t
  );
  await ownerStore.updateVenue(activeVenue.value.id, { tableInventory: currentTables });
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
    <!-- Top Action Row -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">
          {{ activeVenue ? activeVenue.name : 'No Active Venue' }}
        </h2>
        <div style="display: flex; gap: 8px; align-items: center; margin-top: 4px;">
          <span class="owner-brand-badge">{{ activeVenue?.licenseTier || 'COMMUNITY' }}</span>
          <span style="font-size: 13px; color: #94a3b8;">
            Broadcast Slug: <strong style="color: #60a5fa;">#{{ activeVenue?.slug }}</strong>
          </span>
        </div>
      </div>

      <div style="display: flex; gap: 10px;">
        <button
          v-if="!isEditing"
          type="button"
          class="owner-btn owner-btn-secondary"
          @click="startEditing"
        >
          Edit Venue Profile
        </button>
        <button
          v-else
          type="button"
          class="owner-btn owner-btn-primary"
          @click="saveEditing"
        >
          Save Changes
        </button>
        <button
          v-if="isEditing"
          type="button"
          class="owner-btn owner-btn-secondary"
          @click="cancelEditing"
        >
          Cancel
        </button>
        <button
          type="button"
          class="owner-btn owner-btn-amber"
          @click="showNewVenueModal = true"
        >
          <Plus :size="16" /> + Add New Venue
        </button>
      </div>
    </div>

    <!-- Edit Form Overlay or Inspector View -->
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
            <option value="COMMUNITY">COMMUNITY (Free up to 4 tables)</option>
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

    <!-- Active Profile Details -->
    <div v-else class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title"><Building2 :size="18" /> Operational Intel</h3>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Address</div>
          <div style="font-size: 14px; font-weight: 600; margin-top: 4px;">{{ activeVenue?.address || 'Not specified' }}</div>
        </div>
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Primary Contact</div>
          <div style="font-size: 14px; font-weight: 600; margin-top: 4px;">
            {{ activeVenue?.contactName || 'None' }} 
            <span v-if="activeVenue?.contactPhone" style="color: #94a3b8; font-size: 13px;">({{ activeVenue.contactPhone }})</span>
          </div>
        </div>
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Wi-Fi Network</div>
          <div style="font-size: 14px; font-weight: 600; margin-top: 4px; display: flex; align-items: center; gap: 8px;">
            <Wifi :size="16" color="#3b82f6" />
            <span>{{ activeVenue?.wifiSsid || 'None' }}</span>
            <button
              v-if="activeVenue?.wifiSsid"
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-height: 28px; padding: 0 8px; font-size: 11px;"
              @click="copyWifiCredentials"
            >
              <Copy :size="12" /> {{ copiedWifi ? 'Copied!' : 'Copy' }}
            </button>
          </div>
        </div>
      </div>
      <div v-if="activeVenue?.notes" style="margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.06); font-size: 13px; color: #cbd5e1;">
        <strong style="color: #94a3b8;">Notes:</strong> {{ activeVenue.notes }}
      </div>
    </div>

    <!-- Table Inventory Fleet -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title">
          Physical Table Fleet ({{ activeVenue?.tableInventory.length || 0 }} Tables)
        </h3>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 36px; padding: 0 12px; font-size: 12px;"
          @click="addTable"
        >
          <Plus :size="14" /> + Add Table
        </button>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px;">
        <div
          v-for="table in activeVenue?.tableInventory"
          :key="table.id"
          style="background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 12px; display: flex; justify-content: space-between; align-items: center;"
        >
          <div>
            <div style="font-weight: 800; font-size: 14px; display: flex; align-items: center; gap: 6px;">
              <span>Table {{ table.tableNumber }}</span>
              <span style="font-size: 11px; background: rgba(59, 130, 246, 0.2); color: #60a5fa; padding: 2px 6px; border-radius: 4px;">
                {{ table.size }}
              </span>
            </div>
            <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">
              {{ table.model || 'Standard Pool Table' }}
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 8px;">
            <button
              type="button"
              class="owner-btn"
              :class="table.isAvailable ? 'owner-btn-secondary' : 'owner-btn-amber'"
              style="min-height: 32px; padding: 0 10px; font-size: 11px;"
              @click="toggleTableAvailability(table)"
            >
              {{ table.isAvailable ? 'Active' : 'Closed' }}
            </button>
            <button
              type="button"
              class="owner-tab-btn"
              style="min-height: 32px; padding: 0 6px; color: #ef4444;"
              @click="removeTable(table.id)"
              aria-label="Delete table"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Commercial License & Revenue Terms -->
    <div class="owner-card">
      <div class="owner-card-header">
        <h3 class="owner-card-title">
          <DollarSign :size="18" /> Commercial License &amp; Revenue Terms
        </h3>
        <span
          class="owner-badge"
          :class="activeVenue?.subscriptionStatus === 'ACTIVE' || activeVenue?.subscriptionStatus === 'LIFETIME' ? 'owner-badge-emerald' : 'owner-badge-amber'"
        >
          {{ activeVenue?.subscriptionStatus || 'ACTIVE' }}
        </span>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;">
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">License Tier</div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #f8fafc;">{{ activeVenue?.licenseTier || 'COMMERCIAL_ROOM' }}</div>
        </div>
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">License Key</div>
          <div style="font-size: 13px; font-family: monospace; font-weight: 600; margin-top: 4px; color: #60a5fa;">{{ activeVenue?.licenseKey || 'TR-UNASSIGNED' }}</div>
        </div>
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Monthly SaaS Rate</div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #34d399;">${{ activeVenue?.monthlyFee ?? 42 }}/mo</div>
        </div>
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Default TD Fee / Ad Split</div>
          <div style="font-size: 14px; font-weight: 700; margin-top: 4px; color: #fbbf24;">${{ activeVenue?.tdAdminFeeDefault ?? 5 }} TD • {{ activeVenue?.adRevSharePercent ?? 50 }}% Ad Share</div>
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
            <div style="font-size: 14px; font-weight: 800; color: #f8fafc;">Hardware &amp; Stock ({{ ownerStore.activeVenueHardware.length }} Deployed • {{ ownerStore.inStockHardware.length }} Stock)</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">Warehouse stick inventory &amp; venue TV dongles</div>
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
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">SaaS ledger, TD fees &amp; ad revenue</div>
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
            <div style="font-size: 11px; color: #94a3b8; font-weight: 500;">Operator PIN &amp; JSON snapshot export</div>
          </div>
        </button>
      </div>
    </div>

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
          <button type="button" class="owner-btn owner-btn-secondary" @click="showNewVenueModal = false">
            Cancel
          </button>
          <button type="button" class="owner-btn owner-btn-primary" @click="handleCreateVenue">
            <CheckCircle2 :size="16" /> Create Venue
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

