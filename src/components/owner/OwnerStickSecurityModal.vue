<script setup lang="ts">
/**
 * @file OwnerStickSecurityModal.vue
 * @description Per-stick license controls for non-payment enforcement (Approaches 3 + 4):
 * - Remote suspend / reinstate (cloud kill switch, works the next time the stick is online)
 * - Auto-renew toggle + manual lease extension (the 35-day dead-man's switch)
 * - The three offline 6-digit codes (KILL / UNLOCK / RENEW) the owner reads over the phone
 *
 * All decisions are made by the pure `licenseGuard` engine; this dialog only presents them
 * and routes changes through the owner store and relay composable.
 */

import { ref, computed, onMounted, watch } from 'vue';
import { Eye, EyeOff, Lock, RotateCcw, Unlock, X } from 'lucide-vue-next';
import { useOwnerStore } from '../../stores/ownerStore';
import { useOwnerStickSync } from '../../composables/useOwnerStickSync';
import {
  computeOwnerCodes,
  formatStickCode,
  billingPeriod,
  renewLease,
  LEASE_DURATION_DAYS,
  type StickCodePurpose,
} from '../../engine/license/licenseGuard';
import './ownerStick.css';

const props = defineProps<{ deviceId: string }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const ownerStore = useOwnerStore();
const sync = useOwnerStickSync();

const device = computed(() => ownerStore.hardwareList.find((d) => d.id === props.deviceId));
const codes = ref<Record<StickCodePurpose, string> | null>(null);
const revealed = ref(false);
const enrollCode = ref('');
/** Result of the last relay write, shown as a note under the controls. */
const pushNote = ref<{ kind: 'ok' | 'warn'; text: string } | null>(null);

/** Describes what each code does, in the words the owner will say on the phone. */
const CODE_ROWS: { purpose: StickCodePurpose; title: string; help: string }[] = [
  { purpose: 'KILL', title: 'Kill code', help: 'Type on the stick (works with Wi-Fi unplugged) to lock it immediately.' },
  { purpose: 'UNLOCK', title: 'Unlock code', help: 'After payment: clears a lock. Lease is unchanged.' },
  { purpose: 'RENEW', title: 'Renewal code', help: `Clears a lock AND grants ${LEASE_DURATION_DAYS} more days offline.` },
];

/** Derives this month's codes from the stick key (minting a key for legacy devices). */
async function loadCodes(): Promise<void> {
  const key = await ownerStore.ensureStickKey(props.deviceId);
  codes.value = key ? await computeOwnerCodes(key, Date.now()) : null;
}

onMounted(loadCodes);
watch(() => props.deviceId, loadCodes);

/** Pushes the current record to the relay and records a human-readable result. */
async function push(successText: string, options?: { resetProvision?: boolean }): Promise<void> {
  const ok = await sync.pushControl(props.deviceId, options);
  pushNote.value = ok
    ? { kind: 'ok', text: successText }
    : {
        kind: 'warn',
        text: 'Saved locally, but the relay was unreachable, so the stick has NOT been told yet. Retry when online - or use the offline codes below.',
      };
}

/** Clears the bound hardware fingerprint & any clone-detection suspension for re-flashing. */
async function resetProvisioning(): Promise<void> {
  if (!device.value) return;
  await ownerStore.setStickSuspended(props.deviceId, false);
  await push(
    'Provisioning lock cleared and stick reinstated. Re-open its box QR on the target TV stick.',
    { resetProvision: true }
  );
}

/** Suspends or reinstates the stick. */
async function toggleSuspend(): Promise<void> {
  if (!device.value) return;
  const next = !device.value.suspended;
  await ownerStore.setStickSuspended(props.deviceId, next);
  await push(next ? 'Suspend sent. The stick locks on its next check-in (≤ 30 s).' : 'Reinstated. The stick unlocks on its next check-in.');
}

/** Turns lease auto-renewal on/off (off arms the dead-man's switch). */
async function toggleAutoRenew(): Promise<void> {
  if (!device.value) return;
  const next = !device.value.autoRenew;
  await ownerStore.setStickAutoRenew(props.deviceId, next);
  await push(next ? 'Auto-renew ON: online check-ins keep the lease fresh.' : 'Auto-renew OFF: the lease will run out unless renewed.');
}

/** Enrolls an unprovisioned TV displaying a 6-digit code directly into this stick slot. */
async function enrollTv(): Promise<void> {
  if (!device.value) return;
  const res = await sync.enrollTvWithCode(props.deviceId, enrollCode.value);
  if (res.ok) {
    enrollCode.value = '';
    pushNote.value = {
      kind: 'ok',
      text: `Enrolled TV into ${device.value.serialNumber}! The TV will unlock within 3 seconds.`,
    };
  } else {
    pushNote.value = {
      kind: 'warn',
      text: res.error || 'Could not enroll TV with that code.',
    };
  }
}

