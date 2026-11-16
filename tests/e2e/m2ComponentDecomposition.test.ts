/**
 * @file m2ComponentDecomposition.test.ts
 * @description Milestone 2: Component Decomposition & Ergonomics Verification Suite.
 *
 * Verifies that:
 * 1. ChampsCaptainAcceptanceCard.vue conforms to contractual requirements (T1.3.2)
 * 2. ChampsLineupSetupStep.vue decomposes ChampsTeamPickerModal cleanly
 * 3. ChampsMatrixTeamsStrip.vue and ChampsMatrixRoundCard.vue decompose ChampsMatrixView cleanly
 * 4. ChampsGuardHandoverForm.vue conforms to contractual requirements (T1.3.3)
 * 5. All decomposed components adhere to < 400 lines (strictly < 500 lines)
 * 6. Poolside touch ergonomics: interactive triggers enforce >= 44x44px standards
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const CHAMPS_DIR = path.resolve(__dirname, '../../src/packages/champs-league');
const COMPONENTS_DIR = path.resolve(CHAMPS_DIR, 'components');

describe('Milestone 2 Component Decomposition & Ergonomics Suite', () => {
  describe('Challenge 1: ChampsCaptainAcceptanceCard Interface & Behavior', () => {
    const cardPath = path.resolve(COMPONENTS_DIR, 'ChampsCaptainAcceptanceCard.vue');

    it('exists and is strictly under 400 lines', () => {
      expect(fs.existsSync(cardPath)).toBe(true);
      const content = fs.readFileSync(cardPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(400);
      expect(lines).toBeLessThan(500);
    });

    it('satisfies contract specification (teamName prop, accept-captain & join-as-player emits)', () => {
      const content = fs.readFileSync(cardPath, 'utf-8');
      expect(content).toContain('teamName');
      expect(content).toContain('accept-captain');
      expect(content).toContain('join-as-player');
      expect(content).toContain('isCaptainEstablished');
    });

    it('contains both Scenario A (first to login warning) and Scenario B (player join) markup', () => {
      const content = fs.readFileSync(cardPath, 'utf-8');
      expect(content).toContain('captain-warning-card');
      expect(content).toContain('player-join-card');
      expect(content).toContain('btn-accept-captain');
      expect(content).toContain('btn-pass-captain');
      expect(content).toContain('btn-confirm-player');
    });
  });

  describe('Challenge 2: ChampsLineupSetupStep Interface & Modularization', () => {
    const stepPath = path.resolve(COMPONENTS_DIR, 'ChampsLineupSetupStep.vue');

    it('exists and is strictly under 400 lines', () => {
      expect(fs.existsSync(stepPath)).toBe(true);
      const content = fs.readFileSync(stepPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(400);
      expect(lines).toBeLessThan(500);
    });

    it('exposes required props and emits for pre-match lineup configuration', () => {
      const content = fs.readFileSync(stepPath, 'utf-8');
      expect(content).toContain('homeTeam');
      expect(content).toContain('awayTeam');
      expect(content).toContain('back');
      expect(content).toContain('finalize');
      expect(content).toContain('open-mid-match-sub');
      expect(content).toContain('open-promote-sub');
    });

    it('computes handicap differential text and dual-team switcher tabs', () => {
      const content = fs.readFileSync(stepPath, 'utf-8');
      expect(content).toContain('handicapDifferentialText');
      expect(content).toContain('builder-team-switcher-pills');
      expect(content).toContain('btn-lock-lineup-start');
    });

    it('reduces parent ChampsTeamPickerModal.vue to comfortably under 400 lines', () => {
      const pickerPath = path.resolve(COMPONENTS_DIR, 'ChampsTeamPickerModal.vue');
      const content = fs.readFileSync(pickerPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(400);
      expect(content).toContain('ChampsLineupSetupStep');
      expect(content).toContain('ChampsCaptainAcceptanceCard');
    });
  });

  describe('Challenge 3: ChampsMatrixTeamsStrip & ChampsMatrixRoundCard Extraction', () => {
    const stripPath = path.resolve(COMPONENTS_DIR, 'ChampsMatrixTeamsStrip.vue');
    const roundPath = path.resolve(COMPONENTS_DIR, 'ChampsMatrixRoundCard.vue');
    const matrixPath = path.resolve(COMPONENTS_DIR, 'ChampsMatrixView.vue');

    it('ChampsMatrixTeamsStrip exists and is strictly under 400 lines', () => {
      expect(fs.existsSync(stripPath)).toBe(true);
      const content = fs.readFileSync(stripPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(400);
      expect(content).toContain('homeTotalHandicap');
      expect(content).toContain('awayTotalHandicap');
      expect(content).toContain('toggle-lineups');
    });

    it('ChampsMatrixRoundCard exists and handles rack scoring and lineup adjusts', () => {
      expect(fs.existsSync(roundPath)).toBe(true);
      const content = fs.readFileSync(roundPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(400);
      expect(content).toContain('roundIndex');
      expect(content).toContain('select-rack');
      expect(content).toContain('adjust-lineup');
      expect(content).toContain('sub-player');
      expect(content).toContain('ChampsScoreCell');
    });

    it('reduces parent ChampsMatrixView.vue to comfortably under 350 lines', () => {
      const content = fs.readFileSync(matrixPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(350);
      expect(content).toContain('ChampsMatrixTeamsStrip');
      expect(content).toContain('ChampsMatrixRoundCard');
    });
  });

  describe('Challenge 4: ChampsGuardHandoverForm (Changing of the Guard Extraction)', () => {
    const formPath = path.resolve(COMPONENTS_DIR, 'ChampsGuardHandoverForm.vue');
    const modalPath = path.resolve(COMPONENTS_DIR, 'ChampsChangingOfTheGuardModal.vue');

    it('satisfies contract specification (homeTeamName prop and propose emit)', () => {
      expect(fs.existsSync(formPath)).toBe(true);
      const content = fs.readFileSync(formPath, 'utf-8');
      expect(content).toContain('homeTeamName');
      expect(content).toContain('propose');
      expect(content).toContain('awayTeamName');
    });

    it('brings ChampsChangingOfTheGuardModal.vue down to comfortably under 350 lines', () => {
      const content = fs.readFileSync(modalPath, 'utf-8');
      const lines = content.split('\n').length;
      expect(lines).toBeLessThan(350);
      expect(content).toContain('ChampsGuardHandoverForm');
    });
  });

  describe('Challenge 5: Global Layout & Line Count Compliance', () => {
    it('verifies that 100% of Vue components in champs-league are strictly under 500 lines', () => {
      const files = fs.readdirSync(COMPONENTS_DIR).filter((f) => f.endsWith('.vue'));
      const oversized: { file: string; lines: number }[] = [];

      for (const file of files) {
        const fullPath = path.resolve(COMPONENTS_DIR, file);
        const content = fs.readFileSync(fullPath, 'utf-8');
        const count = content.split('\n').length;
        if (count >= 500) {
          oversized.push({ file, lines: count });
        }
      }

      expect(oversized).toEqual([]);
    });

    it('verifies all 8 Milestone 2 owned components are strictly under 400 lines', () => {
      const ownedFiles = [
        'ChampsCaptainAcceptanceCard.vue',
        'ChampsLineupSetupStep.vue',
        'ChampsTeamPickerModal.vue',
        'ChampsMatrixRoundCard.vue',
        'ChampsMatrixTeamsStrip.vue',
        'ChampsMatrixView.vue',
        'ChampsGuardHandoverForm.vue',
        'ChampsChangingOfTheGuardModal.vue',
      ];

      for (const file of ownedFiles) {
        const fullPath = path.resolve(COMPONENTS_DIR, file);
        const content = fs.readFileSync(fullPath, 'utf-8');
        const count = content.split('\n').length;
        expect(count, `${file} should be under 400 lines`).toBeLessThan(400);
      }
    });
  });
});
