/**
 * @file sync.ts
 * @description Netlify Serverless Function for real-time TableRun tournament synchronization.
 * Handles state snapshot queries, delta polling, and director state updates.
 * Backed by Netlify Blobs for persistent, cross-instance state storage.
 */

import type { Config, Context } from '@netlify/functions';
import { getStore } from '@netlify/blobs';

/** In-memory fallback if Netlify Blobs credentials are not configured in local/test environment */
let memoryFallback: unknown = null;

/**
 * Retrieves the latest tournament snapshot from Netlify Blobs or memory fallback.
 */
async function getLatestSnapshot(): Promise<unknown> {
  try {
    const store = getStore({ name: 'tablerun_sync', consistency: 'strong' });
    const data = await store.get('latest_snapshot', { type: 'json' });
    return data ?? memoryFallback;
  } catch {
    return memoryFallback;
  }
}

/**
 * Persists the latest tournament snapshot to Netlify Blobs and memory fallback.
 */
async function saveLatestSnapshot(payload: unknown): Promise<void> {
  memoryFallback = payload;
  try {
    const store = getStore({ name: 'tablerun_sync', consistency: 'strong' });
    if (payload === null) {
      await store.delete('latest_snapshot');
    } else {
      await store.setJSON('latest_snapshot', payload);
    }
  } catch {
    // Memory fallback preserved
  }
}

/**
 * Standard CORS headers allowing director and mobile viewer cross-origin requests.
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/**
 * Main Netlify Function handler for TableRun sync endpoints.
 */
export default async function handler(req: Request, _context: Context): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const pathname = url.pathname;

  // 1. GET /api/sync/state — Fetch latest state or poll with ?since=<timestamp>
  if (pathname.endsWith('/state')) {
    const since = url.searchParams.get('since');
    const snapshot = (await getLatestSnapshot()) as { timestamp?: string } | null;

    if (!snapshot) {
      return Response.json(
        { ok: true, modified: false, snapshot: null },
        { headers: CORS_HEADERS }
      );
    }

    // Delta check: if client already has this version or newer, return 304-style modified: false
    if (since && snapshot.timestamp && snapshot.timestamp <= since) {
      return Response.json(
        { ok: true, modified: false },
        { headers: CORS_HEADERS }
      );
    }

    return Response.json(
      { ok: true, modified: true, snapshot },
      { headers: CORS_HEADERS }
    );
  }

  // 2. POST /api/sync/publish — Director publishes state updates or resets
  if (pathname.endsWith('/publish') && req.method === 'POST') {
    try {
      const payload = await req.json();
      if (payload.type === 'RESET_TOURNAMENT') {
        await saveLatestSnapshot(payload);
      } else if (payload.type === 'STATE_UPDATE') {
        await saveLatestSnapshot(payload);
      }
      return Response.json({ ok: true }, { headers: CORS_HEADERS });
    } catch {
      return Response.json(
        { error: 'Invalid JSON payload' },
        { status: 400, headers: CORS_HEADERS }
      );
    }
  }

  // 3. Fallback for /api/sync/stream on serverless
  if (pathname.endsWith('/stream')) {
    return Response.json(
      { error: 'SSE streaming is not supported on serverless functions. Use /api/sync/state delta polling.' },
      { status: 501, headers: CORS_HEADERS }
    );
  }

  return Response.json(
    { error: 'Sync endpoint not found' },
    { status: 404, headers: CORS_HEADERS }
  );
}

export const config: Config = {
  path: ['/api/sync/state', '/api/sync/publish', '/api/sync/stream'],
};
