/**
 * @file sync.ts
 * @description Netlify Function adapter for TableRun sync.
 *
 * This file is intentionally thin: it only translates Netlify's Request/Response
 * into the platform-agnostic calls in `server/syncCore.ts`. All security rules
 * (channel isolation, write auth, PIN claim lockout) live in the core so local
 * development and production behave identically.
 *
 * Endpoints:
 * - GET  /api/sync/state?channel=<id>&since=<iso>   public delta poll
 * - POST /api/sync/publish   (Authorization: Bearer <channelSecret>)
 * - POST /api/sync/claim     { channel, pin }
 * - GET  /api/sync/stream    501 — SSE is not viable on short-lived functions
 */

import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import {
  handleClaim,
  handleGetState,
  handleGetHealth,
  handlePublish,
  handleGetLeagueHistory,
  handleRollbackLeagueHistory,
  handlePairRequest,
  handlePairStatus,
  handlePairClaim,
  parseBearer,
  type CoreResponse,
  type SyncStorage,
} from '../../server/syncCore.ts';
import {
  handleStickCheckin,
  handleStickControl,
  handleStickStatus,
} from '../../server/stickCore.ts';

/** Raised when Netlify Blobs fails so requests fail closed with HTTP 503. */
export class StorageUnavailableError extends Error {
  constructor(message = 'Sync storage unavailable', cause?: unknown) {
    super(message);
    this.name = 'StorageUnavailableError';
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

/**
 * Wraps Netlify Blobs in the {@link SyncStorage} contract and fails closed on errors.
 * `consistency: 'strong'` guarantees a read right after a write sees the new value,
 * which matters for the PIN lockout counter.
 */
export function createBlobStorage(): SyncStorage {
  const store = () => getStore({ name: 'tablerun_sync', consistency: 'strong' });
  return {
    async get(key) {
      try {
        return (await store().get(key, { type: 'json' })) ?? null;
      } catch (err) {
        throw new StorageUnavailableError('Blob read failed', err);
      }
    },
    async set(key, value) {
      try {
        await store().setJSON(key, value);
      } catch (err) {
        throw new StorageUnavailableError('Blob write failed', err);
      }
    },
    async delete(key) {
      try {
        await store().delete(key);
      } catch (err) {
        throw new StorageUnavailableError('Blob delete failed', err);
      }
    },
    async update<T>(key: string, updater: (current: T | null) => T): Promise<T> {
      const s = store();
      for (let attempt = 0; attempt < 6; attempt++) {
        let meta: { data: unknown; etag?: string } | null;
        try {
          meta = await s.getWithMetadata(key, { type: 'json' });
        } catch (err) {
          throw new StorageUnavailableError('Blob read failed', err);
        }
        const current = (meta?.data ?? null) as T | null;
        const next = updater(current);
        if (next === null || next === undefined) return next;
        try {
          const writeRes = await s.setJSON(
            key,
            next,
            meta?.etag ? { onlyIfMatch: meta.etag } : { onlyIfNew: true },
          );
          if (writeRes.modified) return next;
        } catch (err) {
          throw new StorageUnavailableError('Blob atomic write failed', err);
        }
      }
      throw new StorageUnavailableError('Blob atomic update contention limit reached');
    },
  };
}

/**
 * CORS: reads are public, but we only allow same-origin writes in practice because the
 * Authorization header requires a secret that only the director's device holds.
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store',
};

/** Converts a core response into a Netlify `Response`. */
function toResponse(result: CoreResponse): Response {
  return Response.json(result.body, { status: result.status, headers: CORS_HEADERS });
}

/**
 * Resolves a trusted client IP from Netlify runtime context or Netlify's signed edge header.
 * Ignores client-spoofable `x-forwarded-for` and fails closed (returns null) when absent.
 */
export function resolveClientIp(req: Request, context: Partial<Context>): string | null {
  const ctxIp = typeof context.ip === 'string' ? context.ip.trim() : '';
  if (ctxIp) return ctxIp;
  const nfIp = req.headers.get('x-nf-client-connection-ip')?.trim();
  return nfIp || null;
}

/**
 * Main Netlify Function handler.
 */
export default async function handler(req: Request, context: Context): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const url = new URL(req.url);
    const storage = createBlobStorage();

  if (url.pathname.endsWith('/health') && req.method === 'GET') {
    return toResponse(await handleGetHealth(storage));
  }

  if (url.pathname.endsWith('/state') && req.method === 'GET') {
    return toResponse(
      await handleGetState(storage, {
        channel: url.searchParams.get('channel'),
        since: url.searchParams.get('since'),
      })
    );
  }

  if (url.pathname.endsWith('/history') && req.method === 'GET') {
    return toResponse(
      await handleGetLeagueHistory(storage, {
        channel: url.searchParams.get('channel'),
      })
    );
  }

  if (url.pathname.endsWith('/rollback') && req.method === 'POST') {
    return toResponse(
      await handleRollbackLeagueHistory(storage, {
        bearer: parseBearer(req.headers.get('authorization')),
        rawBody: await req.text(),
      })
    );
  }

  if (url.pathname.endsWith('/publish') && req.method === 'POST') {
    const clientIp = resolveClientIp(req, context);
    return toResponse(
      await handlePublish(storage, {
        bearer: parseBearer(req.headers.get('authorization')),
        rawBody: await req.text(),
        clientKey: clientIp ?? undefined,
        requireClientKey: true,
      })
    );
  }

  if (url.pathname.endsWith('/claim') && req.method === 'POST') {
    return toResponse(await handleClaim(storage, { rawBody: await req.text() }));
  }

  if (url.pathname.endsWith('/pair-request') && req.method === 'POST') {
    return toResponse(await handlePairRequest(storage));
  }

  if (url.pathname.endsWith('/pair-status') && req.method === 'GET') {
    const clientIp = resolveClientIp(req, context);
    if (!clientIp) {
      return toResponse({ status: 403, body: { error: 'Trusted client IP required' } });
    }
    return toResponse(
      await handlePairStatus(storage, {
        code: url.searchParams.get('code'),
        clientKey: clientIp,
      })
    );
  }

  if (url.pathname.endsWith('/pair-claim') && req.method === 'POST') {
    const clientIp = resolveClientIp(req, context);
    if (!clientIp) {
      return toResponse({ status: 403, body: { error: 'Trusted client IP required' } });
    }
    return toResponse(
      await handlePairClaim(storage, {
        rawBody: await req.text(),
        bearer: parseBearer(req.headers.get('authorization')),
        ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
        clientKey: clientIp,
      })
    );
  }

  // Self-aware media stick relay (heartbeat, owner fleet poll, remote control)
  if (url.pathname.endsWith('/stick-checkin') && req.method === 'POST') {
    return toResponse(await handleStickCheckin(storage, { rawBody: await req.text() }));
  }

  if (url.pathname.endsWith('/stick-status') && req.method === 'POST') {
    const body = (await req.json().catch(() => ({}))) as { items?: Array<{ stickId?: unknown; keyHash?: unknown }> };
    return toResponse(
      await handleStickStatus(storage, {
        items: body.items ?? [],
        bearer: parseBearer(req.headers.get('authorization')),
        ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
      })
    );
  }

  if (url.pathname.endsWith('/stick-status') && req.method === 'GET') {
    return toResponse(
      await handleStickStatus(storage, {
        ids: url.searchParams.get('ids'),
        bearer: parseBearer(req.headers.get('authorization')),
        ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
      })
    );
  }

  if (url.pathname.endsWith('/stick-control') && req.method === 'POST') {
    return toResponse(
      await handleStickControl(storage, {
        bearer: parseBearer(req.headers.get('authorization')),
        rawBody: await req.text(),
        ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
      })
    );
  }

  if (url.pathname.endsWith('/stream')) {
    return Response.json(
      { error: 'SSE streaming is not supported on serverless functions. Use /api/sync/state delta polling.' },
      { status: 501, headers: CORS_HEADERS }
    );
  }

  return Response.json({ error: 'Sync endpoint not found' }, { status: 404, headers: CORS_HEADERS });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return toResponse({ status: 503, body: { error: 'Sync storage temporarily unavailable' } });
    }
    throw err;
  }
}

export const config: Config = {
  path: [
    '/api/sync/state',
    '/api/sync/publish',
    '/api/sync/claim',
    '/api/sync/pair-request',
    '/api/sync/pair-status',
    '/api/sync/pair-claim',
    '/api/sync/stick-checkin',
    '/api/sync/stick-status',
    '/api/sync/stick-control',
    '/api/sync/stream',
  ],
};
