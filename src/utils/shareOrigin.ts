/**
 * @file shareOrigin.ts
 * @description Resolves the web origin to encode in QR codes that OTHER devices will scan.
 *
 * Why: during local development the app runs on `localhost`, which means "this very phone"
 * to anyone scanning a QR code. The Vite config injects the host's Wi-Fi IP (`__DEV_LAN_IP__`)
 * so labels and claim links still work on sticks and phones. In production the real origin
 * is returned unchanged.
 */

/**
 * Returns an origin (scheme + host + optional port) reachable by other devices.
 *
 * @returns e.g. "https://tablerun.netlify.app" or "http://10.0.0.192:5173"
 */
export function resolveShareOrigin(): string {
  if (typeof window === 'undefined') return 'http://localhost:5173';
  const { protocol, hostname, port, origin } = window.location;
  const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0';
  if (isLoopback && typeof __DEV_LAN_IP__ !== 'undefined' && __DEV_LAN_IP__) {
    return `${protocol}//${__DEV_LAN_IP__}${port ? `:${port}` : ''}`;
  }
  return origin;
}
