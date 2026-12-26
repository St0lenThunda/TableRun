<script setup lang="ts">
/**
 * @file ShotClockModal.vue
 * @description Glassmorphic modal overlay hosting the ShotClockWidget.
 * Allows refereeing matches with 30s shot clock, 60s break clock, extensions, and audio horns.
 */

import { onMounted, onUnmounted } from 'vue';
import { useShotClockStore } from '../../stores/shotClockStore';
import ShotClockWidget from './ShotClockWidget.vue';
import { useAppI18n } from '../../i18n';

const { t } = useAppI18n();
const shotClockStore = useShotClockStore();

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && shotClockStore.isOpen) {
    shotClockStore.closeClock();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeydown);
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="shotClockStore.isOpen"
        class="shot-clock-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="t('bracket.shotClock.modalAria')"
        @click.self="shotClockStore.closeClock()"
      >
        <ShotClockWidget
          :match="shotClockStore.activeMatch"
          :table-name="shotClockStore.activeTableName"
          @close="shotClockStore.closeClock()"
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.shot-clock-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(4, 7, 14, 0.72);
  backdrop-filter: blur(8px);
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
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
