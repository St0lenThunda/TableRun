<script setup lang="ts">
/**
 * @file ConfirmModal.vue
 * @description Accessible, glassmorphism confirmation modal.
 * Adheres to the Spectral Suite rule: "No Native Dialogs (Premium UX)".
 */

import { AlertTriangle, X } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

interface Props {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  confirmText: '',
  cancelText: '',
  isDestructive: false,
});

const { t } = useAppI18n();

const emit = defineEmits<{
  (e: 'confirm'): void;
  (e: 'cancel'): void;
}>();
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="emit('cancel')"
      >
        <div class="modal-card">
          <!-- Header -->
          <div class="modal-header">
            <div class="modal-icon-badge" :class="{ destructive: isDestructive }">
              <AlertTriangle :size="20" />
            </div>
            <h3 class="modal-title">{{ title }}</h3>
            <button
              class="close-button"
              type="button"
              :aria-label="t('commonModals.confirm.closeDialog')"
              @click="emit('cancel')"
            >
              <X :size="18" />
            </button>
          </div>

          <!-- Body -->
          <div class="modal-body">
            <p>{{ message }}</p>
          </div>

          <!-- Actions -->
          <div class="modal-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="emit('cancel')"
            >
              {{ cancelText || t('common.cancel') }}
            </button>
            <button
              type="button"
              class="btn"
              :class="isDestructive ? 'btn-danger' : 'btn-primary'"
              @click="emit('confirm')"
            >
              {{ confirmText || t('common.confirm') }}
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
  background: rgba(4, 7, 13, 0.75);
  backdrop-filter: blur(8px);
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 440px;
  background: linear-gradient(135deg, rgba(26, 32, 48, 0.95), rgba(16, 20, 31, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 16px;
  box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.7),
              0 0 20px rgba(6, 182, 212, 0.1);
  padding: 24px;
  color: #f1f5f9;
}

.modal-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.modal-icon-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.15);
  color: #f59e0b;
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.modal-icon-badge.destructive {
  background: rgba(239, 68, 68, 0.15);
  color: #ef4444;
  border-color: rgba(239, 68, 68, 0.3);
}

.modal-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  flex: 1;
}

.close-button {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  transition: all 0.2s;
}

.close-button:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #f1f5f9;
}

.modal-body p {
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.6;
  margin: 0;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

.btn {
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 500;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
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
  background: linear-gradient(135deg, #06b6d4, #0891b2);
  color: #fff;
  box-shadow: 0 4px 12px rgba(6, 182, 212, 0.3);
}

.btn-primary:hover {
  filter: brightness(1.1);
}

.btn-danger {
  background: linear-gradient(135deg, #ef4444, #dc2626);
  color: #fff;
  box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3);
}

.btn-danger:hover {
  filter: brightness(1.1);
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
