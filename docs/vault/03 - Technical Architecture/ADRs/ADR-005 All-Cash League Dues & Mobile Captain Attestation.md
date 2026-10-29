# ADR-005: All-Cash League Dues & Mobile Captain Attestation

**Status**: Accepted · **Date**: 2026-10-23

## Context
Amateur cue-sports leagues (such as Champ's 8-Ball League) operate under strict physical constraints:
1. **100% Cash Economy**: League fees are paid exclusively in physical cash ($35 regular start fees, $10 first-time sub fees, $5 night dues, and $5 team table fees creating a $20 weekly match envelope). Digital SaaS payment gates (Stripe/PayPal) fail because players and operators refuse processor fees, chargeback risks, and banking delays.
2. **Rail-Side Mobile Operations**: Team captains cannot carry laptops around pool tables. They need to log 12 games across 4 rounds using their smartphones with one hand while holding a cue.
3. **Dispute Prevention**: Unilateral digital score entry invites cheating accusations unless both teams formally certify the final score sheet.

## Decision
1. **Cash Dues & Prize Purse Ledger**: Built a dedicated digital accounting ledger (`champsDuesStore.ts`, `ChampsDuesEntryForm.vue`) with 1-click cash envelope entry ($20), individual shooter tracking ($35/$10), void protection with mandatory audit reasons, and automatic division prize purse reconciliation.
2. **1-Handed Quick-Score Drawer**: Implemented `ChampsQuickScoreDrawer.vue` featuring large thumb-reach numeric buttons (`[0]` through `[10]`), quick 10-point win buttons, achievement toggles (`10-0 Skunk`, `ERO`, `8OB`), and automated rack-to-rack advancement.
3. **Dual-Captain Finger Attestation**: Integrated an HTML5 touch canvas signature pad (`ChampsSignaturePad.vue`). Matches remain editable until both the Home and Away captains physically sign their names on the phone screen, transitioning `sheet.status` to `'signed'` and freezing point totals.
4. **Per-Round Handicap Differential Rule**: The cumulative 3-player handicap difference is added in full to the underdog team's score in **every single round** (e.g., a 4-point team difference awards $+4$ in Round 1, Round 2, Round 3, and Round 4, for $+16$ total match handicap points). The differential is never divided or split across rounds.

## Consequences
- **Positive**: Eliminates misplaced paper envelopes, handwritten arithmetic errors, and 45-minute midnight tally delays.
- **Positive**: 100% offline-ready; captains can score in basement bars with zero cellular reception.
- **Positive**: Zero app downloads or password barriers for casual league players.
- **Trade-off**: Requires captains to share a physical phone screen at match end for finger signatures (mirrors traditional paper scorecard signing).

## Related Documentation
- [[Champ's 8-Ball League Monetization & Marketing Playbook]]
- [[Tournament Financials, Payouts & Calcutta Auctions]]
- [[Handicap & Table Rules]]
