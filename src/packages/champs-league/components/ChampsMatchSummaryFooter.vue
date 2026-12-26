<script setup lang="ts">
/**
 * @file ChampsMatchSummaryFooter.vue
 * @description Official Match Summary & Dual-Captain End-of-Match Certification Footer.
 *
 * Implements the core domain rule:
 * Captain signing ONLY happens at the END of the match (after all 4 rounds / 12 racks are scored),
 * NEVER after individual rounds.
 *
 * Responsibilities:
 * 1. Displays final aggregate match points and round wins for Home & Away.
 * 2. Locks captain signatures while match is in progress (Rounds 1-3).
 * 3. Unlocks interactive digital signature pad when totalScoredRacks === 12.
 * 4. Displays verified signature proof upon final certification.
 * 5. On mobile carousel view, only surfaces on Round 4 or when viewing 'ALL' rounds.
 */

import { computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import type { ChampMatchSheet } from '../types';
import { PenTool, CheckCircle, Lock, Clock, Send, FileText } from 'lucide-vue-next';
import './champsMatrix.css';

const { t } = useAppI18n();

interface Props {
  sheet: ChampMatchSheet;
  isEffectiveReadOnly: boolean;
  isMatchFinished: boolean;
  selectedMobileRound: number | 'ALL';
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'openSignature', team: 'home' | 'away'): void;
  (e: 'attestPaper', team: 'home' | 'away'): void;
  (e: 'submitMatch'): void;
}>();

const isCertified = computed(
  () => Boolean(props.sheet.homeCaptainSignature && props.sheet.awayCaptainSignature),
);

const shouldShowSummary = computed(() => {
  if (props.selectedMobileRound === 'ALL') return true;
  return props.selectedMobileRound === 3 || props.isMatchFinished;
});

function handleSign(team: 'home' | 'away'): void {
  if (props.isEffectiveReadOnly || !props.isMatchFinished) return;
  emit('openSignature', team);
}
</script>

