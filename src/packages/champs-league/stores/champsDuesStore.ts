/**
 * @file champsDuesStore.ts
 * @description Single Source of Truth (SSOT) Pinia store for Champ's 8-Ball League dues accounting.
 * Supports team-level payments, individual player payments, multi-channel payment methods
 * (Cash, Venmo, CashApp, Zelle, Check, Bar Tab), and automated dues ledger balancing.
 */

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  DuesPaymentRecord,
  DuesPaymentMethod,
  DuesCategory,
  TeamDuesAccount,
  DivisionDuesSummary,
} from '../types';
import { CHAMPS_FEE_SCHEDULE } from '../types';
import { CHAMPS_TEAM_DIRECTORY } from '../engine/champsScheduleEngine';
import { createLogger } from '../../../utils/logger';

const logger = createLogger('ChampsDuesStore');
const STORAGE_KEY = 'tablerun_champ_league_dues_ledger_v2';

/**
 * Team roster seed data gleaned from the official Week 7 physical documents.
 * 21 regular starters ($35 fee) + 9 substitutes who played at least once ($10 fee).
 */
const ROSTER_SEEDS: Array<{
  teamNumber: number;
  regularStarters: string[];
  subsPlayed: string[];
}> = [
  { teamNumber: 1, regularStarters: ['Paul', 'Mike S.', 'Dan'], subsPlayed: ['Bill', 'Patti'] },
  { teamNumber: 2, regularStarters: ['Dustin', 'Davie', 'Dave E.'], subsPlayed: [] },
  { teamNumber: 3, regularStarters: ['Julien', 'J.P.', 'Dalton'], subsPlayed: ['Martin', 'Toma'] },
  { teamNumber: 4, regularStarters: ['Dave F.', 'Jason', 'Tyler'], subsPlayed: ['Seth', 'Sara'] },
  { teamNumber: 5, regularStarters: ['Alex', 'Spanky', 'Craig'], subsPlayed: [] },
  { teamNumber: 6, regularStarters: ['Michael', 'Travis', 'Matt'], subsPlayed: ['Rainey'] },
  { teamNumber: 7, regularStarters: ['Tony', 'Kyle', 'Louis'], subsPlayed: ['Logan', 'Bud'] },
];

/**
 * Builds the official baseline payments for the division through Week 7:
 * - $35 start-of-season fee for all 21 regular rostered players ($735)
 * - $10 first-time fee for all 9 active substitutes ($90)
 * - $20 weekly match envelope ($15 players + $5 table fee) x 7 weeks ($980)
 * Total Cash Inflow = $1,805.00 ($1,560 prize/banquet pot + $245 venue table fees)
 */
