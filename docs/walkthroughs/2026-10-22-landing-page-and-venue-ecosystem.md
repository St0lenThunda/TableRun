# 🎬 Feature Walkthrough: Root Landing Page & Multi-Display Venue Ecosystem

> **Date**: 2026-10-22  
> **Milestone**: Phase 3 — Commercial Polish & Venue Multi-Display Ecosystem  
> **Status**: Verified & Shipped ✅  

---

## 🎯 Executive Summary

As **TableRun** transitions from an internal director tool into a commercial venue operating system, first impressions and public accessibility are paramount. Previously, loading the app immediately dropped uninitiated visitors into a raw, blank bracket grid.

This release introduces a **Root Landing Page Experience**, an interactive **Live Match Scoreboard Showcase**, and tight integration with the **Venue Multi-Display Ecosystem**:
1. **🌐 Root Landing Page Experience (`LandingPageView.vue`)**: Positioned at root (`/`), featuring dynamic SVG arena grid meshes, animated floating emerald aura orbs, and light-sweep CTA buttons.
2. **🎱 Interactive Live Match Preview Card (`LandingHeroPreviewCard.vue`)**: A fully reactive Grand Finals championship card situated right in the hero banner, allowing prospective directors to test rack score steppers (`+`/`-`), lead-change indicators, and match points live before creating a tournament.
3. **🚀 Unified Setup Coordination (`setupStore.ts`)**: Centralized single source of truth coordinating `TournamentSetupModal` across the landing page hero and director top bar controls.
4. **📱 Seamless Multi-Display Flow**: Instant round-trip routing between the public landing page (`/`), live director bracket (`#bracket`), Bar TV display kiosk (`#display`), and Mobile Player Portal (`#player`).

---

## 📸 Visual Guided Tour

### 1. The Root Landing Page Hero & Interactive Scoreboard Showcase
![Landing Hero & Interactive Match Card](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/17_landing_hero_interactive_preview.png)

* **Atmospheric Arena Aesthetic**: Deep obsidian background accented by two floating emerald/cyan aura orbs (`ambient-orb-1`, `ambient-orb-2`) and an SVG background grid.
* **Interactive Grand Finals Card**: Notice the championship match card (`Shane Van Boening` vs `Joshua Filler`). Visitors can tap the `+` / `-` buttons to adjust rack scores in real time. The card dynamically calculates target race points (`Race to 5`), displays `"HILL-HILL"` sudden-death pressure alerts, and triggers victory confetti animations.
* **High-Impact CTAs**: Features a shimmering **"Create Tournament"** button with dynamic light-sweep animations and a **"Try Live Demo (8-Player)"** button.

---

### 2. Feature Grid with Gradient Border Illumination
![Landing Feature Grid](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/18_landing_features_grid.png)

* **6 Core Value Pillars**: Highlights *True Double Elimination*, *Smart Table Allocation*, *100% Offline PWA*, *Broadcast Bar TV*, *Zero-Login QR Portal*, and *BCA/WPA Shot Clock*.
* **Micro-Animations**: Hovering over any feature card illuminates a top emerald gradient accent line, elevates the card by `-4px`, and shifts its glassmorphic background highlight.

---

### 3. 3-Step Tournament Director Workflow
![3-Step Director Workflow Section](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/19_landing_three_steps_workflow.png)

* **Clarity for Venue Owners**: Breaks down the tournament lifecycle into three clean steps:
  1. *Configure Rules & Tables* (8/9/10-Ball, races, 7ft/8ft/9ft tables).
  2. *Add Players & Launch* (Paste sign-ups or blind draw shuffle).
  3. *Auto-Assign & Display* (Bar TV scoreboards and mobile QR access).

---

### 4. 1-Click Tournament Setup Modal Integration
![Tournament Setup Modal](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/20_tournament_setup_modal_entry.png)

* **Centralized Modal Hoisting**: Clicking "Create Tournament" from anywhere on the landing page immediately opens the 3-step setup modal orchestrated by [`setupStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/setupStore.ts).
* **Launch & Transition**: Finalizing setup generates the tournament bracket, automatically deactivates landing mode (`displayStore.toggleLandingMode(false)`), updates the URL hash to `#bracket`, and pairs ready matches to open tables.

---

### 5. Multi-Display Venue Ecosystem: Mobile Player Portal & QR Placards
![Mobile Player Portal & QR Placard](file:///Users/thunda/Desktop/Development/TableRun/docs/walkthroughs/assets/21_mobile_player_portal_view.png)

* **Zero-Friction Player Access**: Players scan the venue QR placard to open [`PlayerPortalView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue).
* **Real-Time Match Search**: Instant search filter allows players to find their name (`Joshua Filler`), view their assigned table (`Table 1`), check active rack scores (`5 - 3`), and see who is waiting in the on-deck queue.
* **Strict Read-Only Guard**: Spectator and player devices cannot modify scores, unassign tables, or reset tournaments.

---

## 🏛️ Architectural Blueprint

### Anti-God Component Compliance (<500 Line Threshold)
Every landing page module and setup store was authored strictly below the 500-line limit:

| File | Line Count | Architectural Role |
| :--- | :---: | :--- |
| [`LandingPageView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingPageView.vue) | **389** | Root orchestrator, ambient orbs, SVG grid, and header navigation. |
| [`LandingHero.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingHero.vue) | **415** | Headline, CTAs, button shimmer sweeps, and trust badges. |
| [`LandingHeroPreviewCard.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingHeroPreviewCard.vue) | **477** | Interactive Grand Finals match card with reactive scoring steppers. |
| [`LandingFeatureGrid.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingFeatureGrid.vue) | **357** | 6-card feature grid with top gradient border hover illumination. |
| [`LandingWorkflowSection.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingWorkflowSection.vue) | **223** | 3-step organizer walkthrough. |
| [`LandingCtaBanner.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingCtaBanner.vue) | **157** | Bottom conversion banner with direct setup launcher. |
| [`LandingFooter.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/landing/LandingFooter.vue) | **124** | Offline PWA Dexie.js status badge and copyright. |
| [`setupStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/setupStore.ts) | **46** | SSOT Pinia store coordinating modal visibility across components. |

---

## ✅ Verification & Quality Gates

- [x] **Unit Tests**: 84/84 unit tests passing across 12 test suites (including `setupStore.test.ts` and `displayStore.test.ts`).
- [x] **Type Safety**: `vue-tsc -b` and `vite build` completed with 0 errors.
- [x] **Navigation Round-Trip**: Verified `#landing` / root `/` &rarr; `#bracket` &rarr; `#display` &rarr; `#player` navigation integrity.
- [x] **Cross-Device Sync**: Verified same-machine BroadcastChannel (0ms) and Netlify serverless delta polling.
