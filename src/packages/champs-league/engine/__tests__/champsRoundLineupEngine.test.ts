/**
 * @file champsRoundLineupEngine.test.ts
 * @description Unit tests for round-by-round adjustable lineups and dual-captain sign-off.
 */

import { describe, it, expect } from 'vitest';
import {
  createRoundLineupProposal,
  recordRoundLineupApproval,
  isRoundLineupFullyApproved,
  applyApprovedRoundLineup,
} from '../champsRoundLineupEngine';
import { createDefaultChampMatchSheet } from '../champsLeagueEngine';
import type { LeagueTeam, LeagueRackMatchup } from '../../types';

describe('champsRoundLineupEngine — Per-Round Adjustable Lineups', () => {
  const mockHome: LeagueTeam = {
    name: 'Home Team',
    players: [
      { id: 'h1', name: 'Alex', handicap: 7 },
      { id: 'h2', name: 'Spank', handicap: 8 },
      { id: 'h3', name: 'Craig', handicap: 7 },
    ],
  };

  const mockAway: LeagueTeam = {
    name: 'Away Team',
    players: [
      { id: 'a1', name: 'Tony', handicap: 6 },
      { id: 'a2', name: 'Logan', handicap: 6 },
      { id: 'a3', name: 'Kyle', handicap: 6 },
    ],
  };

  it('drafts a round lineup proposal awaiting dual-captain approval', () => {
    const sheet = createDefaultChampMatchSheet(mockHome, mockAway);

    // Swap players in Round 2: H2 vs A0 instead of original pairing
    const customMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
      { ...sheet.rounds[1].matchups[0], homePlayerIndex: 2, awayPlayerIndex: 0 },
      { ...sheet.rounds[1].matchups[1], homePlayerIndex: 0, awayPlayerIndex: 1 },
      { ...sheet.rounds[1].matchups[2], homePlayerIndex: 1, awayPlayerIndex: 2 },
    ];

    const proposal = createRoundLineupProposal(
      sheet,
      2,
      customMatchups,
      'Home Captain',
      'Tactical matchup adjustment',
    );

    expect(proposal.roundNumber).toBe(2);
    expect(proposal.status).toBe('pending');
    expect(proposal.homeApproval.approved).toBe(true);
    expect(proposal.awayApproval.approved).toBe(false);
    expect(isRoundLineupFullyApproved(proposal)).toBe(false);
  });

  it('applies the adjusted round matchups only after both captains sign off', () => {
    let sheet = createDefaultChampMatchSheet(mockHome, mockAway);

    const customMatchups: [LeagueRackMatchup, LeagueRackMatchup, LeagueRackMatchup] = [
      { ...sheet.rounds[0].matchups[0], homePlayerIndex: 1, awayPlayerIndex: 2 },
      { ...sheet.rounds[0].matchups[1], homePlayerIndex: 2, awayPlayerIndex: 0 },
      { ...sheet.rounds[0].matchups[2], homePlayerIndex: 0, awayPlayerIndex: 1 },
    ];

    let proposal = createRoundLineupProposal(sheet, 1, customMatchups, 'Home Captain');

    // Away captain approves
    proposal = recordRoundLineupApproval(proposal, 'away', 'Away Captain');
    expect(proposal.awayApproval.approved).toBe(true);
    expect(isRoundLineupFullyApproved(proposal)).toBe(true);

    // Apply the approved round lineup
    sheet = applyApprovedRoundLineup(sheet, proposal);

    // Verify Round 1 matchups now reflect the approved adjustment
    expect(sheet.rounds[0].matchups[0].homePlayerIndex).toBe(1);
    expect(sheet.rounds[0].matchups[0].awayPlayerIndex).toBe(2);
    expect(sheet.lineupAuditLog?.length).toBeGreaterThan(0);
  });
});
