# E2E Test Infra: TableRun Role-Based Swarm Simulation

## Test Philosophy
- **Requirement-Driven & Opaque-Box**: Derived strictly from user specifications and domain rules, exercising the simulation engine through its public API without coupling to internal private states.
- **Methodology**: Systematic 4-tier design:
  - **Tier 1 — Feature Coverage**: Representative happy-path tests for every inventoried capability (>= 5 cases per feature).
  - **Tier 2 — Boundary & Corner Cases**: Stressing limits, empty sets, max venue capacities, 0-10 shutouts, sudden-death reset triggers, tie rejections, and timeouts.
  - **Tier 3 — Cross-Feature Combinations**: Pairwise testing across agent roles, league formats, and multi-venue table routing.
  - **Tier 4 — Real-World Application Workloads**: Full multi-division 14-week season simulations, 64-player Double Elimination tournament with Calcutta auction and late-night chop.
  - **Tier 5 — Adversarial Coverage Hardening**: White-box stress tests, race conditions, desynchronization, and deterministic seed verification.

## Feature Inventory Coverage Matrix
| # | Feature | Tier 1 | Tier 2 | Tier 3 | Tier 4 |
|---|---------|:------:|:------:|:------:|:------:|
| 1 | Deterministic PRNG & Forking | 5 | 5 | ✓ | ✓ |
| 2 | Discrete-Event Queue Engine | 5 | 5 | ✓ | ✓ |
| 3 | Player Agent (Fargo, Tilt, Fatigue) | 5 | 5 | ✓ | ✓ |
| 4 | Captain Agent (Lineup, Subs, Signatures) | 5 | 5 | ✓ | ✓ |
| 5 | Director Agent (Brackets, Shot Clock) | 5 | 5 | ✓ | ✓ |
| 6 | Venue Operator & Table Fleet | 5 | 5 | ✓ | ✓ |
| 7 | Multi-Venue Routing & Table Packing | 5 | 5 | ✓ | ✓ |
| 8 | BYE Table Invariant (`tableNumber: null`) | 5 | 5 | ✓ | ✓ |
| 9 | Knockout Brackets & Grand Finals Reset | 5 | 5 | ✓ | ✓ |
| 10 | Champ's 8-Ball 10-Point & Differential | 5 | 5 | ✓ | ✓ |
| 11 | Rotation Pool (9-Ball & 10-Ball) | 5 | 5 | ✓ | ✓ |
| 12 | Scotch Doubles & Partner Chemistry | 5 | 5 | ✓ | ✓ |
| 13 | Calcutta Auction & 50% Player Equity | 5 | 5 | ✓ | ✓ |
| 14 | Execution Runners (Monte Carlo, Step, Realtime) | 5 | 5 | ✓ | ✓ |
| 15 | Touch Ergonomics & Visualizer Deck | 5 | 5 | ✓ | ✓ |

## Test Architecture
- **Test Runner**: Vitest (`npm run test:fast`)
- **Location**: `tests/e2e/swarm/`
- **Pass/Fail Semantics**: 100% pass, 0 timeouts, clean exit code 0.
