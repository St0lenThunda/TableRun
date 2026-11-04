/**
 * @file tournamentSetupWizard.test.ts
 * @description Unit tests for the Tournament Setup Wizard logic:
 * 1. Default tournament name incorporating current day of week.
 * 2. Strict launch validation: tournament cannot start until 100% of player dues are collected.
 * 3. 1-click bulk dues settlement.
 */

import { describe, it, expect } from 'vitest';
import type { Player, GameDiscipline } from '../../../types/bracket';

/**
 * Generates tournament title incorporating current day of the week.
 */
function getDefaultTournamentName(discipline: GameDiscipline = '8-BALL'): string {
  const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
  const discName =
    discipline === '8-BALL' ? '8-Ball' : discipline === '9-BALL' ? '9-Ball' : discipline === '10-BALL' ? '10-Ball' : discipline;
  return `${dayName} Night ${discName} Open`;
}

/**
 * Validates whether a tournament is permitted to start based on roster dues.
 */
function validateTournamentLaunch(
  players: Player[],
  trackFinancials: boolean
): { canStart: boolean; unpaidCount: number; errorMessage: string | null } {
  if (players.length < 2) {
    return {
      canStart: false,
      unpaidCount: 0,
      errorMessage: 'At least 2 players are required to generate a tournament bracket.',
    };
  }

  if (trackFinancials) {
    const unpaid = players.filter((p) => !p.hasPaid);
    if (unpaid.length > 0) {
      return {
        canStart: false,
        unpaidCount: unpaid.length,
        errorMessage: `Cannot start tournament: ${unpaid.length} player(s) have unpaid entry dues. All dues must be paid before launching.`,
      };
    }
  }

  return { canStart: true, unpaidCount: 0, errorMessage: null };
}

describe('Tournament Setup Wizard Logic', () => {
  it('generates a default tournament name containing the current day of the week', () => {
    const currentDay = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date());
    const defaultName = getDefaultTournamentName('8-BALL');

    expect(defaultName).toContain(currentDay);
    expect(defaultName).toContain('Night 8-Ball Open');

    const nineBallName = getDefaultTournamentName('9-BALL');
    expect(nineBallName).toContain(currentDay);
    expect(nineBallName).toContain('Night 9-Ball Open');
  });

  it('blocks tournament start when any player has unpaid dues in financial tracking mode', () => {
    const roster: Player[] = [
      { id: 'p1', name: 'Player 1', hasPaid: true, feePaid: 20 },
      { id: 'p2', name: 'Player 2', hasPaid: false, feePaid: 0 },
      { id: 'p3', name: 'Player 3', hasPaid: true, feePaid: 20 },
    ];

    const validation = validateTournamentLaunch(roster, true);
    expect(validation.canStart).toBe(false);
    expect(validation.unpaidCount).toBe(1);
    expect(validation.errorMessage).toContain('Cannot start tournament: 1 player(s) have unpaid entry dues');
  });

  it('permits tournament start when all player dues have been collected', () => {
    const roster: Player[] = [
      { id: 'p1', name: 'Player 1', hasPaid: true, feePaid: 20 },
      { id: 'p2', name: 'Player 2', hasPaid: true, feePaid: 20 },
      { id: 'p3', name: 'Player 3', hasPaid: true, feePaid: 20 },
    ];

    const validation = validateTournamentLaunch(roster, true);
    expect(validation.canStart).toBe(true);
    expect(validation.unpaidCount).toBe(0);
    expect(validation.errorMessage).toBeNull();
  });

  it('bypasses dues payment checks when financial tracking is disabled (casual free event)', () => {
    const roster: Player[] = [
      { id: 'p1', name: 'Player 1', hasPaid: false },
      { id: 'p2', name: 'Player 2', hasPaid: false },
    ];

    const validation = validateTournamentLaunch(roster, false);
    expect(validation.canStart).toBe(true);
    expect(validation.unpaidCount).toBe(0);
  });

  it('resolves dues block when bulk marking all players as paid', () => {
    const roster: Player[] = [
      { id: 'p1', name: 'Player 1', hasPaid: false },
      { id: 'p2', name: 'Player 2', hasPaid: false },
    ];

    // Initial check: blocked
    expect(validateTournamentLaunch(roster, true).canStart).toBe(false);

    // Bulk collect all dues
    roster.forEach((p) => {
      p.hasPaid = true;
      p.feePaid = 25;
    });

    // Post-settlement check: allowed
    const validation = validateTournamentLaunch(roster, true);
    expect(validation.canStart).toBe(true);
    expect(validation.unpaidCount).toBe(0);
  });

  it('resets wizard step to Step 1 whenever the setup modal opens', () => {
    let currentStep = 3; // Director was previously on step 3

    // Simulation of modal opening watch handler
    function handleModalOpen(isOpen: boolean) {
      if (isOpen) {
        currentStep = 1;
      }
    }

    handleModalOpen(true);
    expect(currentStep).toBe(1);
  });

  it('synchronizes paid player fees when tournament buy-in changes', () => {
    const roster: Player[] = [
      { id: 'p1', name: 'Player 1', hasPaid: true, feePaid: 20 },
      { id: 'p2', name: 'Player 2', hasPaid: false, feePaid: 0 },
      { id: 'p3', name: 'Player 3', hasPaid: true, feePaid: 20 },
    ];

    function updateEntryFee(newFee: number) {
      roster.forEach((p) => {
        if (p.hasPaid) {
          p.feePaid = newFee;
        }
      });
    }

    updateEntryFee(14);

    expect(roster[0].feePaid).toBe(14);
    expect(roster[1].feePaid).toBe(0); // Unpaid player remains 0
    expect(roster[2].feePaid).toBe(14);
  });

  it('supports Auto-Seed & Review launch mode transitioning into Pre-Flight Draw Review', () => {
    let isPreFlightReviewOpen = false;
    let isModalOpen = true;

    function handleLaunchTournament(reviewFirst = false) {
      isModalOpen = false;
      if (reviewFirst) {
        isPreFlightReviewOpen = true;
      }
    }

    // 1. Launch with Auto-Seed & Review
    handleLaunchTournament(true);
    expect(isModalOpen).toBe(false);
    expect(isPreFlightReviewOpen).toBe(true);

    // 2. Launch with Quick Launch
    isModalOpen = true;
    isPreFlightReviewOpen = false;
    handleLaunchTournament(false);
    expect(isModalOpen).toBe(false);
    expect(isPreFlightReviewOpen).toBe(false);
  });
});

