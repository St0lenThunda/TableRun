<script setup lang="ts">
/**
 * @file OwnerHardwareTab.vue
 * @description Hardware Fleet & Warehouse Stock Inventory Manager for Bar TV media sticks.
 * Tracks unassigned sticks in warehouse/trunk stock alongside units deployed in venues,
 * supporting 1-click venue deployment, stock recall, pre-flash readiness, and pairing PINs.
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { useOwnerStickSync } from '../../composables/useOwnerStickSync';
import { generatePairingPin } from '../../services/syncChannel';
import { getOwnerRelayToken, setOwnerRelayToken } from '../../services/stickService';
import OwnerStickStatusStrip from './OwnerStickStatusStrip.vue';
import OwnerStickBatchModal from './OwnerStickBatchModal.vue';
import OwnerStickLabelSheet from './OwnerStickLabelSheet.vue';
import OwnerStickSecurityModal from './OwnerStickSecurityModal.vue';
import type { HardwareDevice, HardwareDeviceType, KioskBrowserType, HardwareStockStatus } from '../../types/owner';
import { Tv, Package, Plus, Trash2, RefreshCw, CheckCircle2, ArrowUpRight, RotateCcw, Sparkles } from 'lucide-vue-next';

const ownerStore = useOwnerStore();
// Polls the relay while this tab is open so sticks show live ONLINE / boot / resolution info
const stickSync = useOwnerStickSync({ poll: true });

const activeVenueHardware = computed(() => ownerStore.activeVenueHardware);
const inStockHardware = computed(() => ownerStore.inStockHardware);
const metrics = computed(() => ownerStore.hardwareInventoryMetrics);

const showAddModal = ref(false);
// Self-aware stick dialogs: batch mint, box-label QR sheet, per-stick codes & remote lock
const showBatchModal = ref(false);
const labelDevices = ref<HardwareDevice[] | null>(null);
const securityDeviceId = ref<string | null>(null);

/** After minting, close the mint dialog and show the printable label sheet. */
function handleBatchMinted(devices: HardwareDevice[]): void {
  showBatchModal.value = false;
  labelDevices.value = devices;
}
const draftStatus = ref<HardwareStockStatus>('IN_STOCK');
const draftName = ref('');
const draftType = ref<HardwareDeviceType>('ONN_GOOGLE_TV');
const draftScreen = ref('');
const draftSerial = ref('');
const draftUnitCost = ref<number>(20);
const draftPreconfigured = ref<boolean>(true);
const draftBrowser = ref<KioskBrowserType>('TV_BRO');
const draftFeed = ref<'TOURNAMENT' | 'LEAGUE' | 'AUTO'>('AUTO');
const draftOverscan = ref<'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE'>('MINIMAL');
const draftNotes = ref('');

function openModal(mode: HardwareStockStatus): void {
  draftStatus.value = mode;
  const nextNum = ownerStore.hardwareList.length + 1;
  draftSerial.value = `TR-STICK-${String(nextNum).padStart(3, '0')}`;
  if (mode === 'IN_STOCK') {
    draftName.value = `onn. 4K Stock Unit #${nextNum}`;
    draftScreen.value = 'Trunk Kit / Ready to Deploy';
    draftPreconfigured.value = true;
    draftFeed.value = 'AUTO';
  } else {
    draftName.value = '';
    draftScreen.value = '';
    draftPreconfigured.value = true;
    draftFeed.value = 'TOURNAMENT';
  }
  draftUnitCost.value = 20;
  draftNotes.value = '';
  showAddModal.value = true;
}

async function handleAddDevice(): Promise<void> {
  if (!draftName.value.trim()) return;

  const isStock = draftStatus.value === 'IN_STOCK';
  await ownerStore.createHardwareDevice({
    venueId: isStock ? 'IN_STOCK' : ownerStore.activeVenueId,
    status: draftStatus.value,
    name: draftName.value.trim(),
    deviceType: draftType.value,
    assignedScreen: draftScreen.value.trim() || (isStock ? 'Warehouse / Trunk Stock' : 'Bar Overhead TV'),
    serialNumber: draftSerial.value.trim() || undefined,
    unitCost: draftUnitCost.value || 20,
    preconfigured: draftPreconfigured.value,
    kioskBrowser: draftBrowser.value,
    defaultFeed: draftFeed.value,
    overscanMode: draftOverscan.value,
    notes: draftNotes.value.trim(),
  });

  showAddModal.value = false;
}

