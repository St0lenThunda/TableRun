# TableRun Master Map of Content (MOC)

Welcome to the **TableRun Obsidian Knowledge Vault**. This vault documents the software architecture, tournament domain engines, commercial venue sales playbooks, hardware display guides, and release management standards for TableRun.

---

## 00 — Overview & Product Vision
- [[Vision & Purpose]] — Product thesis, offline-first philosophy, and poolside operational constraints.
- [[MOC]] — This master navigation index.
- [[Feature Set & Specifications]] — Complete technical inventory of tournament and league capabilities.

---

## 01 — Brand, Identity & Design Tokens
- [[Design System & Visual Tokens]] — Dark glassmorphic aesthetic, vivid status accents, $\ge 44\text{px}$ touch targets, and monospace clocks.
- [[Abbreviations & Nomenclature]] — Pool hall terminology, bracket notation, and scoring codes.

---

## 03 — Technical Architecture

### Core Engineering Systems
- [[System Architecture]] — Vue 3, Pinia reactive bridge, Dexie.js IndexedDB schema, and PWA service worker.
- [[Elimination Bracket Mechanics]] — Directed acyclic graph (DAG) bracket progression, serpentine seeding, and Grand Finals reset logic.
- [[Smart Table Allocation]] — Event-driven table liberation, readyQueue batch pairing, and re-entrant mutex guards.
- [[Real-Time Cross-Device Synchronization]] — 3-tier hybrid sync (BroadcastChannel, SSE push, and Netlify Blobs delta polling).

