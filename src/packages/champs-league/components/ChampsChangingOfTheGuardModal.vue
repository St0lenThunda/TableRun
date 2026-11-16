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
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsCaptains } from '../composables/useChampsCaptains';
import ChampsGuardHandoverForm from './ChampsGuardHandoverForm.vue';
import ConfirmModal from '../../../components/common/ConfirmModal.vue';
import {
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  X,
  Check,
  History,
} from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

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
          <h3 id="guard-modal-title">Changing of the Guard</h3>
        </div>
        <button type="button" class="btn-close-modal" aria-label="Close" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <!-- Pending Approval Banner (When a change has been requested) -->
      <div v-if="isGuardPending && pendingGuardProposal" class="guard-approval-banner">
        <div class="guard-top-row">
          <div class="guard-title-block">
            <ShieldAlert :size="20" />
            <span>Replacement Pending Dual Captain Approval</span>
          </div>
          <span class="guard-reason-badge">{{ pendingGuardProposal.reason }}</span>
        </div>

        <p class="guard-proposal-summary">
          Replace <strong>{{ pendingGuardProposal.currentCaptainName }}</strong> with
          <strong class="text-emerald-400">{{ pendingGuardProposal.newCaptainName }}</strong>
          for {{ pendingGuardProposal.targetTeam === 'home' ? store.activeSheet.homeTeam.name : store.activeSheet.awayTeam.name }}.
        </p>

        <!-- Both Captains Approval Cards -->
        <div class="guard-captains-grid">
          <!-- Home Captain Sign-off -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingGuardProposal.homeApproval.approved }"
          >
            <div>
              <div class="approver-role">Home Captain</div>
              <div class="approver-name">{{ pendingGuardProposal.homeApproval.captainName }}</div>
            </div>
            <div v-if="pendingGuardProposal.homeApproval.approved" class="approved-badge">
              <CheckCircle2 :size="16" class="text-emerald-400" />
              <span>Approved</span>
            </div>
            <button
              v-else
              type="button"
              class="btn-approve-guard"
              @click="handleApprove('home')"
            >
              <Check :size="14" />
              <span>Approve Handover</span>
            </button>
          </div>

          <!-- Away Captain Sign-off -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingGuardProposal.awayApproval.approved }"
          >
            <div>
              <div class="approver-role">Away Captain</div>
              <div class="approver-name">{{ pendingGuardProposal.awayApproval.captainName }}</div>
            </div>
            <div v-if="pendingGuardProposal.awayApproval.approved" class="approved-badge">
              <CheckCircle2 :size="16" class="text-emerald-400" />
              <span>Approved</span>
            </div>
            <button
              v-else
              type="button"
              class="btn-approve-guard"
              @click="handleApprove('away')"
            >
              <Check :size="14" />
              <span>Approve Handover</span>
            </button>
          </div>
        </div>

        <div class="guard-banner-actions">
          <button type="button" class="btn-cancel-guard" @click="handleTriggerReject">
            <X :size="14" />
            <span>Cancel Handover Request</span>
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
          <span>Match Handover History</span>
        </div>
        <div class="audit-list">
          <div v-for="log in guardAuditLog" :key="log.id" class="audit-item">
            <span class="audit-time">{{ log.timestampLabel }}</span>
            <span class="audit-text">
              {{ log.targetTeam === 'home' ? 'Home' : 'Away' }} captain changed from
              <strong>{{ log.oldCaptainName }}</strong> to
              <strong>{{ log.newCaptainName }}</strong> ({{ log.reason }})
            </span>
          </div>
        </div>
      </div>

      <!-- Cancel / Discard Guard Handover Confirmation Modal -->
      <ConfirmModal
        :is-open="isDiscardModalOpen"
        title="Cancel Captain Handover?"
        message="Are you sure you want to cancel and discard this Changing of the Guard request? The current captain will remain active."
        confirm-text="Discard Handover"
        cancel-text="Keep Request"
        :is-destructive="true"
        @confirm="handleConfirmReject"
        @cancel="isDiscardModalOpen = false"
      />
    </div>
  </div>
</template>

<style scoped>
.guard-modal-dialog {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 16px;
  padding: 24px;
  max-width: 580px;
  width: 90vw;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.7);
  color: #f8fafc;
}

.guard-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 12px;
}

.guard-header-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.guard-header-title h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
}

.btn-close-modal {
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  min-height: 44px;
  min-width: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.guard-proposal-summary {
  font-size: 14px;
  color: #e2e8f0;
  margin: 8px 0 16px 0;
}

.approver-role {
  font-size: 11px;
  color: #94a3b8;
  text-transform: uppercase;
}

.approver-name {
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
}

.approved-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #34d399;
}

.guard-banner-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}

.btn-cancel-guard {
  background: rgba(255, 255, 255, 0.08);
  border: none;
  color: #94a3b8;
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.guard-audit-section {
  margin-top: 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  padding-top: 16px;
}

.audit-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  text-transform: uppercase;
  color: #64748b;
  font-weight: 700;
  margin-bottom: 8px;
}

.audit-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.audit-item {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: #94a3b8;
  background: rgba(0, 0, 0, 0.2);
  padding: 6px 10px;
  border-radius: 6px;
}

.audit-time {
  color: #64748b;
  font-weight: 600;
}
</style>
