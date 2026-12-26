# Privacy Policy — TableRun

> **Draft Notice**: This policy is provided for operational readiness and must be reviewed by qualified legal counsel prior to general public launch.

**Effective Date**: 2026-12-25  
**Operator**: TableRun (`tablerun.netlify.app`)

## 1. Offline-First Local Storage
TableRun stores tournament brackets, player rosters, match scores, league scoresheets, and owner ledger records locally inside your device's browser storage (`IndexedDB` via Dexie.js and `localStorage`).

## 2. Information Collected or Entered
Depending on how you use TableRun, operators may enter:
- **Player Data**: Display names, nicknames, and optional skill ratings (`FargoRate` / `APA` skill levels).
- **Venue & Contact Data**: Venue names, street addresses, manager names, phone numbers, email addresses, and optional venue Wi-Fi credentials.
- **Technical Metadata**: Trusted client IP addresses (for rate limiting and abuse prevention) and hashed device identifiers (`sha256` / `PBKDF2`) for paired Bar TV displays.

## 3. Public vs. Private Sync Data
- **Public Spectator Feeds (`#player`, `#display`)**: When cross-device sync is active, tournament brackets, match scores, and player display names on the active `?channel=` are readable by anyone holding that channel link or QR code.
- **Private Credentials**: Owner PINs, tournament PINs, channel write secrets, and venue financial ledgers are stripped from public broadcast payloads (`toPublicTournament`) and never published to spectator views.

## 4. Data Retention & Deletion
- Local data remains on your device until cleared in browser settings or via TableRun's purge/reset controls.
- Contact the operator to request deletion of cloud-synced channel snapshots or venue contact records.
