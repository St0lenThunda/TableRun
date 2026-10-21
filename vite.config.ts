import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Lightweight local network sync middleware plugin.
 * Enables real-time Server-Sent Events (SSE) and snapshot relays between Director and Mobile Viewers.
 */
function tableRunSyncPlugin(): Plugin {
  let cachedSnapshot: unknown = null
  const sseClients = new Set<ServerResponse>()

  function handleMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
    if (!req.url) return next()

    // 1. SSE Stream: /api/sync/stream
    if (req.url === '/api/sync/stream') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      })

      if (cachedSnapshot) {
        res.write(`data: ${JSON.stringify(cachedSnapshot)}\n\n`)
      } else {
        res.write(`data: ${JSON.stringify({ type: 'PING', timestamp: new Date().toISOString() })}\n\n`)
      }

      sseClients.add(res)
      req.on('close', () => {
        sseClients.delete(res)
      })
      return
    }

    // 2. State Snapshot Fetch & Delta Polling: /api/sync/state
    if (req.url?.startsWith('/api/sync/state') && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Access-Control-Allow-Origin', '*')

      const urlObj = new URL(req.url, 'http://localhost')
      const since = urlObj.searchParams.get('since')
      const snapshot = cachedSnapshot as { timestamp?: string } | null

      if (!snapshot) {
        res.end(JSON.stringify({ ok: true, modified: false, snapshot: null }))
        return
      }

      if (since && snapshot.timestamp && snapshot.timestamp <= since) {
        res.end(JSON.stringify({ ok: true, modified: false }))
        return
      }

      res.end(JSON.stringify({ ok: true, modified: true, snapshot: cachedSnapshot }))
      return
    }

    // 3. Publish State Update: /api/sync/publish
    if (req.url === '/api/sync/publish' && req.method === 'POST') {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => {
        try {
          const payload = JSON.parse(body)
          if (payload.type === 'RESET_TOURNAMENT') {
            cachedSnapshot = null
          } else if (payload.type === 'STATE_UPDATE') {
            cachedSnapshot = payload
          }

          const raw = `data: ${JSON.stringify(payload)}\n\n`
          for (const client of sseClients) {
            try {
              client.write(raw)
            } catch {
              sseClients.delete(client)
            }
          }

          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({ ok: true }))
        } catch {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Invalid JSON payload' }))
        }
      })
      return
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
