/**
 * @file useLiveVenueSwarm.ts
 * @description Bridges the Autonomous DES Swarm Engine to real TableRun stores (`bracketStore`,
 * `tableStore`, `champsLeagueStore`, `ownerStore`, `displayStore`) so operators can watch multi-venue
 * field updates and live UI variations in real time at `#swarm`.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { createSimulationContext } from '../engine/swarm/core/simulationContext';
import { createTableEntity, type TableEntityImpl } from '../engine/swarm/environment/tableEntity';
import { createVenueEnvironment } from '../engine/swarm/environment/venueEnvironment';
import { createPlayerAgent } from '../engine/swarm/agents';
import type { SimulationContext, SimulationEvent, TableEntity, TableSize } from '../engine/swarm/core/types';
import type { ValidSpeedMultiplier } from '../engine/swarm/runners';
import { useSwarmStore, type LiveTableMeta } from '../stores/swarmStore';
import { useBracketStore } from '../stores/bracketStore';
import { useTableStore } from '../stores/tableStore';
import { useOwnerStore } from '../stores/ownerStore';
import { useDisplayStore } from '../stores/displayStore';
import { useLeagueStore } from '../stores/leagueStore';
import type { BracketFormat, GameDiscipline } from '../types/bracket';

/** Options for initializing a watchable live swarm simulation. */
export interface LiveVenueSwarmOptions {
  format?: string;
  seed?: number;
  tableCount?: number;
  playerCount?: number;
  speedMultiplier?: ValidSpeedMultiplier;
  name?: string;
}

interface ActiveSlotTracking {
  matchId: string;
  p1: string;
  p2: string;
  s1: number;
  s2: number;
  raceTo: number;
}

const normalizeSize = (raw?: string): TableSize =>
  raw === '7ft' || raw === '8ft' || raw === '9ft' || raw === '10ft' ? raw : '9ft';