### Architecture Decision Records (ADRs)
- [[ADR-004 Auto-Assign Default]] — Default-ON table scheduling with manual director override.
- [[ADR-005 All-Cash League Dues & Mobile Captain Attestation]] — All-cash ledger, thumb scoring drawer, and dual captain signatures.
- [[ADR-006 Random Cue-Sports Channel Slugs & 6-Digit TV Pairing]] — Memorable 2-word cue slugs and 10-minute pairing codes.
- [[ADR-007 Public Snapshot Kiosk Security & Remote Spectator Authorization Isolation]] — Read-only public endpoints vs creator tokens.
- [[ADR-008 TV Screen Rendezvous Reconnection & Real-Time Display Telemetry]] — Cold-boot auto-reconnect and hardware telemetry.
- [[ADR-009 Permanent Venue Vanity Slugs, Physical Print Collateral & Resilient Player Pairing]] — Branded venue URLs and optical QR decals.
- [[ADR-010 Dual-Lane Simultaneous Double Elimination Visualization with Ambient Focus Glow]] — High-density double elimination bracket canvas.
- [[ADR-011 Dual-Captain Match Governance, First-to-Login Captaincy & Real-Time Player Layout]] — Mutual captaincy, Changing of the Guard, and `#player` layout.
- [[ADR-012 TV Viewport Resolution Detection, Broadcast Safe Zones & Adaptive Kiosk Header Scaling]] — 720p/1080p/4K tier detection and overscan insets.
- [[ADR-013 Plug-and-Play LeagueRuleKit Architecture & White-Label Commercial Kits]] — Strategy pattern for commercial venue kits and custom rules.
- [[ADR-014 Multi-Venue CRM, Hardware Fleet Management & Offline Commercial Ledger (Owner Admin Suite)]] — Multi-venue CRM, streaming stick inventory, and offline revenue accounting.
- [[ADR-015 Self-Aware Media Sticks, Dead-Man's Lease & Tap-to-Claim Provisioning]] — Batch minting, 35-day dead-man's lease, deterministic offline HMAC codes, and QR tap-to-claim.
- [[ADR-016 Progressive Disclosure Landing Page, Hero Playground & Venue League Entitlement Gate]] — 4-mode interactive hero playground, native `<details>` progressive disclosure, resumable bracket state guard, and venue League Suite entitlement with Champ's North sanctuary exemption.

---

## 04 — Cue Sports, Tournaments & League Operations

### League Systems
- [[Commercial League Packages & Venue Custom Rule Kits]] — Commercial packaging, Turn-Key Venue Kits, and 3/5/Scotch Doubles rule kits.

### Tournament Rules & Referee
- [[Handicap & Table Rules]] — FargoRate differences, APA skill levels, and table allocation queue rules.
- [[Tournament Financials, Payouts & Calcutta Auctions]] — Prize distribution curves, bill rounding, Calcutta 50% buy-backs, and chop agreements.
- [[Tournament Shot Clock Rules & Referee Operations]] — 30s shot countdown, 60s break resets, audio-tactile haptic alerts, and extension banks.

### Hardware & Displays
- [[Venue Hardware & Software Setup]] — Director console, Bar TV HDMI/wireless topologies, and 5-minute onboarding.
- [[Onn Google TV Hardware Setup & Display Kiosk Guide]] — Turnkey setup for Walmart onn. streaming sticks, TV Bro browser, and hands-off scoreboards.

---

## 05 — Sales, Outreach & Commercial Playbooks

### Battle Cards & Pitch Decks
- [[Sales Presentation & Feature Guide]] — Full pitch deck, operational ROI, competitive advantages, and feature breakdown.
- [[TableRun vs Challonge & DigitalPool Battle Card]] — Head-to-head field comparison matrix and counter-pitch scripts.
- [[TableRun Dedicated Sales Package & Commercial Playbook]] — The commercial roadmap and outreach campaign.

### Playbooks & Scripts
- [[Local Bar Conversion Playbook (Challonge & Paper League Transition)]] — 3-night-a-week bar conversion playbook.
- [[Incumbent Tournament Director Outreach & Partnership Playbook]] — Objection handling and revenue-share models for existing TDs.
- [[Champ's 8-Ball League Monetization & Marketing Playbook]] — Field manual for pitching and monetizing the Champ's 8-Ball League Suite.
- [[Champ's Sanctuary Pitch & Local Community Revenue Agreement]] — Founder origin story, venue gift terms, 5-meal punch card, and 75/25 local business ad share.

### Agreements & Discovery
- [[Turnkey TD-in-a-Box Venue Agreement]] — Standard operating contract and revenue-share agreement.
- [[Venue & Director Discovery Questionnaire]] — Pre-flight venue discovery audit and AV checks.

### Collateral & Print Assets
- [[Printable Table-Tent & Beer Coaster Production Assets]] — Physical print specifications, optical QR codes, and print stations.
- [[Local Sponsor Media Kit & Rate Card]] — Sponsorship pricing, impression models, and commercial advertiser packages.
- [[Bar Owner Tournament ROI & Dwell Time Calculator]] — Customer dwell time, beverage sales boost, and table monetization math.

---

## 06 — Pricing, Monetization & Licensing
- [[Revenue Model]] — Perpetual license, venue display packs, and offline key distribution.
- [[Fast-Cash Monetization Playbook]] — Immediate cash flow: TDaaS, Turnkey Venue Kits, and Display Sponsorships.
- [[Venue Licensing & Multi-Display Hardware Architecture]] — Cryptographic offline capability tokens and unmetered display broadcasts.
- [[Venue Advertising & Local Sponsorship Architecture]] — Anti-programmatic venue ads, 3D rotating marquees, and local business promo slots.

---

## 08 — Legal & Compliance
- [[Tournament & Calcutta Compliance]] — Games of skill legal exemptions, Calcutta 100% payout rules, and digital signature attestation.

---

## 09 — Roadmap & Milestones
- [[Roadmap]] — Development phases, completed objectives, and technical milestones.

---

## 10 — Operations & Stewardship
- [[Owner Admin Suite Operational Guide]] — Internal operator guide for multi-venue CRM, warehouse stock, batch minting, self-aware sticks, 35-day leases, offline kill codes, and tap-to-claim provisioning.
- [[Release Management & Workflow Standards]] — Pre-flight verification, sub-second testing, `/ship`, and `/explain` protocols.
