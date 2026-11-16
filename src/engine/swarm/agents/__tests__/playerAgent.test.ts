/**
 * @file playerAgent.test.ts
 * @description Comprehensive unit tests for PlayerAgent archetype.
 * Verifies skill initialization, APA/Fargo derivation, stamina degradation,
 * tilt accumulation, 60s table call paging, and snapshot serialization.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PlayerAgent, createPlayerAgent } from '../index';
import type { SimulationEvent } from '../../core/types';

describe('PlayerAgent — Initialization & Attribute Derivation', () => {
  it('initializes with config object and derives APA from Fargo', () => {
    const player = new PlayerAgent({
      id: 'p1',
      name: 'Shane Van Boening',
      fargoRate: 750,
      shotSpeedSec: 22,
      stamina: 0.95,
      tilt: 0.05,
    });

    expect(player.id).toBe('p1');
    expect(player.name).toBe('Shane Van Boening');
    expect(player.role).toBe('PLAYER');
    expect(player.fargoRate).toBe(750);
    expect(player.apaLevel).toBe(7); // Derived from Fargo 750
    expect(player.shotSpeedSec).toBe(22);
    expect(player.stamina).toBe(0.95);
    expect(player.tilt).toBe(0.05);
    expect(player.status).toBe('IDLE');
  });

  it('initializes with positional arguments and derives Fargo from APA', () => {
    const player = new PlayerAgent('p2', 'League Amateur', { apaLevel: 4 });

    expect(player.apaLevel).toBe(4);
    expect(player.fargoRate).toBe(435); // Derived midpoint for APA 4
    expect(player.shotSpeedSec).toBe(25);
    expect(player.stamina).toBe(1.0);
    expect(player.tilt).toBe(0.0);
  });

  it('sets initial status to FATIGUED if initial stamina < 0.30', () => {
    const player = createPlayerAgent({
      id: 'p_tired',
      name: 'Exhausted Shooter',
      stamina: 0.20,
    });

    expect(player.status).toBe('FATIGUED');
  });
});

describe('PlayerAgent — Stamina Decay & Fatigue Transitions', () => {
  let player: PlayerAgent;

  beforeEach(() => {
    player = createPlayerAgent({
      id: 'p3',
      name: 'Fedora',
      stamina: 1.0,
      tilt: 0.0,
    });
  });

  it('decays stamina progressively with each rack', () => {
    expect(player.stamina).toBe(1.0);
    for (let rack = 1; rack <= 10; rack++) {
      player.decayStamina(0.05);
    }
    expect(player.stamina).toBeCloseTo(0.50, 2);
    expect(player.status).toBe('IDLE');
  });

  it('transitions status to FATIGUED when stamina drops below 0.30', () => {
    // Decay down to 0.25
    player.decayStamina(0.75);
    expect(player.stamina).toBeCloseTo(0.25, 2);
    expect(player.status).toBe('FATIGUED');
  });

  it('decays stamina over continuous virtual hours', () => {
    player.decayStaminaOverTime(5.0);
    expect(player.stamina).toBeCloseTo(Math.pow(0.985, 5), 3);
  });
});

describe('PlayerAgent — Tilt Dynamics', () => {
  let player: PlayerAgent;

  beforeEach(() => {
    player = createPlayerAgent({ id: 'p4', name: 'Tilt Test', tilt: 0.0 });
  });

  it('accumulates tilt on a missed shot and recovers on a pot', () => {
    expect(player.tilt).toBe(0.0);
    player.recordShot(false); // Miss
    expect(player.tilt).toBe(0.15);

    player.recordShot(true); // Pot
    expect(player.tilt).toBe(0.10);
  });
});

describe('PlayerAgent — Shot Duration & Potting Probability', () => {
  it('calculates pot probability based on internal attributes', () => {
    const player = createPlayerAgent({ id: 'p5', name: 'Shark', fargoRate: 700 });
    const prob = player.calculatePotProbability(500);

    expect(prob).toBeGreaterThan(0.70);
  });

  it('calculates shot deliberation duration in milliseconds', () => {
    const player = createPlayerAgent({ id: 'p6', name: 'Speedy', shotSpeedSec: 15 });
    const durationMs = player.calculateShotDurationMs();

    expect(durationMs).toBe(15000);
  });
});

describe('PlayerAgent — Digital Table Call Paging & 60s Timeout Window', () => {
  let player: PlayerAgent;

  beforeEach(() => {
    player = createPlayerAgent({
      id: 'p7',
      name: 'On Call Player',
      shotSpeedSec: 18,
    });
  });

  it('responds within latency window upon receiving TABLE_PAGING event', () => {
    const event: SimulationEvent = {
      id: 'page_101',
      timestamp: 10000,
      type: 'TABLE_PAGING',
      targetId: 'table_9',
      payload: { matchId: 'm_42', tableId: 'table_9' },
    };

    const responses = player.handleTablePaging(event);

    expect(responses.length).toBe(1);
    expect(responses[0]?.type).toBe('MATCH');
    expect(responses[0]?.timestamp).toBe(10000 + 18000); // 18s delay
    expect(responses[0]?.payload.status).toBe('TABLE_ACKNOWLEDGED');
    expect(responses[0]?.payload.agentId).toBe('p7');
    expect(player.status).toBe('ACTIVE');
    expect(player.activeTableId).toBe('table_9');
    expect(player.activeMatchId).toBe('m_42');
  });

  it('triggers PLAYER_CALL_TIMEOUT with forfeiture if simulated delay exceeds 60s', () => {
    const event: SimulationEvent = {
      id: 'page_timeout',
      timestamp: 5000,
      type: 'TABLE_PAGING',
      targetId: 'table_1',
      payload: {
        matchId: 'm_timeout',
        tableId: 'table_1',
        responseDelayMs: 65000, // Exceeds 60s window
      },
    };

    const responses = player.handleTablePaging(event);

    expect(responses.length).toBe(1);
    expect(responses[0]?.type).toBe('PLAYER_CALL_TIMEOUT');
    expect(responses[0]?.timestamp).toBe(5000 + 60000);
    expect(responses[0]?.payload.forfeited).toBe(true);
    expect(responses[0]?.payload.reason).toBe('PAGING_WINDOW_EXPIRED_60S');
  });
});

describe('PlayerAgent — Snapshot Serialization & Restoration', () => {
  it('exports state snapshot reporting FATIGUED status when stamina < 0.30', () => {
    const player = createPlayerAgent({
      id: 'p8',
      name: 'Fedor Gorst',
      fargoRate: 830,
      stamina: 0.25,
      tilt: 0.10,
    });

    const snapshot = player.getStateSnapshot();

    expect(snapshot.id).toBe('p8');
    expect(snapshot.role).toBe('PLAYER');
    expect(snapshot.status).toBe('FATIGUED');
    expect(snapshot.stamina).toBe(0.25);
    expect(snapshot.tilt).toBe(0.10);
    expect(snapshot.attributes.fargoRate).toBe(830);
  });

  it('restores state snapshot accurately into player agent', () => {
    const player = createPlayerAgent({ id: 'p9', name: 'Jayson Shaw', fargoRate: 800 });
    player.decayStamina(0.5);
    player.recordShot(false);

    const snapshot = player.getStateSnapshot();

    const targetPlayer = createPlayerAgent({ id: 'p9', name: 'Jayson Shaw' });
    targetPlayer.restoreStateSnapshot(snapshot);

    expect(targetPlayer.stamina).toBeCloseTo(0.5, 2);
    expect(targetPlayer.tilt).toBe(0.15);
    expect(targetPlayer.fargoRate).toBe(800);
  });

  it('preserves SUSPENDED status across stamina decay and rejects shots/paging', () => {
    const player = createPlayerAgent({ id: 'p_susp', name: 'Suspended Player', stamina: 0.8 });
    player.transitionTo('SUSPENDED', 'Disciplinary review');
    expect(player.status).toBe('SUSPENDED');

    // Stamina decay must not overwrite SUSPENDED with FATIGUED
    player.decayStamina(0.6); // Stamina becomes 0.20 (< 0.30)
    expect(player.stamina).toBeCloseTo(0.20, 2);
    expect(player.status).toBe('SUSPENDED');
    expect(player.getStateSnapshot().status).toBe('SUSPENDED');

    // Table paging must be rejected
    const pagingEvent: SimulationEvent = {
      id: 'page_susp',
      timestamp: 1000,
      type: 'TABLE_PAGING',
      targetId: 'table_1',
      payload: { matchId: 'm_1', tableId: 'table_1' },
    };
    expect(player.handleTablePaging(pagingEvent)).toEqual([]);

    // Shot record must be rejected (tilt unchanged)
    const initialTilt = player.tilt;
    player.recordShot(false);
    expect(player.tilt).toBe(initialTilt);
  });
});
