/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/**
 * Injected at build/dev time by Vite.
 * Contains the local LAN IPv4 address (e.g. '10.0.0.192') of the host computer,
 * or null if no active non-internal IPv4 interface was discovered.
 */
declare const __DEV_LAN_IP__: string | null
