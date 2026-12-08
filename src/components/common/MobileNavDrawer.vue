<script setup lang="ts">
/**
 * @file MobileNavDrawer.vue
 * @description Slide-down glassmorphic mobile navigation drawer.
 * Activated by the rotating Eight-Ball, providing clean single-tap access to
 * Director/Player mode switching, haptic pocket vibration testing, and tournament tools.
 */

import { ref } from 'vue'
import {
  Tv,
  Lock,
  X,
  User,
  Monitor,
  Sparkles,
  HelpCircle,
  Vibrate,
  VibrateOff,
  QrCode,
  ChevronRight,
  Radio,
  FileSpreadsheet,
  ShieldCheck
} from 'lucide-vue-next'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { useHelpStore } from '../../stores/helpStore'
import { useQrStore } from '../../stores/qrStore'
import { useTvPairing } from '../../composables/useTvPairing'
import { useChampsLeagueStore } from '../../packages/champs-league'
import {
  isHapticsEnabled,
  toggleHaptics,
  startContinuousAlert,
  hapticKeyTap
} from '../../utils/hapticFeedback'

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const helpStore = useHelpStore()
const qrStore = useQrStore()
const champsLeagueStore = useChampsLeagueStore()
const { openPairModal } = useTvPairing()

const showPinModal = ref(false)
const pinInput = ref('')
const pinError = ref<string | null>(null)
const hapticToastMessage = ref<string | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null

function handleHapticTest(): void {
  if (!isHapticsEnabled.value) {
    toggleHaptics(true)
  }
  startContinuousAlert('Table 1 (Test Alert)')
  showToast('📳 Buzzing continuously until confirmed!')
}

function showToast(msg: string): void {
  hapticToastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    hapticToastMessage.value = null
  }, 2200)
}

async function handleUnlockDirector(): Promise<void> {
  pinError.value = null
  if (!pinInput.value.trim()) {
    pinError.value = 'Please enter Creator PIN'
    return
  }
  const result = await bracketStore.claimCreatorWithPin(pinInput.value)
  if (result.ok) {
    showPinModal.value = false
    pinInput.value = ''
    displayStore.togglePlayerMode(false)
  } else if (result.reason === 'LOCKED') {
    const mins = Math.max(1, Math.ceil((result.retryAfterSec || 60) / 60))
    pinError.value = `Too many failed attempts. Locked out for ${mins} min.`
  } else {
    pinError.value = 'Incorrect PIN. Director access is restricted to the tournament creator.'
  }
}

function handleNavigate(route: 'director' | 'player' | 'tv' | 'landing' | 'league' | 'owner'): void {
  hapticKeyTap()
  displayStore.closeMobileMenu()

  if (route === 'director') {
    if (bracketStore.isCurrentDeviceCreator) {
      displayStore.togglePlayerMode(false)
    } else {
      showPinModal.value = true
    }
  } else if (route === 'player') {
    displayStore.togglePlayerMode(true)
  } else if (route === 'tv') {
    displayStore.toggleTvMode(true)
  } else if (route === 'landing') {
    displayStore.toggleLandingMode(true)
  } else if (route === 'league') {
    if (typeof window !== 'undefined') {
      window.location.hash = '#league'
    }
    champsLeagueStore.openModal()
  } else if (route === 'owner') {
    displayStore.toggleOwnerMode(true)
  }
}
</script>

