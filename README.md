# TableRun 🎱

> **Offline-first tournament, bracket, and venue table manager.**
> Designed for pool leagues and venues, with zero logins, instant Bar TV signage, and seamless expansion to any tournament sport.

---

## ⚡ The Core Problem TableRun Solves

Cloud-based tournament tools (like Challonge) break down in the real world:
- **Zero-Signal Basements**: Pool halls, dive bars, and convention centers often have dead-zone Wi-Fi and cell reception.
- **Player Friction**: Players drinking at a table shouldn't need an account, password, or app store download to see their next match.
- **Bar TV Utility**: Venues need physical **Table Allocation** (*"Table 3: Dave vs. Sarah"*) and **On-Deck Queues** clearly visible on venue screens alongside bar promos.

TableRun runs **100% offline**, saves locally using Dexie.js (IndexedDB), and formats matches for both the Tournament Director's laptop and full-screen venue displays.

---

## 🏗️ Architectural Foundations

Built with maximum architectural parity to the **Spectral Suite** ecosystem:
- **Core Framework**: Vue 3 (`<script setup lang="ts">`)
- **State Management**: Pinia stores with strict Single Source of Truth (SSOT)
- **Local Persistence**: Dexie.js (IndexedDB) with zero-cloud requirement
- **Design System**: Vanilla CSS Glassmorphism & High-Contrast Display Mode
- **Rules Engine**: Decoupled bracket algorithms (Single/Double Elimination, Round Robin, Swiss)

---

## 🚀 Quickstart

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Type check
npm run build
```

---

## 🎯 Roadmap & Key Features

- [ ] **Decoupled Tournament Engine**: Pure TypeScript match nodes and elimination math.
- [ ] **Table Allocation Scheduler**: Queue matches to physical tables based on match status and race length.
- [ ] **Bar TV / Display Mode**: Full-screen 1080p/4K signage view with live match ticker and sponsor carousel.
- [ ] **Billiards Handicap Matrix**: FargoRate & APA skill-tier conversions with automated race calculators.
- [ ] **Calcutta Auction Tracker**: Live auction bidding entry, house rake deductions, and payout calculations.
- [ ] **Export Engine**: 1-click printable PDF score sheets and standalone JSON backups.
