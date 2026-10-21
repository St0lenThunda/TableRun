<script setup lang="ts">
/**
 * @file PlayerHeader.vue
 * @description Compact top mobile navigation bar for the player portal view.
 */

import { ref } from 'vue'
import { Tv, Eye, Lock, X, HelpCircle } from 'lucide-vue-next'
import { useBracketStore } from '../../stores/bracketStore'
import { useDisplayStore } from '../../stores/displayStore'
import { useHelpStore } from '../../stores/helpStore'

const bracketStore = useBracketStore()
const displayStore = useDisplayStore()
const helpStore = useHelpStore()

const showPinModal = ref(false)
const pinInput = ref('')
const pinError = ref<string | null>(null)

function returnToDirector(): void {
  displayStore.togglePlayerMode(false)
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
</script>

<template>
  <header class="player-header">
    <div class="header-branding">
      <div class="logo-circle">8</div>
      <div class="title-group">
        <h1 class="portal-title">{{ bracketStore.activeTournament?.name || 'Tournament Run' }}</h1>
        <div class="portal-meta">
          <span class="discipline-tag">{{ bracketStore.activeTournament?.discipline || '8-BALL' }}</span>
          <span class="race-tag">Race to {{ bracketStore.activeTournament?.defaultRaceTo || 3 }}</span>
          <span class="status-live">● Live</span>
        </div>
      </div>
    </div>

    <!-- Right: Director button (for creator) or Read-Only Viewer badge -->
    <div class="header-actions">
      <button
        v-if="bracketStore.isCurrentDeviceCreator"
        type="button"
        class="btn-exit-director"
        title="Switch to Director Operations View"
        @click="returnToDirector"
      >
        <Tv :size="13" />
        <span>Director</span>
      </button>

      <div v-else class="viewer-mode-badge" title="Live spectator mode — score editing is disabled">
        <Eye :size="12" class="text-cyan" />
        <span class="viewer-text">Viewer Mode</span>
        <button
          type="button"
          class="btn-lock-claim"
          title="Creator Director Unlock (PIN required)"
          @click="showPinModal = true"
        >
          <Lock :size="10" />
        </button>
      </div>

      <!-- Help, Support & Suggestions -->
      <button
        type="button"
        class="btn-player-help"
        title="Help, Support & Suggestions"
        @click="helpStore.openModal()"
      >
        <HelpCircle :size="14" />
      </button>
    </div>

    <!-- Creator PIN Unlock Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showPinModal" class="pin-modal-overlay" @click.self="showPinModal = false">
          <div class="pin-modal-card">
            <div class="pin-modal-header">
              <div class="pin-icon-wrap">
                <Lock :size="16" />
              </div>
              <h4 class="pin-modal-title">Unlock Director Mode</h4>
              <button type="button" class="btn-close-pin" @click="showPinModal = false">
                <X :size="16" />
              </button>
            </div>

            <p class="pin-modal-desc">
              This viewer device is currently in read-only mode. Enter the tournament Creator PIN to access director scorekeeping.
            </p>

            <div class="pin-form-group">
              <input
                v-model="pinInput"
                type="password"
                maxlength="8"
                placeholder="Enter 4-digit Creator PIN"
                class="pin-modal-input"
                @keyup.enter="handleUnlockDirector"
              />
              <button type="button" class="btn-pin-submit" @click="handleUnlockDirector">
                Unlock
              </button>
            </div>

            <div v-if="pinError" class="pin-error-text">
              {{ pinError }}
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </header>
</template>

<style scoped>
.player-header {
  height: 56px;
  background: rgba(15, 23, 42, 0.95);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(16px);
  padding: 0 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.header-branding {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.logo-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #38bdf8, #0369a1);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  font-size: 0.95rem;
  box-shadow: 0 0 12px rgba(6, 182, 212, 0.4);
}

.title-group {
  display: flex;
  flex-direction: column;
}

.portal-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.1;
}

.portal-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.68rem;
  color: #94a3b8;
  font-weight: 600;
  margin-top: 0.15rem;
}

.discipline-tag, .race-tag {
  background: rgba(255, 255, 255, 0.08);
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}

.status-live {
  color: #10b981;
  font-weight: 700;
}

.btn-exit-director {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.65rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  color: #94a3b8;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-exit-director:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
}

.viewer-mode-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  background: rgba(6, 182, 212, 0.12);
  border: 1px solid rgba(6, 182, 212, 0.25);
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #38bdf8;
}

.btn-lock-claim {
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #94a3b8;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: all 0.1s ease;
}

.btn-lock-claim:hover {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.btn-player-help {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #94a3b8;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-player-help:hover {
  background: rgba(6, 182, 212, 0.15);
  border-color: rgba(6, 182, 212, 0.4);
  color: #38bdf8;
}

.pin-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 7, 18, 0.8);
  backdrop-filter: blur(8px);
  padding: 16px;
}

.pin-modal-card {
  width: 100%;
  max-width: 380px;
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 14px;
  padding: 20px;
  color: #f8fafc;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.8);
}

.pin-modal-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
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
  flex-shrink: 0;
}

.pin-modal-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  flex: 1;
}

.btn-close-pin {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
  display: flex;
}

.pin-modal-desc {
  font-size: 12.5px;
  color: #94a3b8;
  line-height: 1.45;
  margin: 0 0 14px;
}

.pin-form-group {
  display: flex;
  gap: 8px;
}

.pin-modal-input {
  flex: 1;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 8px 12px;
  color: #fff;
  font-size: 13.5px;
  letter-spacing: 2px;
}

.pin-modal-input:focus {
  outline: none;
  border-color: #38bdf8;
}

.btn-pin-submit {
  background: #0284c7;
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 8px 14px;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-pin-submit:hover {
  background: #0369a1;
}

.pin-error-text {
  font-size: 11.5px;
  color: #f87171;
  margin-top: 8px;
}
</style>
