<script setup lang="ts">
/**
 * @file MobileEightBallTrigger.vue
 * @description Iconic interactive 8-Ball trigger button with realistic billiard spin.
 * Tapping toggles the mobile navigation drawer and smoothly rotates the ball 360 degrees.
 */

import { useDisplayStore } from '../../stores/displayStore'
import { hapticKeyTap } from '../../utils/hapticFeedback'
import { useAppI18n } from '../../i18n'

const { t } = useAppI18n()
const displayStore = useDisplayStore()

function handleClick(): void {
  hapticKeyTap()
  displayStore.toggleMobileMenu()
}
</script>

<template>
  <button
    type="button"
    class="eight-ball-trigger"
    :class="{ 'is-open': displayStore.isMobileMenuOpen }"
    :aria-label="t('commonModals.mobileTrigger.ariaLabel')"
    :aria-expanded="displayStore.isMobileMenuOpen"
    :title="t('commonModals.mobileTrigger.title')"
    @click="handleClick"
  >
    <div class="eight-ball-sphere">
      <div class="inner-white-circle">
        <span class="ball-number">8</span>
      </div>
    </div>
  </button>
</template>

<style scoped>
.eight-ball-trigger {
  background: transparent;
  border: none;
  padding: 2px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.eight-ball-sphere {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #374151 0%, #111827 50%, #000000 100%);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.7), inset 0 1px 2px rgba(255, 255, 255, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease;
  user-select: none;
}

.eight-ball-trigger:hover .eight-ball-sphere {
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.4), 0 3px 10px rgba(0, 0, 0, 0.8);
  transform: scale(1.05);
}

/* Rotates the Eight Ball 360 degrees when menu is open! */
.eight-ball-trigger.is-open .eight-ball-sphere {
  transform: rotate(360deg) scale(1.1);
  box-shadow: 0 0 18px rgba(56, 189, 248, 0.7), 0 3px 12px rgba(0, 0, 0, 0.9);
}

.inner-white-circle {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.4);
}

.ball-number {
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', monospace, sans-serif;
  font-weight: 900;
  font-size: 9.5px;
  color: #050811;
  line-height: 1;
}
</style>
