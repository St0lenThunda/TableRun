/**
 * @file champsFacadeSubscription.test.ts
 * @description Unit tests verifying that useChampsLeagueStore facade maintains
 * Pinia $subscribe reactivity, toRef two-way data bindings, and action delegation
 * across decomposed sub-stores.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsLeagueStore } from '../champsLeagueStore';
import { useChampsScoresheetStore } from '../champsScoresheetStore';
import { useChampsFixtureStore } from '../champsFixtureStore';
import { useChampsHistoricalStore } from '../champsHistoricalStore';
import { nextTick } from 'vue';

describe('useChampsLeagueStore Facade $subscribe Bridge & Decomposition', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('triggers facade $subscribe when useChampsScoresheetStore mutates', async () => {
    const facadeStore = useChampsLeagueStore();
    const scoresheetStore = useChampsScoresheetStore();

    let triggerCount = 0;
    facadeStore.$subscribe(() => {
      triggerCount++;
    });

    scoresheetStore.updateRackScore(0, 0, 10, 4);
    await nextTick();

    expect(triggerCount).toBeGreaterThanOrEqual(1);
    expect(facadeStore.activeSheet.rounds[0].matchups[0].homeScore).toBe(10);
  });

  it('triggers facade $subscribe when useChampsFixtureStore mutates', async () => {
    const facadeStore = useChampsLeagueStore();
    const fixtureStore = useChampsFixtureStore();

    let triggerCount = 0;
    facadeStore.$subscribe(() => {
      triggerCount++;
    });

    const targetCount = fixtureStore.venueTableCount === 5 ? 6 : 5;
    fixtureStore.setVenueTableCount(targetCount);
    await nextTick();

    expect(triggerCount).toBeGreaterThanOrEqual(1);
    expect(facadeStore.venueTableCount).toBe(targetCount);
  });

  it('triggers facade $subscribe when useChampsHistoricalStore mutates', async () => {
    const facadeStore = useChampsLeagueStore();
    const historicalStore = useChampsHistoricalStore();

    let triggerCount = 0;
    facadeStore.$subscribe(() => {
      triggerCount++;
    });

    historicalStore.isHistoricalView = true;
    await nextTick();

    expect(triggerCount).toBeGreaterThanOrEqual(1);
    expect(facadeStore.isHistoricalView).toBe(true);
  });

  it('supports direct activeSheet assignment through toRef two-way binding', () => {
    const facadeStore = useChampsLeagueStore();
    const scoresheetStore = useChampsScoresheetStore();

    const cloned = JSON.parse(JSON.stringify(facadeStore.activeSheet));
    cloned.homeTeam.name = 'Updated via Direct Assignment';

    facadeStore.activeSheet = cloned;

    expect(scoresheetStore.activeSheet.homeTeam.name).toBe('Updated via Direct Assignment');
    expect(facadeStore.activeSheet.homeTeam.name).toBe('Updated via Direct Assignment');
  });

  it('delegates computed getters reactively', () => {
    const facadeStore = useChampsLeagueStore();
    const scoresheetStore = useChampsScoresheetStore();

    // Select rack for quick-score drawer
    expect(facadeStore.currentMatchup).toBeNull();
    scoresheetStore.selectRack(1, 2);

    expect(facadeStore.currentMatchup).not.toBeNull();
    expect(facadeStore.currentMatchup?.roundNumber).toBe(2);
    expect(facadeStore.currentMatchup?.rackIndex).toBe(2);
  });

  it('flushes debounced persistence immediately on demand', () => {
    const facadeStore = useChampsLeagueStore();
    facadeStore.updateRackScore(0, 1, 10, 8);
    expect(() => facadeStore.flushPersistImmediately()).not.toThrow();
  });
});
