<script setup lang="ts">
/**
 * @file ChampsChangingOfTheGuardModal.vue
 * @description Dual-Captain Approval Modal for captain replacements during league night.
 *
 * Modeled after official league protocols:
 * If an active captain must be replaced (e.g. has to go home early),
 * BOTH current captains must explicitly approve the handover before control transfers.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { ref } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from '../composables/useChampsCaptains';
import ChampsGuardHandoverForm from './ChampsGuardHandoverForm.vue';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import { ShieldAlert, CheckCircle2, RefreshCw, X, Check, History } from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useAppI18n();
const store = useChampsLeagueStore();
const {
  pendingGuardProposal,
  isGuardPending,
  guardAuditLog,
  proposeGuardChange,
  approveGuardChange,
  rejectGuardChange,
} = useChampsCaptains();

/**
 * Submits the proposal to initiate dual-captain approval.
 */
function handlePropose(payload: { targetTeam: 'home' | 'away'; newCaptainName: string; reason: string }): void {
  proposeGuardChange(
    payload.targetTeam,
    payload.newCaptainName,
    payload.reason,
  );
}

/**
 * Handles approval from either Home or Away captain.
 */
function handleApprove(role: 'home' | 'away'): void {
  const finalized = approveGuardChange(role);
  if (finalized) {
    emit('close');
  }
}

const isDiscardModalOpen = ref<boolean>(false);

function handleTriggerReject(): void {
  isDiscardModalOpen.value = true;
}

function handleConfirmReject(): void {
  rejectGuardChange();
  isDiscardModalOpen.value = false;
}
</script>

<template>
  <div v-if="props.isOpen" class="claim-inline-backdrop" @click.self="emit('close')">
    <div class="guard-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="guard-modal-title">
      <!-- Header -->
      <div class="guard-modal-header">
        <div class="guard-header-title">
          <RefreshCw :size="18" class="text-amber-400" />
          <h3 id="guard-modal-title">{{ t('league.champs.guard.title') }}</h3>
        </div>
        <button type="button" class="btn-close-modal" :aria-label="t('common.close')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <!-- Pending Approval Banner (When a change has been requested) -->
      <div v-if="isGuardPending && pendingGuardProposal" class="guard-approval-banner">
        <div class="guard-top-row">
          <div class="guard-title-block">
            <ShieldAlert :size="20" />
            <span>{{ t('league.champs.guard.pendingBanner') }}</span>
          </div>
          <span class="guard-reason-badge">{{ pendingGuardProposal.reason }}</span>
        </div>

        <p class="guard-proposal-summary">
          {{ t('league.champs.guard.replaceSummaryPre') }} <strong>{{ pendingGuardProposal.currentCaptainName }}</strong> {{ t('league.champs.guard.replaceSummaryMid') }}
          <strong class="text-emerald-400">{{ pendingGuardProposal.newCaptainName }}</strong>
          {{ t('league.champs.guard.replaceSummaryFor', { team: pendingGuardProposal.targetTeam === 'home' ? store.activeSheet.homeTeam.name : store.activeSheet.awayTeam.name }) }}
        </p>

        <!-- Both Captains Approval Cards -->
        <div class="guard-captains-grid">
          <!-- Home Captain Sign-off -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingGuardProposal.homeApproval.approved }"
          >
            <div>
              <div class="approver-role">{{ t('league.champs.roles.homeCaptain') }}</div>
              <div class="approver-name">{{ pendingGuardProposal.homeApproval.captainName }}</div>
            </div>
            <div v-if="pendingGuardProposal.homeApproval.approved" class="approved-badge">
              <CheckCircle2 :size="16" class="text-emerald-400" />
              <span>{{ t('league.champs.lineupApproval.approved') }}</span>
            </div>
            <button
              v-else
              type="button"
              class="btn-approve-guard"
              @click="handleApprove('home')"
            >
              <Check :size="14" />
              <span>{{ t('league.champs.guard.approveHandover') }}</span>
            </button>
          </div>

          <!-- Away Captain Sign-off -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingGuardProposal.awayApproval.approved }"
          >
            <div>
              <div class="approver-role">{{ t('league.champs.roles.awayCaptain') }}</div>
              <div class="approver-name">{{ pendingGuardProposal.awayApproval.captainName }}</div>
            </div>
            <div v-if="pendingGuardProposal.awayApproval.approved" class="approved-badge">
              <CheckCircle2 :size="16" class="text-emerald-400" />
              <span>{{ t('league.champs.lineupApproval.approved') }}</span>
            </div>
            <button
              v-else
              type="button"
              class="btn-approve-guard"
              @click="handleApprove('away')"
            >
              <Check :size="14" />
              <span>{{ t('league.champs.guard.approveHandover') }}</span>
            </button>
          </div>
        </div>

        <div class="guard-banner-actions">
          <button type="button" class="btn-cancel-guard" @click="handleTriggerReject">
            <X :size="14" />
            <span>{{ t('league.champs.guard.cancelRequest') }}</span>
          </button>
        </div>
      </div>

      <!-- Propose New Replacement Form (When no proposal is pending) -->
      <ChampsGuardHandoverForm
        v-else
        :home-team-name="store.activeSheet.homeTeam.name"
        :away-team-name="store.activeSheet.awayTeam.name"
        :home-players="store.activeSheet.homeTeam.players"
        :away-players="store.activeSheet.awayTeam.players"
        @propose="handlePropose"
      />

      <!-- Audit Trail of Previous Handover Decisions -->
      <div v-if="guardAuditLog.length > 0" class="guard-audit-section">
        <div class="audit-title">
          <History :size="14" />
          <span>{{ t('league.champs.guard.auditTitle') }}</span>
        </div>
        <div class="audit-list">
          <div v-for="log in guardAuditLog" :key="log.id" class="audit-item">
            <span class="audit-time">{{ log.timestampLabel }}</span>
            <span class="audit-text">
              {{ t('league.champs.guard.auditEntryPre', { side: log.targetTeam === 'home' ? t('league.champs.roles.home') : t('league.champs.roles.away') }) }}
              <strong>{{ log.oldCaptainName }}</strong> {{ t('league.champs.guard.auditEntryTo') }}
              <strong>{{ log.newCaptainName }}</strong> ({{ log.reason }})
            </span>
          </div>
        </div>
      </div>

      <!-- Cancel / Discard Guard Handover Confirmation Modal -->
      <ConfirmModal
        :is-open="isDiscardModalOpen"
        :title="t('league.champs.confirm.cancelGuardTitle')"
        :message="t('league.champs.confirm.cancelGuardMsg')"
        :confirm-text="t('league.champs.confirm.cancelGuardConfirm')"
        :cancel-text="t('league.champs.confirm.cancelGuardCancel')"
        :is-destructive="true"
        @confirm="handleConfirmReject"
        @cancel="isDiscardModalOpen = false"
      />
    </div>
  </div>
</template>

<style scoped src="./champsChangingOfTheGuardModal.css"></style>
