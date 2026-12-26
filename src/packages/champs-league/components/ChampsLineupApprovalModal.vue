<script setup lang="ts">
/**
 * @file ChampsLineupApprovalModal.vue
 * @description Interactive Dual-Captain Approval workflow banner for lineup reorders.
 *
 * In cue-sports leagues, changing lineup positions alters the scheduled matchups.
 * This component requires explicit verification from BOTH Home and Away captains
 * before allowing any roster reorder to be finalized on the official score sheet.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref, computed } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import { ShieldAlert, CheckCircle2, Clock, Check, X, Zap } from 'lucide-vue-next';
import './champsLineup.css';

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const proposal = computed(() => store.pendingLineupProposal);

const isAllApproved = computed(() => {
  if (!proposal.value) return false;
  return proposal.value.homeApproval.approved && proposal.value.awayApproval.approved;
});

/**
 * Summary string of the proposed lineup.
 */
const proposedSummaryText = computed(() => {
  if (!proposal.value) return '';
  const teamLabel = proposal.value.targetTeam === 'home'
    ? `${t('league.champs.roles.home')} (${store.activeSheet.homeTeam.name})`
    : `${t('league.champs.roles.away')} (${store.activeSheet.awayTeam.name})`;

  const players = proposal.value.targetTeam === 'home'
    ? proposal.value.proposedHomePlayers
    : proposal.value.proposedAwayPlayers;

  const names = players.map((p, idx) => `#${idx + 1} ${p.name} (${p.handicap})`).join(' · ');
  return `${teamLabel}: ${names}`;
});

/**
 * Approves the lineup proposal as either Home or Away captain using 1-tap quick approval.
 *
 * @param role - 'home' or 'away'
 */
function handleQuickApprove(role: 'home' | 'away'): void {
  store.approveLineup(role);
}

/**
 * Approves the lineup proposal for both teams simultaneously.
 * Highly convenient when both team captains are collaborating on a single shared device poolside.
 */
function handleQuickApproveBoth(): void {
  store.approveBothLineups();
}

const isDiscardModalOpen = ref<boolean>(false);

function handleTriggerCancel(): void {
  isDiscardModalOpen.value = true;
}

function handleConfirmDiscard(): void {
  store.rejectLineupProposal();
  isDiscardModalOpen.value = false;
}
</script>

<template>
  <div
    v-if="proposal"
    class="lineup-approval-banner"
    :class="{ 'is-all-approved': isAllApproved }"
    role="region"
    :aria-label="t('league.champs.lineupApproval.regionAria')"
  >
    <!-- Top Row: Status Title & Proposed Summary -->
    <div class="banner-top-row">
      <div class="banner-status-title">
        <CheckCircle2 v-if="isAllApproved" :size="20" class="text-emerald-400" />
        <ShieldAlert v-else :size="20" class="text-amber-400" />
        <span>
          {{ isAllApproved ? t('league.champs.lineupApproval.approvedTitle') : t('league.champs.lineupApproval.pendingTitle') }}
        </span>
      </div>

      <div class="banner-proposed-summary">
        <strong>{{ t('league.champs.lineupApproval.proposedLabel') }}</strong> {{ proposedSummaryText }}
      </div>
    </div>

    <!-- Dual Captain Approval Cards -->
    <div class="captains-approval-grid">
      <!-- Home Captain Approval Card -->
      <div
        class="captain-approval-card home"
        :class="{ approved: proposal.homeApproval.approved }"
      >
        <div class="cap-card-header">
          <span class="cap-role-title">{{ t('league.champs.lineupApproval.homeCaptainLabel', { team: store.activeSheet.homeTeam.name }) }}</span>
          <span v-if="proposal.homeApproval.approved" class="cap-approved-badge">
            <CheckCircle2 :size="14" />
            <span>{{ t('league.champs.lineupApproval.approved') }}</span>
          </span>
          <span v-else class="cap-pending-badge">
            <Clock :size="13" />
            <span>{{ t('league.champs.lineupApproval.awaitingApproval') }}</span>
          </span>
        </div>

        <div v-if="!proposal.homeApproval.approved" class="cap-btn-group">
          <button
            type="button"
            class="btn-approve-captain"
            @click="handleQuickApprove('home')"
          >
            <Check :size="16" />
            <span>{{ t('league.champs.lineupApproval.approveLineup') }}</span>
          </button>
        </div>
        <div v-else class="cap-approved-details">
          <span class="text-xs text-slate-300">
            {{ t('league.champs.lineupApproval.approvedBy', { name: proposal.homeApproval.captainName }) }}
          </span>
        </div>
      </div>

      <!-- Away Captain Approval Card -->
      <div
        class="captain-approval-card away"
        :class="{ approved: proposal.awayApproval.approved }"
      >
        <div class="cap-card-header">
          <span class="cap-role-title">{{ t('league.champs.lineupApproval.awayCaptainLabel', { team: store.activeSheet.awayTeam.name }) }}</span>
          <span v-if="proposal.awayApproval.approved" class="cap-approved-badge">
            <CheckCircle2 :size="14" />
            <span>{{ t('league.champs.lineupApproval.approved') }}</span>
          </span>
          <span v-else class="cap-pending-badge">
            <Clock :size="13" />
            <span>{{ t('league.champs.lineupApproval.awaitingApproval') }}</span>
          </span>
        </div>

        <div v-if="!proposal.awayApproval.approved" class="cap-btn-group">
          <button
            type="button"
            class="btn-approve-captain"
            @click="handleQuickApprove('away')"
          >
            <Check :size="16" />
            <span>{{ t('league.champs.lineupApproval.approveLineup') }}</span>
          </button>
        </div>
        <div v-else class="cap-approved-details">
          <span class="text-xs text-slate-300">
            {{ t('league.champs.lineupApproval.approvedBy', { name: proposal.awayApproval.captainName }) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Bottom Actions: Cancel / Revert & Single-Device Mutual Approval -->
    <div class="banner-footer-actions">
      <button
        v-if="!isAllApproved"
        type="button"
        class="btn-approve-both"
        :title="t('league.champs.lineupApproval.quickApproveBothTitle')"
        @click="handleQuickApproveBoth"
      >
        <Zap :size="15" />
        <span>{{ t('league.champs.lineupApproval.quickApproveBoth') }}</span>
      </button>

      <button
        type="button"
        class="btn-cancel-reorder"
        @click="handleTriggerCancel"
      >
        <X :size="15" />
        <span>{{ t('league.champs.lineupApproval.cancelReorder') }}</span>
      </button>
    </div>

    <!-- Discard Lineup Proposal Confirmation Modal -->
    <ConfirmModal
      :is-open="isDiscardModalOpen"
      :title="t('league.champs.confirm.discardLineupTitle')"
      :message="t('league.champs.confirm.discardLineupMsg')"
      :confirm-text="t('league.champs.confirm.discardLineupConfirm')"
      :cancel-text="t('league.champs.confirm.discardLineupCancel')"
      :is-destructive="true"
      @confirm="handleConfirmDiscard"
      @cancel="isDiscardModalOpen = false"
    />
  </div>
</template>
