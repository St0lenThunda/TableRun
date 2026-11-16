/**
 * @file captainAgent.ts
 * @description Team Captain Autonomous Agent Archetype for TableRun Swarm Simulation.
 * Implements lineup optimization, tactical mid-round substitutions, dual digital signatures,
 * and Changing of the Guard handover protocols under Pure Engine Architecture standards.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { BaseAgent } from './baseAgent';
import type { SimulationEvent, SimulationContext, AgentStateSnapshot } from '../core/types';

/** Roster player representation available to team captains. */
export interface CaptainRosterPlayer {
  readonly id: string;
  readonly name: string;
  readonly fargoRate: number;
  readonly stamina: number;
  readonly tilt: number;
  readonly isSub?: boolean;
}

/** Configuration options for initializing a CaptainAgent. */
export interface CaptainAgentConfig {
  readonly id: string;
  readonly name: string;
  readonly teamId: string;
  readonly teamSide?: 'home' | 'away';
  readonly secretKey?: string;
  readonly tacticalAggression?: number; // [0.0, 1.0], default: 0.5
  readonly fatigueSubThreshold?: number; // default: 0.35
  readonly tiltSubThreshold?: number; // default: 0.70
}

/** Proposal record for tactical mid-round substitutions. */
export interface TacticalSubProposal {
  readonly id: string;
  readonly matchId: string;
  readonly roundNumber: number;
  readonly teamId: string;
  readonly teamSide: 'home' | 'away';
  readonly outgoingPlayerId: string;
  readonly incomingPlayerId: string;
  readonly slotIndex: number;
  readonly reason: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  readonly initiatedAt: number;
}

/** Proposal record for Changing of the Guard handover. */
export interface GuardHandoverProposal {
  readonly id: string;
  readonly matchId: string;
  readonly teamId: string;
  readonly teamSide: 'home' | 'away';
  readonly outgoingCaptainId: string;
  readonly incomingCaptainId: string;
  readonly reason: string;
  hasTeamConsent: boolean;
  hasCounterpartApproval: boolean;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  readonly initiatedAt: number;
}

/* ==========================================================================
   PURE UTILITY FUNCTIONS (Zero Component Math)
   ========================================================================== */

/**
 * 32-bit FNV-1a deterministic hash generator for headless signature tokens.
 *
 * @param str - Canonical string digest to hash
 * @returns 8-character hexadecimal string
 */
