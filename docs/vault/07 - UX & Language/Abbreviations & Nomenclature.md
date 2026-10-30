# Abbreviations & Nomenclature Guide

This document defines the abbreviations, match codes, tournament notation, and pool hall terminology used across **TableRun**.

---

## 1. Match Identifier Codes (`match.code`)

Every match card and table assignment indicator displays a unique, compact code representing its position and progression within the tournament bracket tree.

| Code / Pattern | Full Name | Bracket Segment | Description & Example |
| :--- | :--- | :--- | :--- |
| **`R{round}-M{match}`** | **Round & Match** | Single Elimination | Standard knockout match. <br>• `R1-M1`: Round 1, Match 1.<br>• `R2-M3`: Round 2, Match 3. |
| **`W{round}-M{match}`** | **Winners Round & Match** | Double Elimination (Winners) | Undefeated bracket match. Players who lose drop down to the Losers bracket.<br>• `W1-M1`: Winners Round 1, Match 1.<br>• `W2-M2`: Winners Quarterfinals / Round 2. |
| **`WF`** | **Winners Finals** | Double Elimination (Winners) | The final match of the Winners bracket. The winner advances directly to the Grand Finals (`GF-1`) with 0 losses. |
| **`L{round}-M{match}`** | **Losers Round & Match** | Double Elimination (Losers) | One-loss bracket match. Defeat here results in complete tournament elimination.<br>• `L1-M1`: Losers Round 1, Match 1.<br>• `L4-M2`: Losers Round 4, Match 2. |
| **`LF`** | **Losers Finals** | Double Elimination (Losers) | The semifinal/final match of the Losers bracket. The winner advances to the Grand Finals to challenge the Winners champion. |
| **`GF-1`** | **Grand Finals (Match 1)** | Double Elimination (Finals) | Championship match between the undefeated Winners bracket champion and the Losers bracket champion. |
| **`GF-RESET`** | **Grand Finals Reset** | Double Elimination (Finals Reset) | **Sudden Death Championship Match**. In True Double Elimination, a participant is only eliminated after 2 losses. If the Losers champion beats the Winners champion in `GF-1`, both players have 1 loss, triggering `GF-RESET`. |

---

## 2. Tournament & Bracket Notation

| Abbreviation / Term | Definition | Context & Usage |
| :--- | :--- | :--- |
| **`SE`** | **Single Elimination** | Traditional knockout tree format; 1 loss eliminates a participant. |
| **`DE`** | **Double Elimination** | Dual-bracket format (Winners and Losers brackets); requires 2 losses for elimination. |
| **`BYE`** | **Automatic Advancement** | A scheduled advancement granted in Round 1 when the registered player count is less than the bracket size (e.g., 6 players in an 8-slot bracket awards 2 BYEs to top seeds). |
| **`Race to X`** | **Target Score** | The number of games/racks a competitor must win to claim the match (e.g., *Race to 5* = first player to reach 5 rack wins). |

---

## 3. Competitors & Handicap Rating Systems

| Abbreviation | Full Term | Context & Usage |
| :--- | :--- | :--- |
| **`P1`** | **Player 1** | Top / first seeded competitor slot in a match pairing. |
| **`P2`** | **Player 2** | Bottom / second seeded competitor slot in a match pairing. |
| **`SL`** | **Skill Level** | Used in American Poolplayers Association (APA) league handicap format, displayed on player badges (e.g., `SL 6`, `SL 4`). |
| **`FR` / `Fargo`** | **FargoRate** | Global mathematical rating system for pool players based on performance analytics (typical ratings range from 200 to 850). |
| **`APA`** | **American Poolplayers Association** | Governing amateur league organization using Equalizer skill-level handicap handicapping (SL 2–7). |
| **`BCA`** | **Billiard Congress of America** | Governing body and equipment standardization format for pool tournaments. |
| **`WPA`** | **World Pool-Billiard Association** | International Olympic-affiliated cue sports governing body; governs standard 30s/60s shot-clock referee regulations. |

---

## 4. Venue Tables & Scheduling

| Code / Label | Name | Description |
| :--- | :--- | :--- |
| **`tbl-{N}`** | **Table ID** | Internal database identifier for venue pool tables (e.g., `tbl-1`, `tbl-2`). |
| **`7ft`** | **Bar Box / Valley Table** | Coin-operated 7-foot table commonly found in bars and tavern leagues. |
| **`8ft`** | **Home / Oversize Table** | Intermediate 8-foot billiard table. |
| **`9ft`** | **Regulation Pro Table** | Standard 9-foot tournament table (e.g., Diamond Pro-Am, Brunswick Gold Crown). |
| **`Table ?`** | **Unassigned Table Indicator** | Interactive emerald pill on match cards showing that both players are ready and awaiting table placement. |

---

## 5. View Routes & Display Modes

| Hash Route / Token | Display Name | Purpose |
| :--- | :--- | :--- |
| **`#display`** | **Bar TV Signage Kiosk** | Overhead venue display mode featuring large typography, dark glassmorphic styling, and active table tickers. |
| **`#player`** | **Mobile Player Portal** | Read-only lightweight web application for players scanning venue QR codes to view match times, scores, and table assignments without edit permissions. |
| **`#league`** | **Champ's League Suite** | Dual-captain 8-ball league scorecard matrix, lineup builder, and all-cash division dues ledger. |
| **`#clock`** | **Shot Clock Tool** | Dedicated referee tool providing 30s/60s shot clocks, 30s extension triggers, and audio alerts. |
| **`#owner` / `#admin`** | **Owner Admin Suite** | Internal Master PIN-guarded operator console for multi-venue CRM, warehouse stick stock, self-aware hardware fleet, and offline financial accounting. |
| **`[ QR ]`** | **QR Share Modal** | Generates instant Wi-Fi/LAN or URL QR codes for players to open `#player` mode on their smartphones. |
| **`PWA`** | **Progressive Web App** | Browser technology allowing TableRun to be installed to desktop and mobile home screens for 100% offline usage. |

---

## 6. Internal Operator & Self-Aware Hardware Codes (`#owner`)

| Code / Token | Full Name | Context & Usage |
| :--- | :--- | :--- |
| **`TR-STICK-{###}`** | **Media Stick Asset Tag** | Sequential hardware identifier minted for streaming sticks in inventory (e.g., `TR-STICK-005`). |
| **`IN_STOCK` / `DEPLOYED`** | **Hardware Stock Status** | Tracks whether a media stick is unassigned in warehouse/trunk stock or installed on a venue TV. |
| **`KILL` / `UNLOCK` / `RENEW`** | **Offline Service Codes** | Deterministic 6-digit monthly HMAC-SHA256 codes typed on a TV remote to lock, unlock, or extend a stick's 35-day lease 100% offline. |
| **`?stick=...&k=...`** | **Box Label Provisioning URL** | One-time QR link on a stick's box sticker that teaches the stick its identity and secret key on first boot. |
| **`?claim=TR-STICK-{###}`** | **Tap-to-Claim URL** | QR code shown on an unassigned stick's TV screen; scanning it opens `#owner` to beam the venue assignment over the air. |
