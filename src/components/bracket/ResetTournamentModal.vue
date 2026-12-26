<script setup lang="ts">
/**
 * @file ResetTournamentModal.vue
 * @description Accessible, glassmorphism modal enforcing that ONLY the tournament creator
 * has reset capabilities. Non-creator devices require the 4-digit Creator PIN to authorize reset.
 */

import { ref, computed } from 'vue';
import { AlertTriangle, Lock, ShieldCheck, X } from 'lucide-vue-next';
import { useBracketStore } from '../../stores/bracketStore';
import { useAppI18n } from '../../i18n';

defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { t } = useAppI18n();
const bracketStore = useBracketStore();
const pinInput = ref('');
const errorMessage = ref<string | null>(null);
const isResetting = ref(false);

const isCreator = computed(() => bracketStore.isCurrentDeviceCreator);

async function handleConfirmReset() {
  errorMessage.value = null;
  isResetting.value = true;

  try {
    if (isCreator.value) {
      await bracketStore.resetTournament();
      emit('close');
    } else {
      if (!pinInput.value.trim()) {
        errorMessage.value = t('bracket.resetModal.pinRequiredError');
        isResetting.value = false;
        return;
      }
      const success = await bracketStore.resetTournament(pinInput.value);
      if (success) {
        pinInput.value = '';
        emit('close');
      } else {
        errorMessage.value = t('bracket.resetModal.incorrectPinError');
      }
    }
  } finally {
    isResetting.value = false;
  }
}

function handleClose() {
  pinInput.value = '';
  errorMessage.value = null;
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="handleClose"
      >
        <div class="modal-card">
          <!-- Header -->
          <div class="modal-header">
            <div class="modal-icon-badge" :class="isCreator ? 'destructive' : 'locked'">
              <AlertTriangle v-if="isCreator" :size="20" />
              <Lock v-else :size="20" />
            </div>
            <div class="header-titles">
              <h3 class="modal-title">
                {{ isCreator ? t('bracket.resetModal.resetTitle') : t('bracket.resetModal.restrictedTitle') }}
              </h3>
              <div v-if="isCreator" class="creator-badge">
                <ShieldCheck :size="12" />
                <span>{{ t('bracket.resetModal.verifiedCreator') }}</span>
              </div>
              <div v-else class="creator-badge locked-badge">
                <Lock :size="12" />
                <span>{{ t('bracket.resetModal.creatorRequired') }}</span>
              </div>
            </div>
            <button
              class="close-button"
              type="button"
              :aria-label="t('bracket.resetModal.closeDialog')"
              @click="handleClose"
            >
              <X :size="18" />
            </button>
          </div>

          <!-- Body -->
          <div class="modal-body">
            <p v-if="isCreator" class="modal-desc">
              {{ t('bracket.resetModal.creatorWarning') }}
            </p>
            <div v-else class="locked-container">
              <p class="modal-desc">
                {{ t('bracket.resetModal.lockedDescPre') }}<strong>{{ t('bracket.resetModal.lockedDescStrong') }}</strong>{{ t('bracket.resetModal.lockedDescPost') }}
              </p>

              <div class="pin-input-group">
                <label for="creator-pin-input" class="pin-label">{{ t('bracket.resetModal.pinLabel') }}</label>
                <input
                  id="creator-pin-input"
                  v-model="pinInput"
                  type="password"
                  maxlength="8"
                  :placeholder="t('bracket.resetModal.pinPlaceholder')"
                  class="pin-field"
                  @keyup.enter="handleConfirmReset"
                />
              </div>

              <div v-if="errorMessage" class="error-banner">
                {{ errorMessage }}
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="modal-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="handleClose"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              class="btn"
              :class="isCreator ? 'btn-danger' : 'btn-primary'"
              :disabled="isResetting"
              @click="handleConfirmReset"
            >
              {{ isCreator ? t('bracket.resetModal.resetBtn') : t('bracket.resetModal.authorizeBtn') }}
            </button>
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
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 7, 13, 0.78);
  backdrop-filter: blur(8px);
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 460px;
  background: linear-gradient(135deg, rgba(20, 26, 43, 0.98), rgba(12, 16, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 24px rgba(6, 182, 212, 0.15);
  padding: 24px;
  color: #f8fafc;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 16px;
  position: relative;
}

.modal-icon-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
}

.modal-icon-badge.destructive {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
}

.modal-icon-badge.locked {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.header-titles {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.modal-title {
  font-size: 17px;
  font-weight: 700;
  margin: 0;
  color: #f1f5f9;
}

.creator-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #34d399;
  background: rgba(16, 185, 129, 0.12);
  padding: 2px 7px;
  border-radius: 4px;
  width: fit-content;
}

.creator-badge.locked-badge {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.12);
}

.close-button {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
}

.close-button:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.modal-desc {
  font-size: 13.5px;
  color: #94a3b8;
  line-height: 1.5;
  margin: 0 0 14px;
}

.pin-input-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.pin-label {
  font-size: 11.5px;
  font-weight: 600;
  color: #cbd5e1;
}

.pin-field {
  width: 100%;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  padding: 10px 14px;
  color: #fff;
  font-size: 14px;
  letter-spacing: 2px;
  box-sizing: border-box;
}

.pin-field:focus {
  outline: none;
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(6, 182, 212, 0.2);
}

.error-banner {
  padding: 8px 12px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 6px;
  color: #fca5a5;
  font-size: 12px;
  margin-bottom: 12px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

.btn {
  padding: 9px 16px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.15s ease;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.btn-secondary:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.btn-primary {
  background: #0284c7;
  color: #fff;
}

.btn-primary:hover {
  background: #0369a1;
}

.btn-danger {
  background: #dc2626;
  color: #fff;
}

.btn-danger:hover {
  background: #b91c1c;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
</style>
