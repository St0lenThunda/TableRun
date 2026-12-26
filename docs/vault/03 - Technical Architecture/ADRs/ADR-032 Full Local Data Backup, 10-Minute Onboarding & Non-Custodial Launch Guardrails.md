# ADR-032: Full Local Data Backup, 10-Minute Onboarding & Non-Custodial Launch Guardrails

**Date**: 2026-12-25  
**Status**: Accepted  
**Related**: ADR-014, ADR-025  

## Context
Before beta and public launch, TableRun needed three operational safeguards:
1. A 1-click backup/restore mechanism so clearing browser data never erases a tournament or 14-week league season.
2. An in-app 10-minute onboarding checklist and global zero-PII client error buffer for Friday-night support.
3. Explicit legal, privacy, trademark, and non-custodial Calcutta/payout disclaimers inside the repository and UI.

## Decision
1. **Full Backup & Restore (`src/utils/fullBackup.ts`)**: `exportFullTableRunBackup()` and `importFullTableRunBackup()` serialize and restore all 8 Dexie IndexedDB tables alongside key `localStorage` channel/payout settings as `tablerun-full-backup-YYYY-MM-DD.json`.
2. **In-App 10-Min Guide (`src/components/common/FirstNightGuideModal.vue`)**: Mounted inside `HelpSupportModal.vue` with a 4-step director checklist, 1-tap 8-player demo launcher, and backup/restore buttons.
3. **Zero-PII Client Error Buffer (`src/utils/errorReporter.ts`)**: Captures Vue `errorHandler`, `window.onerror`, and `unhandledrejection` into a bounded `50`-entry ring buffer initialized in `src/main.ts`.
4. **Legal & Non-Custodial Notices**: Added `LICENSE`, `PRIVACY.md`, `TERMS.md`, `FargoRate®`/`APA®` attribution in `README.md`, and score-and-math-only disclaimers in `CalcuttaAuctionModal.vue` and `PayoutLedgerModal.vue`.

## Consequences
- **Positive**: Protects venue seasons against accidental data clears, speeds up new TD onboarding, and establishes clear non-custodial boundaries.
- **Negative**: `PRIVACY.md` and `TERMS.md` remain drafts requiring final attorney review prior to general public launch.

## Impact
- `src/utils/fullBackup.ts`
- `src/utils/__tests__/fullBackup.test.ts`
- `src/utils/errorReporter.ts`
- `src/main.ts`
- `src/components/common/FirstNightGuideModal.vue`
- `src/components/common/HelpSupportModal.vue`
- `src/components/calcutta/CalcuttaAuctionModal.vue`
- `src/components/payout/PayoutLedgerModal.vue`
- `LICENSE`, `PRIVACY.md`, `TERMS.md`, `README.md`
