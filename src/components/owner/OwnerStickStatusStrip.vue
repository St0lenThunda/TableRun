<script setup lang="ts">
/**
 * @file OwnerStickStatusStrip.vue
 * @description Compact per-stick "self-awareness" readout for hardware cards: live presence
 * dot, what the stick last reported (resolution / version / boots), lease countdown, a
 * SUSPENDED badge, and shortcuts to the security dialog and the box-label QR.
 */

import { computed, ref, onMounted, onUnmounted } from 'vue';
import { KeyRound, QrCode } from 'lucide-vue-next';
import type { HardwareDevice } from '../../types/owner';
import { evaluateLicense, getStickPresence } from '../../engine/license/licenseGuard';
import './ownerStick.css';

const props = defineProps<{ device: HardwareDevice }>();
const emit = defineEmits<{
  (e: 'security', device: HardwareDevice): void;
  (e: 'label', device: HardwareDevice): void;
}>();

/** Ticks every 10 s so "ONLINE" fades to "RECENT"/"OFFLINE" without a store update. */
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now();
  }, 10_000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});

/**
 * Seed/demo devices have a `lastSeenAt` but never sent a real heartbeat, so presence only
 * counts when the stick has reported a boot count.
 */
const presence = computed(() =>
  getStickPresence(props.device.reportedBootCount !== undefined ? props.device.lastSeenAt : undefined, now.value)
);

const presenceText = computed(() => {
  switch (presence.value) {
    case 'ONLINE':
      return 'ONLINE';
    case 'RECENT':
      return 'Seen recently';
    case 'OFFLINE':
      return 'OFFLINE';
    default:
      return 'Never checked in';
  }
});

const lastCheckinText = computed(() => {
  if (props.device.reportedBootCount === undefined || !props.device.lastSeenAt) {
    return 'No check-in yet';
  }
  const sec = Math.max(0, Math.round((now.value - props.device.lastSeenAt) / 1000));
  const rel = sec < 60 ? `${sec}s ago` : sec < 3600 ? `${Math.round(sec / 60)}m ago` : `${Math.round(sec / 3600)}h ago`;
  const clock = new Date(props.device.lastSeenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${rel} (${clock})`;
});

/** Lease countdown pill (hidden for lifetime kits and suspended sticks). */
const lease = computed(() => {
  if (props.device.leaseExpiresAt == null) return null;
  const ev = evaluateLicense({ lockedReason: null, leaseExpiresAt: props.device.leaseExpiresAt }, now.value);
  if (ev.status === 'LOCKED') return { text: 'Lease expired', cls: 'is-danger' };
  const cls = ev.status === 'EXPIRING' ? 'is-warn' : 'is-ok';
  return { text: `${ev.daysRemaining}d lease${props.device.autoRenew ? ' • auto-renew' : ''}`, cls };
});
</script>

<template>
  <div class="stick-strip">
    <div class="stick-strip-row">
      <span style="font-weight: 700; color: #e2e8f0">
        <span
          class="stick-dot"
          :class="{
            'is-online': presence === 'ONLINE',
            'is-recent': presence === 'RECENT',
            'is-offline': presence === 'OFFLINE',
          }"
        ></span
        >{{ presenceText }}
      </span>
      <span style="color: #cbd5e1; font-size: 12px;">
        <template v-if="device.reportedResolution">{{ device.reportedResolution }} • </template>
        <template v-if="device.reportedAppVersion">v{{ device.reportedAppVersion }} • </template>
        Boot #{{ device.reportedBootCount ?? 0 }} • Last check-in: <strong>{{ lastCheckinText }}</strong>
      </span>
    </div>

    <div class="stick-strip-row">
      <span v-if="device.suspended" class="stick-pill is-danger">SUSPENDED</span>
      <span v-else-if="lease" class="stick-pill" :class="lease.cls">{{ lease.text }}</span>
      <span v-else class="stick-pill is-ok">LIFETIME / NO EXPIRY</span>
    </div>

    <div class="stick-strip-actions">
      <button type="button" class="owner-btn owner-btn-secondary" @click="emit('security', device)">
        <KeyRound :size="14" /> Codes &amp; Lock
      </button>
      <button type="button" class="owner-btn owner-btn-secondary" @click="emit('label', device)">
        <QrCode :size="14" /> Box QR
      </button>
    </div>
  </div>
</template>

