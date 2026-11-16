/**
 * @file baseAgent.test.ts
 * @description Comprehensive unit tests for BaseAgent abstract class.
 * Tests FSM lifecycle transitions, event dispatching, handlers, snapshot serialization,
 * and deep cloning under TableRun Pure Engine Architecture standards.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BaseAgent, VALID_STATUS_TRANSITIONS } from '../baseAgent';
import type { AgentStatus, SimulationEvent } from '../../core/types';

/** Concrete test subclass of BaseAgent for testing abstract functionality. */
class TestAgent extends BaseAgent<{ customScore: number }, { tag: string }> {
  public transitionEvents: Array<{ from: AgentStatus; to: AgentStatus; reason?: string }> = [];

  constructor(id: string, name: string, status: AgentStatus = 'IDLE') {
    super(id, 'PLAYER', name, status, { customScore: 100 }, { tag: 'test-agent' });

    this.registerHandler('TEST_EVENT', (event) => {
      return [
        {
          id: `resp_${event.id}`,
          timestamp: event.timestamp + 10,
          type: 'MATCH',
          targetId: this.id,
          payload: { echo: event.payload },
        },
      ];
    });
  }

  protected override onStatusChanged(oldStatus: AgentStatus, newStatus: AgentStatus, reason?: string): void {
    this.transitionEvents.push({ from: oldStatus, to: newStatus, reason });
  }

  public triggerSubState(sub: string): void {
    this.transitionSubState(sub);
  }
}

describe('BaseAgent — State Machine & Lifecycle Transitions', () => {
  let agent: TestAgent;

  beforeEach(() => {
    agent = new TestAgent('agent_1', 'Test Player');
  });

  it('initializes with correct properties and default IDLE status', () => {
    expect(agent.id).toBe('agent_1');
    expect(agent.name).toBe('Test Player');
    expect(agent.role).toBe('PLAYER');
    expect(agent.status).toBe('IDLE');
    expect(agent.currentState).toBe('IDLE');
    expect(agent.attributes.customScore).toBe(100);
    expect(agent.data.tag).toBe('test-agent');
    expect(agent.activeMatchId).toBeNull();
    expect(agent.activeTableId).toBeNull();
    expect(agent.activeVenueId).toBeNull();
  });

  it('rejects empty or invalid id and name in constructor', () => {
    expect(() => new TestAgent('', 'Name')).toThrow(TypeError);
    expect(() => new TestAgent('id', '')).toThrow(TypeError);
  });

  it('permits all valid transitions defined in VALID_STATUS_TRANSITIONS', () => {
    const statuses: AgentStatus[] = ['IDLE', 'WAITING', 'ACTIVE', 'FATIGUED', 'SUSPENDED'];
    for (const from of statuses) {
      const allowed = VALID_STATUS_TRANSITIONS[from];
      for (const to of allowed) {
        const a = new TestAgent('a', 'A', from);
        expect(a.canTransitionTo(to)).toBe(true);
        expect(a.transitionTo(to)).toBe(true);
        expect(a.status).toBe(to);
      }
    }
  });

  it('rejects transitions out of TERMINATED (terminal sink)', () => {
    agent.transitionTo('TERMINATED');
    expect(agent.status).toBe('TERMINATED');
    expect(agent.canTransitionTo('IDLE')).toBe(false);
    expect(agent.canTransitionTo('ACTIVE')).toBe(false);
    expect(agent.transitionTo('ACTIVE')).toBe(false);
    expect(agent.status).toBe('TERMINATED');
  });

  it('treats transition to identical status as idempotent no-op', () => {
    expect(agent.transitionTo('IDLE')).toBe(true);
    expect(agent.transitionEvents.length).toBe(0);
  });

  it('records reason in onStatusChanged lifecycle hook', () => {
    agent.transitionTo('WAITING', 'Waiting for table assignment');
    expect(agent.transitionEvents.length).toBe(1);
    expect(agent.transitionEvents[0]).toEqual({
      from: 'IDLE',
      to: 'WAITING',
      reason: 'Waiting for table assignment',
    });
  });

  it('updates sub-state via transitionSubState when not TERMINATED or SUSPENDED', () => {
    agent.triggerSubState('AIMING_CORNER_POCKET');
    expect(agent.currentState).toBe('AIMING_CORNER_POCKET');

    agent.transitionTo('SUSPENDED');
    agent.triggerSubState('CANNOT_CHANGE_WHILE_SUSPENDED');
    expect(agent.currentState).toBe('SUSPENDED');

    agent.transitionTo('ACTIVE');
    agent.transitionTo('TERMINATED');
    agent.triggerSubState('CANNOT_CHANGE');
    expect(agent.currentState).toBe('TERMINATED');
  });

  it('allows updating activeMatchId, activeTableId, and activeVenueId', () => {
    agent.activeMatchId = 'm_1';
    agent.activeTableId = 't_1';
    agent.activeVenueId = 'v_1';

    expect(agent.activeMatchId).toBe('m_1');
    expect(agent.activeTableId).toBe('t_1');
    expect(agent.activeVenueId).toBe('v_1');
  });
});

