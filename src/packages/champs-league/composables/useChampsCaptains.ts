/**
 * @file useChampsCaptains.ts
 * @description Composable Pillar managing Dual-Captain connection, claiming, and Changing of the Guard.
 *
 * Implements:
 * 1. Dual-Captain connection requirement: both team captains must connect & claim control.
 * 2. Changing of the Guard: if a captain has to leave early, BOTH current captains
 *    must approve the replacement before authority is transferred.
 * 3. Reactive bindings to the active Champ's League match sheet.
 */

import { computed } from 'vue';
import { useChampsLeagueStore } from '../stores/champsLeagueStore';
import {
  claimCaptain as engineClaimCaptain,
  createChangingOfTheGuardProposal,
  recordGuardApproval,
  isGuardProposalFullyApproved,
  applyApprovedGuardChange,
  areBothCaptainsConnected,
} from '../engine/champsCaptainsEngine';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsCaptains');

export function useChampsCaptains() {
  const store = useChampsLeagueStore();

  const homeCaptain = computed(() => store.activeSheet.homeCaptain || null);
  const awayCaptain = computed(() => store.activeSheet.awayCaptain || null);
  const areCaptainsConnected = computed(() => areBothCaptainsConnected(store.activeSheet));

  const pendingGuardProposal = computed(() => store.activeSheet.pendingGuardProposal || null);
  const isGuardPending = computed(() => Boolean(pendingGuardProposal.value));
  const guardAuditLog = computed(() => store.activeSheet.guardAuditLog || []);

  /**
   * Claims captaincy for either the Home or Away team.
   *
   * @param team - 'home' or 'away'
   * @param name - Display name of claiming captain
   * @param playerId - Optional player ID from team roster
   */
  function claim(team: 'home' | 'away', name: string, playerId?: string | null): void {
    store.activeSheet = engineClaimCaptain(store.activeSheet, team, name, playerId);
    // Trigger store persistence
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
    }
    logger.info(`Captain claimed for ${team} team: ${name}`);
  }

  /**
   * Drafts a new Changing of the Guard proposal.
   * E.g. when an active captain has to go home early.
   *
   * @param targetTeam - 'home' or 'away'
   * @param newCaptainName - Name of incoming replacement captain
   * @param reason - Reason for replacement
   * @param initiatedBy - Name of initiator
   */
  function proposeGuardChange(
    targetTeam: 'home' | 'away',
    newCaptainName: string,
    reason: string = 'Has to go home early',
    initiatedBy?: string,
  ): void {
    const proposal = createChangingOfTheGuardProposal(
      store.activeSheet,
      targetTeam,
      newCaptainName,
      reason,
      initiatedBy,
    );

    store.activeSheet.pendingGuardProposal = proposal;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
    }
    logger.info(`Changing of the Guard proposed for ${targetTeam}: ${newCaptainName} (${reason})`);
  }

  /**
   * Approves a pending Changing of the Guard proposal as either Home or Away captain.
   * If both captains have signed off, the new captain takes over immediately.
   *
   * @param captainRole - 'home' or 'away'
   * @param captainName - Name of approving captain
   * @param signatureData - Optional digital signature
   * @returns True if both captains have now approved and change is finalized
   */
  function approveGuardChange(
    captainRole: 'home' | 'away',
    captainName?: string,
    signatureData?: string,
  ): boolean {
    const proposal = store.activeSheet.pendingGuardProposal;
    if (!proposal) return false;

    const name = captainName
      || (captainRole === 'home' ? store.activeSheet.homeCaptain?.name : store.activeSheet.awayCaptain?.name)
      || `${captainRole === 'home' ? 'Home' : 'Away'} Captain`;

    const updated = recordGuardApproval(proposal, captainRole, name, signatureData);

    if (isGuardProposalFullyApproved(updated)) {
      store.activeSheet = applyApprovedGuardChange(store.activeSheet, updated);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
      }
      logger.info('Changing of the Guard fully approved by both captains and finalized');
      return true;
    } else {
      store.activeSheet.pendingGuardProposal = updated;
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
      }
      logger.info(`Recorded ${captainRole} captain approval for Changing of the Guard`);
      return false;
    }
  }

  /**
   * Cancels and discards the pending Changing of the Guard proposal.
   */
  function rejectGuardChange(): void {
    store.activeSheet.pendingGuardProposal = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('tablerun_champ_league_active_sheet', JSON.stringify(store.activeSheet));
    }
    logger.info('Changing of the Guard proposal rejected and discarded');
  }

  return {
    homeCaptain,
    awayCaptain,
    areCaptainsConnected,
    pendingGuardProposal,
    isGuardPending,
    guardAuditLog,
    claim,
    isEstablished: (team: 'home' | 'away') => (team === 'home' ? Boolean(homeCaptain.value) : Boolean(awayCaptain.value)),
    proposeGuardChange,
    approveGuardChange,
    rejectGuardChange,
  };
}
