# Changelog

All notable changes to TableRun are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/) and [SemVer](https://semver.org/).

## [0.4.0] - 2026-10-22

### Added
- **Root Landing Page Experience (`LandingPageView.vue`)**:
  - Serves as the default public entry point at root (`/`) with seamless round-trip navigation to the live director bracket (`#bracket`).
  - Interactive Grand Finals match showcase card (`LandingHeroPreviewCard.vue`) with live reactive rack score steppers (`+`/`-`), hill-hill pressure alerts, and victory confetti.
  - Atmospheric dark arena aesthetic with animated floating emerald aura orbs, SVG grid mesh, and button light-sweep shimmers.
  - 6-card feature grid (`LandingFeatureGrid.vue`) with top gradient border illumination on hover.
  - 3-step organizer walkthrough (`LandingWorkflowSection.vue`) and bottom conversion banner (`LandingCtaBanner.vue`).
- **Unified Setup Store (`setupStore.ts`)**:
  - Centralized Pinia store coordinating single-source-of-truth tournament creation modal state across the landing page hero and director top bar controls.
- **Obsidian Technical Architecture Vault**:
  - Complete architectural deep-dives for `Elimination Bracket Mechanics`, `Smart Table Allocation`, `Real-Time Cross-Device Synchronization`, and `Venue Hardware & Software Setup`.
  - Comprehensive retrospective trade-off analyses (Option 1 vs Option 2 vs Option 3) using the `/brainstorm` methodology.
  - Updated Product Roadmap (`Roadmap.md`) charting Phase 4 and Phase 5 milestones.
- **Narrated Feature Walkthroughs**:
  - Upgraded 2026-10-21 walkthrough with high-resolution visual captures of default-ON auto-assign, 30-player bracket, and telemetry diagnostics.
  - New 2026-10-22 visual walkthrough showcasing the root landing page, interactive scoring widget, setup modal, and multi-display ecosystem.

### Changed
- Promoted `/answer` workflow to `/explain` across global rules and workflow guides.
- Root route (`/` or `#landing`) now defaults to `LandingPageView` with `#bracket` dedicated to live tournament operations.

## [0.3.0] - 2026-10-21

### Added
- **Landing Page & App Overview**:
  - High-impact dark mode landing page (`#landing` or `#about`) presenting app features, rules, organizer workflow, and direct entry points to tournament creation.
  - Prominent "Create Tournament" CTA launching the 3-step setup modal (`TournamentSetupModal`), instant "Try Live Demo (8-Player)", and "Return to Live Bracket" resumption banner.
  - Centralized `setupStore` for single-source-of-truth tournament creation modal coordination across the landing page and director controls.
  - Anti-God Component compliant modular subcomponents (`LandingHero`, `LandingFeatureGrid`, `LandingWorkflowSection`, `LandingCtaBanner`, `LandingFooter`), each strictly under 400 lines.
  - "App Info & Overview" entry point in the director top bar brand logo and overflow menu.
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
