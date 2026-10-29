<script setup lang="ts">
/**
 * @file OwnerHardwareTab.vue
 * @description Hardware Fleet manager for deployed Bar TV streaming sticks.
 * Manages commodity Walmart onn. Google TV and Fire TV sticks, HDMI assignments,
 * kiosk browser lockdown, overscan modes, and display pairing credentials.
 */

import { ref, computed } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import type { HardwareDevice, HardwareDeviceType, KioskBrowserType } from '../../types/owner';
import { Tv, Plus, Trash2, RefreshCw, Cast, CheckCircle2 } from 'lucide-vue-next';

const ownerStore = useOwnerStore();

const activeVenueHardware = computed(() => ownerStore.activeVenueHardware);

const showAddModal = ref(false);
const draftName = ref('');
const draftType = ref<HardwareDeviceType>('ONN_GOOGLE_TV');
const draftScreen = ref('');
const draftBrowser = ref<KioskBrowserType>('TV_BRO');
const draftFeed = ref<'TOURNAMENT' | 'LEAGUE' | 'AUTO'>('TOURNAMENT');
const draftOverscan = ref<'AUTO' | 'NONE' | 'MINIMAL' | 'SAFE'>('MINIMAL');
const draftNotes = ref('');

async function handleAddDevice(): Promise<void> {
  if (!draftName.value.trim()) return;

  await ownerStore.createHardwareDevice({
    name: draftName.value.trim(),
    deviceType: draftType.value,
    assignedScreen: draftScreen.value.trim() || 'Bar Overhead TV',
    kioskBrowser: draftBrowser.value,
    defaultFeed: draftFeed.value,
    overscanMode: draftOverscan.value,
    notes: draftNotes.value.trim(),
  });

  draftName.value = '';
  draftScreen.value = '';
  draftNotes.value = '';
  showAddModal.value = false;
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
  const newPin = Math.floor(100000 + Math.random() * 900000).toString();
  await ownerStore.updateHardwareDevice(device.id, { pairingPin: newPin });
}

async function removeDevice(deviceId: string): Promise<void> {
  await ownerStore.deleteHardwareDevice(deviceId);
}
</script>

<template>
  <div>
    <!-- Top Action Row -->
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
      <div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 0;">
          Deployed TV Sticks & Monitors
        </h2>
        <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
          {{ activeVenueHardware.length }} streaming hardware units provisioned for {{ ownerStore.activeVenue?.name }}
        </p>
      </div>

      <button
        type="button"
        class="owner-btn owner-btn-amber"
        @click="showAddModal = true"
      >
        <Plus :size="16" /> + Provision TV Stick
      </button>
    </div>

    <!-- Empty State -->
    <div
      v-if="activeVenueHardware.length === 0"
      class="owner-card"
      style="text-align: center; padding: 48px 20px;"
    >
      <Tv :size="48" color="#64748b" style="margin-bottom: 12px;" />
      <h3 style="font-size: 16px; font-weight: 700; margin: 0 0 6px 0;">No TV Sticks Deployed Yet</h3>
      <p style="font-size: 13px; color: #94a3b8; max-width: 400px; margin: 0 auto 16px auto;">
        Deploy pre-configured Walmart onn. Google TV 4K or Amazon Fire TV sticks to power overhead tournament scoreboards.
      </p>
      <button
        type="button"
        class="owner-btn owner-btn-primary"
        @click="showAddModal = true"
      >
        <Plus :size="16" /> Add First TV Stick
      </button>
    </div>

    <!-- Device Cards Grid -->
    <div v-else style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px;">
      <div
        v-for="device in activeVenueHardware"
        :key="device.id"
        class="owner-card"
        style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between;"
      >
        <div>
          <!-- Header -->
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <div style="background: rgba(59, 130, 246, 0.2); padding: 10px; border-radius: 8px;">
                <Tv :size="20" color="#60a5fa" />
              </div>
              <div>
                <h3 style="font-size: 15px; font-weight: 800; margin: 0;">{{ device.name }}</h3>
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

          <!-- Screen Placement -->
          <div style="background: rgba(30, 41, 59, 0.5); border-radius: 6px; padding: 8px 12px; margin-bottom: 12px;">
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">Assigned TV</div>
            <div style="font-size: 13px; font-weight: 600; color: #f1f5f9; margin-top: 2px;">
              {{ device.assignedScreen }}
            </div>
          </div>

          <!-- Pairing Credentials & Network -->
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

          <div v-if="device.notes" style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">
            <strong>Notes:</strong> {{ device.notes }}
          </div>
        </div>

        <!-- Preset Controls -->
        <div style="display: flex; gap: 8px; border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 12px; margin-top: 8px;">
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
        </div>
      </div>
    </div>

    <!-- Provision Stick Modal -->
    <div v-if="showAddModal" class="owner-pin-overlay">
      <div class="owner-pin-card" style="max-width: 440px; text-align: left;">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0 0 14px 0;">Provision New Streaming Stick</h3>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Device Nickname</label>
          <input v-model="draftName" class="owner-input" placeholder="e.g. Main Bar Stick #2" />
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Hardware Model</label>
          <select v-model="draftType" class="owner-input">
            <option value="ONN_GOOGLE_TV">Walmart onn. Google TV 4K ($19.88)</option>
            <option value="FIRE_TV_STICK">Amazon Fire TV Stick Lite / 4K</option>
            <option value="CHROMECAST">Google Chromecast with Google TV</option>
            <option value="SMART_TV_BROWSER">Smart TV Native Browser (Samsung/LG)</option>
            <option value="IPAD_TABLET">iPad / Tablet Display</option>
            <option value="OTHER">Other Generic HDMI Stick</option>
          </select>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Assigned Screen Location</label>
          <input v-model="draftScreen" class="owner-input" placeholder="e.g. Diamond Arena Overheads Table 1-3" />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%;">
          <div class="owner-form-group">
            <label class="owner-label">Default Feed</label>
            <select v-model="draftFeed" class="owner-input">
              <option value="TOURNAMENT">Tournament Bracket</option>
              <option value="LEAGUE">League Scoreboard</option>
              <option value="AUTO">Auto Detect</option>
            </select>
          </div>
          <div class="owner-form-group">
            <label class="owner-label">Overscan Margin</label>
            <select v-model="draftOverscan" class="owner-input">
              <option value="MINIMAL">Minimal (2.5%)</option>
              <option value="SAFE">Safe (5.0%)</option>
              <option value="AUTO">Auto Detect</option>
              <option value="NONE">None (0%)</option>
            </select>
          </div>
        </div>

        <div class="owner-form-group" style="width: 100%;">
          <label class="owner-label">Installation Notes</label>
          <input v-model="draftNotes" class="owner-input" placeholder="e.g. Plugged into HDMI 1 behind projector" />
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 16px;">
          <button type="button" class="owner-btn owner-btn-secondary" @click="showAddModal = false">
            Cancel
          </button>
          <button type="button" class="owner-btn owner-btn-primary" @click="handleAddDevice">
            <CheckCircle2 :size="16" /> Save Device
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

