<script setup lang="ts">
/**
 * @file OwnerStickClaimModal.vue
 * @description Option 5 "tap to claim" owner sheet. Opened automatically after Master PIN
 * unlock when the owner scanned an unassigned stick's QR (`?claim=TR-STICK-005#owner`).
 * One screen: pick venue, name the TV, choose feed + overscan, tap "Assign" - the choices are
 * saved locally (SSOT) and beamed to the stick through the relay, which applies them on its
 * next check-in. No remote-control typing on a ladder.
 */

import { ref, computed, onMounted } from 'vue';
import { CheckCircle2, ScanLine, X } from 'lucide-vue-next';
import { useOwnerStore } from '../../stores/ownerStore';
import { useOwnerStickSync } from '../../composables/useOwnerStickSync';
import type { StickFeed, StickOverscan } from '../../types/stick';
import { useAppI18n } from '../../i18n';
import './ownerStick.css';

const { t } = useAppI18n();
const ownerStore = useOwnerStore();
const sync = useOwnerStickSync();

/** Stick being claimed, resolved from the scanned ID. Undefined = not in this inventory. */
const device = computed(() =>
  ownerStore.pendingClaimStickId ? ownerStore.findHardwareByStickId(ownerStore.pendingClaimStickId) : undefined
);

const venueId = ref(ownerStore.activeVenueId);
const screenName = ref('');
const feed = ref<StickFeed>('AUTO');
const overscan = ref<StickOverscan>('MINIMAL');
const phase = ref<'FORM' | 'SENT' | 'QUEUED'>('FORM');

const feeds = computed<{ value: StickFeed; label: string }[]>(() => [
  { value: 'AUTO', label: t('owner.stickClaim.feedAuto') },
  { value: 'TOURNAMENT', label: t('owner.stickClaim.feedTourney') },
  { value: 'LEAGUE', label: t('owner.stickClaim.feedLeague') },
]);

/** Suggests a screen name from the chosen venue until the owner types their own. */
function suggestName(): string {
  const venue = ownerStore.venues.find((v) => v.id === venueId.value);
  return t('owner.hardware.overheadTvSuffix', { venue: venue?.name ?? 'Venue' });
}

onMounted(() => {
  // Land on the Hardware tab behind the sheet so the new stick is visible after assigning.
  ownerStore.activeOwnerTab = 'HARDWARE';
  screenName.value = suggestName();
});

/** Saves the assignment locally, then beams it to the stick. */
async function assign(): Promise<void> {
  if (!device.value) return;
  const saved = await ownerStore.assignStickToVenue(device.value.id, venueId.value, {
    screenName: screenName.value.trim() || suggestName(),
    defaultFeed: feed.value,
    overscanMode: overscan.value,
  });
  if (!saved) return;
  phase.value = (await sync.pushControl(device.value.id)) ? 'SENT' : 'QUEUED';
}

/** Closes the sheet and forgets the scanned ID. */
function close(): void {
  ownerStore.clearStickClaim();
}
</script>

<template>
  <div class="owner-pin-overlay" role="dialog" :aria-label="t('owner.stickClaim.dialogAria')">
    <div class="owner-pin-card" style="max-width: 440px; width: 100%; text-align: left; max-height: 92dvh; overflow-y: auto">
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 10px">
        <h3 style="font-size: 18px; font-weight: 800; margin: 0; display: flex; align-items: center; gap: 8px">
          <ScanLine :size="18" /> {{ t('owner.stickClaim.title') }}
        </h3>
        <button type="button" class="owner-btn owner-btn-secondary" :aria-label="t('owner.stickClaim.closeAria')" @click="close">
          <X :size="16" />
        </button>
      </div>

      <!-- Unknown stick -->
      <template v-if="!device">
        <div class="stick-note is-warn">
          <strong>{{ ownerStore.pendingClaimStickId }}</strong> {{ t('owner.stickClaim.unknownStick') }}
        </div>
        <button type="button" class="owner-btn owner-btn-secondary" style="margin-top: 14px" @click="close">
          {{ t('owner.common.close') }}
        </button>
      </template>

      <!-- Success -->
      <template v-else-if="phase !== 'FORM'">
        <div class="stick-note" :class="phase === 'SENT' ? 'is-ok' : 'is-warn'" role="status">
          <template v-if="phase === 'SENT'">
            <CheckCircle2 :size="14" style="vertical-align: -2px" /> {{ t('owner.stickClaim.sentPre') }}
            <strong>{{ device.serialNumber }}</strong> {{ t('owner.stickClaim.sentMid') }}
            <strong>{{ screenName }}</strong> {{ t('owner.stickClaim.sentPost') }}
          </template>
          <template v-else>
            {{ t('owner.stickClaim.queuedPre') }} <strong>{{ t('owner.stickClaim.queuedStrong') }}</strong>
            {{ t('owner.stickClaim.queuedPost') }}
          </template>
        </div>
        <button type="button" class="owner-btn owner-btn-primary" style="margin-top: 14px; min-height: 48px" @click="close">
          {{ t('owner.common.done') }}
        </button>
      </template>

      <!-- Form -->
      <template v-else>
        <p style="font-size: 13px; color: #cbd5e1; margin: 0 0 12px">
          {{ t('owner.stickClaim.settingUp') }} <strong style="font-family: monospace; color: #60a5fa">{{ device.serialNumber }}</strong>
        </p>

        <div class="owner-form-group" style="width: 100%">
          <label class="owner-label">{{ t('owner.stickClaim.venue') }}</label>
          <select v-model="venueId" class="owner-input" @change="screenName = suggestName()">
            <option v-for="venue in ownerStore.venues" :key="venue.id" :value="venue.id">
              {{ venue.name }} ({{ venue.slug }})
            </option>
          </select>
        </div>

        <div class="owner-form-group" style="width: 100%">
          <label class="owner-label">{{ t('owner.stickClaim.screenName') }}</label>
          <input v-model="screenName" class="owner-input" :placeholder="t('owner.stickClaim.screenPlaceholder')" />
        </div>

        <div class="owner-form-group" style="width: 100%">
          <label class="owner-label">{{ t('owner.stickClaim.feed') }}</label>
          <div class="stick-segment">
            <button
              v-for="option in feeds"
              :key="option.value"
              type="button"
              :class="{ 'is-active': feed === option.value }"
              @click="feed = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="owner-form-group" style="width: 100%">
          <label class="owner-label">{{ t('owner.stickClaim.tvOverscan') }}</label>
          <select v-model="overscan" class="owner-input">
            <option value="MINIMAL">{{ t('owner.stickClaim.overscanMinimal') }}</option>
            <option value="SAFE">{{ t('owner.stickClaim.overscanSafe') }}</option>
            <option value="AUTO">{{ t('owner.stickClaim.overscanAuto') }}</option>
            <option value="NONE">{{ t('owner.stickClaim.overscanNone') }}</option>
          </select>
        </div>

        <button type="button" class="owner-btn owner-btn-amber" style="width: 100%; min-height: 52px; justify-content: center; margin-top: 8px" @click="assign">
          <CheckCircle2 :size="16" /> {{ t('owner.stickClaim.assignBtn') }}
        </button>
      </template>
    </div>
  </div>
</template>

