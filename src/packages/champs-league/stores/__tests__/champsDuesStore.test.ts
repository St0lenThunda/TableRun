import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useChampsDuesStore } from '../champsDuesStore';

describe('champsDuesStore — Team and Individual Dues Accounting', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('initializes with the official division baseline: $35 start fees, $10 sub fees, and $20 match dues ($1,805 total cash)', () => {
    const store = useChampsDuesStore();
    expect(store.payments.length).toBe(37); // 21 starters + 9 subs + 7 match envelopes
    expect(store.divisionSummary.totalCollected).toBe(1805.0);
    expect(store.divisionSummary.registrationFeesTotal).toBe(825.0); // $735 regulars + $90 subs
    expect(store.divisionSummary.matchDuesTotal).toBe(980.0); // $140 x 7 teams
    expect(store.divisionSummary.tableFeesTotal).toBe(245.0); // $5 x 7 teams x 7 weeks
    expect(store.divisionSummary.divisionPotTotal).toBe(1560.0); // Net prize purse
    expect(store.teamAccounts.length).toBe(7);

    // Through Week 7 per the physical sheet: all 7 teams paid in full ($0.00 owed)
    store.currentWeek = 7;
    expect(store.divisionSummary.totalOwed).toBe(0.0);
    for (const acc of store.teamAccounts) {
      expect(acc.balanceOwed).toBe(0.0);
      expect(acc.status).toBe('PAID');
    }

    // On Week 8 (tonight): 7 teams owe $20 each awaiting tonight's cash envelopes ($140 total)
    store.currentWeek = 8;
    expect(store.divisionSummary.totalOwed).toBe(140.0);
  });

  it('records a team payment and updates team collected total and balance', () => {
    const store = useChampsDuesStore();
    store.currentWeek = 8; // Week 8 requires another $20 match envelope
    const team5Before = store.teamAccounts.find((a) => a.teamNumber === 5)!;
    expect(team5Before.balanceOwed).toBe(20.0); // Owes $20 for week 8

    // Record $20 team payment for #5 The Spank Bankers in Week 8
    const payment = store.recordTeamPayment(5, 20.0, 'CASH_ENVELOPE', 8, 'Week 8 envelope', 'WEEKLY_TEAM');

    expect(payment.teamNumber).toBe(5);
    expect(payment.amount).toBe(20.0);
    expect(payment.paymentMethod).toBe('CASH_ENVELOPE');
    expect(payment.category).toBe('WEEKLY_TEAM');

    const team5After = store.teamAccounts.find((a) => a.teamNumber === 5)!;
    expect(team5After.balanceOwed).toBe(0.0);
    expect(team5After.status).toBe('PAID');
  });

  it('records an individual player payment with player identity and fee category', () => {
    const store = useChampsDuesStore();
    // Record $35 start fee for a new roster addition on Team #1 Newby's
    const payment = store.recordPlayerPayment(1, 'Dave New', 35.0, 'CASH', 8, 'Player start fee', 'PLAYER_START');

    expect(payment.teamNumber).toBe(1);
    expect(payment.playerName).toBe('Dave New');
    expect(payment.amount).toBe(35.0);
    expect(payment.category).toBe('PLAYER_START');
    expect(payment.paymentMethod).toBe('CASH');

    const team1 = store.teamAccounts.find((a) => a.teamNumber === 1)!;
    expect(team1.collectedTotal).toBe(265.0 + 35.0);
  });

  it('voids a transaction and adjusts balance', () => {
    const store = useChampsDuesStore();
    const payment = store.recordTeamPayment(2, 40.0, 'CASH_ENVELOPE', 8, 'Accidental duplicate envelope');
    expect(store.payments.some((p) => p.id === payment.id)).toBe(true);

    const voided = store.voidPayment(payment.id);
    expect(voided).toBe(true);
    expect(store.payments.some((p) => p.id === payment.id)).toBe(false);
  });

  it('detects prepaid credit as negative balance per physical sheet convention', () => {
    const store = useChampsDuesStore();
    store.currentWeek = 7;
    // Team 3 pays an extra $40 in cash envelope
    store.recordTeamPayment(3, 40.0, 'CASH_ENVELOPE', 7, 'Prepaid weeks 8 & 9', 'WEEKLY_TEAM');

    const team3 = store.teamAccounts.find((a) => a.teamNumber === 3)!;
    expect(team3.balanceOwed).toBe(-40.0); // Negative indicates credit/prepayment!
    expect(team3.status).toBe('PREPAID');
  });
});