const formatClock = (ms: number): string => {
  const sec = Math.floor(Math.max(0, ms) / 1000);
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

function resolveBracketConfig(format: string): { bracketFormat: BracketFormat; discipline: GameDiscipline } {
  return {
    bracketFormat: format === 'double_elimination' ? 'DOUBLE_ELIMINATION' : 'SINGLE_ELIMINATION',
    discipline: format === 'rotation_9ball' ? '9-BALL' : format === 'rotation_10ball' ? '10-BALL' : '8-BALL',
  };
}

/**
 * Composable driving per-venue field status and live TableRun UI stores from the Swarm DES engine.
 */
export function useLiveVenueSwarm() {
  const swarmStore = useSwarmStore();
  const bracketStore = useBracketStore();
  const tableStore = useTableStore();
  const ownerStore = useOwnerStore();
  const displayStore = useDisplayStore();
  const champsStore = useLeagueStore();

  function pushLog(ctx: SimulationContext, text: string, type: string): void {
    const id = `log_${ctx.currentTimestamp}_${Math.random().toString(36).slice(2, 6)}`;
    swarmStore.liveActivityLog = [{ id, time: formatClock(ctx.currentTimestamp), text, type }, ...swarmStore.liveActivityLog.slice(0, 29)];
  }

  function updateTableMeta(tableId: string, patch: Partial<LiveTableMeta>): void {
    const prev = swarmStore.liveTableMeta[tableId] ?? {
      player1Name: 'Player 1', player2Name: 'Player 2', score1: 0, score2: 0, raceTo: 3, shotClockSec: 30, shotClockPct: 75,
    };
    swarmStore.liveTableMeta = { ...swarmStore.liveTableMeta, [tableId]: { ...prev, ...patch } };
  }

  function registerFleet(ctx: SimulationContext, targetTableCount: number): { primaryId: string; primaryTables: TableEntity[] } {
    const activeVenue = ownerStore.activeVenue;
    const primaryId = activeVenue?.id ?? 'v-primary';
    const primaryName = activeVenue?.name ?? "Champ's Billiards & Sports Lounge";
    const desiredCount = Math.max(1, Math.min(16, targetTableCount));
    const existing = tableStore.tables.slice(0, desiredCount).map((t) =>
      createTableEntity({ id: t.id, venueId: primaryId, tableNumber: t.tableNumber, size: normalizeSize(t.size) }),
    );
    const primaryTables: TableEntity[] = [...existing];
    for (let i = existing.length; i < desiredCount; i++) {
      primaryTables.push(
        createTableEntity({ id: `table-${i + 1}`, venueId: primaryId, tableNumber: i + 1, size: '9ft' }),
      );
    }
    primaryTables.forEach((t) => ctx.registerTable(t));
    ctx.registerVenue(createVenueEnvironment({ id: primaryId, name: primaryName, capacity: 64, tables: primaryTables }));

    const secondarySpecs: Array<{ id: string; name: string; cap: number; sizes: TableSize[]; prefix: string }> = [
      { id: 'v-rack-em', name: "Rack 'Em Up Sports Bar", cap: 48, sizes: ['7ft', '7ft', '8ft', '8ft'], prefix: 'rackem' },
      { id: 'v-cue-club', name: 'Cue Club Championship Lounge', cap: 80, sizes: ['9ft', '9ft', '9ft', '10ft'], prefix: 'club' },
    ];
    for (const v of secondarySpecs) {
      const vt = v.sizes.map((size, i) => createTableEntity({ id: `${v.prefix}-t${i + 1}`, venueId: v.id, tableNumber: i + 1, size }));
      vt.forEach((t) => ctx.registerTable(t));
      ctx.registerVenue(createVenueEnvironment({ id: v.id, name: v.name, capacity: v.cap, tables: vt }));
    }
    return { primaryId, primaryTables };
  }

  function scheduleTournamentTimeline(
    ctx: SimulationContext,
    primaryId: string,
    primaryTables: TableEntity[],
    format: string,
    playerCount: number,
  ): void {
    const prng = ctx.getPrng('live_timeline');
    let t = 1000;
    const checkInWaves = Math.max(2, Math.ceil(playerCount / 4));
    for (let i = 0; i < checkInWaves; i++) { ctx.scheduleAt('PLAYER_CHECK_IN', primaryId, t, { count: 4 }); t += 350; }
    if (primaryTables[0]) {
      ctx.scheduleAt('TABLE_WARMUP_START', primaryTables[0].id, t, { tableId: primaryTables[0].id });
      ctx.scheduleAt('TABLE_WARMUP_END', primaryTables[0].id, t + 900, { tableId: primaryTables[0].id });
    }
    ctx.scheduleAt('MATCH_START', 'rackem-t1', t + 400, { tableId: 'rackem-t1', matchId: 'bar-m1', p1: 'Bar Box Billy', p2: 'Cueball Sam' });
    ctx.scheduleAt('TABLE_MAINTENANCE_START', 'v-cue-club', t + 600, { tableId: 'club-t4', reason: 'Simonis 860 Brush' });
    t += 1200;

    const pool = primaryTables.slice(0, primaryTables.length);
    const waveCount = Math.max(4, Math.ceil((playerCount * 1.5) / Math.max(1, pool.length)));
    for (let wave = 0; wave < waveCount; wave++) {
      for (let slot = 0; slot < pool.length; slot++) {
        ctx.scheduleAt('MATCH_START', pool[slot].id, t, { tableId: pool[slot].id, wave, slot, format, fromBracket: true });
        t += 550;
      }
      for (let pulse = 0; pulse < 5; pulse++) {
        const tbl = pool[pulse % pool.length];
        ctx.scheduleAt('SHOT_CLOCK_TICK', tbl.id, t, { tableId: tbl.id, sec: 28 - pulse * 4, pct: Math.max(15, 92 - pulse * 18) });
        ctx.scheduleAt('RACK_COMPLETED', tbl.id, t + 300, { tableId: tbl.id, favorSlot1: prng.next() > 0.45 });
        t += 1100;
      }
      ctx.scheduleAt('CROWD_CHEER', primaryId, t, { decibelBoost: 14 });
      for (let slot = 0; slot < pool.length; slot++) {
        ctx.scheduleAt('MATCH_COMPLETED', pool[slot].id, t + 250, { tableId: pool[slot].id, winnerSlot: prng.next() > 0.38 ? 1 : 2 });
        t += 500;
      }
    }
    ctx.scheduleAt('TABLE_MAINTENANCE_COMPLETED', 'v-cue-club', t, { tableId: 'club-t4' });
    ctx.scheduleAt('MATCH_COMPLETED', 'rackem-t1', t + 400, { tableId: 'rackem-t1' });
    ctx.scheduleAt('TOURNAMENT_COMPLETED', primaryId, t + 1000, { format });
  }

  function scheduleChampsTimeline(ctx: SimulationContext, primaryId: string, primaryTables: TableEntity[]): void {
    const prng = ctx.getPrng('champs_timeline');
    let t = 1000;
    for (let i = 0; i < 6; i++) { ctx.scheduleAt('PLAYER_CHECK_IN', primaryId, t, { count: 3 }); t += 350; }
    const sheet = champsStore.activeSheet;
    const tables = primaryTables.slice(0, 3);
    for (let r = 0; r < 4; r++) {
      const round = sheet.rounds[r];
      if (!round) continue;
      for (let m = 0; m < 3; m++) {
        const tbl = tables[m % tables.length];
        const matchup = round.matchups[m];
        const p1 = sheet.homeTeam.players[matchup?.homePlayerIndex ?? m]?.name ?? `Home #${m + 1}`;
        const p2 = sheet.awayTeam.players[matchup?.awayPlayerIndex ?? m]?.name ?? `Away #${m + 1}`;
        ctx.scheduleAt('MATCH_START', tbl.id, t, { tableId: tbl.id, matchId: `R${r + 1}-M${m + 1}`, p1, p2, roundIdx: r, rackIdx: m });
        t += 500;
      }
      for (let m = 0; m < 3; m++) {
        const tbl = tables[m % tables.length];
        const homeWins = prng.next() > 0.45;
        const loserPts = Math.floor(prng.next() * 9);
        const homePts = homeWins ? 10 : loserPts;
        const awayPts = homeWins ? loserPts : 10;
        ctx.scheduleAt('SHOT_CLOCK_TICK', tbl.id, t, { tableId: tbl.id, sec: 18, pct: 60 });
        ctx.scheduleAt('RACK_COMPLETED', tbl.id, t + 350, { tableId: tbl.id, roundIdx: r, rackIdx: m, homePts, awayPts, isTenZero: homePts === 0 || awayPts === 0 });
        t += 1100;
      }
      ctx.scheduleAt('CROWD_CHEER', primaryId, t, { decibelBoost: 12 });
      for (let m = 0; m < 3; m++) { ctx.scheduleAt('MATCH_COMPLETED', tables[m % tables.length].id, t + 200, { tableId: tables[m % tables.length].id, champsRack: true }); t += 400; }
    }
    ctx.scheduleAt('CAPTAIN_DUAL_SIGNATURE', primaryId, t + 1000, {});
    ctx.scheduleAt('TOURNAMENT_COMPLETED', primaryId, t + 2000, { format: 'champs_8ball' });
  }

  function attachLiveListeners(ctx: SimulationContext, format: string): void {
    const slotMap = new Map<string, ActiveSlotTracking>();
    const isLeague = format === 'champs_8ball';

    ctx.subscribe((event: SimulationEvent) => {
      const p = (event.payload ?? {}) as Record<string, unknown>;
      const tableId = typeof p.tableId === 'string' ? p.tableId : '';
      const tbl = (tableId ? ctx.getTable(tableId) : undefined) as TableEntityImpl | undefined;

      if (event.type === 'TABLE_WARMUP_START' && tbl) {
        if (tbl.state === 'AVAILABLE') tbl.startWarmup();
        updateTableMeta(tableId, { player1Name: 'Warmup', player2Name: 'Drills', score1: 0, score2: 0 });
        pushLog(ctx, `Table #${tbl.tableNumber} warmup started`, event.type);
      } else if (event.type === 'TABLE_WARMUP_END' && tbl) {
        if (tbl.state === 'WARMUP') tbl.endWarmup();
        pushLog(ctx, `Table #${tbl.tableNumber} ready for matches`, event.type);
      } else if (event.type === 'SHOT_CLOCK_TICK' && tbl) {
        updateTableMeta(tableId, { shotClockSec: Number(p.sec ?? 20), shotClockPct: Number(p.pct ?? 65) });
      } else if (event.type === 'MATCH_START' && tbl) {
        if (tbl.state === 'WARMUP') tbl.endWarmup();
        if (isLeague || !p.fromBracket) {
          const matchId = String(p.matchId ?? `m_${event.id}`);
          if (tbl.state === 'AVAILABLE') tbl.occupy(matchId);
          const p1 = String(p.p1 ?? 'Player 1');
          const p2 = String(p.p2 ?? 'Player 2');
          slotMap.set(tableId, { matchId, p1, p2, s1: 0, s2: 0, raceTo: isLeague ? 10 : 3 });
          updateTableMeta(tableId, { player1Name: p1, player2Name: p2, score1: 0, score2: 0, shotClockSec: 30, shotClockPct: 100 });
          pushLog(ctx, `T#${tbl.tableNumber}: ${p1} vs ${p2} started`, event.type);
          return;
        }
        const realMatchId = tableStore.tables.find((t) => t.id === tableId)?.currentMatchId;
        const match = (realMatchId ? bracketStore.matches.find((m) => m.id === realMatchId && m.status !== 'COMPLETED') : undefined)
          ?? bracketStore.matches.find((m) =>
            (m.status === 'READY' || m.status === 'ASSIGNED') &&
            Boolean(m.player1.player && m.player2.player) &&
            !Array.from(slotMap.values()).some((s) => s.matchId === m.id),
          );
        if (!match) return;
        const p1 = match.player1.player?.name ?? 'TBD';
        const p2 = match.player2.player?.name ?? 'TBD';
        const raceTo = match.player1.raceTo || bracketStore.activeTournament?.defaultRaceTo || 3;
        if (tbl.state === 'AVAILABLE') tbl.occupy(match.id);
        slotMap.set(tableId, { matchId: match.id, p1, p2, s1: match.player1.score, s2: match.player2.score, raceTo });
        updateTableMeta(tableId, { player1Name: p1, player2Name: p2, score1: match.player1.score, score2: match.player2.score, raceTo, shotClockSec: 30, shotClockPct: 100 });
        if (realMatchId !== match.id) tableStore.assignMatchToTable(tableId, match.id).catch(() => {});
        pushLog(ctx, `T#${tbl.tableNumber} (${tbl.size}): ${p1} vs ${p2}`, event.type);
      } else if (event.type === 'RACK_COMPLETED' && tbl) {
        tbl.recordRack(1.1);
        const active = slotMap.get(tableId);
        if (!active) return;
        if (isLeague && typeof p.roundIdx === 'number' && typeof p.rackIdx === 'number') {
          const homePts = Number(p.homePts ?? 10);
          const awayPts = Number(p.awayPts ?? 5);
          champsStore.updateRackScore(p.roundIdx, p.rackIdx, homePts, awayPts);
          if (p.isTenZero) champsStore.toggleBadge(p.roundIdx, p.rackIdx, homePts === 10 ? 'home' : 'away', 'isTenZero');
          active.s1 = homePts;
          active.s2 = awayPts;
          updateTableMeta(tableId, { score1: homePts, score2: awayPts, shotClockSec: 30, shotClockPct: 100 });
          pushLog(ctx, `R${p.roundIdx + 1} T#${tbl.tableNumber}: ${active.p1} ${homePts}–${awayPts} ${active.p2}`, event.type);
        } else {
          if (p.favorSlot1 !== false) active.s1 = Math.min(active.raceTo - 1, active.s1 + 1);
          else active.s2 = Math.min(active.raceTo - 1, active.s2 + 1);
          updateTableMeta(tableId, { score1: active.s1, score2: active.s2 });
          bracketStore.updateLiveScore(active.matchId, active.s1, active.s2).catch(() => {});
          pushLog(ctx, `T#${tbl.tableNumber} rack: ${active.p1} ${active.s1}–${active.s2} ${active.p2}`, event.type);
        }
      } else if (event.type === 'MATCH_COMPLETED' && tbl) {
        const active = slotMap.get(tableId);
        slotMap.delete(tableId);
        if (tbl.state === 'IN_MATCH') tbl.liberate();
        if (active && !isLeague && !p.champsRack && bracketStore.matches.some((m) => m.id === active.matchId)) {
          const p1Wins = p.winnerSlot !== 2;
          const finalS1 = p1Wins ? active.raceTo : Math.min(active.raceTo - 1, active.s1);
          const finalS2 = p1Wins ? Math.min(active.raceTo - 1, active.s2) : active.raceTo;
          bracketStore.submitMatchScore(active.matchId, finalS1, finalS2).catch(() => {});
          pushLog(ctx, `Final T#${tbl.tableNumber}: ${p1Wins ? active.p1 : active.p2} wins (${finalS1}–${finalS2})`, event.type);
        }
      } else if (event.type === 'CAPTAIN_DUAL_SIGNATURE') {
        champsStore.signSheet('home', 'data:image/png;base64,SWARM_HOME_SIG');
        champsStore.signSheet('away', 'data:image/png;base64,SWARM_AWAY_SIG');
        pushLog(ctx, 'Both captains digitally attested league scoresheet', event.type);
      } else if (event.type === 'TABLE_MAINTENANCE_START' && tbl) {
        pushLog(ctx, `T#${tbl.tableNumber} flagged for felt maintenance`, event.type);
      } else if (event.type === 'TOURNAMENT_COMPLETED') {
        const champ = bracketStore.champion?.name;
        pushLog(ctx, champ ? `Championship complete — Winner: ${champ}!` : 'Simulation night complete!', event.type);
      }
    });
  }

  /** Initializes a multi-venue, multi-format simulation wired directly to live TableRun stores. */
  async function startWatchableSimulation(options: LiveVenueSwarmOptions = {}): Promise<void> {
    const format = options.format ?? swarmStore.simulationFormat ?? 'single_elimination';
    const seed = options.seed ?? swarmStore.simulationSeed ?? 42;
    const tableCount = Math.max(1, Math.min(16, options.tableCount ?? 4));
    const playerCount = Math.max(4, Math.min(64, options.playerCount ?? 8));
    const simId = `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const isLeague = format === 'champs_8ball';

    if (isLeague) {
      champsStore.loadDemoSheet();
      const sheet = champsStore.activeSheet;
      for (let r = 0; r < sheet.rounds.length; r++) {
        for (let m = 0; m < sheet.rounds[r].matchups.length; m++) {
          const b = sheet.rounds[r].matchups[m];
          for (const key of ['isTenZero', 'isERO', 'isEightBallBreak'] as const) {
            if (b.homeBadges[key]) champsStore.toggleBadge(r, m, 'home', key);
            if (b.awayBadges[key]) champsStore.toggleBadge(r, m, 'away', key);
          }
          champsStore.updateRackScore(r, m, null, null);
        }
      }
      champsStore.clearSignatures();
      displayStore.setTvDisplayFeed('LEAGUE');
    } else {
      const { bracketFormat, discipline } = resolveBracketConfig(format);
      await bracketStore.initDemoTournament(bracketFormat, playerCount, discipline, 3);
      await tableStore.resetAllTables();
      for (const m of bracketStore.matches) {
        if ((m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS') && m.player1.player && m.player2.player) {
          m.status = 'READY';
          m.tableId = null;
          m.tableName = null;
        }
      }
      displayStore.setTvDisplayFeed('TOURNAMENT');
    }

    const ctx = createSimulationContext({ seed, startVirtualTime: 0, instanceId: simId });
    const { primaryId, primaryTables } = registerFleet(ctx, tableCount);
    const players = bracketStore.players.length > 0 ? bracketStore.players : [];
    if (players.length > 0) {
      for (const pl of players) ctx.registerAgent(createPlayerAgent(pl.id, pl.name, { fargoRate: pl.fargoRate ?? 525 }));
    } else {
      ctx.registerAgent(createPlayerAgent('p1', 'Alex', { fargoRate: 640 }));
      ctx.registerAgent(createPlayerAgent('p2', 'Tony', { fargoRate: 580 }));
    }

    if (isLeague) scheduleChampsTimeline(ctx, primaryId, primaryTables);
    else scheduleTournamentTimeline(ctx, primaryId, primaryTables, format, playerCount);

    attachLiveListeners(ctx, format);
    await swarmStore.attachContext(ctx, {
      id: simId,
      name: options.name ?? 'Autonomous Pool Hall Simulation',
      format,
      seed,
      speedMultiplier: options.speedMultiplier ?? swarmStore.speedMultiplier,
      tableCount: primaryTables.length,
    });
    pushLog(ctx, `Ready (${format.replace(/_/g, ' ')}) — press Play or Step to watch live`, 'SIMULATION_INITIALIZED');
  }

  return { startWatchableSimulation };
}
