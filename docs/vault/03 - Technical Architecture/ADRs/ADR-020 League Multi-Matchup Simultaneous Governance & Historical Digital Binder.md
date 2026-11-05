# ADR-020: League Multi-Matchup Simultaneous Governance & Historical Scoresheet Vault 🎱⚡

> **Status**: Accepted  
> **Date**: 2026-11-05  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Resolving division-wide concurrency and multi-week historical review for Champ's 8-Ball League: supporting 7 teams (6 active captains across 3 simultaneous table matchups + 1 BYE), table-scoped sync channel isolation, multi-sheet Dexie persistence (`leagueMatchSheets`), and a retroactively pre-seeded digital scorebook for Weeks 1 through 9.

---

## 1. Context & Problem Statement

In the official 7-team division structure of Champ's 8-Ball League:
- **1 team has a scheduled BYE** each week (e.g. Week 10: #6 Da Pooligans).
- **6 teams play simultaneously across 3 pool tables**:
  - **Table 1**: #2 Triple D's vs #3 Giants Legends (Home Captain + Away Captain)
  - **Table 3**: #5 The Spank Bankers vs #1 Newby's (Home Captain + Away Captain)
  - **Table 4**: #7 Alpha Cues vs #4 TBD (Home Captain + Away Captain)
- **Total Personnel**: 6 team captains actively recording racks, proposing lineup adjustments, and signing sheets at the same time in the same room.

### The Architectural Concurrency Bottleneck
When evaluated against this 7-team, 3-matchup real-world scenario, TableRun's existing implementation was found to have a critical architectural bottleneck:

1. **Singleton Active Sheet Store**:
   [`champsLeagueStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/stores/champsLeagueStore.ts) maintained a single reactive `activeSheet` in memory and persisted it to a single flat localStorage key (`tablerun_champ_league_active_sheet`).
2. **Channel-Wide Sync Broadcast Collisions**:
   [`syncService.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncService.ts) broadcast the singleton `champsSheet` across the global venue channel (`getActiveChannelId()`). When Table 3 scored a rack, it transmitted its scoresheet to the channel, immediately overwriting the active sheets of Table 1 and Table 4 on all listening mobile phones.
3. **No Historical Retention (One-and-Done)**:
   Once a match night concluded and a new scoresheet was initiated, the prior week's match sheet was overwritten. Captains and League Operators had no digital archive to review past scores, check feat achievements (EROs, 8OBs, 10-0s), or verify dues.

---

## 2. Decisions & Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 ADR-020: MULTI-MATCHUP & HISTORICAL VAULT                   │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│ 1. FIXTURE-SCOPED    │ 2. DEXIE MATCH VAULT │ 3. RETROACTIVE PRE-SEEDED     │
│    SYNC & SESSIONS   │    (leagueMatchSheets)│    SCOREBOOK (WEEKS 1-9)      │
├──────────────────────┼──────────────────────┼───────────────────────────────┤
│ • Match/Table subkeys│ • TableRunDB v3      │ • 27 canonical match sheets   │
│ • channel:fixtureId  │ • Indexed by fixture │ • Exact scores & feats        │
│ • 6 captains isolated│ • Offline-first SSOT │ • Read-only historical viewer │
│ • No cross-table leak│ • Multi-sheet storage│ • Schedule deep-links         │
└──────────────────────┴──────────────────────┴───────────────────────────────┘
```

### 2.1. Dexie Schema Version 3: `leagueMatchSheets` Table
Expand [`TableRunDB`](file:///Users/thunda/Desktop/Development/TableRun/src/db/index.ts) with schema Version 3:
```typescript
this.version(3).stores({
  tournaments: 'id, format, status, createdAt',
  players: 'id, name, seed, fargoRate',
  matches: 'id, tournamentId, bracketType, round, status, tableId',
  billiardTables: 'id, tableNumber, status, currentMatchId',
  venues: 'id, slug, isPrimary, createdAt',
  hardwareDevices: 'id, venueId, deviceType, assignedScreen, lastSeenAt',
  ownerFinancials: 'id, venueId, entryType, date, status',
  leagueMatchSheets: 'id, fixtureId, weekNumber, date, homeTeamName, awayTeamName, status',
});
```

### 2.2. Fixture-Scoped State & Session Routing
- Scoresheets are keyed deterministically by `fixtureId` (e.g. `2026-W10-T1-triple-ds-vs-giants-legends`).
- `champsLeagueStore.ts` maintains a map of sheets and persists to both Dexie and fixture-scoped storage.
- Real-time sync payloads carry the `fixtureId`, ensuring Table 1 updates only apply to Table 1 viewers and captains.

### 2.3. Retroactive Canonical Scorebook (Weeks 1 through 9)
- Synthesize all 27 canonical match sheets for Weeks 1–9 from the official physical ledger and uploaded standings into [`champsHistoricalSheetsEngine.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/engine/champsHistoricalSheetsEngine.ts).
- Seamless fallback: If a match has not been played locally in Dexie, TableRun automatically serves the canonical historical sheet.

### 2.4. Historical Review UI on Schedule & Scorecard
- In [`ChampsSeasonScheduleTab.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsSeasonScheduleTab.vue), completed fixtures feature a `[ 📜 View Sheet ]` button that opens [`ChampsMatrixView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue) with `readOnly: true`.
- On [`ChampsMatrixView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/components/ChampsMatrixView.vue), an archive week switcher allows flipping through past weeks like physical binder pages.

---

## 3. Consequences & Verification

- **Full Concurrency**: 6 captains across 3 tables can score simultaneously without clobbering each other's sheets.
- **Permanent Audit Trail**: All rack scores, handicap bonuses, mid-match substitutions, and captain signatures are preserved in Dexie forever.
- **Verification**: Sub-second Vitest tests and `npx tsc --noEmit` pass with zero regressions.