async function togglePreconfigured(device: HardwareDevice): Promise<void> {
  const nextState = !device.preconfigured;
  await ownerStore.updateHardwareDevice(device.id, {
    preconfigured: nextState,
    assignedScreen: nextState ? 'Trunk Kit / Ready to Deploy' : 'Warehouse Shelf (Factory Sealed)',
  });
}

async function handleDeployToActiveVenue(device: HardwareDevice): Promise<void> {
  // assignStickToVenue also arms the 35-day lease; pushControl beams the venue to the stick
  await ownerStore.assignStickToVenue(device.id, ownerStore.activeVenueId, {
    screenName: `${ownerStore.activeVenue?.name || 'Venue'} Overhead TV`,
    defaultFeed: device.defaultFeed,
    overscanMode: device.overscanMode,
  });
  await stickSync.pushControl(device.id);
}

async function handleReturnToStock(device: HardwareDevice): Promise<void> {
  await ownerStore.returnStickToStock(device.id);
  // Clears the assignment on the relay so the stick falls back to its scan-to-claim screen
  await stickSync.pushControl(device.id);
}

async function cycleDeviceFeed(device: HardwareDevice): Promise<void> {
  const nextFeed: 'TOURNAMENT' | 'LEAGUE' | 'AUTO' =
    device.defaultFeed === 'TOURNAMENT' ? 'LEAGUE' : device.defaultFeed === 'LEAGUE' ? 'AUTO' : 'TOURNAMENT';
  await ownerStore.updateHardwareDevice(device.id, { defaultFeed: nextFeed });
}

async function cycleDeviceOverscan(device: HardwareDevice): Promise<void> {
  const sequence: ('AUTO' | 'NONE' | 'MINIMAL' | 'SAFE')[] = ['AUTO', 'MINIMAL', 'SAFE', 'NONE'];
  const currentIndex = sequence.indexOf(device.overscanMode);
  const nextMode = sequence[(currentIndex + 1) % sequence.length];
  await ownerStore.updateHardwareDevice(device.id, { overscanMode: nextMode });
}

async function regeneratePairingPin(device: HardwareDevice): Promise<void> {
  const newPin = generatePairingPin();
  await ownerStore.updateHardwareDevice(device.id, { pairingPin: newPin });
}

const ownerRelayToken = ref(getOwnerRelayToken());

function saveOwnerRelayToken(): void {
  setOwnerRelayToken(ownerRelayToken.value);
}

async function removeDevice(deviceId: string): Promise<void> {
  await ownerStore.deleteHardwareDevice(deviceId);
}
</script>

