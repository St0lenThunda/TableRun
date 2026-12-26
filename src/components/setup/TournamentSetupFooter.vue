<script setup lang="ts">
/**
 * @file TournamentSetupFooter.vue
 * @description Footer navigation and launch controls for TournamentSetupModal.
 */

import {
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Lock,
  AlertCircle,
  DollarSign,
  Zap,
  Sliders,
} from 'lucide-vue-next';
import { useAppI18n } from '../../i18n';

defineProps<{
  currentStep: 1 | 2 | 3;
  playerCount: number;
  tableCount: number;
  handicapType: 'NONE' | 'FARGO' | 'APA';
  trackFinancials: boolean;
  entryFee: number;
  projectedPot: number;
  totalCollected: number;
  unpaidCount: number;
  unpaidTotalDue: number;
  allDuesPaid: boolean;
  isLaunching: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'prev'): void;
  (e: 'next'): void;
  (e: 'mark-all-paid'): void;
  (e: 'launch', reviewFirst: boolean): void;
}>();

const { t } = useAppI18n();
</script>

<template>
  <!-- Unpaid Dues Blocking Banner (Displayed in Step 3 when dues pending) -->
  <div v-if="trackFinancials && !allDuesPaid && currentStep === 3" class="dues-warning-banner">
    <div class="dues-warning-left">
      <AlertCircle :size="16" />
      <span><strong>{{ t('setup.duesBlockingPrefix') }}</strong> {{ t('setup.duesBlockingText', { count: unpaidCount, owed: unpaidTotalDue }) }}</span>
    </div>
    <button type="button" class="btn-quick-collect" @click="emit('mark-all-paid')">
      <DollarSign :size="13" />
      <span>{{ t('setup.markAllPaidBtn', { fee: entryFee }) }}</span>
    </button>
  </div>

  <!-- Modal Footer: Step Navigation & Launch Controls -->
  <div class="modal-footer">
    <div class="footer-summary">
      <span class="step-counter-pill">{{ t('setup.stepCounter', { step: currentStep }) }}</span>
      <strong>{{ t('setup.playersCount', { count: playerCount }) }}</strong>
      <span>•</span>
      <strong>{{ t('setup.tablesCount', { count: tableCount }) }}</strong>
      <span>•</span>
      <span>{{ handicapType === 'NONE' ? t('setup.flatRace') : t('setup.handicapped') }}</span>
      <template v-if="trackFinancials">
        <span>•</span>
        <span :class="allDuesPaid ? 'text-emerald' : 'text-amber'">
          {{
            allDuesPaid
              ? t('setup.entryPotPaid', { fee: entryFee, pot: projectedPot })
              : t('setup.entryPotUnpaid', { fee: entryFee, collected: totalCollected, pot: projectedPot, unpaid: unpaidCount })
          }}
        </span>
      </template>
      <template v-else>
        <span>•</span>
        <span class="text-emerald">{{ t('setup.freePlayBadge') }}</span>
      </template>
    </div>

    <div class="footer-buttons">
      <button v-if="currentStep === 1" type="button" class="btn btn-secondary" @click="emit('close')">
        {{ t('common.cancel') }}
      </button>
      <button v-else type="button" class="btn btn-secondary" @click="emit('prev')">
        <ArrowLeft :size="15" />
        <span>{{ currentStep === 2 ? t('setup.backToRules') : t('setup.backToRoster') }}</span>
      </button>

      <button v-if="currentStep === 1" type="button" class="btn btn-step-next" @click="emit('next')">
        <span>{{ t('setup.continueRoster') }}</span>
        <ArrowRight :size="15" />
      </button>

      <button
        v-else-if="currentStep === 2"
        type="button"
        class="btn btn-step-next"
        :disabled="playerCount < 2"
        @click="emit('next')"
      >
        <span>{{ t('setup.continueTables') }}</span>
        <ArrowRight :size="15" />
      </button>

      <div v-else-if="currentStep === 3" class="step-3-launch-actions">
        <button
          type="button"
          class="btn btn-review-seed"
          :disabled="playerCount < 2 || (trackFinancials && !allDuesPaid) || isLaunching"
          :title="
            trackFinancials && !allDuesPaid
              ? t('setup.quickLaunchBlockedTitle', { count: unpaidCount })
              : t('setup.autoSeedReviewTitle')
          "
          @click="emit('launch', true)"
        >
          <Sliders :size="15" />
          <span>{{ t('setup.autoSeedReview') }}</span>
        </button>

        <button
          type="button"
          :class="['btn btn-launch', { 'btn-ignited': isLaunching }]"
          :disabled="playerCount < 2 || (trackFinancials && !allDuesPaid) || isLaunching"
          :title="
            trackFinancials && !allDuesPaid
              ? t('setup.quickLaunchBlockedTitle', { count: unpaidCount })
              : t('setup.quickLaunchTitle')
          "
          @click="emit('launch', false)"
        >
          <Zap v-if="isLaunching" :size="16" />
          <component
            :is="trackFinancials && !allDuesPaid ? Lock : CheckCircle"
            v-else
            :size="16"
          />
          <span>
            {{
              isLaunching
                ? t('setup.breakingRack')
                : trackFinancials && !allDuesPaid
                  ? t('setup.cannotStartBtn', { count: unpaidCount })
                  : t('setup.quickLaunch')
            }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