<template>
  <!-- Match Summary & Dual Captain Signatures Footer (Certified at End of Match) -->
  <div v-if="shouldShowSummary" class="match-summary-footer">
    <!-- Home Team Summary & Signature -->
    <div class="summary-half home-summary">
      <div class="totals-grid">
        <div class="total-row">
          <span class="label">{{ t('league.champs.summaryFooter.totalMatchPoints') }}</span>
          <span class="total-val">{{ props.sheet.totalMatchPoints.home }}</span>
        </div>
        <div class="total-row">
          <span class="label">{{ t('league.champs.summaryFooter.totalRoundWins') }}</span>
          <span class="total-val">{{ props.sheet.totalRoundWins.home }}</span>
        </div>
      </div>

      <div
        class="signature-box"
        :class="{ 'read-only': props.isEffectiveReadOnly || !props.isMatchFinished }"
        :title="!props.isMatchFinished ? t('league.champs.summaryFooter.sigLockedTitle') : t('league.champs.summaryFooter.sigClickTitle')"
        @click="handleSign('home')"
      >
        <div class="sig-label">{{ t('league.champs.summaryFooter.homeCertLabel') }}</div>
        <div v-if="props.sheet.homeCaptainSignature" class="signed-display">
          <CheckCircle class="w-4 h-4 text-emerald-400" />
          <span>{{ props.sheet.homeCaptainSignature.startsWith('data:') ? t('league.champs.summaryFooter.finalSigVerified') : props.sheet.homeCaptainSignature }}</span>
        </div>
        <div v-else-if="!props.isMatchFinished" class="sig-locked-pill">
          <Lock :size="12" />
          <span>{{ t('league.champs.summaryFooter.endOfMatchOnly') }}</span>
        </div>
        <div v-else class="unsigned-cta" style="flex-direction: column; gap: 6px; align-items: flex-start;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <PenTool class="w-4 h-4 text-cyan-400" />
            <span>{{ props.isEffectiveReadOnly ? t('league.champs.summaryFooter.awaitingFinalSig') : t('league.champs.summaryFooter.signFinalScore') }}</span>
          </div>
          <button
            v-if="!props.isEffectiveReadOnly"
            type="button"
            class="btn-paper-attest"
            @click.stop="emit('attestPaper', 'home')"
          >
            <FileText :size="13" />
            <span>{{ t('league.champs.summaryFooter.homeOnPaper') }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Away Team Summary & Signature -->
    <div class="summary-half away-summary">
      <div class="totals-grid">
        <div class="total-row">
          <span class="label">{{ t('league.champs.summaryFooter.totalMatchPoints') }}</span>
          <span class="total-val">{{ props.sheet.totalMatchPoints.away }}</span>
        </div>
        <div class="total-row">
          <span class="label">{{ t('league.champs.summaryFooter.totalRoundWins') }}</span>
          <span class="total-val">{{ props.sheet.totalRoundWins.away }}</span>
        </div>
      </div>

      <div
        class="signature-box"
        :class="{ 'read-only': props.isEffectiveReadOnly || !props.isMatchFinished }"
        :title="!props.isMatchFinished ? t('league.champs.summaryFooter.sigLockedTitle') : t('league.champs.summaryFooter.sigClickTitle')"
        @click="handleSign('away')"
      >
        <div class="sig-label">{{ t('league.champs.summaryFooter.awayCertLabel') }}</div>
        <div v-if="props.sheet.awayCaptainSignature" class="signed-display">
          <CheckCircle class="w-4 h-4 text-emerald-400" />
          <span>{{ props.sheet.awayCaptainSignature.startsWith('data:') ? t('league.champs.summaryFooter.finalSigVerified') : props.sheet.awayCaptainSignature }}</span>
        </div>
        <div v-else-if="!props.isMatchFinished" class="sig-locked-pill">
          <Lock :size="12" />
          <span>{{ t('league.champs.summaryFooter.endOfMatchOnly') }}</span>
        </div>
        <div v-else class="unsigned-cta" style="flex-direction: column; gap: 6px; align-items: flex-start;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <PenTool class="w-4 h-4 text-cyan-400" />
            <span>{{ props.isEffectiveReadOnly ? t('league.champs.summaryFooter.awaitingFinalSig') : t('league.champs.summaryFooter.signFinalScore') }}</span>
          </div>
          <button
            v-if="!props.isEffectiveReadOnly"
            type="button"
            class="btn-paper-attest"
            @click.stop="emit('attestPaper', 'away')"
          >
            <FileText :size="13" />
            <span>{{ t('league.champs.summaryFooter.awayOnPaper') }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Official Match Submission Bar -->
    <div v-if="isMatchFinished" style="grid-column: 1 / -1; display: flex; justify-content: center; padding-top: 6px;">
      <div v-if="sheet.submittedAt" class="signed-display" style="min-height: 44px; padding: 8px 16px; border-radius: 10px; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.4);">
        <CheckCircle class="w-4 h-4 text-emerald-400" />
        <span>{{ t('league.champs.summaryFooter.officialSubmitted', { time: new Date(sheet.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }) }}</span>
      </div>
      <button
        v-else-if="isCertified && !isEffectiveReadOnly"
        type="button"
        style="display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 10px 20px; border-radius: 10px; background: rgba(16, 185, 129, 0.22); border: 1px solid #10b981; color: #6ee7b7; font-weight: 800; font-size: 14px; cursor: pointer;"
        @click="emit('submitMatch')"
      >
        <Send :size="16" />
        <span>{{ t('league.champs.summaryFooter.submitOfficialMatch') }}</span>
      </button>
    </div>
  </div>

  <!-- Round Navigation Hint for Rounds 1-3 on Mobile (<768px) -->
  <div v-else class="round-nav-footer-hint">
    <Clock :size="13" />
    <span>{{ t('league.champs.summaryFooter.mobileHint', { round: (props.selectedMobileRound as number) + 1 }) }}</span>
  </div>
</template>

<style scoped>
.btn-paper-attest {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.45);
  background: rgba(251, 191, 36, 0.14);
  color: #fcd34d;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
</style>

