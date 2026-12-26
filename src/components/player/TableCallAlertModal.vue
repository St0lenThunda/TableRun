<script setup lang="ts">
/**
 * @file TableCallAlertModal.vue
 * @description High-priority sensory modal for active table calls.
 * Displays when a player's match is assigned to a table. The phone continuously
 * vibrates every 2.2 seconds and ONLY STOPS when the player taps the confirm button.
 */

import { isAlertActive, activeAlertTableLabel, confirmAlert } from '../../utils/hapticFeedback';
import { useAppI18n } from '../../i18n';
import { Vibrate, CheckCircle2 } from 'lucide-vue-next';

const { t } = useAppI18n();

function handleConfirm() {
  confirmAlert();
}
</script>

<template>
  <Teleport to="body">
    <Transition name="alert-modal">
      <div
        v-if="isAlertActive"
        class="table-call-overlay"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="table-alert-title"
      >
        <div class="table-call-card">
          <!-- Animated Pulsing Vibrating Pager Ring -->
          <div class="pager-pulse-container">
            <div class="pulse-ring ring-1"></div>
            <div class="pulse-ring ring-2"></div>
            <div class="icon-core">
              <Vibrate :size="28" class="icon-vibrate" />
            </div>
          </div>

          <!-- Alert Information -->
          <div class="alert-content">
            <div class="alert-eyebrow">
              <span class="blinking-dot"></span>
              <span>{{ t('player.urgentTableCall') }}</span>
            </div>

            <h2 id="table-alert-title" class="alert-title">
              {{ activeAlertTableLabel || t('player.tableReadyFallback') }}
            </h2>

            <p class="alert-desc">
              {{ t('player.tableCallDesc') }}
            </p>
          </div>

          <!-- Big Tactile Confirmation Button -->
          <button
            type="button"
            class="btn-confirm-presence"
            autofocus
            @click="handleConfirm"
          >
            <CheckCircle2 :size="22" class="check-icon" />
            <span class="btn-text">{{ t('player.confirmOnMyWay') }}</span>
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.table-call-overlay {
  position: fixed;
  inset: 0;
  z-index: 10005;
  background: rgba(3, 7, 18, 0.88);
  backdrop-filter: blur(12px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1rem;
  box-sizing: border-box;
}

@media (min-width: 640px) {
  .table-call-overlay {
    align-items: center;
  }
}

.table-call-card {
  width: 100%;
  max-width: 420px;
  background: linear-gradient(145deg, #0f172a, #090d16);
  border: 2px solid #10b981;
  border-radius: 20px;
  padding: 1.75rem 1.25rem;
  box-shadow: 0 0 40px rgba(16, 185, 129, 0.35), 0 25px 50px -12px rgba(0, 0, 0, 0.9);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.25rem;
  animation: card-glow-pulse 2.2s infinite ease-in-out;
}

@keyframes card-glow-pulse {
  0%, 100% {
    box-shadow: 0 0 35px rgba(16, 185, 129, 0.3), 0 20px 40px rgba(0, 0, 0, 0.8);
    border-color: #10b981;
  }
  50% {
    box-shadow: 0 0 60px rgba(16, 185, 129, 0.55), 0 25px 50px rgba(0, 0, 0, 0.95);
    border-color: #34d399;
  }
}

/* Pulsing Vibrating Ring Visual */
.pager-pulse-container {
  position: relative;
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pulse-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid #10b981;
  opacity: 0;
  animation: pulse-wave 2.2s infinite cubic-bezier(0.2, 0.8, 0.2, 1);
}

.ring-2 {
  animation-delay: 0.6s;
}

@keyframes pulse-wave {
  0% {
    transform: scale(0.7);
    opacity: 0.8;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

.icon-core {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #34d399, #059669);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 0 20px rgba(16, 185, 129, 0.6);
  z-index: 1;
}

.icon-vibrate {
  animation: vibrate-wiggle 0.4s infinite ease-in-out alternate;
}

@keyframes vibrate-wiggle {
  0% { transform: rotate(-8deg); }
  100% { transform: rotate(8deg); }
}

.alert-content {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.alert-eyebrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  font-weight: 800;
  color: #34d399;
  letter-spacing: 1px;
}

.blinking-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 8px #10b981;
  animation: blink 0.9s infinite alternate;
}

@keyframes blink {
  0% { opacity: 0.2; }
  100% { opacity: 1; }
}

.alert-title {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 900;
  color: #ffffff;
  letter-spacing: 0.5px;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
}

.alert-desc {
  margin: 0;
  font-size: 0.85rem;
  color: #94a3b8;
  line-height: 1.4;
  padding: 0 0.5rem;
}

/* Big Tactile Confirmation Button */
.btn-confirm-presence {
  width: 100%;
  min-height: 44px;
  padding: 1rem 1.25rem;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 900;
  letter-spacing: 0.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  cursor: pointer;
  box-shadow: 0 10px 25px -5px rgba(16, 185, 129, 0.5), 0 0 20px rgba(16, 185, 129, 0.4);
  transition: all 0.15s ease;
  touch-action: manipulation;
}

.btn-confirm-presence:active {
  transform: scale(0.97);
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
}

.check-icon {
  flex-shrink: 0;
}

/* Modal Transitions */
.alert-modal-enter-active,
.alert-modal-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.alert-modal-enter-from,
.alert-modal-leave-to {
  opacity: 0;
  transform: scale(0.92) translateY(20px);
}
</style>
