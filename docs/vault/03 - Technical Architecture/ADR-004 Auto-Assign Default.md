# ADR-004: Auto-Assign Tables by Default

**Status**: Accepted · **Date**: 2026-10-21

## Context
Directors in busy bar tournaments were pressing "Auto" after every match. Idle tables slow the event.

## Decision
Auto-assign is ON by default. Ready matches are placed on open tables (a) when a tournament starts and (b) whenever a finished match frees a table. Directors can switch it OFF (persisted in `localStorage` key `tablerun_auto_assign`).

## Consequences
- Fewer director taps; higher table utilisation (Winners and Losers matches are served in bracket order).
- Only the director device assigns (`canEditMatches`); phones mirror synced state.
- A re-entrancy flag is required because assignments re-trigger the matches watcher.
- Manual unassign is respected until the next table release.
- Behaviour change: users who preferred manual flow must toggle it off.

## Alternatives Considered
- Opt-in toggle (rejected: most venues want it on).
- Assign continuously on any queue change (rejected: would fight manual unassign).

## Related Documentation
- [[Smart Table Allocation]] — In-depth architectural breakdown, sequence diagrams, and reactive mutex mechanics.
