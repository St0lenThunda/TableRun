# Walkthrough: Champ's League Week 8 Insights, Kiosk Security Isolation & Dynamic Slug Generation

**Date**: October 25, 2026  
**Objective**: Hardening spectator TV kiosk boundaries, dynamic tournament cue-slug generation, official Champ's League Week 8 records update, and universal venue print collateral branding.

---

## 1. Executive Summary

During live physical venue testing with TV Bro running on streaming devices and personal spectator phones, three major operational enhancements were implemented:
1. **Kiosk Security & Spectator Isolation**: Remote viewers opening public snapshots could previously bypass viewer restrictions on some browsers and access director bracket controls. We enforced `creatorLocked: true` verification within the single source of truth (`bracketStore.ts`) and hidden the bracket escape button on `#display` TV screens, guaranteeing tamper-proof kiosk operation.
2. **Dynamic Tournament Cue-Slug Generation**: Creating a new tournament automatically generates a fresh, human-readable cue-sports slug (e.g., `chalk-break-run-42`) via `regenerateOwnChannelId()`, while automatically upgrading legacy Base64 hashes and clearing stale viewer query parameters.
3. **Official Champ's League Week 8 Data & TV Showcase**: Integrated official Week 8 (Oct 22, 2026) division records, player rankings, Feat King honors (Dave F. 3 feats), and Shooter of the Week honors ("Tyler & Dave" — 39 pts, 100% win rate) into the rotating commercial TV billboard carousel.
4. **Universal Venue Collateral Branding**: Branded all table tents, drink coasters, wall posters, and TD announcement scripts with `"TableRun - A StolenThunda Product"`.

---

## 2. Spectator Kiosk Security & Authorization Isolation

When an overhead TV or spectator phone loads a tournament broadcast, the backend sync relay provides a public snapshot with the private `creatorToken` stripped and `creatorLocked: true` set.

### Authorization Boundary Refactoring
In [`src/stores/bracketStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts):
```typescript
const isCurrentDeviceCreator = computed<boolean>(() => {
  // If the snapshot is explicitly locked for public/spectator consumption, block creator privileges
  if (currentTournament.value.creatorLocked) {
    return false
  }

  // If a creatorToken exists on the tournament, require a matching stored token
  if (currentTournament.value.creatorToken) {
    const storedToken = localStorage.getItem(`tablerun_creator_${currentTournament.value.id}`)
    return storedToken === currentTournament.value.creatorToken
  }

  return true
})
```

### Kiosk Escape Route Lockdown
In [`src/components/display/BarTvDisplay.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/BarTvDisplay.vue):
- The `[← Bracket]` exit button is now conditionally guarded by `v-if="bracketStore.canEditMatches"`.
- Remote televisions, TV Bro browsers, and spectator kiosks are strictly confined to the fullscreen scoreboard interface, preventing unauthorized match scoring or bracket manipulation.

---

## 3. Dynamic Cue-Sports Slug Generation & Migration

### Automatic Legacy ID Upgrade
In [`src/services/syncChannel.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/services/syncChannel.ts):
- Added `CUE_SLUG_PATTERN = /^[a-z]+-[a-z]+-[a-z]+-\d{2,4}$/` to validate slugs.
- Automatically replaces legacy Base64 IDs stored in `localStorage` with human-readable cue slugs on initialization.

### Fresh Slug on Tournament Creation
In [`src/stores/bracketStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/bracketStore.ts):
- `createNewTournament()` calls `regenerateOwnChannelId()`.
- Generates a new cue-sports passphrase and strips any lingering spectator `?channel=` URL parameters, preventing accidental channel cross-talk between consecutive tournaments.

---

## 4. Champ's League Week 8 Records & Commercial Showcase

### Transcribed Official Week 8 Standings & Rosters
In [`src/packages/champs-league/engine/champsSeasonEngine.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/packages/champs-league/engine/champsSeasonEngine.ts):
- **Division Leader**: *Da Pooligans* (169 pts, +39 diff, 35-13 record).
- **Shooter of the Week Honors**: Tyler & Dave (39 Pts, 100% win rate).
- **Top Gun Leaders**: Michael (20 wins, 80%), Travis (236 pts), Matt (9.30 PPG).
- **Feat King**: Dave F. with 3 recorded feats (Break & Runs / Table Runs).

### Commercial TV Billboard Carousel
In [`src/components/display/TvShowcaseCarousel.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/display/TvShowcaseCarousel.vue) and [`src/composables/useTvShowcase.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useTvShowcase.ts):
- Alternates smoothly between League Honors (Slide 1: Shooter of the Week, Slide 3: Division Standings, Slide 5: Top Gun MVP) and commercial sponsor ads.
- Generous bottom stadium marquee padding (`3.5rem` / `56px`) ensures complete legibility on overscan-prone bar screens.
- Ghostly 3D cylinder axis-rotation animation for high visual engagement.

---

## 5. Universal Venue Collateral Branding

All tournament venue assets now carry consistent corporate identity:
- **Table Tents & Coasters**: Foldable 4"x6" table tents and 4"x4" beer coasters branded `"TableRun - A StolenThunda Product"`.
- **Tournament Director Script Station**: Production-ready printable HTML print station (`public/templates/printable-td-scripts.html`) providing scripted announcements for registration, calcutta auctions, and finals.
- **Offline QR Code Generator**: Local `public/templates/qrcode.min.js` bundled to support printing without internet connectivity.

---

## 6. Verification & Architectural Metrics

- **Unit Tests**: 177 / 177 unit tests passing across all 26 test suites (`npm test`).
- **TypeScript**: 0 errors (`npx vue-tsc -b`).
- **Anti-God Component Compliance**:
  - `bracketStore.ts`: 497 lines (target < 500)
  - `BarTvDisplay.vue`: 437 lines (target < 500)
  - `TvShowcaseCarousel.vue`: 359 lines (target < 500)
  - `useTvShowcase.ts`: 341 lines (target < 500)
  - `champsSeasonEngine.ts`: 367 lines (target < 500)