export function fnv1aHex(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Generates a deterministic digital signature token for score sheet confirmation.
 *
 * @param matchId - Match identifier
 * @param roundNumber - Round number
 * @param homeScore - Total home score
 * @param awayScore - Total away score
 * @param captainId - Signing captain agent ID
 * @param secretKey - Captain's secret signing key
 * @returns Deterministic signature token
 */
export function generateCaptainSignatureToken(
  matchId: string,
  roundNumber: number,
  homeScore: number,
  awayScore: number,
  captainId: string,
  secretKey: string
): string {
  const digest = `${matchId}:${roundNumber}:${homeScore}:${awayScore}:${captainId}:${secretKey}`;
  return `SIG-${fnv1aHex(digest)}`;
}

/**
 * Evaluates head-to-head expected win probability between two players using FargoRate logistic curve.
 * Adjusts effective rating by current stamina and psychological tilt.
 */
export function calculateMatchupWinProb(
  playerA: CaptainRosterPlayer,
  playerB: CaptainRosterPlayer
): number {
  const effectiveA = playerA.fargoRate * playerA.stamina * (1.0 - 0.25 * playerA.tilt);
  const effectiveB = playerB.fargoRate * playerB.stamina * (1.0 - 0.25 * playerB.tilt);
  return 1.0 / (1.0 + Math.pow(10, (effectiveB - effectiveA) / 400));
}

/**
 * Optimizes a 3-player starting lineup from an available roster against projected opponent players.
 * Evaluates all P(N, 3) permutations and selects the permutation maximizing expected team score.
 */
export function optimizeLineup(
  roster: CaptainRosterPlayer[],
  opponents?: CaptainRosterPlayer[]
): [CaptainRosterPlayer, CaptainRosterPlayer, CaptainRosterPlayer] {
  if (roster.length < 3) {
    throw new Error(`Insufficient roster size (${roster.length}); minimum 3 required.`);
  }

  if (!opponents || opponents.length < 3) {
    const sorted = [...roster].sort((a, b) => {
      const effA = a.fargoRate * a.stamina * (1 - 0.2 * a.tilt);
      const effB = b.fargoRate * b.stamina * (1 - 0.2 * b.tilt);
      return effB - effA;
    });
    return [sorted[0], sorted[1], sorted[2]];
  }

  let bestPerm: [CaptainRosterPlayer, CaptainRosterPlayer, CaptainRosterPlayer] = [roster[0], roster[1], roster[2]];
  let bestScore = -Infinity;

  for (let i = 0; i < roster.length; i++) {
    for (let j = 0; j < roster.length; j++) {
      if (j === i) continue;
      for (let k = 0; k < roster.length; k++) {
        if (k === i || k === j) continue;
        const candidate: [CaptainRosterPlayer, CaptainRosterPlayer, CaptainRosterPlayer] = [roster[i], roster[j], roster[k]];
        let totalExp = 0;
        for (let m = 0; m < 3; m++) {
          const pWin = calculateMatchupWinProb(candidate[m], opponents[m]);
          totalExp += 10 * pWin + (1 - pWin) * 3.5;
        }
        if (totalExp > bestScore) {
          bestScore = totalExp;
          bestPerm = candidate;
        }
      }
    }
  }
  return bestPerm;
}

/* ==========================================================================
   CAPTAIN AGENT CLASS IMPLEMENTATION
   ========================================================================== */

/**
 * Autonomous Captain Agent managing team rosters, lineups, tactical substitutions,
 * dual signature confirmations, and captain handovers.
 */
export class CaptainAgent extends BaseAgent {
  public readonly teamId: string;
  public readonly teamSide: 'home' | 'away';
  private readonly secretKey: string;
  private readonly tacticalAggression: number;
  private readonly fatigueSubThreshold: number;
  private readonly tiltSubThreshold: number;
  private readonly currentRoster: Map<string, CaptainRosterPlayer> = new Map();
  private activeLineup: [string, string, string] | null = null;
  private pendingSubProposal: TacticalSubProposal | null = null;
  private pendingGuardProposal: GuardHandoverProposal | null = null;
  private readonly signedRounds: Set<number> = new Set();

  /**
   * Indicates whether this captain currently holds active leadership governance authority.
   * Returns false if the captain has stepped down (SUSPENDED) or has been TERMINATED.
   */
  public get hasGovernanceAuthority(): boolean {
    return this._status !== 'SUSPENDED' && this._status !== 'TERMINATED';
  }

  /**
   * Dispatches incoming simulation event to registered handlers.
   * Drops all governance events if the captain has been SUSPENDED or TERMINATED.
   *
   * @param event - Incoming discrete simulation event
   * @param context - Optional simulation context
   * @returns Spawned response simulation events
   */
  public override handleEvent(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) {
      return [];
    }
    return super.handleEvent(event, context);
  }

  constructor(config: CaptainAgentConfig) {
    super(config.id, 'CAPTAIN', config.name, 'IDLE');
    this.teamId = config.teamId;
    this.teamSide = config.teamSide ?? 'home';
    this.secretKey = config.secretKey || `secret_${config.teamId}_${config.id}`;
    this.tacticalAggression = Math.max(0, Math.min(1, config.tacticalAggression ?? 0.5));
    this.fatigueSubThreshold = config.fatigueSubThreshold ?? 0.35;
    this.tiltSubThreshold = config.tiltSubThreshold ?? 0.70;

    this.registerHandler('LINEUP_PROPOSED', this.handleSubstitutionRequested.bind(this));
    this.registerHandler('LINEUP_SUB', this.handleSubstitutionRequested.bind(this));
    this.registerHandler('SUBSTITUTION_REQUESTED', this.handleSubstitutionRequested.bind(this));
    this.registerHandler('SUBSTITUTION_RESOLVED', this.handleSubstitutionResolved.bind(this));
    this.registerHandler('CAPTAIN_SIG', this.handleSignatureFlow.bind(this));
    this.registerHandler('CAPTAIN_SIGNATURE_SUBMITTED', this.handleSignatureFlow.bind(this));
    this.registerHandler('RACK_COMPLETED', this.handleSignatureFlow.bind(this));
    this.registerHandler('RACK_CONCLUDED', this.handleSignatureFlow.bind(this));
    this.registerHandler('CHANGING_OF_THE_GUARD_PROPOSED', this.handleGuardProposed.bind(this));
    this.registerHandler('GUARD_CONSENT_GRANTED', this.handleGuardApprovalStep.bind(this));
    this.registerHandler('GUARD_COUNTERPART_APPROVED', this.handleGuardApprovalStep.bind(this));
  }

  public setRoster(players: CaptainRosterPlayer[]): void {
    if (!this.hasGovernanceAuthority) return;
    this.currentRoster.clear();
    for (const p of players) this.currentRoster.set(p.id, { ...p });
  }

  public getRoster(): CaptainRosterPlayer[] {
    return Array.from(this.currentRoster.values());
  }

  public getActiveLineup(): [string, string, string] | null {
    return this.activeLineup ? [...this.activeLineup] : null;
  }

  public setActiveLineup(lineup: [string, string, string]): void {
    if (!this.hasGovernanceAuthority) return;
    this.activeLineup = [...lineup];
  }

  /**
   * Evaluates starting players and proposes mid-round tactical substitutions if needed.
   */
  public evaluateTacticalSubstitutions(matchId: string, roundNumber: number, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority || !this.activeLineup || this.pendingSubProposal) return [];
    const bench = Array.from(this.currentRoster.values()).filter((p) => !this.activeLineup!.includes(p.id));
    if (bench.length === 0) return [];

    const spawned: SimulationEvent[] = [];
    const now = context?.currentTimestamp ?? 0;

    for (let slot = 0; slot < 3; slot++) {
      const starterId = this.activeLineup[slot];
      const starter = this.currentRoster.get(starterId);
      if (!starter) continue;

      const isExhausted = starter.stamina < this.fatigueSubThreshold;
      const isTilted = starter.tilt > this.tiltSubThreshold;

      if (isExhausted || isTilted) {
        const bestBench = [...bench].sort((a, b) => {
          const uA = a.fargoRate * a.stamina * (1 - 0.2 * a.tilt);
          const uB = b.fargoRate * b.stamina * (1 - 0.2 * b.tilt);
          return uB - uA;
        })[0];

        const starterUtil = starter.fargoRate * starter.stamina * (1 - 0.2 * starter.tilt);
        const benchUtil = bestBench.fargoRate * bestBench.stamina * (1 - 0.2 * bestBench.tilt);

        if (benchUtil - starterUtil > 20 * (1.0 - this.tacticalAggression)) {
          const proposal: TacticalSubProposal = {
            id: `sub_prop_${now}_${slot}`,
            matchId,
            roundNumber,
            teamId: this.teamId,
            teamSide: this.teamSide,
            outgoingPlayerId: starterId,
            incomingPlayerId: bestBench.id,
            slotIndex: slot,
            reason: isExhausted ? 'Severe stamina exhaustion' : 'High psychological tilt',
            status: 'PENDING',
            initiatedAt: now,
          };
          this.pendingSubProposal = proposal;
          spawned.push({
            id: `evt_sub_${now}`,
            timestamp: now + 500,
            type: 'SUBSTITUTION_REQUESTED',
            targetId: matchId,
            sourceId: this.id,
            payload: { ...proposal },
          });
          break;
        }
      }
    }
    return spawned;
  }

  public handleSubstitutionRequested(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) return [];
    const payload = event.payload as Partial<TacticalSubProposal>;
    const now = context?.currentTimestamp ?? event.timestamp;
    if (payload.teamId && payload.teamId !== this.teamId) {
      const isLegal = Boolean(payload.incomingPlayerId && payload.outgoingPlayerId);
      return [{
        id: `evt_sub_res_${now}`,
        timestamp: now + 800,
        type: 'SUBSTITUTION_RESOLVED',
        targetId: payload.matchId || event.targetId,
        sourceId: this.id,
        payload: {
          proposalId: payload.id,
          matchId: payload.matchId,
          status: isLegal ? 'ACCEPTED' : 'REJECTED',
          reason: isLegal ? 'Counterpart captain approved substitution' : 'Illegal substitution requested',
          incomingPlayerId: payload.incomingPlayerId,
          outgoingPlayerId: payload.outgoingPlayerId,
          slotIndex: payload.slotIndex,
          teamId: payload.teamId,
        },
      }];
    }
    return [];
  }

  public handleSubstitutionResolved(event: SimulationEvent): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) return [];
    const payload = event.payload as {
      proposalId: string;
      status: 'ACCEPTED' | 'REJECTED';
      incomingPlayerId: string;
      slotIndex: number;
      teamId: string;
    };
    if (payload.teamId === this.teamId && this.pendingSubProposal?.id === payload.proposalId) {
      if (payload.status === 'ACCEPTED' && this.activeLineup) {
        this.activeLineup[payload.slotIndex] = payload.incomingPlayerId;
      }
      this.pendingSubProposal = null;
    }
    return [];
  }

  public handleSignatureFlow(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) return [];
    const payload = event.payload as { matchId: string; roundNumber: number; homeScore: number; awayScore: number };
    if (!payload.matchId || payload.roundNumber === undefined || this.signedRounds.has(payload.roundNumber)) return [];

    const now = context?.currentTimestamp ?? event.timestamp;
    const token = generateCaptainSignatureToken(
      payload.matchId,
      payload.roundNumber,
      payload.homeScore ?? 0,
      payload.awayScore ?? 0,
      this.id,
      this.secretKey
    );
    this.signedRounds.add(payload.roundNumber);

    return [{
      id: `evt_sig_${this.id}_r${payload.roundNumber}`,
      timestamp: now + 600,
      type: 'CAPTAIN_SIGNATURE_SUBMITTED',
      targetId: payload.matchId,
      sourceId: this.id,
      payload: {
        matchId: payload.matchId,
        roundNumber: payload.roundNumber,
        teamId: this.teamId,
        teamSide: this.teamSide,
        captainId: this.id,
        signatureToken: token,
        timestamp: now,
      },
    }];
  }

  public proposeChangingOfTheGuard(matchId: string, incomingPlayerId: string, reason: string, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) return [];
    const now = context?.currentTimestamp ?? 0;
    const proposal: GuardHandoverProposal = {
      id: `guard_${now}`,
      matchId,
      teamId: this.teamId,
      teamSide: this.teamSide,
      outgoingCaptainId: this.id,
      incomingCaptainId: incomingPlayerId,
      reason,
      hasTeamConsent: false,
      hasCounterpartApproval: false,
      status: 'PENDING',
      initiatedAt: now,
    };
    this.pendingGuardProposal = proposal;
    return [{
      id: `evt_guard_prop_${now}`,
      timestamp: now + 500,
      type: 'CHANGING_OF_THE_GUARD_PROPOSED',
      targetId: matchId,
      sourceId: this.id,
      payload: { ...proposal },
    }];
  }

  public handleGuardProposed(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority) return [];
    const payload = event.payload as unknown as GuardHandoverProposal;
    const now = context?.currentTimestamp ?? event.timestamp;
    if (payload.teamId !== this.teamId) {
      return [{
        id: `evt_guard_app_${now}`,
        timestamp: now + 1000,
        type: 'GUARD_COUNTERPART_APPROVED',
        targetId: payload.matchId,
        sourceId: this.id,
        payload: { proposalId: payload.id, approvedBy: this.id },
      }];
    }
    return [];
  }

  public handleGuardApprovalStep(event: SimulationEvent, context?: SimulationContext): SimulationEvent[] {
    if (!this.hasGovernanceAuthority || !this.pendingGuardProposal) return [];
    const now = context?.currentTimestamp ?? event.timestamp;

    if (event.type === 'GUARD_CONSENT_GRANTED') {
      this.pendingGuardProposal.hasTeamConsent = true;
    } else if (event.type === 'GUARD_COUNTERPART_APPROVED') {
      this.pendingGuardProposal.hasCounterpartApproval = true;
    }

    if (this.pendingGuardProposal.hasTeamConsent && this.pendingGuardProposal.hasCounterpartApproval) {
      this.pendingGuardProposal.status = 'ACCEPTED';
      this.transitionTo('SUSPENDED', 'Changing of the Guard concluded; stepping down as active captain');
      return [{
        id: `evt_guard_done_${now}`,
        timestamp: now + 500,
        type: 'CHANGING_OF_THE_GUARD_ACCEPTED',
        targetId: this.pendingGuardProposal.matchId,
        sourceId: this.id,
        payload: { ...this.pendingGuardProposal },
      }];
    }
    return [];
  }

  public override getStateSnapshot(): AgentStateSnapshot {
    const baseSnap = super.getStateSnapshot();
    return {
      ...baseSnap,
      attributes: {
        teamId: this.teamId,
        teamSide: this.teamSide,
        tacticalAggression: this.tacticalAggression,
        fatigueSubThreshold: this.fatigueSubThreshold,
        tiltSubThreshold: this.tiltSubThreshold,
        activeLineup: this.activeLineup ? [...this.activeLineup] : null,
        signedRounds: Array.from(this.signedRounds),
        rosterCount: this.currentRoster.size,
      },
    };
  }

  public override restoreStateSnapshot(snapshot: AgentStateSnapshot): void {
    super.restoreStateSnapshot(snapshot);
    const attrs = snapshot.attributes;
    if (attrs?.activeLineup) {
      this.activeLineup = [...(attrs.activeLineup as [string, string, string])];
    }
    if (Array.isArray(attrs?.signedRounds)) {
      this.signedRounds.clear();
      for (const r of attrs.signedRounds as number[]) {
        this.signedRounds.add(r);
      }
    }
  }
}
