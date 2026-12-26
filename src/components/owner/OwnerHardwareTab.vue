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
import OwnerStickAddModal from './OwnerStickAddModal.vue';
import type { HardwareDevice, HardwareStockStatus } from '../../types/owner';
import { useAppI18n } from '../../i18n';
import { Tv, Package, Plus, Trash2, RefreshCw, ArrowUpRight, RotateCcw, Sparkles } from 'lucide-vue-next';

const { t } = useAppI18n();
const ownerStore = useOwnerStore();
// Polls the relay while this tab is open so sticks show live ONLINE / boot / resolution info
const stickSync = useOwnerStickSync({ poll: true });

const activeVenueHardware = computed(() => ownerStore.activeVenueHardware);
const inStockHardware = computed(() => ownerStore.inStockHardware);
const metrics = computed(() => ownerStore.hardwareInventoryMetrics);

const addModalMode = ref<HardwareStockStatus | null>(null);
// Self-aware stick dialogs: batch mint, box-label QR sheet, per-stick codes & remote lock
const showBatchModal = ref(false);
const labelDevices = ref<HardwareDevice[] | null>(null);
const securityDeviceId = ref<string | null>(null);

/** After minting, close the mint dialog and show the printable label sheet. */
function handleBatchMinted(devices: HardwareDevice[]): void {
  showBatchModal.value = false;
  labelDevices.value = devices;
}

function openModal(mode: HardwareStockStatus): void {
  addModalMode.value = mode;
}

async function togglePreconfigured(device: HardwareDevice): Promise<void> {
  const nextState = !device.preconfigured;
  await ownerStore.updateHardwareDevice(device.id, {
    preconfigured: nextState,
    assignedScreen: nextState ? t('owner.hardware.trunkReady') : t('owner.hardware.factoryShelf'),
  });
}

