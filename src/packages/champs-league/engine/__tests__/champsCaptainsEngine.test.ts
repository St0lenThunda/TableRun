/**
 * @file champsCaptainsEngine.test.ts
 * @description Comprehensive test suite for Dual-Captain authorization and Changing of the Guard engine.
 */

import { describe, it, expect } from 'vitest';
import {
  claimCaptain,
  areBothCaptainsConnected,
  createChangingOfTheGuardProposal,
  recordGuardApproval,
  isGuardProposalFullyApproved,
  applyApprovedGuardChange,
} from '../champsCaptainsEngine';
import { createDefaultChampMatchSheet } from '../champsLeagueEngine';
import type { LeagueTeam } from '../../types';

describe('champsCaptainsEngine — Dual Captains & Changing of the Guard', () => {
  const mockHome: LeagueTeam = {
    name: 'Da Pooligans',
    players: [
      { id: 'p1', name: 'Michael', handicap: 8 },
      { id: 'p2', name: 'Travis', handicap: 8 },
      { id: 'p3', name: 'Matt', handicap: 9 },
    ],
  };

  const mockAway: LeagueTeam = {
    name: 'Alpha Cues',
    players: [
      { id: 'p4', name: 'Louis', handicap: 6 },
      { id: 'p5', name: 'Kyle', handicap: 7 },
      { id: 'p6', name: 'Tony', handicap: 6 },
    ],
  };

  it('allows the first 2 players to claim captain (Home & Away)', () => {
    let sheet = createDefaultChampMatchSheet(mockHome, mockAway);

    expect(sheet.homeCaptain).toBeFalsy();
    expect(sheet.awayCaptain).toBeFalsy();
    expect(areBothCaptainsConnected(sheet)).toBe(false);

    // 1. Home captain claims
    sheet = claimCaptain(sheet, 'home', 'Travis', 'p2');
    expect(sheet.homeCaptain?.name).toBe('Travis');
    expect(sheet.homeCaptain?.team).toBe('home');
    expect(sheet.homeCaptain?.isConnected).toBe(true);
    expect(areBothCaptainsConnected(sheet)).toBe(false);

    // 2. Away captain claims
    sheet = claimCaptain(sheet, 'away', 'Tony', 'p6');
    expect(sheet.awayCaptain?.name).toBe('Tony');
    expect(sheet.awayCaptain?.team).toBe('away');
    expect(sheet.awayCaptain?.isConnected).toBe(true);

    // Both captains are now connected and in control
    expect(areBothCaptainsConnected(sheet)).toBe(true);
  });

  it('drafts a Changing of the Guard proposal when a captain must leave early', () => {
    let sheet = createDefaultChampMatchSheet(mockHome, mockAway);
    sheet = claimCaptain(sheet, 'home', 'Travis');
    sheet = claimCaptain(sheet, 'away', 'Tony');

    // Home captain Travis has to go home early, proposes Matt as replacement
    const proposal = createChangingOfTheGuardProposal(
      sheet,
      'home',
      'Matt',
      'Has to go home early for work',
    );

    expect(proposal.targetTeam).toBe('home');
    expect(proposal.currentCaptainName).toBe('Travis');
    expect(proposal.newCaptainName).toBe('Matt');
    expect(proposal.reason).toBe('Has to go home early for work');
    expect(proposal.status).toBe('pending');

    // Departing team's captain automatically approves upon initiating
    expect(proposal.homeApproval.approved).toBe(true);
    // Opposing captain has NOT approved yet
    expect(proposal.awayApproval.approved).toBe(false);
    expect(isGuardProposalFullyApproved(proposal)).toBe(false);
  });

  it('requires BOTH current captains to approve the handover before authority transfers', () => {
    let sheet = createDefaultChampMatchSheet(mockHome, mockAway);
    sheet = claimCaptain(sheet, 'home', 'Travis');
    sheet = claimCaptain(sheet, 'away', 'Tony');

    let proposal = createChangingOfTheGuardProposal(sheet, 'home', 'Matt', 'Leaving early');

    // Away captain signs off
    proposal = recordGuardApproval(proposal, 'away', 'Tony');
    expect(proposal.awayApproval.approved).toBe(true);
    expect(isGuardProposalFullyApproved(proposal)).toBe(true);
    expect(proposal.status).toBe('approved');

    // Apply the approved handover
    sheet = applyApprovedGuardChange(sheet, proposal);

    // Matt is now the new Home Captain!
    expect(sheet.homeCaptain?.name).toBe('Matt');
    expect(sheet.homeCaptain?.isConnected).toBe(true);
    // Tony remains the Away Captain
    expect(sheet.awayCaptain?.name).toBe('Tony');

    // Audit log entry is recorded
    expect(sheet.guardAuditLog).toHaveLength(1);
    expect(sheet.guardAuditLog![0].oldCaptainName).toBe('Travis');
    expect(sheet.guardAuditLog![0].newCaptainName).toBe('Matt');
    expect(sheet.guardAuditLog![0].reason).toBe('Leaving early');
  });
});