<template>
  <div>
    <!-- Slide-Down Glassmorphic Drawer -->
    <Teleport to="body">
      <Transition name="eight-ball-drawer">
        <div
          v-if="displayStore.isMobileMenuOpen"
          class="menu-drawer-overlay"
          @click.self="displayStore.closeMobileMenu"
        >
          <div class="menu-drawer-card" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
            <!-- Drawer Header -->
            <div class="drawer-header">
              <div class="drawer-brand">
                <div class="mini-ball-icon">
                  <span class="mini-ball-num">8</span>
                </div>
                <div class="drawer-title-group">
                  <span class="drawer-app-title">TableRun Navigation</span>
                  <span class="drawer-meta-sub">
                    {{ bracketStore.activeTournament?.discipline || '8-BALL' }} • Race to {{ bracketStore.activeTournament?.defaultRaceTo || 3 }}
                  </span>
                </div>
              </div>
              <button
                type="button"
                class="btn-close-drawer"
                aria-label="Close menu"
                @click="displayStore.closeMobileMenu"
              >
                <X :size="18" />
              </button>
            </div>

            <!-- Drawer Scroll Content -->
            <div class="drawer-scroll-body">
              <!-- SECTION 1: View Modes & Roles -->
              <div class="menu-section">
                <div class="section-label">DISPLAY & ROLE MODES</div>
                <div class="menu-items-grid">
                  <!-- 1. Director View -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: !displayStore.isPlayerMode && !displayStore.isTvMode && !displayStore.isLandingMode }"
                    @click="handleNavigate('director')"
                  >
                    <div class="item-icon-box cyan">
                      <Tv :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">Director Operations</span>
                        <span v-if="bracketStore.isCurrentDeviceCreator" class="badge-creator">Creator</span>
                        <span v-else class="badge-locked"><Lock :size="10" /> PIN Required</span>
                      </div>
                      <span class="item-subtitle">Manage tables, call matches, and score racks</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>

                  <!-- 2. Player Portal View -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: displayStore.isPlayerMode }"
                    @click="handleNavigate('player')"
                  >
                    <div class="item-icon-box emerald">
                      <User :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">Player Portal</span>
                        <span v-if="displayStore.isPlayerMode" class="badge-active-view">Current View</span>
                      </div>
                      <span class="item-subtitle">Mobile bracket, active table calls, and quick score lookup</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>

                  <!-- 3. Bar TV Signage Kiosk -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: displayStore.isTvMode }"
                    @click="handleNavigate('tv')"
                  >
                    <div class="item-icon-box purple">
                      <Monitor :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">Bar TV Signage Kiosk</span>
                      </div>
                      <span class="item-subtitle">Full-screen 1080p/4K overhead scoreboard & ad ticker</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>

                  <!-- 4. Landing & App Info -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: displayStore.isLandingMode }"
                    @click="handleNavigate('landing')"
                  >
                    <div class="item-icon-box amber">
                      <Sparkles :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">App Info & Overview</span>
                      </div>
                      <span class="item-subtitle">Product specs, rulebooks, and feature showcase</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>

                  <!-- 5. Champ's 8-Ball League -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: champsLeagueStore.isOpen }"
                    @click="handleNavigate('league')"
                  >
                    <div class="item-icon-box gold">
                      <FileSpreadsheet :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">Champ's 8-Ball League</span>
                        <span class="badge-addon">Add-On</span>
                      </div>
                      <span class="item-subtitle">Weekly match scoresheets, 14-week schedule & dues</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>

                  <!-- 6. Owner Admin Suite -->
                  <button
                    type="button"
                    class="menu-item-row"
                    :class="{ active: displayStore.isOwnerMode }"
                    @click="handleNavigate('owner')"
                  >
                    <div class="item-icon-box amber">
                      <ShieldCheck :size="18" />
                    </div>
                    <div class="item-text-group">
                      <div class="item-title-row">
                        <span class="item-title">Owner Admin Suite</span>
                        <span class="badge-locked"><Lock :size="10" /> PIN Required</span>
                      </div>
                      <span class="item-subtitle">Multi-venue CRM, TV sticks, and commercial ledger</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>
                </div>
              </div>

              <!-- SECTION 2: Sensory Pocket Haptics -->
              <div class="menu-section">
                <div class="section-label">AMBIENT POCKET HAPTICS</div>
                <div class="haptic-card">
                  <div class="haptic-header">
                    <div class="haptic-status-group">
                      <div class="haptic-status-indicator" :class="{ active: isHapticsEnabled }">
                        <Radio :size="14" />
                      </div>
                      <div class="haptic-titles">
                        <span class="haptic-title">Vibration Pocket Alerts</span>
                        <span class="haptic-desc">
                          {{ isHapticsEnabled ? 'Vibrates continuously on table calls until confirmed' : 'Tactile vibration alerts currently muted' }}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="btn-toggle-haptics"
                      :class="{ active: isHapticsEnabled }"
                      @click="toggleHaptics()"
                    >
                      <Vibrate v-if="isHapticsEnabled" :size="14" />
                      <VibrateOff v-else :size="14" />
                      <span>{{ isHapticsEnabled ? 'ON' : 'OFF' }}</span>
                    </button>
                  </div>

                  <div class="haptic-actions-row">
                    <button
                      type="button"
                      class="btn-haptic-test-wide"
                      @click="handleHapticTest"
                    >
                      <Vibrate :size="15" />
                      <span>Test Pocket Buzz (Continuous Alarm)</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- SECTION 3: Venue & Tournament Utilities -->
              <div class="menu-section">
                <div class="section-label">TOURNAMENT UTILITIES</div>
                <div class="utilities-grid">
                  <button
                    type="button"
                    class="utility-btn"
                    @click="qrStore.openModal(); displayStore.closeMobileMenu()"
                  >
                    <QrCode :size="18" class="text-cyan" />
                    <span class="utility-label">QR Placards</span>
                  </button>

                  <button
                    type="button"
                    class="utility-btn"
                    @click="openPairModal(); displayStore.closeMobileMenu()"
                  >
                    <Tv :size="18" class="text-emerald" />
                    <span class="utility-label">Pair Bar TV</span>
                  </button>

                  <button
                    type="button"
                    class="utility-btn"
                    @click="helpStore.openModal(); displayStore.closeMobileMenu()"
                  >
                    <HelpCircle :size="18" class="text-amber" />
                    <span class="utility-label">Help & Support</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Creator PIN Unlock Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showPinModal" class="pin-modal-overlay" @click.self="showPinModal = false">
          <div class="pin-modal-card">
            <div class="pin-modal-header">
              <div class="pin-icon-wrap">
                <Lock :size="18" />
              </div>
              <h4 class="pin-modal-title">Unlock Director Mode</h4>
              <button type="button" class="btn-close-pin" @click="showPinModal = false">
                <X :size="16" />
              </button>
            </div>
            <p class="pin-modal-desc">
              Director tools and bracket editing are restricted to the tournament creator. Enter the 4-digit Creator PIN to unlock this device:
            </p>
            <form @submit.prevent="handleUnlockDirector">
              <div class="pin-input-group">
                <input
                  v-model="pinInput"
                  type="password"
                  inputmode="numeric"
                  maxlength="8"
                  placeholder="PIN"
                  class="pin-input"
                  autofocus
                />
                <button type="submit" class="btn-submit-pin">
                  Unlock
                </button>
              </div>
              <p v-if="pinError" class="pin-error-msg">{{ pinError }}</p>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Haptic Sensory Toast Alert -->
    <Transition name="toast">
      <div v-if="hapticToastMessage" class="haptic-toast" role="status">
        <span>{{ hapticToastMessage }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped src="./mobileNavDrawer.css"></style>
