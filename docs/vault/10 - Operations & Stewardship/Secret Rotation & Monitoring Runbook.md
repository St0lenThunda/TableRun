# Secret Rotation, Error Monitoring & Uptime Runbook

**Date**: 2026-12-25  
**Status**: Active Operational Standard (`PINNED.md` `[P0]`)  

---

## 1. `TABLERUN_OWNER_SECRET` Deployment & Rotation

`TABLERUN_OWNER_SECRET` protects `/api/sync/pair-claim`, `/api/sync/stick-status` (fleet queries), and `/api/sync/stick-control` (`ADR-023`).  
When unset, stick minting and remote control fail closed with HTTP `503`.

### Rules
- **Never** prefix with `VITE_` (must stay server-only in Netlify Environment Variables).
- Minimum length: `32` random characters (`openssl rand -hex 24`).

### Zero-Downtime Rotation Steps
1. Generate a new 48-char secret: `openssl rand -hex 24`.
2. Update `TABLERUN_OWNER_SECRET` in **Netlify Site Configuration → Environment Variables** (Production & Deploy Previews).
3. Trigger a Netlify redeploy (`Deploy site`) so running Functions load the new env var.
4. Update your `#owner` Security tab secret if stored locally for stick minting/control.

---

## 2. Uptime Health Probe (`/api/sync/health`)

Monitor **`GET https://tablerun.netlify.app/api/sync/health`** every `60` seconds (e.g. UptimeRobot, Better Stack, or Netlify Monitoring):
- **Healthy**: `200 OK` `{ "ok": true, "status": "healthy", "storage": "ok" }`
- **Degraded**: `503 Service Unavailable` `{ "ok": false, "status": "degraded", "storage": "unavailable" }`
- **Alert Target**: Trigger SMS/email alert before Friday-night 7:00 PM league start if 2 consecutive checks fail.

---

## 3. Client Error Buffer & Friday-Night Triage

- `src/utils/errorReporter.ts` attaches `app.config.errorHandler`, `window.onerror`, and `unhandledrejection` with a bounded `50`-entry ring buffer (zero PII).
- If a director or TV stick hits a runtime issue, open **Help & Support** (`HelpSupportModal.vue`) or inspect `getRecentClientErrors()` in diagnostics.
- For a stuck TV stick (`#display`), trigger **Reboot / Reload** from `#owner` → **Hardware & Stock** or power-cycle the stick USB cable.