<template>
  <div>
    <!-- Top Inventory KPI Strip -->
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; flex-wrap: wrap;">
      <label style="font-size: 12px; color: #94a3b8; font-weight: 600;">
        Owner Relay Secret
        <input
          v-model="ownerRelayToken"
          type="password"
          class="owner-input"
          placeholder="TABLERUN_OWNER_SECRET (session only)"
          style="margin-left: 6px; min-width: 240px;"
          @change="saveOwnerRelayToken"
        />
      </label>
    </div>
    <div class="owner-kpi-grid">
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">In Stock (Unassigned)</span>
        <span class="owner-kpi-value emerald">{{ metrics.inStockCount }} Units</span>
        <span class="owner-kpi-sub">{{ metrics.preconfiguredStockCount }} pre-flashed &amp; ready in trunk</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">Deployed at {{ ownerStore.activeVenue?.name }}</span>
        <span class="owner-kpi-value blue">{{ activeVenueHardware.length }} Units</span>
        <span class="owner-kpi-sub">{{ metrics.deployedCount }} deployed across all venues</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">Total Hardware Fleet</span>
        <span class="owner-kpi-value">{{ metrics.totalUnits }} Sticks</span>
        <span class="owner-kpi-sub">Walmart onn. 4K &amp; Fire TV fleet</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">Stock Hardware Value</span>
        <span class="owner-kpi-value amber">${{ metrics.stockValue }}</span>
        <span class="owner-kpi-sub">~$20 unit acquisition cost</span>
      </div>
    </div>

    <!-- Section 1: Warehouse & Trunk Stock (Not in Venues) -->
    <div class="owner-card">
      <div class="owner-card-header">
        <div>
          <h3 class="owner-card-title">
            <Package :size="18" color="#34d399" /> Warehouse &amp; Trunk Stock ({{ inStockHardware.length }} Available)
          </h3>
          <p style="font-size: 12px; color: #94a3b8; margin: 4px 0 0 0;">
            Unassigned media sticks on hand in warehouse or trunk inventory, ready for venue deployment.
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="owner-btn owner-btn-amber"
            @click="showBatchModal = true"
          >
            <Sparkles :size="16" /> Batch Mint
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-primary"
            @click="openModal('IN_STOCK')"
          >
            <Plus :size="16" /> + Add Stick to Stock
          </button>
        </div>
      </div>

      <div v-if="inStockHardware.length === 0" style="text-align: center; padding: 24px 16px; color: #94a3b8; font-size: 13px;">
        No media sticks currently in unassigned stock. Click <strong>+ Add Stick to Stock</strong> when you pick up a new batch.
      </div>

      <div v-else style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px;">
        <div
          v-for="stick in inStockHardware"
          :key="stick.id"
          style="background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(52, 211, 153, 0.25); border-radius: 10px; padding: 14px; display: flex; flex-direction: column; justify-content: space-between;"
        >
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
              <div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 15px; font-weight: 800; color: #f8fafc;">{{ stick.name }}</span>
                  <span
                    v-if="stick.serialNumber"
                    style="font-family: monospace; font-size: 11px; color: #60a5fa; background: rgba(59, 130, 246, 0.15); padding: 2px 6px; border-radius: 4px;"
                  >
                    {{ stick.serialNumber }}
                  </span>
                </div>
                <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">
                  {{ stick.deviceType }} • Cost: ${{ stick.unitCost ?? 20 }}
                </div>
              </div>
              <button
                type="button"
                class="owner-tab-btn"
                style="min-height: 32px; padding: 0 6px; color: #ef4444;"
                @click="removeDevice(stick.id)"
                aria-label="Delete stock stick"
              >
                <Trash2 :size="14" />
              </button>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(30, 41, 59, 0.55); border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; font-size: 12px;">
              <div>
                <span style="color: #94a3b8;">Pre-Configured Status:</span>
                <div style="font-weight: 700; margin-top: 2px;" :style="{ color: stick.preconfigured ? '#34d399' : '#fbbf24' }">
                  {{ stick.preconfigured ? '✓ Flashed & Ready' : '• Factory Sealed Box' }}
                </div>
              </div>
              <button
                type="button"
                class="owner-btn owner-btn-secondary"
                style="min-height: 32px; padding: 0 10px; font-size: 11px;"
                @click="togglePreconfigured(stick)"
              >
                {{ stick.preconfigured ? 'Mark Sealed' : 'Mark Flashed' }}
              </button>
            </div>

            <OwnerStickStatusStrip :device="stick" @security="securityDeviceId = $event.id" @label="labelDevices = [$event]" />

            <div style="display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; margin-bottom: 8px;">
              <span>Pre-Assigned PIN: <strong style="font-family: monospace; color: #f59e0b;">{{ stick.pairingPin || 'None' }}</strong></span>
              <span>Browser: <strong style="color: #e2e8f0;">{{ stick.kioskBrowser }}</strong></span>
            </div>

            <div v-if="stick.notes" style="font-size: 12px; color: #94a3b8; margin-bottom: 10px;">
              {{ stick.notes }}
            </div>
          </div>

          <button
            type="button"
            class="owner-btn owner-btn-amber"
            style="width: 100%; justify-content: center; margin-top: 6px;"
            @click="handleDeployToActiveVenue(stick)"
          >
            <ArrowUpRight :size="16" /> Deploy to {{ ownerStore.activeVenue?.name }}
          </button>
        </div>
      </div>
    </div>

    <!-- Section 2: Deployed at Active Venue -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin: 24px 0 14px 0; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 18px; font-weight: 800; margin: 0;">
          Deployed at {{ ownerStore.activeVenue?.name }} ({{ activeVenueHardware.length }})
        </h2>
        <p style="font-size: 12px; color: #94a3b8; margin: 2px 0 0 0;">
          Active streaming sticks plugged into overhead TVs at this venue.
        </p>
      </div>

      <button
        type="button"
        class="owner-btn owner-btn-secondary"
        @click="openModal('DEPLOYED')"
      >
        <Plus :size="16" /> + Provision Directly to Venue
      </button>
    </div>

    <div
      v-if="activeVenueHardware.length === 0"
      class="owner-card"
      style="text-align: center; padding: 36px 20px;"
    >
      <Tv :size="40" color="#64748b" style="margin-bottom: 10px;" />
      <h3 style="font-size: 15px; font-weight: 700; margin: 0 0 6px 0;">No TV Sticks Deployed at {{ ownerStore.activeVenue?.name }}</h3>
      <p style="font-size: 13px; color: #94a3b8; max-width: 420px; margin: 0 auto;">
        Click <strong>Deploy to {{ ownerStore.activeVenue?.name }}</strong> on any warehouse stock unit above, or provision a new stick directly.
      </p>
    </div>

    <div v-else style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px;">
      <div
        v-for="device in activeVenueHardware"
        :key="device.id"
        class="owner-card"
        style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between;"
      >
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <div style="background: rgba(59, 130, 246, 0.2); padding: 10px; border-radius: 8px;">
                <Tv :size="20" color="#60a5fa" />
              </div>
              <div>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <h3 style="font-size: 15px; font-weight: 800; margin: 0;">{{ device.name }}</h3>
                  <span
                    v-if="device.serialNumber"
                    style="font-family: monospace; font-size: 10px; color: #94a3b8; background: rgba(255,255,255,0.06); padding: 2px 5px; border-radius: 4px;"
                  >
                    {{ device.serialNumber }}
                  </span>
                </div>
                <span style="font-size: 12px; color: #94a3b8;">{{ device.deviceType }}</span>
              </div>
            </div>

            <button
              type="button"
              class="owner-tab-btn"
              style="min-height: 32px; padding: 0 6px; color: #ef4444;"
              @click="removeDevice(device.id)"
              aria-label="Remove hardware device"
            >
              <Trash2 :size="14" />
            </button>
          </div>

          <div style="background: rgba(30, 41, 59, 0.5); border-radius: 6px; padding: 8px 12px; margin-bottom: 12px;">
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Assigned TV</div>
            <div style="font-size: 13px; font-weight: 600; color: #f1f5f9; margin-top: 2px;">
              {{ device.assignedScreen }}
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; margin-bottom: 12px;">
            <div>
              <span style="color: #94a3b8;">Pairing PIN:</span>
              <div style="font-family: monospace; font-size: 14px; font-weight: 800; color: #f59e0b; display: flex; align-items: center; gap: 6px;">
                <span>{{ device.pairingPin || 'None' }}</span>
                <button
                  type="button"
                  style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 0;"
                  @click="regeneratePairingPin(device)"
                  title="Generate new PIN"
                >
                  <RefreshCw :size="12" />
                </button>
              </div>
            </div>

            <div>
              <span style="color: #94a3b8;">Kiosk Browser:</span>
              <div style="font-weight: 700; color: #e2e8f0;">{{ device.kioskBrowser }}</div>
            </div>
          </div>

          <OwnerStickStatusStrip :device="device" @security="securityDeviceId = $event.id" @label="labelDevices = [$event]" />

          <div v-if="device.notes" style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">
            <strong>Notes:</strong> {{ device.notes }}
          </div>
        </div>

        <div style="display: flex; gap: 8px; border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 12px; margin-top: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="flex: 1; min-height: 36px; font-size: 11px; padding: 0 8px;"
            @click="cycleDeviceFeed(device)"
          >
            Feed: <strong style="color: #60a5fa; margin-left: 4px;">{{ device.defaultFeed }}</strong>
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="flex: 1; min-height: 36px; font-size: 11px; padding: 0 8px;"
            @click="cycleDeviceOverscan(device)"
          >
            Safe: <strong style="color: #34d399; margin-left: 4px;">{{ device.overscanMode }}</strong>
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 36px; font-size: 11px; padding: 0 10px; color: #fbbf24;"
            @click="handleReturnToStock(device)"
            title="Recall stick to warehouse stock"
          >
            <RotateCcw :size="13" /> To Stock
          </button>
        </div>
      </div>
    </div>

    <!-- Self-aware stick dialogs -->
    <OwnerStickBatchModal v-if="showBatchModal" @close="showBatchModal = false" @minted="handleBatchMinted" />
    <OwnerStickLabelSheet
      v-if="labelDevices"
      :devices="labelDevices"
      :title="labelDevices.length > 1 ? `Box Labels (${labelDevices.length} sticks)` : 'Box Label'"
      @close="labelDevices = null"
    />
    <OwnerStickSecurityModal v-if="securityDeviceId" :device-id="securityDeviceId" @close="securityDeviceId = null" />

    <!-- Add / Provision Stick Modal -->
    <div v-if="showAddModal" class="owner-pin-overlay">
      <div class="owner-pin-card" style="max-width: 460px; text-align: left;">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">
          {{ draftStatus === 'IN_STOCK' ? 'Add Media Stick to Warehouse Stock' : 'Provision Stick to Venue' }}
        </h3>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
          <div class="owner-form-group">
            <label class="owner-label">Allocation</label>
            <select v-model="draftStatus" class="owner-input">
              <option value="IN_STOCK">Warehouse / Trunk Stock</option>
              <option value="DEPLOYED">Deployed at {{ ownerStore.activeVenue?.name }}</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Asset Tag / Serial</label>
            <input v-model="draftSerial" class="owner-input" placeholder="TR-STICK-005" />
          </div>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Device Nickname</label>
          <input v-model="draftName" class="owner-input" placeholder="e.g. onn. 4K Stock Unit #5" />
        </div>

        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 10px; width: 100%;">
          <div class="owner-form-group">
            <label class="owner-label">Hardware Model</label>
            <select v-model="draftType" class="owner-input">
              <option value="ONN_GOOGLE_TV">Walmart onn. Google TV 4K ($20)</option>
              <option value="FIRE_TV_STICK">Amazon Fire TV Stick 4K ($28)</option>
              <option value="CHROMECAST">Google Chromecast 4K</option>
              <option value="SMART_TV_BROWSER">Smart TV Native Browser</option>
              <option value="IPAD_TABLET">iPad / Tablet Display</option>
              <option value="OTHER">Other Generic HDMI Stick</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Unit Cost ($)</label>
            <input v-model.number="draftUnitCost" type="number" class="owner-input" />
          </div>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">{{ draftStatus === 'IN_STOCK' ? 'Storage / Box Status' : 'Assigned Screen Location' }}</label>
          <input v-model="draftScreen" class="owner-input" placeholder="e.g. Trunk Kit or Main Bar Overheads" />
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Notes</label>
          <input v-model="draftNotes" class="owner-input" placeholder="e.g. Pre-flashed with TV Bro, includes HDMI coupler" />
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
          <button type="button" class="owner-btn owner-btn-secondary" @click="showAddModal = false">
            Cancel
          </button>
          <button type="button" class="owner-btn owner-btn-primary" @click="handleAddDevice">
            <CheckCircle2 :size="16" /> {{ draftStatus === 'IN_STOCK' ? 'Add to Stock' : 'Deploy Device' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
