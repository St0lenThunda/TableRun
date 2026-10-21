# Changelog

All notable changes to TableRun are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/) and [SemVer](https://semver.org/).

## [0.3.0] - 2026-10-21

### Added
- **Auto-assign tables ON by default**: fills tables at tournament start and immediately feeds freed tables the next READY Winners/Losers match. Director-only; toggle in the ⋮ menu (persisted in localStorage).
- 30-player Double Elim demo preset, roster of 32 pro players, and "8 / 16 / 30 Names" quick-load in the setup roster.
- Help & Support modal with auto-attached tournament diagnostics, mailing `antonio.moses79+tablerunsupport@gmail.com`.
- Read-only mobile viewer, creator-only reset (PIN), live cross-device sync, and refresh persistence.
- **Serverless Netlify Sync**: Netlify serverless function (`/api/sync/*`) backed by `@netlify/blobs` (with memory fallback) supporting cloud cross-device sync without persistent socket server.
- **Adaptive HTTP Delta Polling**: Efficient client delta polling (`?since=...`) with visibility-change throttling for viewers (#player, #display) when SSE stream is unavailable.
- **Multi-Channel Sync & Security Hardening (S1 & S2)**:
  - Per-channel isolation (`?channel=<id>`) preventing multi-venue cross-contamination.
  - Trust-on-first-use write bearer authentication on `POST /api/sync/publish`.
  - Automatic severance of `creatorPin` and `creatorToken` from public broadcasts/snapshots.
  - Server-side PIN claim endpoint (`POST /api/sync/claim`) with SHA-256 salted hashes, 5-attempt threshold, and 15-minute brute-force lockout.
  - Cryptographic 4-digit PIN generation via Web Crypto API.
- Abbreviations guide, sales presentation, and feature specification docs.

### Changed
- Defaults: flat race, 8-Ball, Race to 3, 9ft tables.

### Tests
- 75 passing tests (auto-assign flows, 30-player bracket, help store, sync service delta polling, syncCore security isolation & lockout).

## [0.2.0] - 2026-10-19
- Bracket elimination engine, table allocation, shot clock, Bar TV display, PWA, player QR portal.
