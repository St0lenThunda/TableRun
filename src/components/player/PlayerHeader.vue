<script setup lang="ts">
/**
 * @file PlayerHeader.vue
 * @description Compact top mobile navigation bar for the player portal view.
 * Features the rotating Eight-Ball hamburger menu trigger, uncluttering the mobile view.
 */

import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import MobileEightBallTrigger from '../common/MobileEightBallTrigger.vue'
import { hapticKeyTap } from '../../utils/hapticFeedback'

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()

/**
 * Toggles the mobile eight-ball menu drawer and triggers a crisp tactile tick.
 */
function handleMenuToggle(): void {
  hapticKeyTap()
  displayStore.toggleMobileMenu()
}
</script>

<template>
  <header class="player-header">
    <div class="header-branding">
      <!-- Rotating 8-Ball Hamburger Menu Trigger -->
      <MobileEightBallTrigger />

      <div
        class="title-group"
        role="button"
        tabindex="0"
        title="Tap to toggle tournament navigation menu"
        @click="handleMenuToggle"
      >
        <h1 class="portal-title">{{ bracketStore.activeTournament?.name || 'Tournament Run' }}</h1>
        <div class="portal-meta">
          <span class="discipline-tag">{{ bracketStore.activeTournament?.discipline || '8-BALL' }}</span>
          <span class="race-tag">Race to {{ bracketStore.activeTournament?.defaultRaceTo || 3 }}</span>
          <span class="status-live">● Live</span>
        </div>
      </div>
    </div>

    <!-- Right: Animated Hamburger Toggle Button -->
    <div class="header-actions">
      <button
        type="button"
        class="hamburger-btn"
        :class="{ 'is-active': displayStore.isMobileMenuOpen }"
        aria-label="Toggle navigation menu"
        :aria-expanded="displayStore.isMobileMenuOpen"
        @click="handleMenuToggle"
      >
        <span class="hamburger-bar top"></span>
        <span class="hamburger-bar mid"></span>
        <span class="hamburger-bar bot"></span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.player-header {
  height: 52px;
  background: rgba(15, 23, 42, 0.95);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  padding: 0 0.85rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  z-index: 50;
}

.header-branding {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1;
}

.title-group {
  display: flex;
  flex-direction: column;
  cursor: pointer;
  min-width: 0;
  user-select: none;
}

.portal-title {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.portal-meta {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.65rem;
  color: #94a3b8;
  font-weight: 600;
  margin-top: 0.15rem;
}

.discipline-tag,
.race-tag {
  background: rgba(255, 255, 255, 0.08);
  padding: 0.08rem 0.3rem;
  border-radius: 4px;
}

.status-live {
  color: #10b981;
  font-weight: 700;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

/* Tactile Animated Hamburger Button */
.hamburger-btn {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  width: 36px;
  height: 36px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
  padding: 0;
  transition: all 0.2s ease;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.hamburger-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(56, 189, 248, 0.3);
}

.hamburger-bar {
  width: 16px;
  height: 2px;
  background: #cbd5e1;
  border-radius: 2px;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

/* Morph 3 bars into an X when open */
.hamburger-btn.is-active .hamburger-bar.top {
  transform: translateY(6px) rotate(45deg);
  background: #38bdf8;
}

.hamburger-btn.is-active .hamburger-bar.mid {
  opacity: 0;
  transform: scaleX(0);
}

.hamburger-btn.is-active .hamburger-bar.bot {
  transform: translateY(-6px) rotate(-45deg);
  background: #38bdf8;
}
</style>
