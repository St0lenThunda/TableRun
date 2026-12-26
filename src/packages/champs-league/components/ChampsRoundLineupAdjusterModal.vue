<script setup lang="ts">
/**
 * @file ChampsRoundLineupAdjusterModal.vue
 * @description Modal for per-round lineup adjustments with dual-captain approval.
 *
 * Implements the user requirement:
 * "each round should have an adjustable lineup with the approval of both captains."
 */

import { ref, computed, watch } from 'vue';
import { useAppI18n } from '../../../i18n';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import { useChampsRoundLineups } from '../composables/useChampsRoundLineups';
import type { LeagueRackMatchup } from '../types';
import { Sliders, ShieldAlert, CheckCircle2, X, Check, RotateCw, Lock, Unlock } from 'lucide-vue-next';
import './champsCaptains.css';

const props = defineProps<{ isOpen: boolean; roundNumber: number }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const { t } = useAppI18n();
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
/** In standard league play, Home stays fixed and only Away rotates across rounds. */
const isHomeLocked = ref<boolean>(true);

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

/** Rotates Away's 3-player lineup order by +1 slot while keeping Home fixed. */
function rotateAwayOrder(): void {
  if (!draftMatchups.value) return;
  const [m0, m1, m2] = draftMatchups.value;
  const next0 = m1.awayPlayerIndex;
  const next1 = m2.awayPlayerIndex;
  const next2 = m0.awayPlayerIndex;
  m0.awayPlayerIndex = next0;
  m1.awayPlayerIndex = next1;
  m2.awayPlayerIndex = next2;
}

/** Resets Home to fixed [0, 1, 2] and Away to standard round rotation. */
function resetStandardRotation(): void {
  if (!draftMatchups.value) return;
  const offset = (props.roundNumber - 1) % 3;
  draftMatchups.value.forEach((m, idx) => {
    m.homePlayerIndex = idx;
    m.awayPlayerIndex = (idx + offset) % 3;
  });
}

/**
 * Submits the round lineup proposal for dual captain approval.
 */
function submitProposal(): void {
  if (draftMatchups.value) {
    proposeRoundChange(
      props.roundNumber,
      draftMatchups.value,
      t('league.champs.roles.captain'),
      t('league.champs.roundAdjust.tacticalNote', { round: props.roundNumber }),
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
          <h3>{{ t('league.champs.roundAdjust.title', { round: props.roundNumber }) }}</h3>
        </div>
        <button type="button" class="btn-close-modal" :aria-label="t('common.close')" @click="emit('close')">
          <X :size="18" />
        </button>
      </div>

      <!-- Pending Dual Captain Approval Banner -->
      <div v-if="isCurrentRoundPending && pendingRoundProposal" class="guard-approval-banner">
        <div class="guard-top-row">
          <div class="guard-title-block">
            <ShieldAlert :size="20" />
            <span>{{ t('league.champs.roundAdjust.pendingTitle', { round: props.roundNumber }) }}</span>
          </div>
        </div>

        <p class="guard-proposal-summary">
          {{ t('league.champs.roundAdjust.pendingDesc') }}
        </p>

        <div class="guard-captains-grid">
          <!-- Home Captain -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingRoundProposal.homeApproval.approved }"
          >
            <div>
              <div class="approver-role">{{ t('league.champs.roles.homeCaptain') }}</div>
              <div class="approver-name">{{ pendingRoundProposal.homeApproval.captainName }}</div>
            </div>
            <div v-if="pendingRoundProposal.homeApproval.approved" class="approved-badge">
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
              <span>{{ t('league.champs.roundAdjust.approveLineup') }}</span>
            </button>
          </div>

          <!-- Away Captain -->
          <div
            class="guard-approver-card"
            :class="{ approved: pendingRoundProposal.awayApproval.approved }"
          >
            <div>
              <div class="approver-role">{{ t('league.champs.roles.awayCaptain') }}</div>
              <div class="approver-name">{{ pendingRoundProposal.awayApproval.captainName }}</div>
            </div>
            <div v-if="pendingRoundProposal.awayApproval.approved" class="approved-badge">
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
              <span>{{ t('league.champs.roundAdjust.approveLineup') }}</span>
            </button>
          </div>
        </div>

        <div class="guard-banner-actions">
          <button type="button" class="btn-cancel-guard" @click="handleReject">
            <X :size="14" />
            <span>{{ t('league.champs.roundAdjust.cancelAdjustments') }}</span>
          </button>
        </div>
      </div>

      <!-- Matchup Pairing Editor Form -->
      <div v-else-if="draftMatchups" class="round-editor-body">
        <p class="section-subtext">
          {{ t('league.champs.roundAdjust.editorDesc', { table: store.activeSheet.tableNumber || 1, round: props.roundNumber }) }}
        </p>

        <div class="away-rotation-toolbar">
          <button type="button" class="btn-rotate-away" @click="rotateAwayOrder">
            <RotateCw :size="15" />
            <span>{{ t('league.champs.roundAdjust.rotateAway') }}</span>
          </button>
          <button type="button" class="btn-rotate-secondary" @click="resetStandardRotation">
            <span>{{ t('league.champs.roundAdjust.standardRound', { round: props.roundNumber }) }}</span>
          </button>
          <button type="button" class="btn-rotate-secondary" @click="isHomeLocked = !isHomeLocked">
            <Lock v-if="isHomeLocked" :size="14" />
            <Unlock v-else :size="14" />
            <span>{{ isHomeLocked ? t('league.champs.roundAdjust.homeFixed') : t('league.champs.roundAdjust.homeUnlocked') }}</span>
          </button>
        </div>

        <div class="round-matchup-editor">
          <div
            v-for="(matchup, mIdx) in draftMatchups"
            :key="`draft-${props.roundNumber}-${mIdx}`"
            class="round-slot-row"
          >
            <!-- Home Player Selector -->
            <div>
              <label class="slot-label">{{ t('league.champs.roundAdjust.homeRack', { rack: t('glossary.rack'), number: mIdx + 1 }) }} <span v-if="isHomeLocked">🔒</span></label>
              <select
                class="slot-select"
                :value="matchup.homePlayerIndex"
                :disabled="isHomeLocked"
                @change="(e) => updateDraftPlayer(mIdx, 'home', Number((e.target as HTMLSelectElement).value))"
              >
                <option
                  v-for="(p, pIdx) in store.activeSheet.homeTeam.players"
                  :key="p.id"
                  :value="pIdx"
                >
                  {{ t('league.champs.roundAdjust.hdcpOption', { name: p.name, hdcp: p.handicap }) }}
                </option>
              </select>
            </div>

            <span class="slot-vs">{{ t('common.vs') }}</span>

            <!-- Away Player Selector -->
            <div>
              <label class="slot-label">{{ t('league.champs.roundAdjust.awayRack', { rack: t('glossary.rack'), number: mIdx + 1 }) }}</label>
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
                  {{ t('league.champs.roundAdjust.hdcpOption', { name: p.name, hdcp: p.handicap }) }}
                </option>
              </select>
            </div>
          </div>
        </div>

        <div class="guard-modal-actions">
          <button type="button" class="btn-cancel-claim" @click="emit('close')">
            <span>{{ t('common.cancel') }}</span>
          </button>
          <button type="button" class="btn-submit-guard" @click="submitProposal">
            <Check :size="14" />
            <span>{{ t('league.champs.roundAdjust.requestApproval') }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./champsRoundLineupAdjusterModal.css"></style>