function createBaselinePayments(): DuesPaymentRecord[] {
  const records: DuesPaymentRecord[] = [];

  for (const seed of ROSTER_SEEDS) {
    const teamName = CHAMPS_TEAM_DIRECTORY[seed.teamNumber] || `Team #${seed.teamNumber}`;

    // 1. Regular Player League Start Fees ($35 each)
    for (const pName of seed.regularStarters) {
      records.push({
        id: `START-T${seed.teamNumber}-${pName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        timestamp: '2026-09-01T19:00:00.000Z',
        dateLabel: 'Sept. 1, 2026 (League Start)',
        weekNumber: 1,
        teamNumber: seed.teamNumber,
        teamName,
        playerId: `PL-${pName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        playerName: pName,
        amount: CHAMPS_FEE_SCHEDULE.playerSeasonStart,
        paymentMethod: 'CASH',
        category: 'PLAYER_START',
        notes: `Season start fee ($35.00)`,
        recordedBy: 'League Secretary',
      });
    }

    // 2. Substitute 1st-Time Play Fees ($10 each)
    for (const subName of seed.subsPlayed) {
      records.push({
        id: `SUB-T${seed.teamNumber}-${subName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        timestamp: '2026-10-01T19:00:00.000Z',
        dateLabel: 'Oct. 1, 2026 (Sub 1st Play)',
        weekNumber: 5,
        teamNumber: seed.teamNumber,
        teamName,
        playerId: `PL-${subName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        playerName: subName,
        amount: CHAMPS_FEE_SCHEDULE.subFirstPlay,
        paymentMethod: 'CASH',
        category: 'SUB_START',
        notes: `Sub 1st-time fee ($10.00)`,
        recordedBy: 'League Secretary',
      });
    }

    // 3. Weekly Match Envelopes (Weeks 1–7 @ $20/wk = $140.00 per team)
    records.push({
      id: `MATCH-T${seed.teamNumber}`,
      timestamp: '2026-10-15T21:00:00.000Z',
      dateLabel: 'Oct. 15, 2026 (W1–7 Dues)',
      weekNumber: 7,
      teamNumber: seed.teamNumber,
      teamName,
      playerId: null,
      playerName: null,
      amount: 140.0,
      paymentMethod: 'CASH_ENVELOPE',
      category: 'WEEKLY_TEAM',
      notes: `Weeks 1–7 envelopes ($15 players + $5 table/wk)`,
      recordedBy: 'League Secretary',
    });
  }

  return records;
}

export const useChampsDuesStore = defineStore('champsDues', () => {
  const weeklyTeamRate = ref<number>(20.0);
  const currentWeek = ref<number>(8);
  const payments = ref<DuesPaymentRecord[]>(loadStoredPayments());

  /**
   * Load payments from localStorage or seed with real-world division baseline ($140/team).
   */
  function loadStoredPayments(): DuesPaymentRecord[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          return JSON.parse(raw);
        }
      } catch (err) {
        logger.warn('Failed to parse cached dues ledger', err);
      }
    }
    return createBaselinePayments();
  }

  /**
   * Persist payments to localStorage.
   */
  function persistLedger(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payments.value));
      } catch (err) {
        logger.error('Failed to save dues ledger to localStorage', err);
      }
    }
  }

  /**
   * Record a payment for an entire team.
   */
  function recordTeamPayment(
    teamNumber: number,
    amount: number,
    paymentMethod: DuesPaymentMethod = 'CASH',
    weekNumber?: number,
    notes?: string,
    category: DuesCategory = 'WEEKLY_TEAM'
  ): DuesPaymentRecord {
    const targetWeek = weekNumber ?? currentWeek.value;
    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const newRecord: DuesPaymentRecord = {
      id: `PAY-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: now.toISOString(),
      dateLabel,
      weekNumber: targetWeek,
      teamNumber,
      teamName: CHAMPS_TEAM_DIRECTORY[teamNumber] || `Team #${teamNumber}`,
      playerId: null,
      playerName: null,
      amount: Math.max(0, amount),
      paymentMethod,
      category,
      notes: notes?.trim() || undefined,
      recordedBy: 'League Secretary',
    };

    payments.value.unshift(newRecord);
    persistLedger();
    logger.info(`Recorded team dues payment: $${amount} from Team #${teamNumber} (${paymentMethod}, ${category})`);
    return newRecord;
  }

  /**
   * Record a payment for an individual player.
   */
  function recordPlayerPayment(
    teamNumber: number,
    playerName: string,
    amount: number,
    paymentMethod: DuesPaymentMethod = 'CASH',
    weekNumber?: number,
    notes?: string,
    category: DuesCategory = 'PLAYER_WEEKLY'
  ): DuesPaymentRecord {
    const targetWeek = weekNumber ?? currentWeek.value;
    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const newRecord: DuesPaymentRecord = {
      id: `PAY-IND-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: now.toISOString(),
      dateLabel,
      weekNumber: targetWeek,
      teamNumber,
      teamName: CHAMPS_TEAM_DIRECTORY[teamNumber] || `Team #${teamNumber}`,
      playerId: `PL-${playerName.toLowerCase().replace(/\s+/g, '-')}`,
      playerName: playerName.trim(),
      amount: Math.max(0, amount),
      paymentMethod,
      category,
      notes: notes?.trim() || undefined,
      recordedBy: 'League Secretary',
    };

    payments.value.unshift(newRecord);
    persistLedger();
    logger.info(
      `Recorded individual player dues payment: $${amount} from ${playerName} (Team #${teamNumber}, ${paymentMethod}, ${category})`
    );
    return newRecord;
  }

  /**
   * Voids / deletes a transaction record (e.g. entered in error).
   */
  function voidPayment(paymentId: string): boolean {
    const idx = payments.value.findIndex((p) => p.id === paymentId);
    if (idx !== -1) {
      const removed = payments.value.splice(idx, 1)[0];
      persistLedger();
      logger.info(`Voided dues payment record: ${removed.id} ($${removed.amount})`);
      return true;
    }
    return false;
  }

  /**
   * Reset dues ledger back to default real-world baseline ($140/team).
   */
  function resetLedger(): void {
    payments.value = createBaselinePayments();
    persistLedger();
    logger.info('Dues ledger reset to baseline');
  }

  /**
   * Computed Team Dues Accounts for all 7 division teams.
   * Calculates total collected, expected to date, and balance owed.
   * Expected includes:
   * 1. Weekly match dues: $20/wk ($15 players + $5 table fee) x 7 weeks = $140
   * 2. Player league start fees: $35 x 3 regular rostered players = $105
   * 3. Substitute 1st-time play fees: $10 per sub who has played
   * 
   * Following sheet convention:
   * - Positive balance = Team Owes
   * - Negative balance = Team has Prepaid / Credit
   * - 0.00 = Paid in full
   */
  const teamAccounts = computed<TeamDuesAccount[]>(() => {
    const accounts: TeamDuesAccount[] = [];

    for (const seed of ROSTER_SEEDS) {
      const weeklyExpected = currentWeek.value * weeklyTeamRate.value;
      const startFeesExpected = 3 * CHAMPS_FEE_SCHEDULE.playerSeasonStart; // $105
      const subFeesExpected = seed.subsPlayed.length * CHAMPS_FEE_SCHEDULE.subFirstPlay; // $10 each
      const expected = weeklyExpected + startFeesExpected + subFeesExpected;

      const teamPayments = payments.value.filter((p) => p.teamNumber === seed.teamNumber);
      const collected = teamPayments.reduce((sum, p) => sum + p.amount, 0);
      const diff = expected - collected;

      let status: 'PAID' | 'OWING' | 'PREPAID' = 'PAID';
      if (diff > 0.01) {
        status = 'OWING';
      } else if (diff < -0.01) {
        status = 'PREPAID';
      }

      accounts.push({
        teamNumber: seed.teamNumber,
        teamName: CHAMPS_TEAM_DIRECTORY[seed.teamNumber] || `Team #${seed.teamNumber}`,
        expectedTotal: expected,
        collectedTotal: collected,
        balanceOwed: diff,
        status,
      });
    }

    return accounts;
  });

  /**
   * Computed overall division financial summary with cash breakdown.
   */
  const divisionSummary = computed<DivisionDuesSummary>(() => {
    let totalExpected = 0;
    let totalCollected = 0;
    let totalOwed = 0;
    let totalPrepaid = 0;

    for (const acc of teamAccounts.value) {
      totalExpected += acc.expectedTotal;
      totalCollected += acc.collectedTotal;
      if (acc.balanceOwed > 0) {
        totalOwed += acc.balanceOwed;
      } else if (acc.balanceOwed < 0) {
        totalPrepaid += Math.abs(acc.balanceOwed);
      }
    }

    // Calculate detailed cash allocations from all recorded payments
    let regTotal = 0;
    let matchTotal = 0;
    let tableTotal = 0;

    for (const p of payments.value) {
      if (p.category === 'PLAYER_START' || p.category === 'SUB_START') {
        regTotal += p.amount;
      } else if (p.category === 'TABLE_FEE') {
        tableTotal += p.amount;
        matchTotal += p.amount;
      } else {
        // 'WEEKLY_TEAM' envelope of $20 contains $15 players + $5 table fee
        matchTotal += p.amount;
        const weeksCount = Math.round(p.amount / weeklyTeamRate.value);
        tableTotal += weeksCount * CHAMPS_FEE_SCHEDULE.teamTableFee;
      }
    }

    return {
      weeklyTeamRate: weeklyTeamRate.value,
      playerWeeklyRate: CHAMPS_FEE_SCHEDULE.playerWeeklyNight,
      tableFeeRate: CHAMPS_FEE_SCHEDULE.teamTableFee,
      playerStartFee: CHAMPS_FEE_SCHEDULE.playerSeasonStart,
      subStartFee: CHAMPS_FEE_SCHEDULE.subFirstPlay,
      totalTeams: 7,
      currentWeek: currentWeek.value,
      totalExpectedToDate: totalExpected,
      totalCollected,
      totalOwed,
      totalPrepaid,
      divisionPotTotal: totalCollected - tableTotal, // Prize pool after venue table fees
      registrationFeesTotal: regTotal,
      matchDuesTotal: matchTotal,
      tableFeesTotal: tableTotal,
    };
  });

  return {
    weeklyTeamRate,
    currentWeek,
    payments,
    teamAccounts,
    divisionSummary,
    recordTeamPayment,
    recordPlayerPayment,
    voidPayment,
    resetLedger,
  };
});
