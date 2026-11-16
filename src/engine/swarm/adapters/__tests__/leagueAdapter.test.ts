/**
 * @file leagueAdapter.test.ts
 * @description Comprehensive unit test suite for Universal League Adapter Subsystem:
 * contracts, format normalizer, BaseLeagueAdapter lifecycle, and adapter factory registry.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  normalizeLeagueFormat,
  BaseLeagueAdapter,
  registerLeagueAdapter,
  registerLeagueAdapterFactory,
  unregisterLeagueAdapter,
  hasLeagueAdapter,
  getRegisteredLeagueFormats,
  clearLeagueAdapterRegistry,
  createLeagueAdapter,
  type RackResult,
} from '../leagueAdapter';
import type { SimulationContext } from '../../core/contracts/context';
import type { SimulationEvent } from '../../core/contracts/events';
import { createSimulationContext } from '../../core/simulationContext';
import { registerAllCanonicalAdapters } from '../index';

/** Test implementation of BaseLeagueAdapter for lifecycle validation. */
class TestLeagueAdapter extends BaseLeagueAdapter {
  public simulatedRackCount = 0;
  public matchFinished = false;
  public customNotes: string[] = [];

  public simulateRack(matchId: string, _context: SimulationContext): RackResult {
    this.simulatedRackCount++;
    const rack: RackResult = {
      rackNumber: this.simulatedRackCount,
      winnerId: 'p1',
      loserId: 'p2',
      winnerScore: this.simulatedRackCount,
      loserScore: 0,
      durationMs: 300000,
    };
    const current = this.matchRacks.get(matchId) ?? [];
    current.push(rack);
    this.matchRacks.set(matchId, current);
    return rack;
  }

  public isMatchComplete(_matchId: string, _context: SimulationContext): boolean {
    return this.matchFinished;
  }

  public onMatchComplete(matchId: string, context: SimulationContext): SimulationEvent[] {
    const racks = this.matchRacks.get(matchId) ?? [];
    this.completedMatches.set(matchId, {
      matchId,
      format: this.format,
      winnerId: 'p1',
      loserId: 'p2',
      winnerScore: racks.length,
      loserScore: 0,
      racks,
      isComplete: true,
    });
    return [
      context.schedule('MATCH_COMPLETED', matchId, 0, {
        matchId,
        winnerId: 'p1',
      }),
    ];
  }

  protected override serializeCustomState(): Record<string, unknown> {
    return {
      simulatedRackCount: this.simulatedRackCount,
      matchFinished: this.matchFinished,
      customNotes: [...this.customNotes],
    };
  }

  protected override deserializeCustomState(customState: Record<string, unknown>): void {
    if (typeof customState.simulatedRackCount === 'number') {
      this.simulatedRackCount = customState.simulatedRackCount;
    }
    if (typeof customState.matchFinished === 'boolean') {
      this.matchFinished = customState.matchFinished;
    }
    if (Array.isArray(customState.customNotes)) {
      this.customNotes = [...customState.customNotes];
    }
  }
}

