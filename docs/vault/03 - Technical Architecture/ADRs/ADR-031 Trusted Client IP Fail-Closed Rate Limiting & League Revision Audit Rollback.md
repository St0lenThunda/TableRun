# ADR-031: Trusted Client IP Fail-Closed Rate Limiting, League Revision Audit & Uptime Health Probe

**Date**: 2026-12-25  
**Status**: Accepted  
**Related**: ADR-021, ADR-022, ADR-023  

## Context
Two security and operational gaps remained in the serverless sync relay (`netlify/functions/sync.ts`, `server/syncCore.ts`):
1. `resolveClientIp` fell back to client-spoofable `x-forwarded-for` and a shared `'anon'` bucket, enabling rate-limit evasion or cross-client lockout.
2. Open co-captain publishing to `champs-billiards-8ball` lacked an audit ring buffer and owner rollback path if scores were scrambled.
3. Friday-night Bar TV deployments had no dedicated `/api/sync/health` storage probe for external uptime alerts.

## Decision
1. **Trusted IP Fail-Closed Gate (`netlify/functions/sync.ts`)**: `resolveClientIp` accepts only `context.ip` and Netlify's signed `x-nf-client-connection-ip`, ignoring `x-forwarded-for` and returning `null` when absent. Rate-limited endpoints (`/pair-status`, `/pair-claim`, and league `/publish` with `requireClientKey: true`) fail closed with `403`.
2. **20-Revision League Audit Buffer & Owner Rollback (`server/syncCore.ts`)**: Every league `STATE_UPDATE` appends `{ revisionId, timestamp, clientHash, fixtureIds, snapshot }` into `ch/<channel>/history` (`MAX_LEAGUE_HISTORY = 20`) atomically via `storage.update`. `GET /api/sync/history` exposes metadata, and `POST /api/sync/rollback` restores a prior revision only when authenticated with the channel owner's `channelSecret`.
3. **Uptime Health Probe (`GET /api/sync/health`)**: `handleGetHealth` probes storage availability and returns `200 { ok: true, status: 'healthy' }` or `503 { ok: false, status: 'degraded' }`.

## Consequences
- **Positive**: Closes IP-spoofing rate-limit bypasses, protects league nights with instant rollback, and enables automated Friday-night uptime monitoring.
- **Negative**: Requests arriving without Netlify's trusted IP context/header are rejected (`403`) on rate-limited endpoints.

## Impact
- `netlify/functions/sync.ts`
- `server/syncCore.ts`
- `server/__tests__/syncCore.test.ts`
- `docs/vault/10 - Operations & Stewardship/Secret Rotation & Monitoring Runbook.md`
