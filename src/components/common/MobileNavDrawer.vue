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

<style scoped>
.menu-drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(3, 7, 18, 0.75);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
}

.menu-drawer-card {
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  background: #090e1a;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8), 0 0 30px rgba(6, 182, 212, 0.1);
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  border-radius: 0 0 16px 16px;
  overflow: hidden;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem 1.1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(15, 23, 42, 0.6);
}

.drawer-brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.mini-ball-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.mini-ball-num {
  font-size: 10px;
  font-weight: 900;
  color: #fff;
}

.drawer-title-group {
  display: flex;
  flex-direction: column;
}

.drawer-app-title {
  font-size: 0.88rem;
  font-weight: 800;
  color: #f1f5f9;
}

.drawer-meta-sub {
  font-size: 0.68rem;
  color: #94a3b8;
  font-family: var(--mono, monospace);
}

.btn-close-drawer {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  color: #94a3b8;
  padding: 0.35rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-close-drawer:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.15);
}

.drawer-scroll-body {
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  -webkit-overflow-scrolling: touch;
}

.menu-section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.section-label {
  font-size: 0.62rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #64748b;
  padding-left: 0.2rem;
}

.menu-items-grid {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.menu-item-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 0.85rem;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 10px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
  width: 100%;
}

.menu-item-row:hover {
  background: rgba(30, 41, 59, 0.8);
  border-color: rgba(56, 189, 248, 0.3);
}

.menu-item-row.active {
  background: rgba(6, 182, 212, 0.12);
  border-color: rgba(6, 182, 212, 0.4);
}

.item-icon-box {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.item-icon-box.cyan { background: rgba(6, 182, 212, 0.15); color: #38bdf8; }
.item-icon-box.emerald { background: rgba(16, 185, 129, 0.15); color: #34d399; }
.item-icon-box.purple { background: rgba(168, 85, 247, 0.15); color: #c084fc; }
.item-icon-box.amber { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
.item-icon-box.gold { background: rgba(234, 179, 8, 0.18); color: #facc15; }

.badge-addon {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.08rem 0.35rem;
  background: rgba(234, 179, 8, 0.2);
  color: #fde047;
  border-radius: 9999px;
  border: 1px solid rgba(234, 179, 8, 0.35);
}

.item-text-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.item-title-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.item-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: #f1f5f9;
}

.badge-creator {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.08rem 0.35rem;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border-radius: 9999px;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.badge-locked {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.08rem 0.35rem;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
}

.badge-active-view {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.08rem 0.35rem;
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
  border-radius: 9999px;
}

.item-subtitle {
  font-size: 0.68rem;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-arrow {
  color: #475569;
}

.haptic-card {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 10px;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.haptic-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.haptic-status-group {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.haptic-status-indicator {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
}

.haptic-status-indicator.active {
  background: rgba(16, 185, 129, 0.15);
  color: #10b981;
}

.haptic-titles {
  display: flex;
  flex-direction: column;
}

.haptic-title {
  font-size: 0.78rem;
  font-weight: 700;
  color: #f1f5f9;
}

.haptic-desc {
  font-size: 0.65rem;
  color: #94a3b8;
}

.btn-toggle-haptics {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.6rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #94a3b8;
  font-size: 0.7rem;
  font-weight: 800;
  cursor: pointer;
}

.btn-toggle-haptics.active {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(16, 185, 129, 0.4);
  color: #34d399;
}

.btn-haptic-test-wide {
  width: 100%;
  padding: 0.55rem;
  background: rgba(6, 182, 212, 0.1);
  border: 1px solid rgba(6, 182, 212, 0.3);
  border-radius: 7px;
  color: #38bdf8;
  font-size: 0.74rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-haptic-test-wide:hover {
  background: rgba(6, 182, 212, 0.2);
}

.utilities-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.45rem;
}

.utility-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.65rem;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 8px;
  color: #f1f5f9;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.utility-btn:hover {
  background: rgba(30, 41, 59, 0.8);
  border-color: rgba(255, 255, 255, 0.15);
}

.pin-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  z-index: 10001;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.pin-modal-card {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 1.25rem;
  max-width: 360px;
  width: 100%;
}

.pin-modal-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.pin-icon-wrap {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pin-modal-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #f1f5f9;
  flex: 1;
}

.btn-close-pin {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
}

.pin-modal-desc {
  font-size: 0.75rem;
  color: #94a3b8;
  line-height: 1.4;
  margin-bottom: 0.85rem;
}

.pin-input-group {
  display: flex;
  gap: 0.4rem;
}

.pin-input {
  flex: 1;
  background: #020617;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 7px;
  padding: 0.55rem;
  color: #f1f5f9;
  font-size: 1.1rem;
  font-family: var(--mono, monospace);
  text-align: center;
  letter-spacing: 0.2em;
}

.btn-submit-pin {
  background: #0284c7;
  border: none;
  border-radius: 7px;
  color: #fff;
  padding: 0 0.85rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.pin-error-msg {
  color: #f87171;
  font-size: 0.7rem;
  margin-top: 0.4rem;
}

.haptic-toast {
  position: fixed;
  bottom: 2rem;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34d399;
  padding: 0.6rem 1rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 700;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.6);
  z-index: 10002;
  white-space: nowrap;
}

.eight-ball-drawer-enter-active,
.eight-ball-drawer-leave-active {
  transition: opacity 0.25s ease;
}

.eight-ball-drawer-enter-active .menu-drawer-card,
.eight-ball-drawer-leave-active .menu-drawer-card {
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.eight-ball-drawer-enter-from,
.eight-ball-drawer-leave-to {
  opacity: 0;
}

.eight-ball-drawer-enter-from .menu-drawer-card,
.eight-ball-drawer-leave-to .menu-drawer-card {
  transform: translateY(-20px);
}
</style>
