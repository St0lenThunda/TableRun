/**
 * @file registry.ts
 * @description Central plugin registry for TableRun Sport Packs.
 *
 * Implements the Plug-and-Play architectural pattern:
 * - Packs register themselves with `registerSport()`.
 * - The registry serves as the Single Source of Truth for available sports, disciplines, and terminology.
 * - Guarantees safe fallbacks so missing or unknown sport IDs default gracefully to Billiards.
 */

import type { SportPack } from './types';
import { billiardsSportPack } from './billiards';
import { logger } from '../utils/logger';

/** Map of registered sport packs by unique ID */
const sportsMap = new Map<string, SportPack>();

/** Default fallback sport identifier */
export const DEFAULT_SPORT_ID = 'billiards';

/**
 * Registers a new Sport Pack into the global registry.
 *
 * @param pack - The Sport Pack definition
 */
export function registerSport(pack: SportPack): void {
  if (!pack || !pack.id) {
    logger.warn('[SportRegistry] Attempted to register invalid sport pack', pack);
    return;
  }
  sportsMap.set(pack.id, pack);
  logger.info(`[SportRegistry] Registered sport pack "${pack.name}" (${pack.id})`);
}

/**
 * Returns a list of all currently registered sport packs.
 */
export function listSports(): SportPack[] {
  return Array.from(sportsMap.values());
}

/**
 * Retrieves a sport pack by its ID, falling back to the default sport if not found.
 *
 * @param sportId - The sport ID to look up (optional)
 * @returns The matching SportPack, or the default Billiards pack
 */
export function getSport(sportId?: string | null): SportPack {
  if (sportId && sportsMap.has(sportId)) {
    return sportsMap.get(sportId)!;
  }
  return sportsMap.get(DEFAULT_SPORT_ID) ?? billiardsSportPack;
}

/**
 * Returns the default fallback Sport Pack.
 */
export function getDefaultSport(): SportPack {
  return getSport(DEFAULT_SPORT_ID);
}

// Pre-register default built-in sports
registerSport(billiardsSportPack);
