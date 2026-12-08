import vue from '@vitejs/plugin-vue'
import { type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import type { IncomingMessage, ServerResponse } from 'node:http'
import os from 'node:os'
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
} from './server/syncCore.ts'
import {
  handleStickCheckin,
  handleStickControl,
  handleStickStatus,
} from './server/stickCore.ts'

/**
 * Discovers the host machine's primary local IPv4 address on the Wi-Fi/Ethernet subnet.
 * Used during local development so QR codes encode the real LAN IP (e.g. 10.0.0.192:5173)
 * instead of localhost, allowing physical phones to connect immediately upon camera scanning.
 */
function getLocalIpAddress(): string | null {
  const interfaces = os.networkInterfaces()
  const candidates: string[] = []

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        // Prioritize common RFC 1918 private subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
        if (
          iface.address.startsWith('192.168.') ||
          iface.address.startsWith('10.') ||
          /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(iface.address)
        ) {
          return iface.address
        }
        candidates.push(iface.address)
      }
    }
  }

  return candidates[0] ?? null
}

const devLanIp = getLocalIpAddress()

/**
 * Local network sync adapter for the Vite dev/preview server.
 *
 * Delegates every read/write/claim decision to `server/syncCore.ts` (the same code the
 * Netlify Function runs), and adds one LAN-only extra: Server-Sent Events push so
 * devices on venue Wi-Fi get updates instantly instead of polling.
 */
function tableRunSyncPlugin(): Plugin {
  const storage = createMemoryStorage()
  /** SSE subscribers, each tagged with the channel it is watching. */
  const sseClients = new Map<ServerResponse, string>()

  /** Reads the full request body as text. */
  function readBody(req: IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => resolve(body))
      req.on('error', reject)
    })
  }

  /** Writes a core response as JSON. */
  function send(res: ServerResponse, result: CoreResponse): void {
    res.statusCode = result.status
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(result.body))
  }

  async function handleMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
    if (!req.url?.startsWith('/api/sync/')) return next()
    const url = new URL(req.url, 'http://localhost')

    try {
      // 1. SSE stream (LAN only): /api/sync/stream?channel=<id>
      if (url.pathname === '/api/sync/stream') {
        const channel = url.searchParams.get('channel') ?? ''
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        })
        const initial = await handleGetState(storage, { channel, since: null })
        const snapshot = (initial.body as { snapshot?: unknown }).snapshot
        res.write(`data: ${JSON.stringify(snapshot ?? { type: 'PING', timestamp: new Date().toISOString() })}\n\n`)
        sseClients.set(res, channel)
        req.on('close', () => sseClients.delete(res))
        return
      }

      // 2. Public delta poll
      if (url.pathname === '/api/sync/state' && req.method === 'GET') {
        return send(
          res,
          await handleGetState(storage, {
            channel: url.searchParams.get('channel'),
            since: url.searchParams.get('since'),
          })
        )
      }

      // 3. Authenticated publish (+ SSE fan-out to the same channel only)
      if (url.pathname === '/api/sync/publish' && req.method === 'POST') {
        const result = await handlePublish(storage, {
          bearer: parseBearer(req.headers.authorization),
          rawBody: await readBody(req),
        })
        if (result.broadcast) {
          const channel = (result.broadcast as { channel?: string }).channel
          const raw = `data: ${JSON.stringify(result.broadcast)}\n\n`
          for (const [client, clientChannel] of sseClients) {
            if (clientChannel !== channel) continue
            try {
              client.write(raw)
            } catch {
              sseClients.delete(client)
            }
          }
        }
        return send(res, result)
      }

      // 4. PIN claim
      if (url.pathname === '/api/sync/claim' && req.method === 'POST') {
        return send(res, await handleClaim(storage, { rawBody: await readBody(req) }))
      }

      // 5. Host LAN IP discovery for QR codes on physical phones
      if (url.pathname === '/api/sync/network-ip' && req.method === 'GET') {
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify({ ip: getLocalIpAddress() }))
        return
      }

      // 6. TV Screen Pairing Rendezvous
      if (url.pathname === '/api/sync/pair-request' && req.method === 'POST') {
        return send(res, await handlePairRequest(storage))
      }

      if (url.pathname === '/api/sync/pair-status' && req.method === 'GET') {
        return send(
          res,
          await handlePairStatus(storage, {
            code: url.searchParams.get('code'),
            clientKey: req.socket?.remoteAddress || 'global',
          })
        )
      }

      if (url.pathname === '/api/sync/pair-claim' && req.method === 'POST') {
        return send(
          res,
          await handlePairClaim(storage, {
            rawBody: await readBody(req),
            bearer: parseBearer(req.headers.authorization),
            ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
            clientKey: req.socket?.remoteAddress || 'global',
          })
        )
      }

      // 7. Self-aware media stick relay (heartbeat, fleet poll, remote control)
      if (url.pathname === '/api/sync/stick-checkin' && req.method === 'POST') {
        return send(res, await handleStickCheckin(storage, { rawBody: await readBody(req) }))
      }

      if (url.pathname === '/api/sync/stick-status' && req.method === 'POST') {
        const parsed = JSON.parse((await readBody(req)) || '{}') as { items?: Array<{ stickId?: unknown; keyHash?: unknown }> }
        return send(
          res,
          await handleStickStatus(storage, {
            items: parsed.items ?? [],
            bearer: parseBearer(req.headers.authorization),
            ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
          })
        )
      }

      if (url.pathname === '/api/sync/stick-status' && req.method === 'GET') {
        return send(
          res,
          await handleStickStatus(storage, {
            ids: url.searchParams.get('ids'),
            bearer: parseBearer(req.headers.authorization),
            ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
          })
        )
      }

      if (url.pathname === '/api/sync/stick-control' && req.method === 'POST') {
        return send(
          res,
          await handleStickControl(storage, {
            bearer: parseBearer(req.headers.authorization),
            rawBody: await readBody(req),
            ownerSecret: process.env.TABLERUN_OWNER_SECRET ?? null,
          })
        )
      }
    } catch {
      return send(res, { status: 500, body: { error: 'Sync relay error' } })
    }

    next()
  }

  return {
    name: 'tablerun-local-sync',
    configureServer(server) {
      server.middlewares.use(handleMiddleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleMiddleware)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  test: {
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/cypress/**',
      '**/.{idea,git,cache,output,temp}/**',
      '**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*',
      '**/.agent/**',
      '**/.agents/**',
    ],
  },
  define: {
    __DEV_LAN_IP__: JSON.stringify(devLanIp),
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  plugins: [
    vue(),
    tableRunSyncPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        name: 'TableRun — Tournament & Table Manager',
        short_name: 'TableRun',
        description:
          'Offline-ready billiard tournament bracket manager, drag-and-drop table allocator, shot clock referee, and overhead bar TV scoreboard.',
        theme_color: '#0a0d14',
        background_color: '#0a0d14',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
        orientation: 'any',
        scope: '/',
        start_url: '/',
        categories: ['sports', 'utilities'],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
        shortcuts: [
          {
            name: 'Bar TV Signage',
            short_name: 'TV Kiosk',
            description: 'Launch full-screen overhead scoreboard',
            url: '/#display',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
          {
            name: 'Shot Clock Referee',
            short_name: 'Shot Clock',
            description: 'Launch 30s/60s shot clock referee timer',
            url: '/#clock',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
})
