<script setup lang="ts">
/**
 * @file StickHud.vue
 * @description Self-aware stick HUD: "Unit TR-STICK-003 • Venue • Feed • License".
 * Opened by pressing INFO/`I` on the remote or tapping the top-left corner of the TV.
 * It also hosts the offline service-code box so staff can type a KILL code at the bar.
 */

import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { X } from 'lucide-vue-next';
import StickCodeEntry from './StickCodeEntry.vue';
import { useStickRuntime, runStickCheckin } from '../../composables/useStickRuntime';
import { useDisplayStore } from '../../stores/displayStore';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const stick = useStickRuntime();
const display = useDisplayStore();
const checkingIn = ref(false);

async function handleManualCheckin(): Promise<void> {
  checkingIn.value = true;
  try {
    await runStickCheckin();
  } finally {
    checkingIn.value = false;
  }
}

/** HUD closes itself after this long without interaction so it never lingers on a bar TV. */
const AUTO_CLOSE_MS = 20_000;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

const message = ref('');
const messageKind = ref<'ok' | 'error' | ''>('');
const busy = ref(false);
/** Re-render trigger so "seen 12s ago" stays fresh while the HUD is open. */
const tick = ref(Date.now());
let tickTimer: ReturnType<typeof setInterval> | null = null;

/** Restarts the inactivity countdown. */
function armAutoClose(): void {
  if (closeTimer) clearTimeout(closeTimer);
  closeTimer = setTimeout(() => stick.closeHud(), AUTO_CLOSE_MS);
}

/** Human-readable license line with a colour class. */
const licenseLine = computed(() => {
  const ev = stick.evaluation.value;
  if (ev.status === 'LOCKED') return { text: t('display.stickLicenseLocked'), cls: 'stick-danger' };
  if (ev.daysRemaining === null) return { text: t('display.stickLicenseLifetime'), cls: 'stick-ok' };
  if (ev.status === 'EXPIRING') {
    return { text: t('display.stickLicenseExpiring', { days: ev.daysRemaining }), cls: 'stick-warn' };
  }
  return { text: t('display.stickLicenseLease', { days: ev.daysRemaining }), cls: 'stick-ok' };
});

/** "12s ago" style relative time for the last successful check-in. */
const lastSeenText = computed(() => {
  if (!stick.lastCheckinAt.value) return t('display.stickLastSeenNotYet');
  const seconds = Math.max(0, Math.round((tick.value - stick.lastCheckinAt.value) / 1000));
  return seconds < 60
    ? t('display.stickLastSeenSeconds', { count: seconds })
    : t('display.stickLastSeenMinutes', { count: Math.round(seconds / 60) });
});

/** Localized feed label. */
const feedLabel = computed(() =>
  display.effectiveTvFeed === 'LEAGUE' ? t('display.feedLeague') : t('display.feedTourney'),
);

/** Verifies a service code typed into the HUD. */
async function handleSubmit(code: string): Promise<void> {
  busy.value = true;
  const result = await stick.submitStickCode(code);
  message.value = result.message;
  messageKind.value = result.ok ? 'ok' : 'error';
  busy.value = false;
}

watch(
  () => stick.hudVisible.value,
  (visible) => {
    if (visible) {
      message.value = '';
      messageKind.value = '';
      armAutoClose();
    } else if (closeTimer) {
      clearTimeout(closeTimer);
    }
  }
);

onMounted(() => {
  tickTimer = setInterval(() => {
    tick.value = Date.now();
  }, 1000);
});
onUnmounted(() => {
  if (closeTimer) clearTimeout(closeTimer);
  if (tickTimer) clearInterval(tickTimer);
});
</script>

<template>
  <aside v-if="stick.hudVisible.value && stick.identity.value" class="stick-hud" :aria-label="t('display.stickHudAria')">
    <div class="stick-hud-head">
      <span class="stick-id" style="font-size: 20px">{{ stick.identity.value.stickId }}</span>
      <button type="button" class="stick-btn" :aria-label="t('display.stickHudCloseAria')" @click="stick.closeHud()">
        <X :size="18" />
      </button>
    </div>

    <dl class="stick-hud-rows">
      <dt>{{ t('display.stickHudVenue') }}</dt>
      <dd>{{ stick.assignment.value?.venueName ?? t('display.stickHudUnassigned') }}</dd>
      <dt>{{ t('display.stickHudScreen') }}</dt>
      <dd>{{ stick.assignment.value?.screenName ?? '—' }}</dd>
      <dt>{{ t('display.stickHudFeed') }}</dt>
      <dd>{{ feedLabel }}</dd>
      <dt>{{ t('display.stickHudLicense') }}</dt>
      <dd :class="licenseLine.cls">{{ licenseLine.text }}</dd>
      <dt>{{ t('display.stickHudLastCheckin') }}</dt>
      <dd>{{ lastSeenText }}</dd>
      <dt>{{ t('display.stickHudBootCount') }}</dt>
      <dd>#{{ stick.identity.value.bootCount }}</dd>
    </dl>

    <div style="display: flex; gap: 8px; margin-bottom: 10px;">
      <button
        type="button"
        class="stick-btn"
        style="flex: 1; justify-content: center;"
        :disabled="checkingIn"
        @click="handleManualCheckin"
      >
        {{ checkingIn ? t('display.stickHudCheckingIn') : t('display.stickHudCheckInNow') }}
      </button>
      <button
        type="button"
        class="stick-btn"
        style="flex: 1; justify-content: center;"
        @click="stick.reopenClaim()"
      >
        {{ t('display.stickHudShowAssignQr') }}
      </button>
    </div>

    <StickCodeEntry
      :message="message"
      :message-kind="messageKind"
      :busy="busy"
      @submit="handleSubmit"
      @activity="armAutoClose"
    />
  </aside>
</template>
