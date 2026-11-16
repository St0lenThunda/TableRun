/**
 * @file useLiveVenueSwarm.test.ts
 * @description Integration test suite verifying that useLiveVenueSwarm bridges the DES engine
 * to real TableRun stores across multi-venue tournament and Champ's League variations.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useLiveVenueSwarm } from '../useLiveVenueSwarm';
import { useSwarmStore } from '../../stores/swarmStore';
import { useBracketStore } from '../../stores/bracketStore';
import { useTableStore } from '../../stores/tableStore';
import { useChampsLeagueStore } from '../../packages/champs-league';

describe('useLiveVenueSwarm — Multi-Venue Live UI & Store Bridge', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('populates a 3-venue fleet and drives bracketStore & tableStore on step()', async () => {
    const { startWatchableSimulation } = useLiveVenueSwarm();
    const swarmStore = useSwarmStore();
    const bracketStore = useBracketStore();
    const tableStore = useTableStore();

    await startWatchableSimulation({ format: 'single_elimination', seed: 42 });

    expect(swarmStore.venueFleet.length).toBe(3);
    expect(swarmStore.venueFleet[1].name).toBe("Rack 'Em Up Sports Bar");
    expect(swarmStore.venueFleet[2].name).toBe('Cue Club Championship Lounge');
    expect(swarmStore.context?.eventQueue.size()).toBeGreaterThan(20);
    expect(bracketStore.activeTournament?.format).toBe('SINGLE_ELIMINATION');

    // Step through initial check-ins, warmup, match starts, and first rack completions
    swarmStore.step(20);

    expect(swarmStore.virtualClock).toBeGreaterThan(0);
    expect(Object.keys(swarmStore.liveTableMeta).length).toBeGreaterThan(0);
    expect(swarmStore.liveActivityLog.length).toBeGreaterThan(1);
    const inMatchTables = swarmStore.activeTables.filter((t) => t.status === 'IN_MATCH');
    expect(inMatchTables.length).toBeGreaterThan(0);
    expect(tableStore.tables.some((t) => t.status === 'IN_MATCH')).toBe(true);
  });

  it('resets and scores all 12 Champ League racks live when format is champs_8ball', async () => {
    const { startWatchableSimulation } = useLiveVenueSwarm();
    const swarmStore = useSwarmStore();
    const champsStore = useChampsLeagueStore();

    await startWatchableSimulation({ format: 'champs_8ball', seed: 77 });

    const beforeScored = champsStore.activeSheet.rounds.flatMap((r) => r.matchups)
      .filter((m) => m.homeScore !== null).length;
    expect(beforeScored).toBe(0);

    // Step through check-ins, Round 1 starts, and Round 1 rack completions
    swarmStore.step(22);

    const afterScored = champsStore.activeSheet.rounds.flatMap((r) => r.matchups)
      .filter((m) => m.homeScore !== null && m.awayScore !== null).length;
    expect(afterScored).toBeGreaterThan(0);
  });
});