describe('Universal League Adapter Subsystem', () => {
  let context: SimulationContext;

  beforeEach(() => {
    clearLeagueAdapterRegistry();
    context = createSimulationContext({ seed: 12345 });
  });

  describe('1. Format Normalization (normalizeLeagueFormat)', () => {
    it('normalizes single elimination formats and legacy aliases', () => {
      expect(normalizeLeagueFormat('single_elimination')).toBe('single_elimination');
      expect(normalizeLeagueFormat('SINGLE_ELIMINATION')).toBe('single_elimination');
      expect(normalizeLeagueFormat('knockout_single')).toBe('single_elimination');
      expect(normalizeLeagueFormat('KNOCKOUT_SINGLE')).toBe('single_elimination');
      expect(normalizeLeagueFormat('single_elim')).toBe('single_elimination');
    });

    it('normalizes double elimination formats and legacy aliases', () => {
      expect(normalizeLeagueFormat('double_elimination')).toBe('double_elimination');
      expect(normalizeLeagueFormat('DOUBLE_ELIMINATION')).toBe('double_elimination');
      expect(normalizeLeagueFormat('knockout_double')).toBe('double_elimination');
      expect(normalizeLeagueFormat('double_elim')).toBe('double_elimination');
    });

    it('normalizes Champs 8-Ball, Rotation 9/10 Ball, Scotch, and Calcutta', () => {
      expect(normalizeLeagueFormat('champs')).toBe('champs_8ball');
      expect(normalizeLeagueFormat('CHAMPS_8BALL')).toBe('champs_8ball');
      expect(normalizeLeagueFormat('9ball')).toBe('rotation_9ball');
      expect(normalizeLeagueFormat('nine_ball')).toBe('rotation_9ball');
      expect(normalizeLeagueFormat('ROTATION_9BALL')).toBe('rotation_9ball');
      expect(normalizeLeagueFormat('10ball')).toBe('rotation_10ball');
      expect(normalizeLeagueFormat('ten_ball')).toBe('rotation_10ball');
      expect(normalizeLeagueFormat('ROTATION_10BALL')).toBe('rotation_10ball');
      expect(normalizeLeagueFormat('scotch')).toBe('scotch_doubles');
      expect(normalizeLeagueFormat('SCOTCH_DOUBLES')).toBe('scotch_doubles');
      expect(normalizeLeagueFormat('calcutta')).toBe('calcutta');
      expect(normalizeLeagueFormat('calcutta_auction')).toBe('calcutta');
      expect(normalizeLeagueFormat('CALCUTTA_AUCTION')).toBe('calcutta');
    });

    it('throws TypeError on invalid or empty format inputs', () => {
      expect(() => normalizeLeagueFormat('')).toThrow(TypeError);
      expect(() => normalizeLeagueFormat(null as unknown as string)).toThrow(TypeError);
      expect(() => normalizeLeagueFormat(undefined as unknown as string)).toThrow(TypeError);
    });
  });

  describe('2. Adapter Factory Registry', () => {
    it('registers and instantiates adapters via createLeagueAdapter', () => {
      registerLeagueAdapter('test_format', (cfg) => new TestLeagueAdapter(cfg.leagueId ?? 'test_1', cfg.format, cfg));

      expect(hasLeagueAdapter('test_format')).toBe(true);
      expect(hasLeagueAdapter('TEST_FORMAT')).toBe(true);
      expect(getRegisteredLeagueFormats()).toContain('test_format');

      const adapter = createLeagueAdapter('test_format', { leagueId: 'custom_lg' });
      expect(adapter).toBeInstanceOf(TestLeagueAdapter);
      expect(adapter.id).toBe('custom_lg');
      expect(adapter.format).toBe('test_format');
    });

    it('supports registerLeagueAdapterFactory alias for peer adapters', () => {
      registerLeagueAdapterFactory('peer_format', (cfg) => new TestLeagueAdapter('peer_1', cfg.format, cfg));
      expect(hasLeagueAdapter('peer_format')).toBe(true);
      const adapter = createLeagueAdapter('peer_format');
      expect(adapter).toBeInstanceOf(TestLeagueAdapter);
    });

    it('unregisters adapter formats cleanly', () => {
      registerLeagueAdapter('temp_fmt', (cfg) => new TestLeagueAdapter('temp', cfg.format, cfg));
      expect(hasLeagueAdapter('temp_fmt')).toBe(true);

      const removed = unregisterLeagueAdapter('temp_fmt');
      expect(removed).toBe(true);
      expect(hasLeagueAdapter('temp_fmt')).toBe(false);
      expect(unregisterLeagueAdapter('non_existent')).toBe(false);
    });

    it('throws descriptive error when creating unknown format listing available formats', () => {
      registerLeagueAdapter('format_alpha', (cfg) => new TestLeagueAdapter('alpha', cfg.format, cfg));
      registerLeagueAdapter('format_beta', (cfg) => new TestLeagueAdapter('beta', cfg.format, cfg));

      expect(() => createLeagueAdapter('format_gamma')).toThrowError(
        /Unknown league format adapter: 'format_gamma'. Available formats: \[format_alpha, format_beta\]/
      );
    });

    it('rejects invalid factory registration arguments', () => {
      expect(() => registerLeagueAdapter('bad', null as unknown as () => TestLeagueAdapter)).toThrow(TypeError);
    });
  });

  describe('3. BaseLeagueAdapter Lifecycle & Invariants', () => {
    it('validates required string id and format in constructor', () => {
      expect(() => new TestLeagueAdapter('', 'format')).toThrow(TypeError);
      expect(() => new TestLeagueAdapter('id', '')).toThrow(TypeError);
    });

    it('initializes and resets state properly', () => {
      const adapter = new TestLeagueAdapter('lg_1', 'champs_8ball', { raceTo: 7 });
      expect(adapter.id).toBe('lg_1');
      expect(adapter.format).toBe('champs_8ball');
      expect(adapter.getConfig().raceTo).toBe(7);

      adapter.simulateRack('m1', context);
      expect(adapter.getRacks('m1').length).toBe(1);

      // Re-initialize with updated config
      adapter.initialize({ raceTo: 9 }, context);
      expect(adapter.getConfig().raceTo).toBe(9);
      expect(adapter.getRacks('m1').length).toBe(0);
      expect(adapter.getAllCompletedMatches().length).toBe(0);
    });

    it('records completed matches and scheduled events', () => {
      const adapter = new TestLeagueAdapter('lg_1', 'single_elimination');
      adapter.initialize({}, context);

      adapter.simulateRack('m100', context);
      adapter.simulateRack('m100', context);
      adapter.matchFinished = true;

      const events = adapter.onMatchComplete('m100', context);
      expect(events.length).toBe(1);
      expect(events[0].type).toBe('MATCH_COMPLETED');

      const completed = adapter.getCompletedMatch('m100');
      expect(completed).toBeDefined();
      expect(completed?.winnerId).toBe('p1');
      expect(completed?.winnerScore).toBe(2);
      expect(completed?.racks.length).toBe(2);
      expect(adapter.getAllCompletedMatches().length).toBe(1);
    });

    it('default handleEvent returns empty array without throwing', () => {
      const adapter = new TestLeagueAdapter('lg_1', 'single_elimination');
      const event: SimulationEvent = {
        id: 'ev_1',
        type: 'TABLE_AVAILABLE',
        targetId: 't1',
        timestamp: 1000,
        sourceId: 'src',
        payload: {},
      };
      const downstream = adapter.handleEvent(event, context);
      expect(downstream).toEqual([]);
    });

    it('serializes and restores state snapshot round-trip', () => {
      const adapter = new TestLeagueAdapter('lg_1', 'single_elimination');
      adapter.simulateRack('m1', context);
      adapter.simulateRack('m1', context);
      adapter.matchFinished = true;
      adapter.customNotes = ['Round 1 completed', 'Table 4 running fast'];
      adapter.onMatchComplete('m1', context);

      const snapshot = adapter.getStateSnapshot();
      expect(snapshot.id).toBe('lg_1');
      expect(snapshot.format).toBe('single_elimination');
      expect(snapshot.completedMatches.m1).toBeDefined();
      expect(snapshot.matchRacks?.m1).toBeDefined();
      expect(snapshot.matchRacks?.m1.length).toBe(2);
      expect(snapshot.customState.simulatedRackCount).toBe(2);
      expect(snapshot.customState.customNotes).toEqual(['Round 1 completed', 'Table 4 running fast']);

      // Create new adapter instance and restore
      const restoredAdapter = new TestLeagueAdapter('lg_1', 'single_elimination');
      restoredAdapter.restoreStateSnapshot(snapshot);

      expect(restoredAdapter.getCompletedMatch('m1')).toBeDefined();
      expect(restoredAdapter.getCompletedMatch('m1')?.winnerScore).toBe(2);
      expect(restoredAdapter.getRacks('m1').length).toBe(2);
      expect(restoredAdapter.simulatedRackCount).toBe(2);
      expect(restoredAdapter.matchFinished).toBe(true);
      expect(restoredAdapter.customNotes).toEqual(['Round 1 completed', 'Table 4 running fast']);
    });

    it('throws TypeError when restoring invalid state snapshot', () => {
      const adapter = new TestLeagueAdapter('lg_1', 'single_elimination');
      expect(() => adapter.restoreStateSnapshot(null as unknown as any)).toThrow(TypeError);
    });
  });

  describe('4. Canonical League Format Auto-Registration', () => {
    const canonicalFormats = [
      'single_elimination',
      'double_elimination',
      'champs_8ball',
      'rotation_9ball',
      'rotation_10ball',
      'scotch_doubles',
      'calcutta',
    ] as const;

    beforeEach(() => {
      registerAllCanonicalAdapters();
    });

    it('verifies hasLeagueAdapter returns true for all 7 canonical formats', () => {
      for (const format of canonicalFormats) {
        expect(hasLeagueAdapter(format)).toBe(true);
        expect(hasLeagueAdapter(format.toUpperCase())).toBe(true);
      }
    });

    it('instantiates all 7 canonical formats via createLeagueAdapter without throwing', () => {
      for (const format of canonicalFormats) {
        const adapter = createLeagueAdapter(format, { leagueId: `test_${format}` });
        expect(adapter).toBeDefined();
        expect(adapter.format).toBe(format);
        expect(adapter.id).toBe(`test_${format}`);
      }
    });
  });
});
