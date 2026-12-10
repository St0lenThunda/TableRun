# ADR-026: Score-Driven League Feats, Date-First Matchup Entry, Paper-Attest Signoff & Any-Round Editing

**Date**: 2026-12-10  
**Status**: Accepted  
**Related**: ADR-005, ADR-011, ADR-020  

## Context
Field testing of Champ's 8-Ball League (`#league`) and bracket scoring revealed workflow mismatches with real pool hall usage:
1. Captains needed to select the match **date first** (handling make-up matches and double-headers) before claiming a team.
2. Achievement badges (`10-0`, `ERO`, `8OB`) could drift out of sync with rack scores unless derived/constrained by actual `10-0` or `10-x` scores.
3. Captains needed a streamlined paper-attest signoff flow before official match submission, plus the ability to edit any bracket or league matchup cleanly when corrections are required.

## Decision
1. **Date-First League Night Entry**: Resolve scheduled matchups by team and selected date (`resolveScheduledMatchupForTeam`), allowing captains to pick the exact night's fixture.
2. **Score-Driven Feats**: Enforce inside `recalculateMatchSheet` that `10-0`, `ERO`, and `8-On-Break` badges strictly reflect valid rack scores (`10-0` auto-sets `isTenZero`; non-10 scores clear `isERO` and `isEightBallBreak`).
3. **Paper-Attest Signoff & Official Submission**: Stamp `submittedAt` and flush immediately upon official match submission after dual-captain signatures.
4. **Any-Round Matchup Editing**: Allow directors/captains to correct player assignments in open matchups (filtered to eligible active competitors without cross-table duplicates).

## Rationale
- Deriving and constraining feats from scores eliminates invalid stats in season leaderboards and awards.
- Date-first resolution supports real-world rescheduled and make-up league nights without manual fixture overrides.

## Alternatives Considered

| Option | Pros | Cons | Cost |
| :--- | :--- | :--- | :--- |
| **Score-constrained feats + Date-first lookup** (Chosen) | Guarantees clean season stats; handles make-up nights | Clears accidental badges if a score is edited below 10 | Low |
| **Unconstrained manual badges** | Flexible | Produces impossible stats (e.g. ERO with score 7) | Low |

## Consequences
- **Positive**: Accurate season stats, faster make-up night setup, and clean end-of-night match certification.
- **Negative**: Editing a `10` down to a lower score automatically clears `ERO` and `8OB` badges on that rack.

## Impact
- `src/packages/champs-league/engine/champsLeagueEngine.ts`
- `src/packages/champs-league/engine/champsRosterPopulationEngine.ts`
- `src/packages/champs-league/stores/champsScoresheetStore.ts`
- `src/packages/champs-league/composables/useChampsSession.ts`
- `src/components/bracket/ScoreModal.vue`
