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
import { useLeagueStore } from '../../stores/leagueStore'
import { useAppI18n, formatDisciplineLabel } from '../../i18n'
import LanguageSelector from './LanguageSelector.vue'
import {
  isHapticsEnabled,
  toggleHaptics,
  startContinuousAlert,
  hapticKeyTap
} from '../../utils/hapticFeedback'

const { t } = useAppI18n()
const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const helpStore = useHelpStore()
const qrStore = useQrStore()
const champsLeagueStore = useLeagueStore()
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
  startContinuousAlert(t('commonModals.mobileDrawer.testTableLabel'))
  showToast(t('commonModals.mobileDrawer.testBuzzToast'))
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
    pinError.value = t('commonModals.mobileDrawer.enterPinError')
    return
  }
  const result = await bracketStore.claimCreatorWithPin(pinInput.value)
  if (result.ok) {
    showPinModal.value = false
    pinInput.value = ''
    displayStore.togglePlayerMode(false)
  } else if (result.reason === 'LOCKED') {
    const mins = Math.max(1, Math.ceil((result.retryAfterSec || 60) / 60))
    pinError.value = t('commonModals.mobileDrawer.lockedOutError', { mins })
  } else {
    pinError.value = t('commonModals.mobileDrawer.incorrectPinError')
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
          <div class="menu-drawer-card" role="dialog" aria-modal="true" :aria-label="t('commonModals.mobileDrawer.navAria')">
            <!-- Drawer Header -->
            <div class="drawer-header">
              <div class="drawer-brand">
                <div class="mini-ball-icon">
                  <span class="mini-ball-num">8</span>
                </div>
                <div class="drawer-title-group">
                  <span class="drawer-app-title">{{ t('commonModals.mobileDrawer.brandTitle') }}</span>
                  <span class="drawer-meta-sub">
                    {{
                      t('commonModals.mobileDrawer.raceMeta', {
                        discipline: formatDisciplineLabel(bracketStore.activeTournament?.discipline || '8-BALL', t),
                        race: bracketStore.activeTournament?.defaultRaceTo || 3,
                      })
                    }}
                  </span>
                </div>
              </div>
              <button
                type="button"
                class="btn-close-drawer"
                :aria-label="t('commonModals.mobileDrawer.closeAria')"
                @click="displayStore.closeMobileMenu"
              >
                <X :size="18" />
              </button>
            </div>

            <!-- Drawer Scroll Content -->
            <div class="drawer-scroll-body">
              <!-- SECTION 1: View Modes & Roles -->
              <div class="menu-section">
                <div class="section-label">{{ t('commonModals.mobileDrawer.displayRoleSection') }}</div>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.directorOps') }}</span>
                        <span v-if="bracketStore.isCurrentDeviceCreator" class="badge-creator">{{ t('commonModals.mobileDrawer.creatorBadge') }}</span>
                        <span v-else class="badge-locked"><Lock :size="10" /> {{ t('commonModals.mobileDrawer.pinRequiredBadge') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.directorOpsDesc') }}</span>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.playerPortal') }}</span>
                        <span v-if="displayStore.isPlayerMode" class="badge-active-view">{{ t('commonModals.mobileDrawer.currentViewBadge') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.playerPortalDesc') }}</span>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.tvKiosk') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.tvKioskDesc') }}</span>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.appInfo') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.appInfoDesc') }}</span>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.leagueName') }}</span>
                        <span class="badge-addon">{{ t('commonModals.mobileDrawer.addonBadge') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.leagueDesc') }}</span>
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
                        <span class="item-title">{{ t('commonModals.mobileDrawer.ownerSuite') }}</span>
                        <span class="badge-locked"><Lock :size="10" /> {{ t('commonModals.mobileDrawer.pinRequiredBadge') }}</span>
                      </div>
                      <span class="item-subtitle">{{ t('commonModals.mobileDrawer.ownerSuiteDesc') }}</span>
                    </div>
                    <ChevronRight :size="16" class="item-arrow" />
                  </button>
                </div>
              </div>

              <!-- SECTION 2: Sensory Pocket Haptics -->
              <div class="menu-section">
                <div class="section-label">{{ t('commonModals.mobileDrawer.hapticsSection') }}</div>
                <div class="haptic-card">
                  <div class="haptic-header">
                    <div class="haptic-status-group">
                      <div class="haptic-status-indicator" :class="{ active: isHapticsEnabled }">
                        <Radio :size="14" />
                      </div>
                      <div class="haptic-titles">
                        <span class="haptic-title">{{ t('commonModals.mobileDrawer.pocketAlerts') }}</span>
                        <span class="haptic-desc">
                          {{ isHapticsEnabled ? t('commonModals.mobileDrawer.hapticsOnDesc') : t('commonModals.mobileDrawer.hapticsOffDesc') }}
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
                      <span>{{ isHapticsEnabled ? t('common.on') : t('common.off') }}</span>
                    </button>
                  </div>

                  <div class="haptic-actions-row">
                    <button
                      type="button"
                      class="btn-haptic-test-wide"
                      @click="handleHapticTest"
                    >
                      <Vibrate :size="15" />
                      <span>{{ t('commonModals.mobileDrawer.testBuzzBtn') }}</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- SECTION 3: Venue & Tournament Utilities -->
              <div class="menu-section">
                <div class="section-label">{{ t('commonModals.mobileDrawer.utilitiesSection') }}</div>
                <div class="utilities-grid">
                  <button
                    type="button"
                    class="utility-btn"
                    @click="qrStore.openModal(); displayStore.closeMobileMenu()"
                  >
                    <QrCode :size="18" class="text-cyan" />
                    <span class="utility-label">{{ t('commonModals.mobileDrawer.qrPlacards') }}</span>
                  </button>

                  <button
                    type="button"
                    class="utility-btn"
                    @click="openPairModal(); displayStore.closeMobileMenu()"
                  >
                    <Tv :size="18" class="text-emerald" />
                    <span class="utility-label">{{ t('commonModals.mobileDrawer.pairBarTv') }}</span>
                  </button>

                  <button
                    type="button"
                    class="utility-btn"
                    @click="helpStore.openModal(); displayStore.closeMobileMenu()"
                  >
                    <HelpCircle :size="18" class="text-amber" />
                    <span class="utility-label">{{ t('commonModals.mobileDrawer.helpSupport') }}</span>
                  </button>
                </div>
              </div>

              <!-- SECTION 4: System / Preferences -->
              <div class="menu-section">
                <div class="section-label">{{ t('commonModals.mobileDrawer.systemSection') }}</div>
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border-radius: 10px; background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.2);">
                  <span style="font-size: 0.85rem; font-weight: 700; color: #e2e8f0;">{{ t('common.deviceLanguage') }}</span>
                  <LanguageSelector scope="device" />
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
              <h4 class="pin-modal-title">{{ t('commonModals.mobileDrawer.unlockTitle') }}</h4>
              <button type="button" class="btn-close-pin" @click="showPinModal = false">
                <X :size="16" />
              </button>
            </div>
            <p class="pin-modal-desc">
              {{ t('commonModals.mobileDrawer.unlockDesc') }}
            </p>
            <form @submit.prevent="handleUnlockDirector">
              <div class="pin-input-group">
                <input
                  v-model="pinInput"
                  type="password"
                  inputmode="numeric"
                  maxlength="8"
                  :placeholder="t('commonModals.mobileDrawer.pinPlaceholder')"
                  class="pin-input"
                  autofocus
                />
                <button type="submit" class="btn-submit-pin">
                  {{ t('commonModals.mobileDrawer.unlockBtn') }}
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
