<script setup lang="ts">
/**
 * @file ChampsRoundLineupAdjusterModal.vue
 * @description Modal for per-round lineup adjustments with dual-captain approval.
 *
 * Implements the user requirement:
 * "each round should have an adjustable lineup with the approval of both captains."
 */

import { ref, computed, watch } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsRoundLineups } from '../composables/useChampsRoundLineups';
import type { LeagueRackMatchup } from '../types';
import {
  Sliders,
  ShieldAlert,
  CheckCircle2,
  X,
  Check,
} from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{
  isOpen: boolean;
  roundNumber: number; // 1..4
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const store = useChampsLeagueStore();
const {
  pendingRoundProposal,
  isRoundProposalPending,
  proposeRoundChange,
  approveRoundChange,
  rejectRoundChange,
} = useChampsRoundLineups();

// Local draft matchups for the targeted round
const draftMatchups = ref<[LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] | null>(null);

// Watch for modal opening or roundNumber changing to initialize draft
watch(
  () => [props.isOpen, props.roundNumber],
  ([isOpen, rNum]) => {
    if (isOpen && typeof rNum === 'number') {
      const round = store.activeSheet.rounds[Number(rNum) - 1];
      if (round) {
        draftMatchups.value = [
          { ...round.matchups[0] },
          { ...round.matchups[1] },
          { ...round.matchups[2] },
        ];
      }
    }
  },
  { immediate: true },
);

const isCurrentRoundPending = computed(() => {
  return isRoundProposalPending.value && pendingRoundProposal.value?.roundNumber === props.roundNumber;
});

/**
 * Updates a player selection in a draft rack matchup.
 */
function updateDraftPlayer(rackIdx: number, side: 'home' | 'away', playerIndex: number): void {
  if (!draftMatchups.value) return;
  const target = draftMatchups.value[rackIdx];
  if (!target) return;

  if (side === 'home') {
    target.homePlayerIndex = playerIndex;
  } else {
    target.awayPlayerIndex = playerIndex;
  }
}

/**
 * Submits the round lineup proposal for dual captain approval.
 */
function submitProposal(): void {
  if (draftMatchups.value) {
    proposeRoundChange(
      props.roundNumber,
      draftMatchups.value,
      'Team Captain',
      `Tactical matchup adjustments for Round ${props.roundNumber}`,
    );
  }
}

/**
 * Approves the round change as Home or Away captain.
 */
function handleApprove(role: 'home' | 'away'): void {
  const finalized = approveRoundChange(role);
  if (finalized) {
    emit('close');
  }
}

/**
 * Cancels proposal.
 */
function handleReject(): void {
  rejectRoundChange();
}
</script>

<template>
  <div v-if="props.isOpen" class="claim-inline-backdrop" @click.self="emit('close')">
    <div class="round-adjust-dialog" role="dialog" aria-modal="true">
      <div class="guard-modal-header">
        <div class="guard-header-title">
          <Sliders :size="18" class="text-indigo-400" />
          <h3>Adjust Round {{ props.roundNumber }} Lineup</h3>
        </div>
        <button type="button" class="btn-close-modal" aria-label="Close" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <!-- Pending Dual Captain Approval Banner -->
      <div v-if="isCurrentRoundPending && pendingRoundProposal" class="guard-approval-banner">
        <div class="guard-top-row">
          <div class="guard-title-block">
            <ShieldAlert :size="20" />
            <span>Round {{ props.roundNumber }} Lineup Pending Dual Approval</span>
          </div>
        </div>

        <p class="guard-proposal-summary">
          Both team captains must sign off on this round's matchup adjustments before they take effect.
        </p>

        <div class="guard-captains-grid">
          <!-- Home Captain -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingRoundProposal.homeApproval.approved }"
          >
            <div>
              <div class="approver-role">Home Captain</div>
              <div class="approver-name">{{ pendingRoundProposal.homeApproval.captainName }}</div>
            </div>
            <div v-if="pendingRoundProposal.homeApproval.approved" class="approved-badge">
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
              <span>Approve Lineup</span>
            </button>
          </div>

          <!-- Away Captain -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingRoundProposal.awayApproval.approved }"
          >
            <div>
              <div class="approver-role">Away Captain</div>
              <div class="approver-name">{{ pendingRoundProposal.awayApproval.captainName }}</div>
            </div>
            <div v-if="pendingRoundProposal.awayApproval.approved" class="approved-badge">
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
              <span>Approve Lineup</span>
            </button>
          </div>
        </div>

        <div class="guard-banner-actions">
          <button type="button" class="btn-cancel-guard" @click="handleReject">
            <X :size="14" />
            <span>Cancel Adjustments</span>
          </button>
        </div>
      </div>

      <!-- Matchup Pairing Editor Form -->
      <div v-else-if="draftMatchups" class="round-editor-body">
        <p class="section-subtext">
          Customize player matchups for Round {{ props.roundNumber }}. Changes will require the mutual consent of both team captains.
        </p>

        <div class="round-matchup-editor">
          <div
            v-for="(matchup, mIdx) in draftMatchups"
            :key="`draft-${props.roundNumber}-${mIdx}`"
            class="round-slot-row"
          >
            <!-- Home Player Selector -->
            <div>
              <label class="slot-label">Home Rack {{ mIdx + 1 }}</label>
              <select
                class="slot-select"
                :value="matchup.homePlayerIndex"
                @change="(e) => updateDraftPlayer(mIdx, 'home', Number((e.target as HTMLSelectElement).value))"
              >
                <option
                  v-for="(p, pIdx) in store.activeSheet.homeTeam.players"
                  :key="p.id"
                  :value="pIdx"
                >
                  {{ p.name }} (Hdcp: {{ p.handicap }})
                </option>
              </select>
            </div>

            <span class="slot-vs">VS</span>

            <!-- Away Player Selector -->
            <div>
              <label class="slot-label">Away Rack {{ mIdx + 1 }}</label>
              <select
                class="slot-select"
                :value="matchup.awayPlayerIndex"
                @change="(e) => updateDraftPlayer(mIdx, 'away', Number((e.target as HTMLSelectElement).value))"
              >
                <option
                  v-for="(p, pIdx) in store.activeSheet.awayTeam.players"
                  :key="p.id"
                  :value="pIdx"
                >
                  {{ p.name }} (Hdcp: {{ p.handicap }})
                </option>
              </select>
            </div>
          </div>
        </div>

        <div class="guard-modal-actions">
          <button type="button" class="btn-cancel-claim" @click="emit('close')">
            <span>Cancel</span>
          </button>
          <button type="button" class="btn-submit-guard" @click="submitProposal">
            <Check :size="14" />
            <span>Request Captain Approval</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.slot-label {
  display: block;
  font-size: 11px;
  text-transform: uppercase;
  color: #94a3b8;
  margin-bottom: 4px;
}

.slot-vs {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
  align-self: center;
}
</style>
