# Launch Readiness: Security Hardening, Ops Monitoring, Full Backups & Legal Notices

**Date**: 2026-12-25  
**Status**: Completed ✅  

## Summary
Implemented launch-blocker security, operational monitoring, 1-click full backup/restore, 10-minute director onboarding, and legal/non-custodial documentation (`ADR-031`, `ADR-032`).

## Changes
- **Trusted IP & League Audit (`ADR-031`)**: Hardened `resolveClientIp` in `netlify/functions/sync.ts` (trusted Netlify IP only, `403` fail closed), added `20`-revision league audit history (`GET /api/sync/history`), owner-only rollback (`POST /api/sync/rollback`), and `GET /api/sync/health`.
- **Client Error Buffer & Runbook**: Added `src/utils/errorReporter.ts` (`50`-entry zero-PII ring buffer) wired in `src/main.ts`, plus `docs/vault/10 - Operations & Stewardship/Secret Rotation & Monitoring Runbook.md`.
- **Full Backup/Restore & Onboarding (`ADR-032`)**: Added `src/utils/fullBackup.ts` (all 8 Dexie tables + `localStorage` keys) and `FirstNightGuideModal.vue` inside `HelpSupportModal.vue`.
- **Legal & Disclaimers**: Added `LICENSE`, `PRIVACY.md`, `TERMS.md`, `FargoRate®`/`APA®` attribution + npm license audit in `README.md`, and non-custodial disclaimers in `CalcuttaAuctionModal.vue` and `PayoutLedgerModal.vue`.

## Verification
- `npm run lint -- --quiet`: 0 errors.
- `npx vue-tsc -b` & `npx tsc --noEmit`: 0 errors.
- `npm run test -- --reporter=dot`: 118 test files (`1,446` tests) passed.