/** Gives the stick a fresh lease right now (e.g. after the customer paid). */
async function extendLease(): Promise<void> {
  await ownerStore.updateHardwareDevice(props.deviceId, { leaseExpiresAt: renewLease(Date.now()) });
  await push(`Lease extended by ${LEASE_DURATION_DAYS} days.`);
}
</script>

<template>
  <div v-if="device" class="owner-pin-overlay" role="dialog" aria-label="Stick license controls">
    <div class="owner-pin-card" style="max-width: 480px; width: 100%; text-align: left; max-height: 92dvh; overflow-y: auto">
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 10px">
        <div>
          <h3 style="font-size: 18px; font-weight: 800; margin: 0">Codes &amp; Lock</h3>
          <span style="font-family: monospace; font-size: 13px; color: #60a5fa">{{ device.serialNumber }}</span>
          <span style="font-size: 12px; color: #cbd5e1"> • {{ device.name }}</span>
        </div>
        <button type="button" class="owner-btn owner-btn-secondary" aria-label="Close" @click="emit('close')">
          <X :size="16" />
        </button>
      </div>

      <!-- Remote controls -->
      <div style="display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 12px">
        <div style="display: flex; gap: 8px; align-items: center; background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 10px; padding: 8px;">
          <input
            v-model="enrollCode"
            type="text"
            inputmode="numeric"
            maxlength="7"
            class="owner-input"
            placeholder="TV 6-digit code (e.g. 482-910)"
            style="flex: 1; min-height: 44px; font-family: monospace; font-weight: 700;"
          />
          <button
            type="button"
            class="owner-btn owner-btn-primary"
            style="min-height: 44px; white-space: nowrap;"
            :disabled="sync.isPushing.value"
            @click="enrollTv"
          >
            Enroll TV
          </button>
        </div>

        <button
          type="button"
          class="owner-btn"
          :class="device.suspended ? 'owner-btn-primary' : 'owner-btn-secondary'"
          :style="device.suspended ? '' : 'color: #fca5a5; border-color: rgba(248,113,113,0.6)'"
          style="min-height: 48px; justify-content: center"
          @click="toggleSuspend"
        >
          <Unlock v-if="device.suspended" :size="16" />
          <Lock v-else :size="16" />
          {{ device.suspended ? 'Reinstate Stick' : 'Suspend Stick (Remote Kill)' }}
        </button>
        <div style="display: flex; gap: 8px">
          <button type="button" class="owner-btn owner-btn-secondary" style="flex: 1; min-height: 44px; justify-content: center" @click="toggleAutoRenew">
            Auto-renew: <strong style="margin-left: 4px">{{ device.autoRenew ? 'ON' : 'OFF' }}</strong>
          </button>
          <button type="button" class="owner-btn owner-btn-secondary" style="flex: 1; min-height: 44px; justify-content: center" @click="extendLease">
            +{{ LEASE_DURATION_DAYS }} days
          </button>
        </div>
        <button
          type="button"
          class="owner-btn owner-btn-secondary"
          style="min-height: 44px; justify-content: center"
          title="Clear single-use device binding after wiping or re-flashing a stick"
          @click="resetProvisioning"
        >
          <RotateCcw :size="15" />
          Reset Provisioning / Clear Device Lock
        </button>
        <div v-if="pushNote" class="stick-note" :class="pushNote.kind === 'ok' ? 'is-ok' : 'is-warn'" role="status">
          {{ pushNote.text }}
        </div>
      </div>

      <!-- Offline codes -->
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 6px">
        <strong style="font-size: 14px">Offline codes for {{ billingPeriod(Date.now()) }}</strong>
        <button type="button" class="owner-btn owner-btn-secondary" style="min-height: 44px" @click="revealed = !revealed">
          <EyeOff v-if="revealed" :size="14" />
          <Eye v-else :size="14" />
          {{ revealed ? 'Hide' : 'Reveal' }}
        </button>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px; width: 100%">
        <div v-for="row in CODE_ROWS" :key="row.purpose" class="stick-code-row">
          <div class="stick-code-label">
            <strong style="color: #f8fafc">{{ row.title }}</strong><br />
            {{ row.help }}
          </div>
          <span class="stick-code-value">
            {{ revealed && codes ? formatStickCode(codes[row.purpose]) : '••• •••' }}
          </span>
        </div>
      </div>
      <p style="font-size: 11px; color: #94a3b8; margin: 10px 0 0">
        Codes rotate monthly (last month's still works for a few days). Treat the kill code like a master key.
      </p>
    </div>
  </div>
</template>