describe('BaseAgent — Event Handling & Dispatch', () => {
  let agent: TestAgent;

  beforeEach(() => {
    agent = new TestAgent('agent_1', 'Test Player');
  });

  it('invokes registered handler for matching event type', () => {
    const event: SimulationEvent = {
      id: 'e_1',
      timestamp: 1000,
      type: 'TEST_EVENT',
      targetId: 'agent_1',
      payload: { value: 42 },
    };

    const responses = agent.handleEvent(event);
    expect(responses.length).toBe(1);
    expect(responses[0]?.id).toBe('resp_e_1');
    expect(responses[0]?.timestamp).toBe(1010);
    expect(responses[0]?.payload.echo).toEqual({ value: 42 });
  });

  it('delegates to onUnhandledEvent (returning empty array) for unmapped event types', () => {
    const event: SimulationEvent = {
      id: 'e_2',
      timestamp: 2000,
      type: 'UNHANDLED_EVENT',
      targetId: 'agent_1',
      payload: {},
    };

    const responses = agent.handleEvent(event);
    expect(responses).toEqual([]);
  });

  it('drops all events when agent is in TERMINATED or SUSPENDED status', () => {
    agent.transitionTo('SUSPENDED');
    const eventSuspended: SimulationEvent = {
      id: 'e_susp',
      timestamp: 2500,
      type: 'TEST_EVENT',
      targetId: 'agent_1',
      payload: {},
    };
    expect(agent.handleEvent(eventSuspended)).toEqual([]);

    agent.transitionTo('ACTIVE');
    agent.transitionTo('TERMINATED');
    const eventTerminated: SimulationEvent = {
      id: 'e_3',
      timestamp: 3000,
      type: 'TEST_EVENT',
      targetId: 'agent_1',
      payload: {},
    };

    const responses = agent.handleEvent(eventTerminated);
    expect(responses).toEqual([]);
  });
});

describe('BaseAgent — Snapshot Serialization & Restoration', () => {
  let agent: TestAgent;

  beforeEach(() => {
    agent = new TestAgent('agent_1', 'Test Player');
    agent.activeMatchId = 'match_99';
    agent.activeTableId = 'table_3';
    agent.activeVenueId = 'venue_alpha';
  });

  it('captures full state snapshot with deep cloning', () => {
    const snapshot = agent.getStateSnapshot();

    expect(snapshot.id).toBe('agent_1');
    expect(snapshot.name).toBe('Test Player');
    expect(snapshot.role).toBe('PLAYER');
    expect(snapshot.status).toBe('IDLE');
    expect(snapshot.activeMatchId).toBe('match_99');
    expect(snapshot.activeTableId).toBe('table_3');
    expect(snapshot.activeVenueId).toBe('venue_alpha');
    expect(snapshot.attributes.customScore).toBe(100);

    // Mutation test: mutating snapshot should not leak back to agent
    (snapshot.attributes as Record<string, unknown>).customScore = 999;
    expect(agent.attributes.customScore).toBe(100);
  });

  it('restores state snapshot accurately', () => {
    const snapshot = agent.getStateSnapshot();
    const targetAgent = new TestAgent('agent_1', 'New Name', 'TERMINATED');

    targetAgent.restoreStateSnapshot(snapshot);
    expect(targetAgent.status).toBe('IDLE');
    expect(targetAgent.activeMatchId).toBe('match_99');
    expect(targetAgent.activeTableId).toBe('table_3');
    expect(targetAgent.activeVenueId).toBe('venue_alpha');
    expect(targetAgent.attributes.customScore).toBe(100);
  });

  it('throws an error if snapshot ID does not match agent ID', () => {
    const foreignSnapshot = {
      ...agent.getStateSnapshot(),
      id: 'foreign_agent',
    };

    expect(() => agent.restoreStateSnapshot(foreignSnapshot)).toThrow(Error);
  });
});
