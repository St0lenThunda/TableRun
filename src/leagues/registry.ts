/**
 * @file registry.ts
 * @description Central plug-and-play registry for LeagueRuleKit definitions.
 */

import type { LeagueRuleKit } from './types';
import { BUILT_IN_LEAGUE_KITS, CHAMPS_8BALL_10PT_KIT } from './kits/builtInKits';

const kitRegistry = new Map<string, LeagueRuleKit>();

for (const kit of BUILT_IN_LEAGUE_KITS) {
  kitRegistry.set(kit.id, kit);
}

/** Registers or replaces a LeagueRuleKit in the runtime registry. */
export function registerLeagueKit(kit: LeagueRuleKit): void {
  kitRegistry.set(kit.id, kit);
}

/** Looks up a LeagueRuleKit by ID, falling back to Champ's 8-Ball Kit when missing. */
export function getLeagueKit(kitId: string): LeagueRuleKit {
  return kitRegistry.get(kitId) ?? CHAMPS_8BALL_10PT_KIT;
}

/** Returns true if a kit ID is explicitly registered. */
export function hasLeagueKit(kitId: string): boolean {
  return kitRegistry.has(kitId);
}

/** Lists all available LeagueRuleKits for the New League Wizard and store selectors. */
export function listLeagueKits(): LeagueRuleKit[] {
  return Array.from(kitRegistry.values());
}

/** Returns the default LeagueRuleKit. */
export function getDefaultLeagueKit(): LeagueRuleKit {
  return CHAMPS_8BALL_10PT_KIT;
}
