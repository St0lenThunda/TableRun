/**
 * @file swarmHarness.ts
 * @description Dynamic Test Harness & Authoritative Reference Oracle Provider
 * for TableRun Autonomous Swarm Simulation E2E Testing.
 *
 * Provides:
 * 1. Dynamic module resolution bridging tests to `src/engine/swarm` when implemented.
 * 2. Authoritative reference implementations and math oracles derived from PROJECT.md
 *    and existing domain engines (bracket, calcutta, payout, champs-league).
 * 3. Deterministic execution primitives for all 15 simulation features.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import fs from 'node:fs';
import path from 'node:path';
import type {
  PRNG,
  EventQueue,
  SimulationEvent,
  BaseAgent,
  PlayerAttributes,
  TableEntity,
  VenueEnvironment,
  Fixture,
  TableAssignment,
  VenueRouter,
  RackResult,
  CalcuttaPurse,
  SimulationContext,
  TableSize,
  TableState,
  AgentRole,
} from './contracts';

// ============================================================================
// DYNAMIC MODULE RESOLVER
// ============================================================================

/**
 * Checks whether the production swarm engine or a specific submodule has been created.
 */
export function isSwarmModuleImplemented(submodulePath: string = ''): boolean {
  const target = path.resolve(__dirname, '../../../src/engine/swarm', submodulePath);
  return (
    fs.existsSync(target) ||
    fs.existsSync(`${target}.ts`) ||
    fs.existsSync(path.join(target, 'index.ts'))
  );
}

/**
 * Dynamically imports a swarm engine module if available.
 */
export async function tryLoadSwarmModule<T = unknown>(submodulePath: string = ''): Promise<T | null> {
  const target = path.resolve(__dirname, '../../../src/engine/swarm', submodulePath);
  if (!isSwarmModuleImplemented(submodulePath)) {
    return null;
  }
  try {
    return (await import(/* @vite-ignore */ target)) as T;
  } catch {
    return null;
  }
}

// ============================================================================
// AUTHORITATIVE REFERENCE IMPLEMENTATIONS (ORACLES)
// ============================================================================

/**
 * Authoritative 32-bit Mulberry32 PRNG reference generator with FNV-1a stream forking.
 */
