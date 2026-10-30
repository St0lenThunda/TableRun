# ADR-016: Progressive Disclosure Landing Page, Hero Playground & Venue League Entitlement Gate 🎯🎱

> **Status**: Accepted  
> **Date**: 2026-10-30  
> **Author**: St0lenThunda / TableRun Engineering  
> **Context**: Preventing landing page information overload via native HTML progressive disclosure, interactive 4-mode hero playground simulation, clean tournament resumption state, and commercial League Suite (`#league`) entitlement gating with permanent Champ's North Sanctuary exemption.

---

## 1. Context & Problem Statement

As TableRun expanded from an elimination bracket manager into a full tournament, Calcutta, Bar TV signage, repeating haptic pager, and multi-format league operating system, three UX and commercial governance challenges emerged on the root Landing Page (`/`):

1. **Feature Wall Information Overload**: Displaying 12+ modules with full paragraphs and bullet lists simultaneously creates visual fatigue, whereas hiding capabilities completely prevents prospective Tournament Directors and Bar Owners from discovering key differentiators (Hot-Seat 62/38 Chop math, 50% Calcutta buy-backs, 2.2s repeating haptic pagers, and 5v5 dual-captain league sheets).
2. **Redundant & False-Positive "Resume Live Bracket" Prompts**: The landing page previously rendered three separate green "Resume / Return to Live Bracket" buttons within 250px of each other whenever `matches.length > 0`—including for completed tournaments and untouched `0`-match auto-seeded demo brackets.
3. **Unrestricted Free Access to Paid League Suite (`#league`)**: The `League Night` / `League Suite` launch buttons were exposed to all public visitors without checking whether the active venue had paid for the League tier or belonged to **Champ's North (`champs-billiards`)**.

---

## 2. Decisions & Architecture

