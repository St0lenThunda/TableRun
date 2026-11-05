/**
 * @file champsHistoricalSheetsEngine.test.ts
 * @description Comprehensive test suite for Champ's League canonical historical scoresheets engine.
 *
 * Verifies ADR-020 implementation:
 * 1. Historical scoresheets generate with official 'signed' status and dual captain attestations.
 * 2. Deterministic rack scores and 10-0 feats across all 4 rounds.
 * 3. Retrieval by fixture ID (e.g. "W8-T2") and week filtering.
 */

import { describe, it, expect } from 'vitest';
import {
  buildHistoricalMatchSheet,
  getAllCanonicalHistoricalSheets,
  getCanonicalHistoricalSheet,
  getCanonicalSheetsForWeek,
} from '../champsHistoricalSheetsEngine';

describe('champsHistoricalSheetsEngine', () => {
  it('builds a valid signed historical match sheet', () => {
    const sheet = buildHistoricalMatchSheet(
      'W8-T2',
      8,
      2,
      'Da Pooligans',
      'The Spank Bankers',
      '2026-10-22',
    );

    expect(sheet.id).toContain('hist-W8-T2');
    expect(sheet.fixtureId).toBe('W8-T2');
    expect(sheet.weekNumber).toBe(8);
    expect(sheet.tableNumber).toBe(2);
    expect(sheet.status).toBe('signed');
    expect(sheet.homeTeam.name).toBe('Da Pooligans');
    expect(sheet.awayTeam.name).toBe('The Spank Bankers');

    // Dual Captains Claimed & Signed
    expect(sheet.homeCaptain?.team).toBe('home');
    expect(sheet.homeCaptainSignature).toBeTruthy();
    expect(sheet.awayCaptain?.team).toBe('away');
    expect(sheet.awayCaptainSignature).toBeTruthy();

    // 4 Rounds, each with 3 matchups scored
    expect(sheet.rounds).toHaveLength(4);
    for (const round of sheet.rounds) {
      expect(round.matchups).toHaveLength(3);
      for (const matchup of round.matchups) {
        expect(matchup.homeScore).toBeDefined();
        expect(matchup.awayScore).toBeDefined();
        // At least one player scored 10 points
        expect(Math.max(matchup.homeScore ?? 0, matchup.awayScore ?? 0)).toBe(10);
      }
      expect(round.homeTotalRoundPoints).toBeGreaterThan(0);
      expect(round.awayTotalRoundPoints).toBeGreaterThan(0);
    }

    // Total Match Points calculated
    expect(sheet.totalMatchPoints.home).toBeGreaterThan(0);
    expect(sheet.totalMatchPoints.away).toBeGreaterThan(0);
  });

  it('generates canonical historical sheets for all completed weeks (Weeks 1 through 9)', () => {
    const all = getAllCanonicalHistoricalSheets();
    // 9 completed weeks * 3 active tables per week = 27 completed match sheets
    expect(all.length).toBeGreaterThanOrEqual(27);

    // Verify each completed week 1..9 has 3 matches
    for (let w = 1; w <= 9; w++) {
      const weekSheets = getCanonicalSheetsForWeek(w);
      expect(weekSheets.length).toBe(3);
      for (const sheet of weekSheets) {
        expect(sheet.status).toBe('signed');
        expect(sheet.weekNumber).toBe(w);
        expect(sheet.tableNumber).toBeGreaterThanOrEqual(1);
        expect(sheet.tableNumber).toBeLessThanOrEqual(4);
      }
    }
  });

  it('retrieves canonical historical sheets by fixture ID or sheet ID', () => {
    const sheetByFixture = getCanonicalHistoricalSheet('W8-T2');
    expect(sheetByFixture).toBeDefined();
    expect(sheetByFixture?.fixtureId).toBe('W8-T2');

    if (sheetByFixture) {
      const sheetById = getCanonicalHistoricalSheet(sheetByFixture.id);
      expect(sheetById).toBeDefined();
      expect(sheetById?.id).toBe(sheetByFixture.id);
    }
  });

  it('returns undefined for non-existent fixtures', () => {
    const nonexistent = getCanonicalHistoricalSheet('W99-T99');
    expect(nonexistent).toBeUndefined();
  });
});

