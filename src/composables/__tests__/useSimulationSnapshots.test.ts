import { describe, it, expect } from 'vitest';
import { SwarmSimulationContext } from '../../engine/swarm/core';
import { useSimulationSnapshots } from '../useSimulationSnapshots';

/** Fresh seeded context with one queued event so snapshots are non-trivial. */
function makeCtx(): SwarmSimulationContext {
  const ctx = new SwarmSimulationContext({ seed: 7 });
  ctx.scheduleAt('TICK', 'nobody', 25);
  return ctx;
}

describe('useSimulationSnapshots', () => {
  it('captures, lists newest data, and restores a save point', () => {
    const ctx = makeCtx();
    const api = useSimulationSnapshots(ctx);
    api.capture('start');
    ctx.scheduleAt('TICK', 'nobody', 99);
    expect(api.entries.value).toHaveLength(1);
    api.restore(api.entries.value[0]!.id);
    expect(ctx.eventQueue.size()).toBe(1);
    expect(api.lastError.value).toBeNull();
  });

  it('surfaces errors instead of throwing for unknown ids and bad imports', () => {
    const api = useSimulationSnapshots(makeCtx());
    api.restore(999);
    expect(api.lastError.value).toMatch(/No save point/);
    expect(api.importText('garbage')).toBe(false);
    expect(api.lastError.value).toMatch(/not valid JSON/);
  });

  it('round-trips export → import on another context', () => {
    const a = makeCtx();
    const api = useSimulationSnapshots(a);
    api.capture('x');
    const text = api.exportEntry(api.entries.value[0]!.id)!;
    const b = new SwarmSimulationContext({ seed: 7 });
    expect(useSimulationSnapshots(b).importText(text)).toBe(true);
    expect(b.eventQueue.size()).toBe(1);
  });
});
