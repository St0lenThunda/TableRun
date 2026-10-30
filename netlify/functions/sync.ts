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
  createMemoryStorage,
  handleClaim,
  handleGetState,
  handlePublish,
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

/**
 * Fallback used when Netlify Blobs is unavailable (e.g. `netlify dev` without a linked site).
 * Lives at module scope so it survives warm invocations of the same function instance.
 */
const memoryStorage = createMemoryStorage();

/**
 * Wraps Netlify Blobs in the {@link SyncStorage} contract, falling back to memory on error.
 * `consistency: 'strong'` guarantees a read right after a write sees the new value,
 * which matters for the PIN lockout counter.
 */
function createBlobStorage(): SyncStorage {
  const store = () => getStore({ name: 'tablerun_sync', consistency: 'strong' });
  return {
    async get(key) {
      try {
        return (await store().get(key, { type: 'json' })) ?? null;
      } catch {
        return memoryStorage.get(key);
      }
    },
    async set(key, value) {
      await memoryStorage.set(key, value);
      try {
        await store().setJSON(key, value);
      } catch {
        // Memory copy already written
      }
    },
    async delete(key) {
      await memoryStorage.delete(key);
      try {
        await store().delete(key);
      } catch {
        // Ignore
      }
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
 * Main Netlify Function handler.
 */
export default async function handler(req: Request, _context: Context): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const storage = createBlobStorage();

  if (url.pathname.endsWith('/state') && req.method === 'GET') {
    return toResponse(
      await handleGetState(storage, {
        channel: url.searchParams.get('channel'),
        since: url.searchParams.get('since'),
      })
    );
  }

  if (url.pathname.endsWith('/publish') && req.method === 'POST') {
    return toResponse(
      await handlePublish(storage, {
        bearer: parseBearer(req.headers.get('authorization')),
        rawBody: await req.text(),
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
    return toResponse(
      await handlePairStatus(storage, { code: url.searchParams.get('code') })
    );
  }

  if (url.pathname.endsWith('/pair-claim') && req.method === 'POST') {
    return toResponse(await handlePairClaim(storage, { rawBody: await req.text() }));
  }

  // Self-aware media stick relay (heartbeat, owner fleet poll, remote control)
  if (url.pathname.endsWith('/stick-checkin') && req.method === 'POST') {
    return toResponse(await handleStickCheckin(storage, { rawBody: await req.text() }));
  }

  if (url.pathname.endsWith('/stick-status') && req.method === 'GET') {
    return toResponse(await handleStickStatus(storage, { ids: url.searchParams.get('ids') }));
  }

  if (url.pathname.endsWith('/stick-control') && req.method === 'POST') {
    return toResponse(
      await handleStickControl(storage, {
        bearer: parseBearer(req.headers.get('authorization')),
        rawBody: await req.text(),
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
