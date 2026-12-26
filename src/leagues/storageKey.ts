/**
 * @file storageKey.ts
 * @description Channel-namespaced Dexie storage key helpers for multi-league isolation.
 * Prevents fixture ID collisions (e.g. `W1-T1` in two different venue leagues)
 * while preserving backward compatibility for legacy un-prefixed `champs-billiards-8ball` rows.
 */

import { CHAMPS_LEAGUE_DEFAULT_CHANNEL } from '../services/syncChannel';

/**
 * Builds a channel-namespaced Dexie primary key (`${channelId}:${fixtureOrId}`).
 * Avoids double-prefixing if the key already starts with `${channelId}:`.
 */
export function getNamespacedSheetKey(channelId: string, fixtureOrId: string): string {
  const cleanChannel = (channelId || CHAMPS_LEAGUE_DEFAULT_CHANNEL).trim();
  const cleanId = fixtureOrId.trim();
  if (cleanId.startsWith(`${cleanChannel}:`)) return cleanId;
  return `${cleanChannel}:${cleanId}`;
}

/**
 * Returns `true` if a stored Dexie sheet belongs to the requested channel.
 * Legacy rows without a `channelId` are treated as belonging to the default Champ's channel.
 */
export function sheetBelongsToChannel(
  sheet: { id?: string; channelId?: string } | null | undefined,
  channelId: string,
): boolean {
  if (!sheet) return false;
  const cleanChannel = (channelId || CHAMPS_LEAGUE_DEFAULT_CHANNEL).trim();
  if (sheet.channelId) {
    return sheet.channelId === cleanChannel;
  }
  if (sheet.id && sheet.id.includes(':')) {
    return sheet.id.startsWith(`${cleanChannel}:`);
  }
  return cleanChannel === CHAMPS_LEAGUE_DEFAULT_CHANNEL;
}
