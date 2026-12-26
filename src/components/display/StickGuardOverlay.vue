<script setup lang="ts">
/**
 * @file StickGuardOverlay.vue
 * @description Single mount point for everything the self-aware stick shows on top of the app:
 * the lock screen, the tap-to-claim screen, the info HUD and its top-left hotspot.
 *
 * Plug-and-play: it renders nothing on phones/laptops (no stick identity), so `App.vue` just
 * drops `<StickGuardOverlay />` in and the rest of the app stays unaware of sticks.
 */

import { onMounted, onUnmounted } from 'vue';
import { useStickRuntime } from '../../composables/useStickRuntime';
import { useDisplayStore } from '../../stores/displayStore';
import { useAppI18n } from '../../i18n';
import StickLockScreen from './StickLockScreen.vue';
import StickClaimScreen from './StickClaimScreen.vue';
import StickHud from './StickHud.vue';
import StickRequiredScreen from './StickRequiredScreen.vue';
import './stickGuard.css';

const { t } = useAppI18n();
const stick = useStickRuntime();
const display = useDisplayStore();

/**
 * INFO / `I` toggles the HUD. We listen for the remote's dedicated INFO key too
 * (`e.key === 'Info'`), which Android TV browsers expose as a normal key event.
 */
function onKeyDown(e: KeyboardEvent): void {
  if (!stick.isStick.value || stick.isLocked.value) return;
  if (e.key === 'i' || e.key === 'I' || e.key === 'Info') {
    stick.toggleHud();
  } else if (e.key === 'Escape') {
    stick.closeHud();
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown));
onUnmounted(() => window.removeEventListener('keydown', onKeyDown));
</script>

<template>
  <template v-if="stick.isStick.value">
    <!-- Hard lock always wins, on every route -->
    <StickLockScreen v-if="stick.isLocked.value" />

    <template v-else>
      <!-- Unassigned stick on a bar TV: show the scan-to-claim screen -->
      <StickClaimScreen v-if="stick.needsClaim.value && display.isTvMode" />

      <!-- Invisible 64x48 corner hotspot for touch/mouse users -->
      <button
        v-if="display.isTvMode"
        type="button"
        class="stick-hud-hotspot"
        :aria-label="t('display.stickHudHotspotAria')"
        @click="stick.toggleHud()"
      ></button>
      <StickHud />
    </template>
  </template>

  <!-- Gate unprovisioned native Smart TV / desktop browsers out of #display -->
  <StickRequiredScreen v-else-if="display.isTvMode && !stick.isAuthorizedTvDevice.value" />
</template>