export function createMulberry32PRNG(initialSeed: number = 0x12345678): PRNG {
  let s = initialSeed >>> 0;

  const prng: PRNG = {
    next(): number {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    nextInt(min: number, max: number): number {
      if (min > max) {
        throw new Error(`min (${min}) must be <= max (${max})`);
      }
      if (min === max) return min;
      const range = max - min + 1;
      return min + Math.floor(this.next() * range);
    },
    nextFloat(min: number, max: number): number {
      return min + this.next() * (max - min);
    },
    fork(streamId: string): PRNG {
      // FNV-1a 32-bit hash derivation
      let h = 0x811c9dc5 ^ s;
      for (let i = 0; i < streamId.length; i++) {
        h ^= streamId.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      return createMulberry32PRNG(h);
    },
    getState(): number {
      return s;
    },
    setState(state: number): void {
      s = state >>> 0;
    },
  };

  return prng;
}

/**
 * Authoritative Min-Heap Priority Event Queue reference implementation.
 */
export function createMinHeapEventQueue(): EventQueue {
  const heap: SimulationEvent[] = [];
  let monotonicSeq = 0;

  function parent(i: number): number {
    return (i - 1) >> 1;
  }
  function left(i: number): number {
    return (i << 1) + 1;
  }
  function right(i: number): number {
    return (i << 1) + 2;
  }

  function compare(a: SimulationEvent, b: SimulationEvent): number {
    if (a.timestamp !== b.timestamp) {
      return a.timestamp - b.timestamp;
    }
    const seqA = a.sequenceNumber ?? 0;
    const seqB = b.sequenceNumber ?? 0;
    return seqA - seqB;
  }

  function siftUp(i: number): void {
    let curr = i;
    while (curr > 0 && compare(heap[curr]!, heap[parent(curr)]!) < 0) {
      const p = parent(curr);
      const tmp = heap[curr]!;
      heap[curr] = heap[p]!;
      heap[p] = tmp;
      curr = p;
    }
  }

  function siftDown(i: number): void {
    let curr = i;
    const len = heap.length;
    while (left(curr) < len) {
      let smallest = curr;
      const l = left(curr);
      const r = right(curr);

      if (l < len && compare(heap[l]!, heap[smallest]!) < 0) {
        smallest = l;
      }
      if (r < len && compare(heap[r]!, heap[smallest]!) < 0) {
        smallest = r;
      }

      if (smallest === curr) break;

      const tmp = heap[curr]!;
      heap[curr] = heap[smallest]!;
      heap[smallest] = tmp;
      curr = smallest;
    }
  }

  return {
    push(event: SimulationEvent): void {
      const scheduledEvent: SimulationEvent = {
        ...event,
        sequenceNumber: event.sequenceNumber ?? ++monotonicSeq,
      };
      heap.push(scheduledEvent);
      siftUp(heap.length - 1);
    },
    pushAll(events: SimulationEvent[]): void {
      for (const e of events) {
        this.push(e);
      }
    },
    pop(): SimulationEvent | undefined {
      if (heap.length === 0) return undefined;
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        siftDown(0);
      }
      return top;
    },
    peek(): SimulationEvent | undefined {
      return heap.length > 0 ? heap[0] : undefined;
    },
    size(): number {
      return heap.length;
    },
    isEmpty(): boolean {
      return heap.length === 0;
    },
    clear(): void {
      heap.length = 0;
      monotonicSeq = 0;
    },
  };
}

/**
 * Calculates standard FargoRate potting probability using logistic curve.
 */
export function calculateFargoPotProbability(
  fargoPlayer: number,
  fargoOpponent: number = 500,
  stamina: number = 1.0,
  tilt: number = 0.0
): number {
  // Base logistic probability: P = 1 / (1 + 10^((opp - player) / 400))
  const exponent = (fargoOpponent - fargoPlayer) / 400;
  const baseProb = 1 / (1 + Math.pow(10, exponent));

  // Stamina and tilt modifiers
  const staminaFactor = 0.8 + 0.2 * Math.max(0, Math.min(1, stamina));
  const tiltPenalty = 0.15 * Math.max(0, Math.min(1, tilt));

  const modified = baseProb * staminaFactor - tiltPenalty;
  return Math.max(0.01, Math.min(0.99, modified));
}

/**
 * Authoritative Player Agent implementation.
 */
export function createPlayerAgent(
  id: string,
  name: string,
  initialAttrs?: Partial<PlayerAttributes>
): BaseAgent & { attributes: PlayerAttributes; recordShot(pot: boolean): void; decayStamina(amount: number): void } {
  const attributes: PlayerAttributes = {
    fargoRate: initialAttrs?.fargoRate ?? 500,
    apaLevel: initialAttrs?.apaLevel ?? 5,
    shotSpeedSec: initialAttrs?.shotSpeedSec ?? 25,
    stamina: initialAttrs?.stamina ?? 1.0,
    tilt: initialAttrs?.tilt ?? 0.0,
  };

  return {
    id,
    role: 'PLAYER',
    name,
    attributes,
    handleEvent(event: SimulationEvent): SimulationEvent[] {
      if (event.type === 'TABLE_PAGING') {
        return [
          {
            id: `resp_${event.id}`,
            timestamp: event.timestamp + attributes.shotSpeedSec * 1000,
            type: 'MATCH',
            targetId: event.targetId,
            payload: { agentId: id, status: 'TABLE_ACKNOWLEDGED' },
          },
        ];
      }
      return [];
    },
    getStateSnapshot() {
      return {
        id,
        role: 'PLAYER',
        name,
        status: attributes.stamina < 0.3 ? 'FATIGUED' : 'ACTIVE',
        attributes: { ...attributes },
      };
    },
    recordShot(pot: boolean): void {
      if (!pot) {
        attributes.tilt = Math.min(1.0, attributes.tilt + 0.05);
      } else {
        attributes.tilt = Math.max(0.0, attributes.tilt - 0.02);
      }
    },
    decayStamina(amount: number): void {
      attributes.stamina = Math.max(0.0, attributes.stamina - amount);
    },
  };
}

/**
 * Authoritative Venue Table entity and environment factory.
 */
export function createVenueEnvironment(
  id: string,
  name: string,
  tableCount: number = 4,
  tableSize: TableSize = '9ft'
): VenueEnvironment {
  const tables: TableEntity[] = Array.from({ length: tableCount }, (_, i) => ({
    id: `${id}_t${i + 1}`,
    venueId: id,
    tableNumber: i + 1,
    size: tableSize,
    state: 'AVAILABLE' as TableState,
    currentMatchId: null,
    clothWear: 1.0,
  }));

  return {
    id,
    name,
    tables,
    capacity: tableCount * 12,
    noiseLevel: 45,
    getAvailableTables(): TableEntity[] {
      return tables.filter((t) => t.state === 'AVAILABLE');
    },
    occupyTable(tableId: string, matchId: string): void {
      const table = tables.find((t) => t.id === tableId);
      if (table) {
        table.state = 'IN_MATCH';
        table.currentMatchId = matchId;
        table.clothWear = Math.max(0, table.clothWear - 0.005);
      }
    },
    liberateTable(tableId: string): void {
      const table = tables.find((t) => t.id === tableId);
      if (table) {
        table.state = 'AVAILABLE';
        table.currentMatchId = null;
      }
    },
  };
}

/**
 * Authoritative Venue Router adhering strictly to the BYE table invariant.
 */
export function createVenueRouter(): VenueRouter {
  return {
    dispatchFixtures(fixtures: Fixture[], venues: VenueEnvironment[]): TableAssignment[] {
      const assignments: TableAssignment[] = [];
      const venueMap = new Map(venues.map((v) => [v.id, v]));

      for (const fixture of fixtures) {
        // INVARIANT CHECK: Teams on BYE are strictly assigned tableNumber: null
        if (fixture.isBye || fixture.awayTeamId === 'BYE' || fixture.homeTeamId === 'BYE') {
          assignments.push({
            fixtureId: fixture.id,
            venueId: null,
            tableId: null,
            tableNumber: null,
          });
          continue;
        }

        const hostVenue = venueMap.get(fixture.homeVenueId);
        if (!hostVenue) {
          assignments.push({
            fixtureId: fixture.id,
            venueId: null,
            tableId: null,
            tableNumber: null,
          });
          continue;
        }

        const available = hostVenue.getAvailableTables();
        if (available.length > 0) {
          const selectedTable = available[0]!;
          hostVenue.occupyTable(selectedTable.id, fixture.id);
          assignments.push({
            fixtureId: fixture.id,
            venueId: hostVenue.id,
            tableId: selectedTable.id,
            tableNumber: selectedTable.tableNumber,
          });
        } else {
          assignments.push({
            fixtureId: fixture.id,
            venueId: hostVenue.id,
            tableId: null,
            tableNumber: null,
          });
        }
      }

      return assignments;
    },
  };
}

/**
 * Champ's 8-Ball 10-Point Must Rack Calculator with shutout clamping.
 */
export function calculateChamps10PointRack(
  winnerId: string,
  loserId: string,
  rawLoserBalls: number,
  rackNumber: number = 1
): RackResult {
  const clampedBalls = Math.max(0, Math.min(9, Math.floor(rawLoserBalls)));
  const isShutout = clampedBalls === 0;

  return {
    rackNumber,
    winnerId,
    loserId,
    winnerScore: 10,
    loserScore: clampedBalls,
    ballsPottedWinner: 8,
    ballsPottedLoser: clampedBalls,
    feats: {
      ero: isShutout && rackNumber % 3 === 0,
      breakAndRun: isShutout,
      eightOnBreak: false,
      shutout: isShutout,
    },
  };
}

/**
 * Calcutta Auction and 50% Player Equity Purse Oracle.
 */
export function calculateCalcuttaPurse(
  winningBids: Record<string, { bidderId: string; amount: number }>,
  playerEquitiesExercised: Record<string, boolean>,
  houseTakePercent: number = 0.05
): CalcuttaPurse {
  let gross = 0;
  for (const bid of Object.values(winningBids)) {
    gross += bid.amount;
  }

  const houseFee = gross * Math.max(0, Math.min(1, houseTakePercent));
  const net = gross - houseFee;

  return {
    grossPurse: gross,
    houseFeePercent: houseTakePercent,
    netPurse: net,
    winningBids,
    playerEquities: playerEquitiesExercised,
    payouts: {},
  };
}

/**
 * Initializes a clean simulation context for testing.
 */
export function createTestSimulationContext(seed: number = 42): SimulationContext {
  const prng = createMulberry32PRNG(seed);
  const eventQueue = createMinHeapEventQueue();

  return {
    currentTimestamp: 0,
    prng,
    eventQueue,
    agents: new Map(),
    venues: new Map(),
    tables: new Map(),
    fixtures: new Map(),
    stateSnapshots: new Map(),
  };
}
