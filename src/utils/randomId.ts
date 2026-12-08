/**
 * @file randomId.ts
 * @description Cryptographic UUID v4 generator that works in both HTTPS and non-HTTPS
 * LAN contexts (`http://192.168.x.x`), where `crypto.randomUUID()` is unavailable
 * but `crypto.getRandomValues()` is still supported.
 */

/**
 * Generates an RFC 4122 v4 UUID string using `crypto.randomUUID()` when available,
 * falling back to `crypto.getRandomValues()` on non-HTTPS LAN origins.
 *
 * @returns Lowercase UUID v4 string
 */
export function randomUuid(): string {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') {
    return c.randomUUID();
  }
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('Cryptographic random generator is unavailable');
}