### 2.1. Progressive Disclosure Landing Architecture (Approaches 1 + 3 + 4 + Option 5)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   PROGRESSIVE DISCLOSURE LANDING PIPELINE                   │
├──────────────────┬──────────────────┬──────────────────┬────────────────────┤
│ 1. 4-MODE HERO   │ 2. DOMAIN PILL   │ 3. NATIVE        │ 4. COLLAPSIBLE     │
│    PLAYGROUND    │    CATEGORY TABS │    <details>     │    7-MODULE SPEC   │
│    SWITCHER      │    (3 CARDS/VIEW)│    CARD REVEAL   │    MATRIX DRAWER   │
├──────────────────┼──────────────────┼──────────────────┼────────────────────┤
│ • Auto-Assign    │ • Tournaments (3)│ • 1-sentence hook│ • Collapsed 1-line │
│ • Purse & Chop   │ • League Suite(3)│   on surface     │   bar by default   │
│ • Haptic Pager   │ • Payouts (3)    │ • Exclusive name=│ • 7MOD-01..MOD-07  │
│ • League Matrix  │ • TV & Phones (3)│   accordion group│ • Find-in-Page     │
└──────────────────┴──────────────────┴──────────────────┴────────────────────┘
```

1. **Option 5 — 4-Mode Interactive Hero Playground (`LandingPlaygroundWidget.vue`, `landingPlayground.ts`)**:
   - Replaced the static `LandingHeroPreviewCard.vue` and removed the *"Try Live Demo"* buttons.
   - Visitors can interactively test 4 live engines inside the hero:
     - **`Live Table & Auto-Assign`**: Score racks to Race to 5, finalize the match, and watch the next On-Deck match auto-dispatch onto Table 1.
     - **`Purse & Chop Calculator`**: Toggle field size (`8P`–`64P`) and entry fee (`$20`–`$100`) to compute `$5`-rounded payouts and **Hot-Seat 62/38 Chop** vs. **50/50 Equal Chop** via `calculatePayoutPurse()` and `calculateChop()`.
     - **`Player Haptic Pager`**: Trigger a simulated Table 4 call with repeating 2.2s vibration/sub-bass alerts until `[ I'M ON MY WAY (CONFIRM) ]` is tapped.
     - **`League Night Matrix`**: Cycle rack outcomes (`HOME` / `AWAY` / `HOME ★ ERO`) with live **10-Point Must** scoring and dual-captain attestation.
2. **Approach 1 & 3 — Domain Category Tabs + Native `<details>` Cards (`LandingFeatureGrid.vue`, `LandingFeatureCard.vue`)**:
   - 5 category pill tabs (`Tournaments & Pace`, `League Night Suite`, `Payouts & Calcutta`, `TVs & Phone Pager`, and `All (12)`) show 3 focused cards at a time.
   - Each card shows only a 1-sentence summary by default and uses `<details name="landing-feature-card">` to reveal 4 technical bullets and a rulebook callout on tap.
3. **Approach 4 — Collapsible Full System Spec Matrix (`LandingSpecsAccordion.vue`)**:
   - Collapsed behind a single `<details>` bar (`Full System Specifications & Rulebook Matrix (7 Modules)`), preserving a short initial page while keeping all 7 specification modules natively searchable via browser Find-in-Page (`Ctrl+F` / `Cmd+F`).

---

### 2.2. Clean Tournament Resumption State (`bracketStore.hasResumableTournament`)

- Removed the duplicate `.active-tourney-banner` and hero `Resume Live Bracket` CTA button from `LandingHero.vue`, keeping only the single `● Live Bracket` pill in the top sticky header of `LandingPageView.vue`.
- Centralized `bracketStore.hasResumableTournament` so the header pill only appears when:
  1. `activeTournament` exists with `matches.length > 0`,
  2. `activeTournament.status !== 'COMPLETED'` and `!champion`, and
  3. The tournament is **not** an untouched `0`-match auto-seeded demo (`completedMatchesCount > 0 || inProgressMatches.length > 0`).

---

### 2.3. Venue League Entitlement Gate & Champ's North Sanctuary Exemption

- **Pure Engine Gatekeeper (`evaluateVenueLeagueEntitlement` & `isChampsSanctuaryVenue` in `licenseGuard.ts`)**:
  - **Champ's North Sanctuary Rule**: Any venue with ID `venue-champs-billiards` or channel slug `champs-billiards` / `champs-north` is **permanently exempt** and always returns `true`, regardless of billing status or toggle state.
  - **Commercial Venue Rule**: All other venues default to `leagueEnabled: false` upon creation and only unlock League Suite launch buttons when `leagueEnabled === true` AND `subscriptionStatus` is `'ACTIVE'`, `'TRIAL'`, or `'LIFETIME'`.
  - **Channel Isolation**: If a visitor loads a public URL with an unentitled `?channel=<slug>`, `evaluateVenueLeagueEntitlement` evaluates that channel slug first and hides `#league` launch triggers.
- **Owner CRM Control (`OwnerVenueLicenseCard.vue`)**:
  - Inside `#owner` → **Venues & Tables**, operators can toggle `leagueEnabled` per venue with one click, while Champ's North displays a locked **`★ Champ's North Sanctuary Exempt`** badge.

---

## 3. Structural Decomposition & Line Count Compliance

All new and modified components strictly obey the Anti-God Component Rule ($< 500$ lines):

| Component / Module | Path | Line Count | Responsibility |
| :--- | :--- | :---: | :--- |
| `landingPlayground.ts` | `src/engine/playground/landingPlayground.ts` | 280 | Pure engine for 4-mode hero playground |
| `LandingPlaygroundWidget.vue` | `src/components/landing/LandingPlaygroundWidget.vue` | 350 | 4-mode interactive hero playground widget |
| `landingFeatures.ts` | `src/data/landingFeatures.ts` | 610 | Typed SSOT registry for 12 cards & 7 spec modules |
| `LandingFeatureGrid.vue` | `src/components/landing/LandingFeatureGrid.vue` | 305 | Category pill tabs & feature card grid container |
| `LandingFeatureCard.vue` | `src/components/landing/LandingFeatureCard.vue` | 348 | Single `<details>` progressive-disclosure card |
| `LandingSpecsAccordion.vue` | `src/components/landing/LandingSpecsAccordion.vue` | 404 | Collapsible 7-module technical specification drawer |
| `LandingHero.vue` | `src/components/landing/LandingHero.vue` | 393 | Clean hero section with entitlement-gated CTAs |
| `LandingPageView.vue` | `src/components/landing/LandingPageView.vue` | 442 | Root landing page layout & header navigation |
| `OwnerVenueLicenseCard.vue` | `src/components/owner/OwnerVenueLicenseCard.vue` | 183 | License terms & League entitlement toggle in `#owner` |
| `OwnerVenuesTab.vue` | `src/components/owner/OwnerVenuesTab.vue` | 413 | Venue CRM & physical table fleet inspector |

