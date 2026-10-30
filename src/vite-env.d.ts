/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/**
 * Injected at build/dev time by Vite.
 * Contains the local LAN IPv4 address (e.g. '10.0.0.192') of the host computer,
 * or null if no active non-internal IPv4 interface was discovered.
 */
declare const __DEV_LAN_IP__: string | null

/**
 * Injected at build/dev time by Vite from `package.json` (`npm_package_version`).
 * Sticks include it in their heartbeat so the owner can see which units run old builds.
 */
declare const __APP_VERSION__: string