async function handleDeployToActiveVenue(device: HardwareDevice): Promise<void> {
  // assignStickToVenue also arms the 35-day lease; pushControl beams the venue to the stick
  await ownerStore.assignStickToVenue(device.id, ownerStore.activeVenueId, {
    screenName: t('owner.hardware.overheadTvSuffix', { venue: ownerStore.activeVenue?.name || 'Venue' }),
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
        {{ t('owner.hardware.relaySecretLabel') }}
        <input
          v-model="ownerRelayToken"
          type="password"
          class="owner-input"
          :placeholder="t('owner.hardware.relaySecretPlaceholder')"
          style="margin-left: 6px; min-width: 240px;"
          @change="saveOwnerRelayToken"
        />
      </label>
    </div>
    <div class="owner-kpi-grid">
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">{{ t('owner.hardware.kpiInStock') }}</span>
        <span class="owner-kpi-value emerald">{{ t('owner.hardware.unitsCount', { count: metrics.inStockCount }) }}</span>
        <span class="owner-kpi-sub">{{ t('owner.hardware.preFlashedSub', { count: metrics.preconfiguredStockCount }) }}</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">{{ t('owner.hardware.kpiDeployedAt', { venue: ownerStore.activeVenue?.name || '' }) }}</span>
        <span class="owner-kpi-value blue">{{ t('owner.hardware.unitsCount', { count: activeVenueHardware.length }) }}</span>
        <span class="owner-kpi-sub">{{ t('owner.hardware.deployedAcrossAll', { count: metrics.deployedCount }) }}</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">{{ t('owner.hardware.kpiTotalFleet') }}</span>
        <span class="owner-kpi-value">{{ t('owner.hardware.sticksCount', { count: metrics.totalUnits }) }}</span>
        <span class="owner-kpi-sub">{{ t('owner.hardware.fleetSub') }}</span>
      </div>
      <div class="owner-kpi-card">
        <span class="owner-kpi-label">{{ t('owner.hardware.kpiStockValue') }}</span>
        <span class="owner-kpi-value amber">${{ metrics.stockValue }}</span>
        <span class="owner-kpi-sub">{{ t('owner.hardware.stockValueSub') }}</span>
      </div>
    </div>

    <!-- Section 1: Warehouse & Trunk Stock (Not in Venues) -->
    <div class="owner-card">
      <div class="owner-card-header">
        <div>
          <h3 class="owner-card-title">
            <Package :size="18" color="#34d399" /> {{ t('owner.hardware.stockTitle', { count: inStockHardware.length }) }}
          </h3>
          <p style="font-size: 12px; color: #94a3b8; margin: 4px 0 0 0;">
            {{ t('owner.hardware.stockDesc') }}
          </p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="owner-btn owner-btn-amber"
            @click="showBatchModal = true"
          >
            <Sparkles :size="16" /> {{ t('owner.hardware.batchMint') }}
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-primary"
            @click="openModal('IN_STOCK')"
          >
            <Plus :size="16" /> {{ t('owner.hardware.addStickStock') }}
          </button>
        </div>
      </div>

      <div v-if="inStockHardware.length === 0" style="text-align: center; padding: 24px 16px; color: #94a3b8; font-size: 13px;">
        {{ t('owner.hardware.emptyStockPre') }} <strong>{{ t('owner.hardware.addStickStock') }}</strong> {{ t('owner.hardware.emptyStockPost') }}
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
                  {{ stick.deviceType }} • {{ t('owner.hardware.costEach', { cost: stick.unitCost ?? 20 }) }}
                </div>
              </div>
              <button
                type="button"
                class="owner-tab-btn"
                style="min-height: 44px; min-width: 44px; padding: 0 6px; color: #ef4444;"
                @click="removeDevice(stick.id)"
                :aria-label="t('owner.hardware.deleteStockAria')"
              >
                <Trash2 :size="14" />
              </button>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; background: rgba(30, 41, 59, 0.55); border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; font-size: 12px;">
              <div>
                <span style="color: #94a3b8;">{{ t('owner.hardware.preConfiguredStatus') }}</span>
                <div style="font-weight: 700; margin-top: 2px;" :style="{ color: stick.preconfigured ? '#34d399' : '#fbbf24' }">
                  {{ stick.preconfigured ? t('owner.hardware.flashedReady') : t('owner.hardware.factorySealed') }}
                </div>
              </div>
              <button
                type="button"
                class="owner-btn owner-btn-secondary"
                style="min-height: 44px; padding: 0 10px; font-size: 11px;"
                @click="togglePreconfigured(stick)"
              >
                {{ stick.preconfigured ? t('owner.hardware.markSealed') : t('owner.hardware.markFlashed') }}
              </button>
            </div>

            <OwnerStickStatusStrip :device="stick" @security="securityDeviceId = $event.id" @label="labelDevices = [$event]" />

            <div style="display: flex; justify-content: space-between; font-size: 12px; color: #94a3b8; margin-bottom: 8px;">
              <span>{{ t('owner.hardware.preAssignedPin') }} <strong style="font-family: monospace; color: #f59e0b;">{{ stick.pairingPin || t('owner.common.none') }}</strong></span>
              <span>{{ t('owner.hardware.browser') }} <strong style="color: #e2e8f0;">{{ stick.kioskBrowser }}</strong></span>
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
            <ArrowUpRight :size="16" /> {{ t('owner.hardware.deployTo', { venue: ownerStore.activeVenue?.name || '' }) }}
          </button>
        </div>
      </div>
    </div>

    <!-- Section 2: Deployed at Active Venue -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin: 24px 0 14px 0; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 18px; font-weight: 800; margin: 0;">
          {{ t('owner.hardware.deployedHeading', { venue: ownerStore.activeVenue?.name || '', count: activeVenueHardware.length }) }}
        </h2>
        <p style="font-size: 12px; color: #94a3b8; margin: 2px 0 0 0;">
          {{ t('owner.hardware.deployedDesc') }}
        </p>
      </div>

      <button
        type="button"
        class="owner-btn owner-btn-secondary"
        @click="openModal('DEPLOYED')"
      >
        <Plus :size="16" /> {{ t('owner.hardware.provisionDirect') }}
      </button>
    </div>

    <div
      v-if="activeVenueHardware.length === 0"
      class="owner-card"
      style="text-align: center; padding: 36px 20px;"
    >
      <Tv :size="40" color="#64748b" style="margin-bottom: 10px;" />
      <h3 style="font-size: 15px; font-weight: 700; margin: 0 0 6px 0;">
        {{ t('owner.hardware.emptyDeployedTitle', { venue: ownerStore.activeVenue?.name || '' }) }}
      </h3>
      <p style="font-size: 13px; color: #94a3b8; max-width: 420px; margin: 0 auto;">
        {{ t('owner.hardware.emptyDeployedPre') }} <strong>{{ t('owner.hardware.deployTo', { venue: ownerStore.activeVenue?.name || '' }) }}</strong> {{ t('owner.hardware.emptyDeployedPost') }}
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
              style="min-height: 44px; min-width: 44px; padding: 0 6px; color: #ef4444;"
              @click="removeDevice(device.id)"
              :aria-label="t('owner.hardware.removeHardwareAria')"
            >
              <Trash2 :size="14" />
            </button>
          </div>

          <div style="background: rgba(30, 41, 59, 0.5); border-radius: 6px; padding: 8px 12px; margin-bottom: 12px;">
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.hardware.assignedTv') }}</div>
            <div style="font-size: 13px; font-weight: 600; color: #f1f5f9; margin-top: 2px;">
              {{ device.assignedScreen }}
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; margin-bottom: 12px;">
            <div>
              <span style="color: #94a3b8;">{{ t('owner.hardware.pairingPin') }}</span>
              <div style="font-family: monospace; font-size: 14px; font-weight: 800; color: #f59e0b; display: flex; align-items: center; gap: 6px;">
                <span>{{ device.pairingPin || t('owner.common.none') }}</span>
                <button
                  type="button"
                  style="background: transparent; border: none; color: #94a3b8; cursor: pointer; padding: 0; min-width: 32px; min-height: 32px;"
                  @click="regeneratePairingPin(device)"
                  :title="t('owner.hardware.generatePinTitle')"
                >
                  <RefreshCw :size="12" />
                </button>
              </div>
            </div>

            <div>
              <span style="color: #94a3b8;">{{ t('owner.hardware.kioskBrowser') }}</span>
              <div style="font-weight: 700; color: #e2e8f0;">{{ device.kioskBrowser }}</div>
            </div>
          </div>

          <OwnerStickStatusStrip :device="device" @security="securityDeviceId = $event.id" @label="labelDevices = [$event]" />

          <div v-if="device.notes" style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">
            <strong>{{ t('owner.hardware.notesLabel') }}</strong> {{ device.notes }}
          </div>
        </div>

        <div style="display: flex; gap: 8px; border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 12px; margin-top: 8px; flex-wrap: wrap;">
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="flex: 1; min-height: 44px; font-size: 11px; padding: 0 8px;"
            @click="cycleDeviceFeed(device)"
          >
            {{ t('owner.hardware.feedLabel') }} <strong style="color: #60a5fa; margin-left: 4px;">{{ device.defaultFeed }}</strong>
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="flex: 1; min-height: 44px; font-size: 11px; padding: 0 8px;"
            @click="cycleDeviceOverscan(device)"
          >
            {{ t('owner.hardware.safeLabel') }} <strong style="color: #34d399; margin-left: 4px;">{{ device.overscanMode }}</strong>
          </button>
          <button
            type="button"
            class="owner-btn owner-btn-secondary"
            style="min-height: 44px; font-size: 11px; padding: 0 10px; color: #fbbf24;"
            @click="handleReturnToStock(device)"
            :title="t('owner.hardware.toStockTitle')"
          >
            <RotateCcw :size="13" /> {{ t('owner.hardware.toStock') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Self-aware stick dialogs -->
    <OwnerStickBatchModal v-if="showBatchModal" @close="showBatchModal = false" @minted="handleBatchMinted" />
    <OwnerStickLabelSheet
      v-if="labelDevices"
      :devices="labelDevices"
      :title="labelDevices.length > 1 ? t('owner.hardware.boxLabelsPlural', { count: labelDevices.length }) : t('owner.hardware.boxLabelSingle')"
      @close="labelDevices = null"
    />
    <OwnerStickSecurityModal v-if="securityDeviceId" :device-id="securityDeviceId" @close="securityDeviceId = null" />
    <OwnerStickAddModal v-if="addModalMode" :initial-mode="addModalMode" @close="addModalMode = null" />
  </div>
</template>
