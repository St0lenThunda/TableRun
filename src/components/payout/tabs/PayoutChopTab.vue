<script setup lang="ts">
/**
 * @file PayoutChopTab.vue
 * @description Late-Night Chop / Split Calculator.
 * Enables tournament directors to calculate and execute fair cash pot divisions when
 * competitors choose to split rather than play late-night finals (Equal vs Double Elimination Position-Weighted).
 */

import { computed } from 'vue';
import { usePayoutStore } from '../../../stores/payoutStore';
import type { ChopType } from '../../../types/payout';
import { useAppI18n } from '../../../i18n';
import { Scale, CheckCircle2, RotateCcw, AlertCircle, Award } from 'lucide-vue-next';
import './payoutChopTab.css';

const { t } = useAppI18n();
const payoutStore = usePayoutStore();

const summary = computed(() => payoutStore.summary);
const eligiblePlayers = computed(() => payoutStore.chopEligiblePlayers);
const chopAgreement = computed(() => payoutStore.chopAgreement);
const chopPaidPlayerIds = computed(() => payoutStore.chopPaidPlayerIds);

/**
 * Executes a chosen chop model.
 */
function handleExecuteChop(type: ChopType) {
  payoutStore.executeChop(type);
}

/**
 * Reverts to standard tournament bracket payout distribution.
 */
function handleClearChop() {
  payoutStore.clearChop();
}

function formatChopType(chopType: string): string {
  switch (chopType) {
    case 'EQUAL':
      return t('payout.chopTypes.EQUAL');
    case 'POSITION_WEIGHTED':
      return t('payout.chopTypes.POSITION_WEIGHTED');
    case 'CUSTOM':
      return t('payout.chopTypes.CUSTOM');
    default:
      return chopType;
  }
}
</script>

<template>
  <div class="chop-tab">
    <!-- Explanatory Header -->
    <div class="info-banner">
      <AlertCircle class="info-icon" :size="20" />
      <div class="info-text">
        <div class="info-title">{{ t('payout.chop.infoTitle') }}</div>
        <div class="info-desc">
          {{ t('payout.chop.infoDesc') }}
        </div>
      </div>
    </div>

    <!-- Active Agreement Alert -->
    <div v-if="chopAgreement?.isActive" class="active-chop-card">
      <div class="active-chop-header">
        <div class="badge-row">
          <CheckCircle2 class="text-emerald" :size="20" />
          <span class="active-title">{{ t('payout.chop.activeTitle') }}</span>
          <span class="type-tag">{{ t('payout.chop.splitTag', { type: formatChopType(chopAgreement.chopType) }) }}</span>
        </div>
        <button class="btn-clear" @click="handleClearChop">
          <RotateCcw :size="14" />
          <span>{{ t('payout.chop.cancelRevert') }}</span>
        </button>
      </div>

      <div class="agreement-grid">
        <div
          v-for="p in chopAgreement.players"
          :key="p.playerId"
          class="player-chop-card"
        >
          <div class="p-bracket-life">
            <span v-if="p.bracketLife === 'WINNERS_CHAMP'" class="badge-winners">{{ t('payout.chop.undefeatedBadge') }}</span>
            <span v-else-if="p.bracketLife === 'LOSERS_CHAMP'" class="badge-losers">{{ t('payout.chop.oneLossBadge') }}</span>
            <span v-else class="badge-alive">{{ t('payout.chop.survivingBadge') }}</span>
          </div>
          <div class="p-name">{{ p.playerName }}</div>
          <div class="p-final-amount">${{ p.finalAmount }}</div>
          <button
            type="button"
            class="btn-apply"
            style="min-height: 44px; margin-top: 8px; width: 100%;"
            @click="payoutStore.toggleChopPlayerPaid(p.playerId)"
          >
            {{ chopPaidPlayerIds.includes(p.playerId) ? t('payout.chop.paidOut') : t('payout.chop.markPaid') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Split Mode Selection -->
    <div v-else class="split-options">
      <!-- Option 1: Equal Chop -->
      <div class="split-card">
        <div class="card-top">
          <Scale class="text-cyan" :size="24" />
          <div>
            <div class="card-title">{{ t('payout.chop.equalTitle') }}</div>
            <div class="card-subtitle">{{ t('payout.chop.equalSubtitle') }}</div>
          </div>
        </div>

        <div class="preview-box">
          <div class="preview-item">
            <span class="preview-label">{{ t('payout.chop.totalPurseLabel') }}</span>
            <span class="preview-val">${{ summary.netPrizePurse }}</span>
          </div>
          <div class="preview-item">
            <span class="preview-label">{{ t('payout.chop.participatingLabel') }}</span>
            <span class="preview-val">{{ t('payout.chop.playersCount', { count: eligiblePlayers.length }) }}</span>
          </div>
          <div class="preview-item highlight">
            <span class="preview-label">{{ t('payout.chop.payoutEachLabel') }}</span>
            <span class="preview-val text-cyan">
              ~${{ eligiblePlayers.length > 0 ? Math.round(summary.netPrizePurse / eligiblePlayers.length) : 0 }}
            </span>
          </div>
        </div>

        <button
          class="btn-apply equal"
          :disabled="eligiblePlayers.length === 0 || summary.netPrizePurse === 0"
          @click="handleExecuteChop('EQUAL')"
        >
          <span>{{ t('payout.chop.agreeEqual') }}</span>
        </button>
      </div>

      <!-- Option 2: Position-Weighted Split (Double Elimination) -->
      <div class="split-card">
        <div class="card-top">
          <Award class="text-amber" :size="24" />
          <div>
            <div class="card-title">{{ t('payout.chop.weightedTitle') }}</div>
            <div class="card-subtitle">
              {{ t('payout.chop.weightedSubtitle') }}
            </div>
          </div>
        </div>

        <div class="preview-box">
          <template v-if="eligiblePlayers.length === 2">
            <div class="preview-item">
              <span class="preview-label">{{ t('payout.chop.undefeatedWinnersLabel') }}</span>
              <span class="preview-val text-amber">
                ${{ Math.round(summary.netPrizePurse * 0.62) }} (62%)
              </span>
            </div>
            <div class="preview-item">
              <span class="preview-label">{{ t('payout.chop.challengerLosersLabel') }}</span>
              <span class="preview-val text-slate">
                ${{ summary.netPrizePurse - Math.round(summary.netPrizePurse * 0.62) }} (38%)
              </span>
            </div>
          </template>
          <template v-else>
            <div class="preview-item">
              <span class="preview-label">{{ t('payout.chop.participatingLabel') }}</span>
              <span class="preview-val">{{ t('payout.chop.survivingCount', { count: eligiblePlayers.length }) }}</span>
            </div>
            <div class="preview-item">
              <span class="preview-label">{{ t('payout.chop.weightingLabel') }}</span>
              <span class="preview-val text-amber">{{ t('payout.chop.weightingFormula') }}</span>
            </div>
          </template>
        </div>

        <button
          class="btn-apply weighted"
          :disabled="eligiblePlayers.length < 2 || summary.netPrizePurse === 0"
          @click="handleExecuteChop('POSITION_WEIGHTED')"
        >
          <span>{{ t('payout.chop.agreeWeighted') }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
