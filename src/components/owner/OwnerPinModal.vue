<script setup lang="ts">
/**
 * @file OwnerPinModal.vue
 * @description Master PIN security barrier for the TableRun Owner Admin Suite.
 * Protects commercial venue data, financial ledgers, and hardware fleet
 * settings with a tactile 4-digit PIN pad.
 */

import { ref, onMounted, onUnmounted } from 'vue';
import { useOwnerStore } from '../../stores/ownerStore';
import { useDisplayStore } from '../../stores/displayStore';
import { triggerHapticFeedback } from '../../utils/hapticFeedback';
import { useAppI18n } from '../../i18n';
import { ShieldCheck, Delete, X } from 'lucide-vue-next';

const { t } = useAppI18n();
const ownerStore = useOwnerStore();
const displayStore = useDisplayStore();

const enteredPin = ref<string>('');
const isShaking = ref<boolean>(false);
const errorMessage = ref<string>('');

/**
 * Handles numeric key press from on-screen keypad or keyboard.
 */
function handleDigit(digit: string): void {
  if (enteredPin.value.length >= 4) return;
  triggerHapticFeedback('light');
  enteredPin.value += digit;
  errorMessage.value = '';

  if (enteredPin.value.length === 4) {
    submitPin();
  }
}

/**
 * Deletes the most recent digit entered.
 */
function handleBackspace(): void {
  triggerHapticFeedback('light');
  enteredPin.value = enteredPin.value.slice(0, -1);
  errorMessage.value = '';
}

/**
 * Clears the entered PIN completely.
 */
function handleClear(): void {
  triggerHapticFeedback('medium');
  enteredPin.value = '';
  errorMessage.value = '';
}

/**
 * Validates the entered PIN against the Master PIN in store.
 */
function submitPin(): void {
  const success = ownerStore.unlockOwner(enteredPin.value);
  if (success) {
    triggerHapticFeedback('success');
    enteredPin.value = '';
    errorMessage.value = '';
  } else {
    triggerHapticFeedback('warning');
    isShaking.value = true;
    errorMessage.value = t('owner.pinModal.incorrectPin');
    setTimeout(() => {
      isShaking.value = false;
      enteredPin.value = '';
    }, 450);
  }
}

/**
 * Exits Owner Admin Suite back to tournament operations or landing page.
 */
function handleCancel(): void {
  displayStore.toggleOwnerMode(false);
}

/**
 * Keyboard listener for physical keyboard entry.
 */
function handleKeyDown(e: KeyboardEvent): void {
  if (e.key >= '0' && e.key <= '9') {
    handleDigit(e.key);
  } else if (e.key === 'Backspace') {
    handleBackspace();
  } else if (e.key === 'Escape') {
    handleCancel();
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown);
});
</script>

<template>
  <div class="owner-pin-overlay">
    <div class="owner-pin-card" :class="{ shake: isShaking }">
      <div style="display: flex; justify-content: flex-end; width: 100%;">
        <button
          type="button"
          class="owner-tab-btn"
          style="min-height: 44px; padding: 0 8px;"
          @click="handleCancel"
          :aria-label="t('owner.pinModal.exitAria')"
        >
          <X :size="18" />
        </button>
      </div>

      <div style="background: rgba(245, 158, 11, 0.15); border-radius: 50%; padding: 16px; margin-bottom: 8px;">
        <ShieldCheck :size="36" color="#f59e0b" />
      </div>

      <h2 style="font-size: 20px; font-weight: 800; margin: 4px 0 2px 0;">
        {{ t('owner.pinModal.title') }}
      </h2>
      <p style="font-size: 13px; color: #94a3b8; margin: 0 0 16px 0;">
        {{ t('owner.pinModal.subtitle') }}
      </p>

      <!-- 4 Dot Indicators -->
      <div class="owner-pin-dots">
        <div class="owner-pin-dot" :class="{ filled: enteredPin.length >= 1 }"></div>
        <div class="owner-pin-dot" :class="{ filled: enteredPin.length >= 2 }"></div>
        <div class="owner-pin-dot" :class="{ filled: enteredPin.length >= 3 }"></div>
        <div class="owner-pin-dot" :class="{ filled: enteredPin.length >= 4 }"></div>
      </div>

      <div v-if="errorMessage" style="color: #ef4444; font-size: 12px; font-weight: 700; height: 18px; margin-bottom: 8px;">
        {{ errorMessage }}
      </div>
      <div v-else style="height: 18px; margin-bottom: 8px;"></div>

      <!-- Tactile Keypad Grid -->
      <div class="owner-keypad-grid">
        <button
          v-for="digit in ['1', '2', '3', '4', '5', '6', '7', '8', '9']"
          :key="digit"
          type="button"
          class="owner-keypad-btn"
          @click="handleDigit(digit)"
        >
          {{ digit }}
        </button>

        <button
          type="button"
          class="owner-keypad-btn"
          style="font-size: 14px; font-weight: 800; color: #94a3b8;"
          @click="handleClear"
          :aria-label="t('owner.pinModal.clearAria')"
        >
          {{ t('owner.pinModal.clear') }}
        </button>

        <button
          type="button"
          class="owner-keypad-btn"
          @click="handleDigit('0')"
        >
          0
        </button>

        <button
          type="button"
          class="owner-keypad-btn"
          @click="handleBackspace"
          :aria-label="t('owner.pinModal.deleteAria')"
        >
          <Delete :size="20" />
        </button>
      </div>
    </div>
  </div>
</template>

