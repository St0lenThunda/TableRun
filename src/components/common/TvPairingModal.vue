<script setup lang="ts">
/**
 * @file TvPairingModal.vue
 * @description Modal dialog for Tournament Directors to connect a Bar TV screen
 * by entering the 6-digit code displayed on the TV.
 *
 * Implements a masked numeric input ('###-###') that strictly accepts 6 digits (0-9)
 * and auto-inserts the middle separator for rapid, ergonomic phone typing.
 */

import { computed } from 'vue';
import { useTvPairing } from '../../composables/useTvPairing';
import { getActiveChannelId } from '../../services/syncChannel';
import { useAppI18n } from '../../i18n';
import { X, Tv, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-vue-next';

const { t } = useAppI18n();

const {
  inputCode,
  isClaiming,
  claimError,
  claimSuccess,
  claimPairCode,
  isPairModalOpen,
  closePairModal,
} = useTvPairing();

const activeChannel = computed(() => getActiveChannelId());

/** Number of valid numeric digits currently entered (0 to 6) */
const cleanDigitsCount = computed(() => inputCode.value.replace(/\D/g, '').length);

/**
 * Handles the input event to enforce a numeric-only filter and '###-###' mask.
 * Automatically slices input to a maximum of 6 digits and positions the hyphen.
 */
function onCodeInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  const raw = target.value;
  // Strip out any non-digit characters and truncate to a maximum of 6 numbers
  const digits = raw.replace(/\D/g, '').slice(0, 6);

  let formatted = digits;
  if (digits.length > 3) {
    // Once more than 3 digits are entered, insert the separator (e.g. '123-4', '123-456')
    formatted = `${digits.slice(0, 3)}-${digits.slice(3)}`;
  } else if (digits.length === 3 && raw.endsWith('-')) {
    // If user explicitly typed a hyphen after the 3rd digit, keep it
    formatted = `${digits}-`;
  }

  inputCode.value = formatted;
  target.value = formatted;
}

/**
 * Intercepts keystrokes before they hit the input to guarantee only numbers are typed.
 * Prevents non-numeric characters (letters, punctuation, symbols) from ever registering.
 */
function onKeyDown(e: KeyboardEvent): void {
  // Allow navigation and edit keys (Backspace, Delete, Tab, Arrows, Enter, Copy/Paste shortcuts)
  if (
    e.key === 'Backspace' ||
    e.key === 'Delete' ||
    e.key === 'Tab' ||
    e.key === 'ArrowLeft' ||
    e.key === 'ArrowRight' ||
    e.key === 'Home' ||
    e.key === 'End' ||
    e.key === 'Enter' ||
    e.ctrlKey ||
    e.metaKey
  ) {
    return;
  }

  // Allow entering a hyphen if exactly 3 digits have been typed
  if (e.key === '-' && inputCode.value.replace(/\D/g, '').length === 3) {
    return;
  }

  // Strictly block any character that is not a numeric digit 0-9
  if (!/^\d$/.test(e.key)) {
    e.preventDefault();
    return;
  }

  // If already at 6 digits, block further input unless user has selected text to replace
  const digits = inputCode.value.replace(/\D/g, '');
  if (digits.length >= 6) {
    const input = e.target as HTMLInputElement;
    if (input.selectionStart !== input.selectionEnd) {
      return;
    }
    e.preventDefault();
  }
}

/**
 * Sanitizes pasted clipboard content down to strictly 6 numeric digits with the '###-###' mask.
 */
