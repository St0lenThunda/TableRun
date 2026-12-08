/**
 * @file useOwnerStickSync.ts
 * @description Owner-side bridge between the local inventory (Pinia/Dexie, the SSOT) and the
 * cloud stick relay.
 *
 * Responsibilities:
 * 1. **Poll** the relay for stick heartbeats and fold them into inventory
 *    (online dots, resolution, boot counts, "sealed -> flashed & ready" auto flip).
 * 2. **Push** remote-control changes (suspend, lease, venue assignment) to the relay.
 *
 * Components never call `fetch` themselves: they call this composable, which keeps network
 * concerns out of `.vue` files and the owner store free of HTTP.
 */

import { ref, onMounted, onUnmounted, getCurrentInstance } from 'vue';
import { useOwnerStore } from '../stores/ownerStore';
import {
  fetchStickStatuses,
  pushStickControl,
  claimStickEnrollCode,
} from '../services/stickService';

/** Fleet poll cadence: a stick beats every 30 s, so 15 s keeps the UI within one beat. */
export const OWNER_POLL_INTERVAL_MS = 15_000;

/**
 * @param options.poll - When true, polls on an interval while the host component is mounted.
 *   Pass false from dialogs that only need `pushControl`.
 */
export function useOwnerStickSync(options: { poll?: boolean } = {}) {
  const ownerStore = useOwnerStore();
  const lastPollAt = ref<number | null>(null);
  const isPushing = ref(false);
  let timer: ReturnType<typeof setInterval> | null = null;

  /** Fetches heartbeats for every stick in inventory and applies them locally. */
  async function pollOnce(): Promise<void> {
    const sticks = ownerStore.hardwareList
      .filter((d): d is typeof d & { serialNumber: string; stickKey: string } => Boolean(d.serialNumber && d.stickKey))
      .map((d) => ({ stickId: d.serialNumber, stickKey: d.stickKey }));
    const entries = await fetchStickStatuses(sticks);
    for (const entry of entries) {
      const device = ownerStore.findHardwareByStickId(entry.stickId);
      if (device && entry.report) await ownerStore.applyStickReport(device.id, entry.report);
    }
    lastPollAt.value = Date.now();
  }

  /**
   * Sends the device's current control record (suspend/lease/assignment) to the relay.
   *
   * @param deviceId - Inventory device primary key
   * @returns true if the relay accepted it; false when offline/rejected (caller should warn)
   */
  async function pushControl(
    deviceId: string,
    options?: { resetProvision?: boolean }
  ): Promise<boolean> {
    const device = ownerStore.hardwareList.find((d) => d.id === deviceId);
    if (!device?.serialNumber) return false;
    const stickKey = await ownerStore.ensureStickKey(deviceId);
    const control = ownerStore.buildStickControl(deviceId);
    if (!stickKey || !control) return false;

    isPushing.value = true;
    try {
      return await pushStickControl(device.serialNumber, stickKey, control, options);
    } finally {
      isPushing.value = false;
    }
  }

  /**
   * Beams this stick's credentials to an unprovisioned TV showing a 6-digit enroll code.
   */
  async function enrollTvWithCode(
    deviceId: string,
    code: string
  ): Promise<{ ok: boolean; error?: string }> {
    const device = ownerStore.hardwareList.find((d) => d.id === deviceId);
    if (!device?.serialNumber) return { ok: false, error: 'Stick serial number missing.' };
    const stickKey = await ownerStore.ensureStickKey(deviceId);
    if (!stickKey) return { ok: false, error: 'Could not resolve stick key.' };

    isPushing.value = true;
    try {
      const res = await claimStickEnrollCode(code, device.serialNumber, stickKey);
      if (res.ok) {
        await ownerStore.updateHardwareDevice(deviceId, { preconfigured: true });
      }
      return res;
    } finally {
      isPushing.value = false;
    }
  }

  if (options.poll && getCurrentInstance()) {
    onMounted(() => {
      void pollOnce();
      timer = setInterval(() => void pollOnce(), OWNER_POLL_INTERVAL_MS);
    });
    onUnmounted(() => {
      if (timer) clearInterval(timer);
    });
  }

  return { lastPollAt, isPushing, pollOnce, pushControl, enrollTvWithCode };
}
