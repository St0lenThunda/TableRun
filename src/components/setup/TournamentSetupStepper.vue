<script setup lang="ts">
/**
 * @file TournamentSetupStepper.vue
 * @description Interactive 3-step progress stepper track for TournamentSetupModal.
 */

import { Check } from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

defineProps<{
  currentStep: 1 | 2 | 3;
  playerCount: number;
  paidCount: number;
  trackFinancials: boolean;
  tableCount: number;
}>();

const emit = defineEmits<{
  (e: 'go-to-step', step: 1 | 2 | 3): void;
}>();

const { t } = useAppI18n();
</script>

<template>
  <div class="wizard-stepper" role="tablist">
    <!-- Step 1: Rules & Format -->
    <button
      type="button"
      class="wizard-step"
      :class="{ active: currentStep === 1, completed: currentStep > 1 }"
      @click="emit('go-to-step', 1)"
    >
      <div class="step-indicator">
        <Check v-if="currentStep > 1" :size="14" />
        <span v-else>1</span>
      </div>
      <div class="step-text">
        <span class="step-title">{{ t('setup.step1Title') }}</span>
        <span class="step-subtitle">{{ t('setup.step1Sub') }}</span>
      </div>
    </button>

    <div class="step-connector" :class="{ completed: currentStep > 1, 'laser-active': currentStep >= 1 }"></div>

    <!-- Step 2: Player Roster & Fees -->
    <button
      type="button"
      class="wizard-step"
      :class="{ active: currentStep === 2, completed: currentStep > 2 }"
      @click="emit('go-to-step', 2)"
    >
      <div class="step-indicator">
        <Check v-if="currentStep > 2" :size="14" />
        <span v-else>2</span>
      </div>
      <div class="step-text">
        <span class="step-title">{{ t('setup.step2Title') }}</span>
        <span class="step-subtitle">
          {{ t('setup.step2Sub', { count: playerCount }) }}
          <template v-if="trackFinancials">{{ t('setup.paidRatio', { paid: paidCount, total: playerCount }) }}</template>
          <template v-else>{{ t('setup.freePlay') }}</template>
        </span>
      </div>
    </button>

    <div class="step-connector" :class="{ completed: currentStep > 2, 'laser-active': currentStep >= 2 }"></div>

    <!-- Step 3: Venue Tables & Automation -->
    <button
      type="button"
      class="wizard-step"
      :class="{ active: currentStep === 3 }"
      :disabled="playerCount < 2"
      @click="emit('go-to-step', 3)"
    >
      <div class="step-indicator"><span>3</span></div>
      <div class="step-text">
        <span class="step-title">{{ t('setup.step3Title') }}</span>
        <span class="step-subtitle">{{ t('setup.step3Sub', { count: tableCount }) }}</span>
      </div>
    </button>
  </div>
</template>