function onPaste(e: ClipboardEvent): void {
  e.preventDefault();
  const text = e.clipboardData?.getData('text') || '';
  const digits = text.replace(/\D/g, '').slice(0, 6);
  let formatted = digits;
  if (digits.length > 3) {
    formatted = `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  inputCode.value = formatted;
}

async function handleSubmit(): Promise<void> {
  const digits = inputCode.value.replace(/\D/g, '');
  if (digits.length !== 6) return;
  await claimPairCode(digits, activeChannel.value);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="isPairModalOpen" class="modal-backdrop" @click.self="closePairModal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="pair-modal-title">
          <!-- Header -->
          <div class="modal-header">
            <div class="title-group">
              <div class="icon-badge">
                <Tv :size="18" />
              </div>
              <div>
                <h3 id="pair-modal-title" class="title">{{ t('commonModals.tvPair.title') }}</h3>
                <p class="subtitle">{{ t('commonModals.tvPair.subtitle') }}</p>
              </div>
            </div>
            <button type="button" class="btn-close" :aria-label="t('common.close')" @click="closePairModal">
              <X :size="18" />
            </button>
          </div>

          <!-- Body -->
          <div class="modal-body">
            <!-- Channel Info Ribbon -->
            <div class="channel-ribbon">
              <span class="ribbon-label">{{ t('commonModals.tvPair.channelLabel') }}</span>
              <span class="ribbon-slug">{{ activeChannel }}</span>
            </div>

            <!-- Instructions -->
            <p class="instructions">
              {{ t('commonModals.tvPair.instructionsPre') }}<strong>{{ t('commonModals.tvPair.instructionsStrong') }}</strong>{{ t('commonModals.tvPair.instructionsPost') }}
            </p>

            <!-- Code Input with ###-### Mask -->
            <form @submit.prevent="handleSubmit">
              <div class="input-wrapper">
                <input
                  :value="inputCode"
                  type="text"
                  inputmode="numeric"
                  pattern="[0-9-]*"
                  maxlength="7"
                  placeholder="###-###"
                  class="code-input"
                  autofocus
                  autocomplete="off"
                  spellcheck="false"
                  :disabled="isClaiming || claimSuccess"
                  @input="onCodeInput"
                  @keydown="onKeyDown"
                  @paste="onPaste"
                />
              </div>

              <!-- Error State -->
              <div v-if="claimError" class="status-msg error">
                <AlertCircle :size="14" />
                <span>{{ claimError }}</span>
              </div>

              <!-- Success State -->
              <div v-if="claimSuccess" class="status-msg success">
                <CheckCircle2 :size="14" />
                <span>{{ t('commonModals.tvPair.pairedSuccess') }}</span>
              </div>

              <!-- Actions -->
              <div class="modal-actions">
                <button type="button" class="btn-cancel" @click="closePairModal">
                  {{ t('common.cancel') }}
                </button>
                <button
                  type="submit"
                  class="btn-submit"
                  :disabled="isClaiming || cleanDigitsCount !== 6 || claimSuccess"
                >
                  <RefreshCw v-if="isClaiming" :size="14" class="spin-icon" />
                  <CheckCircle2 v-else-if="claimSuccess" :size="14" />
                  <Tv v-else :size="14" />
                  <span>{{ isClaiming ? t('commonModals.tvPair.pairing') : claimSuccess ? t('commonModals.tvPair.pairedBtn') : t('commonModals.tvPair.pairBtn') }}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(4, 7, 14, 0.85);
  backdrop-filter: blur(14px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  padding: 1.5rem;
}

.modal-card {
  width: 100%;
  max-width: 440px;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(6, 182, 212, 0.35);
  border-radius: 18px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(6, 182, 212, 0.2);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.title-group {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.icon-badge {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(6, 182, 212, 0.15);
  color: #06b6d4;
  border: 1px solid rgba(6, 182, 212, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #f8fafc;
}

.subtitle {
  margin: 0.15rem 0 0 0;
  font-size: 0.75rem;
  color: #94a3b8;
}

.btn-close {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 0.35rem;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.btn-close:hover {
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.08);
}

.modal-body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.channel-ribbon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.75rem;
  background: rgba(6, 182, 212, 0.08);
  border: 1px solid rgba(6, 182, 212, 0.25);
  border-radius: 8px;
  font-size: 0.72rem;
}

.ribbon-label {
  color: #94a3b8;
}

.ribbon-slug {
  font-family: 'JetBrains Mono', monospace;
  font-weight: 700;
  color: #38bdf8;
}

.instructions {
  margin: 0;
  font-size: 0.8rem;
  color: #cbd5e1;
  line-height: 1.4;
}

.instructions strong {
  color: #ffffff;
}

.input-wrapper {
  margin-top: 0.5rem;
  display: flex;
  justify-content: center;
}

.code-input {
  width: 100%;
  max-width: 260px;
  background: rgba(2, 6, 23, 0.8);
  border: 2px solid rgba(6, 182, 212, 0.4);
  border-radius: 12px;
  padding: 0.75rem 1rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 1.75rem;
  font-weight: 900;
  color: #38bdf8;
  text-align: center;
  letter-spacing: 0.25em;
  outline: none;
  transition: all 0.2s ease;
}

.code-input:focus {
  border-color: #06b6d4;
  box-shadow: 0 0 20px rgba(6, 182, 212, 0.3);
}

.code-input::placeholder {
  color: rgba(6, 182, 212, 0.3);
  letter-spacing: 0.2em;
  font-weight: 700;
}

.status-msg {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  padding: 0.5rem 0.75rem;
  border-radius: 8px;
}

.status-msg.error {
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

.status-msg.success {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #6ee7b7;
}

.modal-actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 1rem;
}

.btn-cancel {
  flex: 1;
  padding: 0.65rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-submit {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.65rem;
  background: linear-gradient(135deg, #06b6d4, #2563eb);
  border: none;
  border-radius: 8px;
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);
  transition: all 0.15s ease;
}

.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spin-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
