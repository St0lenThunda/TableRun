/**
 * @file captainAgent.test.ts
 * @description Comprehensive unit tests for CaptainAgent archetype.
 * Verifies lineup optimization, tactical mid-round substitutions, dual digital signatures,
 * and Changing of the Guard handover protocols.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CaptainAgent,
  createCaptainAgent,
  optimizeLineup,
  generateCaptainSignatureToken,
  type CaptainRosterPlayer,
} from '../index';
import type { SimulationEvent } from '../../core/types';

describe('CaptainAgent — Lineup Optimization & Permutation Math', () => {
  const sampleRoster: CaptainRosterPlayer[] = [
    { id: 'p1', name: 'Ace', fargoRate: 720, stamina: 1.0, tilt: 0.0 },
    { id: 'p2', name: 'Deuce', fargoRate: 640, stamina: 1.0, tilt: 0.0 },
    { id: 'p3', name: 'Trey', fargoRate: 580, stamina: 1.0, tilt: 0.0 },
    { id: 'p4', name: 'Bench Ben', fargoRate: 450, stamina: 1.0, tilt: 0.0 },
  ];

  it('optimizes 3-player starting lineup based on effective rating', () => {
    const lineup = optimizeLineup(sampleRoster);
    expect(lineup.length).toBe(3);
    expect(lineup[0].id).toBe('p1');
    expect(lineup[1].id).toBe('p2');
    expect(lineup[2].id).toBe('p3');
  });

  it('demotes a higher raw Fargo player if severe stamina fatigue lowers effective rating', () => {
    const fatiguedRoster: CaptainRosterPlayer[] = [
      { id: 'p1', name: 'Ace', fargoRate: 720, stamina: 1.0, tilt: 0.0 }, // 720
      { id: 'p2', name: 'Tired Deuce', fargoRate: 640, stamina: 0.5, tilt: 0.2 }, // 640 * 0.5 * 0.96 = 307.2
      { id: 'p3', name: 'Fresh Trey', fargoRate: 580, stamina: 1.0, tilt: 0.0 }, // 580
      { id: 'p4', name: 'Fresh Ben', fargoRate: 450, stamina: 1.0, tilt: 0.0 }, // 450
    ];
    const lineup = optimizeLineup(fatiguedRoster);
    expect(lineup.map((p) => p.id)).toEqual(['p1', 'p3', 'p4']);
  });

  it('evaluates opponent matchups to maximize expected points', () => {
    const opponents: CaptainRosterPlayer[] = [
      { id: 'opp1', name: 'Opponent Ace', fargoRate: 700, stamina: 1.0, tilt: 0.0 },
      { id: 'opp2', name: 'Opponent Mid', fargoRate: 600, stamina: 1.0, tilt: 0.0 },
      { id: 'opp3', name: 'Opponent Low', fargoRate: 500, stamina: 1.0, tilt: 0.0 },
    ];

    const lineup = optimizeLineup(sampleRoster, opponents);
    expect(lineup.length).toBe(3);
    expect(lineup.some((p) => p.id === 'p1')).toBe(true);
  });

  it('throws an error if roster has fewer than 3 players', () => {
    expect(() => optimizeLineup([sampleRoster[0], sampleRoster[1]])).toThrow(Error);
  });
});

describe('CaptainAgent — Tactical Mid-Round Substitutions', () => {
  let captain: CaptainAgent;

  beforeEach(() => {
    captain = createCaptainAgent({
      id: 'cap_1',
      name: 'Captain Kirk',
      teamId: 'team_alpha',
      teamSide: 'home',
      tacticalAggression: 0.8,
      fatigueSubThreshold: 0.35,
      tiltSubThreshold: 0.70,
    });

    captain.setRoster([
      { id: 's1', name: 'Starter 1', fargoRate: 600, stamina: 0.20, tilt: 0.0 }, // Exhausted!
      { id: 's2', name: 'Starter 2', fargoRate: 600, stamina: 1.0, tilt: 0.0 },
      { id: 's3', name: 'Starter 3', fargoRate: 580, stamina: 1.0, tilt: 0.0 },
      { id: 'b1', name: 'Bench 1', fargoRate: 590, stamina: 1.0, tilt: 0.0 },
    ]);
    captain.setActiveLineup(['s1', 's2', 's3']);
  });

  it('proposes tactical substitution when starting player is exhausted', () => {
    const spawned = captain.evaluateTacticalSubstitutions('match_1', 2);

    expect(spawned.length).toBe(1);
    expect(spawned[0].type).toBe('SUBSTITUTION_REQUESTED');
    expect(spawned[0].payload.outgoingPlayerId).toBe('s1');
    expect(spawned[0].payload.incomingPlayerId).toBe('b1');
    expect(spawned[0].payload.slotIndex).toBe(0);
  });

  it('counterpart captain evaluates and approves legal substitution', () => {
    const awayCaptain = createCaptainAgent({
      id: 'cap_2',
      name: 'Away Captain',
      teamId: 'team_beta',
      teamSide: 'away',
    });

    const subEvent: SimulationEvent = {
      id: 'sub_req_1',
      timestamp: 1000,
      type: 'SUBSTITUTION_REQUESTED',
      targetId: 'match_1',
      payload: {
        id: 'prop_1',
        matchId: 'match_1',
        teamId: 'team_alpha', // Opposing team
        incomingPlayerId: 'b1',
        outgoingPlayerId: 's1',
        slotIndex: 0,
      },
    };

    const responses = awayCaptain.handleSubstitutionRequested(subEvent);
    expect(responses.length).toBe(1);
    expect(responses[0].type).toBe('SUBSTITUTION_RESOLVED');
    expect(responses[0].payload.status).toBe('ACCEPTED');
  });

  it('updates activeLineup when substitution is resolved with ACCEPTED status', () => {
    captain.evaluateTacticalSubstitutions('match_1', 2);

    const resolveEvent: SimulationEvent = {
      id: 'sub_res_1',
      timestamp: 2000,
      type: 'SUBSTITUTION_RESOLVED',
      targetId: 'match_1',
      payload: {
        proposalId: 'sub_prop_0_0',
        status: 'ACCEPTED',
        incomingPlayerId: 'b1',
        slotIndex: 0,
        teamId: 'team_alpha',
      },
    };

    captain.handleSubstitutionResolved(resolveEvent);
    expect(captain.getActiveLineup()).toEqual(['b1', 's2', 's3']);
  });
});

describe('CaptainAgent — Dual Digital Signatures', () => {
  let captain: CaptainAgent;

  beforeEach(() => {
    captain = createCaptainAgent({
      id: 'cap_sig',
      name: 'Signing Captain',
      teamId: 'team_home',
      teamSide: 'home',
      secretKey: 'key_12345',
    });
  });

  it('generates bit-exact deterministic FNV-1a signature tokens', () => {
    const token1 = generateCaptainSignatureToken('m1', 1, 10, 8, 'cap_sig', 'key_12345');
    const token2 = generateCaptainSignatureToken('m1', 1, 10, 8, 'cap_sig', 'key_12345');

    expect(token1).toBe(token2);
    expect(token1.startsWith('SIG-')).toBe(true);
    expect(token1.length).toBe(12); // SIG- + 8 hex chars
  });

  it('signs round score and emits CAPTAIN_SIGNATURE_SUBMITTED', () => {
    const event: SimulationEvent = {
      id: 'rack_done',
      timestamp: 5000,
      type: 'RACK_COMPLETED',
      targetId: 'match_100',
      payload: {
        matchId: 'match_100',
        roundNumber: 1,
        homeScore: 10,
        awayScore: 5,
      },
    };

    const spawned = captain.handleSignatureFlow(event);
    expect(spawned.length).toBe(1);
    expect(spawned[0].type).toBe('CAPTAIN_SIGNATURE_SUBMITTED');
    expect(spawned[0].payload.signatureToken).toBeDefined();
    expect(spawned[0].payload.roundNumber).toBe(1);
  });

  it('prevents duplicate signatures for the same round (idempotent)', () => {
    const event: SimulationEvent = {
      id: 'rack_done_dup',
      timestamp: 5000,
      type: 'RACK_COMPLETED',
      targetId: 'match_100',
      payload: {
        matchId: 'match_100',
        roundNumber: 1,
        homeScore: 10,
        awayScore: 5,
      },
    };

    captain.handleSignatureFlow(event);
    const secondCall = captain.handleSignatureFlow(event);
    expect(secondCall.length).toBe(0);
  });
});

describe('CaptainAgent — Changing of the Guard Protocol', () => {
  it('executes atomic captain handover upon team consent and counterpart approval', () => {
    const outgoingCap = createCaptainAgent({
      id: 'cap_old',
      name: 'Outgoing Cap',
      teamId: 'team_gamma',
      teamSide: 'home',
    });

    // Step 1: Propose handover
    const propEvents = outgoingCap.proposeChangingOfTheGuard('match_99', 'player_new_cap', 'Health emergency');
    expect(propEvents.length).toBe(1);
    expect(propEvents[0].type).toBe('CHANGING_OF_THE_GUARD_PROPOSED');

    // Step 2: Team consent granted
    const consentEvent: SimulationEvent = {
      id: 'e_consent',
      timestamp: 1000,
      type: 'GUARD_CONSENT_GRANTED',
      targetId: 'cap_old',
      payload: {},
    };
    outgoingCap.handleGuardApprovalStep(consentEvent);
    expect(outgoingCap.status).toBe('IDLE'); // Not yet completed

    // Step 3: Counterpart approves
    const counterpartEvent: SimulationEvent = {
      id: 'e_counterpart',
      timestamp: 1500,
      type: 'GUARD_COUNTERPART_APPROVED',
      targetId: 'cap_old',
      payload: {},
    };
    const finalEvents = outgoingCap.handleGuardApprovalStep(counterpartEvent);

    expect(finalEvents.length).toBe(1);
    expect(finalEvents[0].type).toBe('CHANGING_OF_THE_GUARD_ACCEPTED');
    expect(outgoingCap.status).toBe('SUSPENDED'); // Stepped down atomically!
  });

  it('revokes governance authority: stepped-down captain cannot sign score sheets or propose substitutions', () => {
    const outgoingCap = createCaptainAgent({
      id: 'cap_old',
      name: 'Outgoing Cap',
      teamId: 'team_gamma',
      teamSide: 'home',
    });

    outgoingCap.proposeChangingOfTheGuard('match_99', 'player_new_cap', 'Health emergency');
    outgoingCap.handleGuardApprovalStep({
      id: 'e_consent',
      timestamp: 1000,
      type: 'GUARD_CONSENT_GRANTED',
      targetId: 'cap_old',
      payload: {},
    });
    outgoingCap.handleGuardApprovalStep({
      id: 'e_counterpart',
      timestamp: 1500,
      type: 'GUARD_COUNTERPART_APPROVED',
      targetId: 'cap_old',
      payload: {},
    });

    expect(outgoingCap.status).toBe('SUSPENDED');
    expect(outgoingCap.hasGovernanceAuthority).toBe(false);

    const sigEvent: SimulationEvent = {
      id: 'sig_subsequent',
      timestamp: 2000,
      type: 'CAPTAIN_SIG',
      targetId: 'match_99',
      payload: { matchId: 'match_99', roundNumber: 2, homeScore: 10, awayScore: 5 },
    };

    expect(outgoingCap.handleSignatureFlow(sigEvent)).toEqual([]);
    expect(outgoingCap.handleEvent(sigEvent)).toEqual([]);
    expect(outgoingCap.evaluateTacticalSubstitutions('match_99', 2)).toEqual([]);
    expect(outgoingCap.proposeChangingOfTheGuard('match_99', 'another_player', 'Re-try')).toEqual([]);
  });
});
