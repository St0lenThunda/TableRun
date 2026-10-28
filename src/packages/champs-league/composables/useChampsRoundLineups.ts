/**
 * @file useChampsRoundLineups.ts
 * @description Composable Pillar managing per-round lineup adjustments and dual-captain sign-off.
 *
 * Implements:
 * 1. Round-by-round adjustable lineups: allows captains to tailor player pairings for each round.
 * 2. Mutual consent: both Home and Away captains must approve any round lineup proposal.
 * 3. Reactive bindings to the active Champ's League match sheet.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  createRoundLineupProposal,
  recordRoundLineupApproval,
  isRoundLineupFullyApproved,
  applyApprovedRoundLineup,
} from '../engine/champsRoundLineupEngine';
import type { LeagueRackMatchup } from '../types';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsRoundLineups');

export function useChampsRoundLineups() {
  const store = useChampsLeagueStore();

  const pendingRoundProposal = computed(() => store.activeSheet.pendingRoundLineupProposal || null);
  const isRoundProposalPending = computed(() => Boolean(pendingRoundProposal.value));

  /**
   * Drafts a new round lineup adjustment proposal.
   *
   * @param roundNumber - 1, 2, 3, or 4
   * @param matchups - Proposed 3 matchups with updated player indices
   * @param initiatedBy - Role or captain initiating
   * @param note - Optional explanation
   */
  function proposeRoundChange(
    roundNumber: number,
    matchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup],
    initiatedBy: string = 'Team Captain',
    note?: string,
  ): void {
    const proposal = createRoundLineupProposal(
      store.activeSheet,
      roundNumber,
      matchups,
      initiatedBy,
      note,
    );

    store.activeSheet.pendingRoundLineupProposal = proposal;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
    }
    logger.info(`Round ${roundNumber} lineup adjustment proposed: awaiting dual captain sign-off`);
  }

  /**
   * Approves a pending round lineup proposal as either Home or Away captain.
   *
   * @param captainRole - 'home' or 'away'
   * @param captainName - Name of approving captain
   * @param signatureData - Optional digital canvas signature
   * @returns True if both captains approved and changes took effect
   */
  function approveRoundChange(
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ): boolean {
    const proposal = store.activeSheet.pendingRoundLineupProposal;
    if (!proposal) return false;

    const name = captainName
      || (captainRole === 'home' ? store.activeSheet.homeCaptain?.name : store.activeSheet.awayCaptain?.name)
      || `${captainRole === 'home' ? 'Home' : 'Away'} Captain`;

    const updated = recordRoundLineupApproval(proposal, captainRole, name, signatureData);

    if (isRoundLineupFullyApproved(updated)) {
      store.activeSheet = applyApprovedRoundLineup(store.activeSheet, updated);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
      }
      logger.info(`Round ${updated.roundNumber} lineup approved by both captains and applied`);
      return true;
    } else {
      store.activeSheet.pendingRoundLineupProposal = updated;
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
      }
      logger.info(`Recorded ${captainRole} captain approval for Round ${updated.roundNumber} lineup`);
      return false;
    }
  }

  /**
   * Cancels and discards the pending round lineup proposal.
   */
  function rejectRoundChange(): void {
    store.activeSheet.pendingRoundLineupProposal = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
    }
    logger.info('Pending round lineup proposal cancelled and discarded');
  }

  return {
    pendingRoundProposal,
    isRoundProposalPending,
    proposeRoundChange,
    approveRoundChange,
    rejectRoundChange,
  };
}
