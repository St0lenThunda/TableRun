/**
 * @file m3ComponentDecompositionAndDialogSafety.test.ts
 * @description Milestone 3 Verification Suite: Component Modularization (<400 lines),
 * ConfirmModal Dialog Safety Guards, and ASTP Provenance Mandate.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { t } from '../../src/i18n';

const CHAMPS_DIR = path.resolve(__dirname, '../../src/packages/champs-league');
const COMPONENTS_DIR = path.resolve(CHAMPS_DIR, 'components');

describe('Milestone 3 Component Decomposition & Dialog Safety Suite', () => {
  describe('Challenge 1: 100% of All Vue Components strictly < 400 lines', () => {
    it('verifies that every single .vue file in champs-league/components is under 400 lines', () => {
      const files = fs.readdirSync(COMPONENTS_DIR).filter((f) => f.endsWith('.vue'));
      expect(files.length).toBeGreaterThanOrEqual(37);

      const oversized: { file: string; lines: number }[] = [];
      for (const file of files) {
        const fullPath = path.resolve(COMPONENTS_DIR, file);
        const content = fs.readFileSync(fullPath, 'utf-8');
        const count = content.split('\n').length;
        if (count >= 400) {
          oversized.push({ file, lines: count });
        }
      }

      expect(oversized).toEqual([]);
    });
  });

  describe('Challenge 2: Target 4 Component Decompositions (< 400 lines)', () => {
    it('ChampsScheduleCardsView.vue is < 400 lines and extracts ChampsScheduleFixtureCard & champsScheduleCards.css', () => {
      const parentPath = path.resolve(COMPONENTS_DIR, 'ChampsScheduleCardsView.vue');
      const childPath = path.resolve(COMPONENTS_DIR, 'ChampsScheduleFixtureCard.vue');
      const cssPath = path.resolve(COMPONENTS_DIR, 'champsScheduleCards.css');

      expect(fs.existsSync(parentPath)).toBe(true);
      expect(fs.existsSync(childPath)).toBe(true);
      expect(fs.existsSync(cssPath)).toBe(true);

      const parentContent = fs.readFileSync(parentPath, 'utf-8');
      const childContent = fs.readFileSync(childPath, 'utf-8');

      expect(parentContent.split('\n').length).toBeLessThan(400);
      expect(childContent.split('\n').length).toBeLessThan(400);
      expect(parentContent).toContain('ChampsScheduleFixtureCard');
      expect(parentContent).toContain('champsScheduleCards.css');
    });

    it('ChampsAwardsShowcaseTab.vue is < 400 lines and extracts ChampsShooterOfTheWeekCard & champsAwards.css', () => {
      const parentPath = path.resolve(COMPONENTS_DIR, 'ChampsAwardsShowcaseTab.vue');
      const childPath = path.resolve(COMPONENTS_DIR, 'ChampsShooterOfTheWeekCard.vue');
      const cssPath = path.resolve(COMPONENTS_DIR, 'champsAwards.css');

      expect(fs.existsSync(parentPath)).toBe(true);
      expect(fs.existsSync(childPath)).toBe(true);
      expect(fs.existsSync(cssPath)).toBe(true);

      const parentContent = fs.readFileSync(parentPath, 'utf-8');
      const childContent = fs.readFileSync(childPath, 'utf-8');

      expect(parentContent.split('\n').length).toBeLessThan(400);
      expect(childContent.split('\n').length).toBeLessThan(400);
      expect(parentContent).toContain('ChampsShooterOfTheWeekCard');
      expect(parentContent).toContain('champsAwards.css');
    });

    it('ChampsDuesEntryForm.vue is < 400 lines, externalizes CSS, and preserves defineExpose & initialTeamNumber', () => {
      const formPath = path.resolve(COMPONENTS_DIR, 'ChampsDuesEntryForm.vue');
      const cssPath = path.resolve(COMPONENTS_DIR, 'champsDuesEntryForm.css');

      expect(fs.existsSync(formPath)).toBe(true);
      expect(fs.existsSync(cssPath)).toBe(true);

      const content = fs.readFileSync(formPath, 'utf-8');
      expect(content.split('\n').length).toBeLessThan(400);
      expect(content).toContain('champsDuesEntryForm.css');
      expect(content).toContain('defineExpose');
      expect(content).toContain('selectTeam');
      expect(content).toContain('initialTeamNumber');
    });

    it('ChampsSeasonScheduleTab.vue is < 400 lines and extracts AnnouncementCard & ControlsRibbon', () => {
      const parentPath = path.resolve(COMPONENTS_DIR, 'ChampsSeasonScheduleTab.vue');
      const announcePath = path.resolve(COMPONENTS_DIR, 'ChampsScheduleAnnouncementCard.vue');
      const ribbonPath = path.resolve(COMPONENTS_DIR, 'ChampsScheduleControlsRibbon.vue');

      expect(fs.existsSync(parentPath)).toBe(true);
      expect(fs.existsSync(announcePath)).toBe(true);
      expect(fs.existsSync(ribbonPath)).toBe(true);

      const parentContent = fs.readFileSync(parentPath, 'utf-8');
      const announceContent = fs.readFileSync(announcePath, 'utf-8');
      const ribbonContent = fs.readFileSync(ribbonPath, 'utf-8');

      expect(parentContent.split('\n').length).toBeLessThan(400);
      expect(announceContent.split('\n').length).toBeLessThan(400);
      expect(ribbonContent.split('\n').length).toBeLessThan(400);
      expect(parentContent).toContain('ChampsScheduleAnnouncementCard');
      expect(parentContent).toContain('ChampsScheduleControlsRibbon');
    });
  });

  describe('Challenge 3: Dialog Safety (ConfirmModal Integration)', () => {
    it('ChampsLeagueModal.vue integrates ConfirmModal for Sheet Reset, Demo Overwrite, and Sign Out', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsLeagueModal.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.resetSheetTitle');
      expect(content).toContain('league.champs.confirm.demoTitle');
      expect(content).toContain('league.champs.confirm.signOutTitle');
      expect(t('league.champs.confirm.resetSheetTitle')).toBe('Reset Match Scoresheet?');
      expect(t('league.champs.confirm.demoTitle')).toBe('Load Demo Scoresheet?');
      expect(t('league.champs.confirm.signOutTitle')).toBe('Unassign Device & Sign Out?');
    });

    it('ChampsTeamPickerModal.vue integrates ConfirmModal for Device Unassign', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsTeamPickerModal.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.unassignTitle');
      expect(t('league.champs.confirm.unassignTitle')).toBe('Unassign Device?');
    });

    it('ChampsLineupApprovalModal.vue integrates ConfirmModal for Discard Lineup Proposal', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsLineupApprovalModal.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.discardLineupTitle');
      expect(t('league.champs.confirm.discardLineupTitle')).toBe('Discard Lineup Proposal?');
    });

    it('ChampsChangingOfTheGuardModal.vue integrates ConfirmModal for Cancel Handover Request', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsChangingOfTheGuardModal.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.cancelGuardTitle');
      expect(t('league.champs.confirm.cancelGuardTitle')).toBe('Cancel Captain Handover?');
    });

    it('ChampsNewSheetModal.vue integrates ConfirmModal for Active Match Overwrite Guard', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsNewSheetModal.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.overwriteSheetTitle');
      expect(t('league.champs.confirm.overwriteSheetTitle')).toBe('Overwrite Active Match Scoresheet?');
    });

    it('ChampsDuesHistoryTable.vue integrates ConfirmModal for Reset Ledger and Void Payment', () => {
      const content = fs.readFileSync(path.resolve(COMPONENTS_DIR, 'ChampsDuesHistoryTable.vue'), 'utf-8');
      expect(content).toContain('ConfirmModal');
      expect(content).toContain('league.champs.confirm.resetLedgerTitle');
      expect(content).toContain('league.champs.confirm.voidPaymentTitle');
      expect(t('league.champs.confirm.resetLedgerTitle')).toBe('Reset Dues Ledger?');
      expect(t('league.champs.confirm.voidPaymentTitle')).toBe('Void Dues Payment?');
    });
  });

  describe('Challenge 4: ASTP Provenance Mandate Across All Components', () => {
    it('verifies the ASTP provenance banner in all 6 previously missing components and all 4 newly created components', () => {
      const targetComponents = [
        'ChampsCaptainAcceptanceCard.vue',
        'ChampsGuardHandoverForm.vue',
        'ChampsChangingOfTheGuardModal.vue',
        'ChampsLineupSetupStep.vue',
        'ChampsTeamGrid.vue',
        'ChampsRosterMemberPicker.vue',
        'ChampsScheduleFixtureCard.vue',
        'ChampsShooterOfTheWeekCard.vue',
        'ChampsScheduleAnnouncementCard.vue',
        'ChampsScheduleControlsRibbon.vue',
      ];

      for (const comp of targetComponents) {
        const fullPath = path.resolve(COMPONENTS_DIR, comp);
        expect(fs.existsSync(fullPath)).toBe(true);
        const content = fs.readFileSync(fullPath, 'utf-8');
        expect(content).toContain('⚡ ASTP • Another Stolen Thunda Product');
      }
    });
  });
});
