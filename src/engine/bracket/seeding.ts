/**
 * @file seeding.ts
 * @description Tournament seeding and bracket slot allocation algorithms.
 * Implements classical binary fold distribution (serpentine seeding) to ensure
 * optimal competitive balance: top seeds are placed such that Seed 1 and Seed 2
 * cannot meet until the championship match.
 */

import type { Player, MatchParticipant } from '../../types/bracket';
import { logger } from '../../utils/logger';

/**
 * Calculates the nearest power of 2 greater than or equal to the participant count.
 * Standard knockout brackets require a power-of-2 size (4, 8, 16, 32, 64, 128).
 *
 * @param count - Total number of enrolled players
 * @returns The bracket size as a power of 2 (minimum 4)
 *
 * @example
 * calculateBracketSize(6) // returns 8 (requires 2 byes)
 * calculateBracketSize(8) // returns 8 (no byes)
 * calculateBracketSize(9) // returns 16 (requires 7 byes)
 */
export function calculateBracketSize(count: number): number {
  if (count <= 2) return 2;
  // Calculate next power of 2: 2^(ceil(log2(count)))
  const power = Math.ceil(Math.log2(count));
  // We clamp minimum bracket size to 4 for tournament structure
  return Math.max(4, Math.pow(2, power));
}

/**
 * Generates the canonical tournament seed positions using recursive binary folding.
 *
 * Physics/Tournament Rationale:
 * In a fair tournament, Seed 1 should play the lowest seed (e.g., 16 in a 16-player draw),
 * Seed 2 should play the second-lowest (15), and Seed 1 & Seed 2 should be in opposite
 * halves of the bracket tree so they can only face each other in the Championship.
 *
 * @param size - The power-of-2 bracket size (e.g. 4, 8, 16, 32)
 * @returns Array of seed numbers in order of bracket pairing
 *
 * @example
 * getBracketSeeds(4) // [1, 4, 3, 2] -> Match 1: 1 vs 4, Match 2: 3 vs 2
 * getBracketSeeds(8) // [1, 8, 4, 5, 2, 7, 3, 6]
 */
export function getBracketSeeds(size: number): number[] {
  if (size <= 1) return [1];

  let seeds = [1, 2];

  while (seeds.length < size) {
    const nextSize = seeds.length * 2;
    const nextSeeds: number[] = [];

    // Each seed S is paired with (nextSize + 1 - S)
    for (const seed of seeds) {
      nextSeeds.push(seed);
      nextSeeds.push(nextSize + 1 - seed);
    }

    seeds = nextSeeds;
  }

  return seeds;
}

/**
 * Sorts and assigns seeds to a list of players.
 * If players do not have pre-assigned seeds, they can be seeded by FargoRate
 * (highest rating = seed 1) or alphabetically / random draw.
 *
 * @param players - Array of players to seed
 * @returns New array of players with numeric seeds 1 through N
 */
export function seedPlayers(players: Player[]): Player[] {
  // Clone to maintain immutability and prevent unintended side effects
  const sorted = [...players];

  // Sort criteria:
  // 1. Explicit seed if provided
  // 2. FargoRate rating (higher is better in cue sports)
  // 3. Alphabetical by name as fallback
  sorted.sort((a, b) => {
    if (a.seed !== undefined && b.seed !== undefined) {
      return a.seed - b.seed;
    }
    if (a.fargoRate !== undefined && b.fargoRate !== undefined) {
      return b.fargoRate - a.fargoRate;
    }
    return a.name.localeCompare(b.name);
  });

  // Assign 1-indexed sequential seed numbers
  return sorted.map((player, index) => ({
    ...player,
    seed: index + 1,
  }));
}

/**
 * Maps seeded players and BYEs into initial Round 1 match participant slots.
 * Top-seeded players receive byes when the player count is less than bracket size.
 *
 * @param seededPlayers - Seeded list of players (seeds 1 to N)
 * @param bracketSize - Power of 2 bracket size (e.g. 8, 16)
 * @param defaultRace - Target race to games/racks
 * @returns Array of paired [player1Slot, player2Slot] for Round 1
 */
export function pairRound1Slots(
  seededPlayers: Player[],
  bracketSize: number,
  defaultRace: number
): Array<{ slot1: MatchParticipant; slot2: MatchParticipant }> {
  const seedOrder = getBracketSeeds(bracketSize);
  const playerMap = new Map<number, Player>();

  for (const player of seededPlayers) {
    if (player.seed) {
      playerMap.set(player.seed, player);
    }
  }

  const pairings: Array<{ slot1: MatchParticipant; slot2: MatchParticipant }> = [];

  // Pair consecutive seeds in the canonical order (0 with 1, 2 with 3, etc.)
  for (let i = 0; i < seedOrder.length; i += 2) {
    const seed1 = seedOrder[i];
    const seed2 = seedOrder[i + 1];

    const player1 = playerMap.get(seed1) ?? null;
    const player2 = playerMap.get(seed2) ?? null;

    const isBye1 = !player1;
    const isBye2 = !player2;

    logger.debug(`Round 1 Pairing: Seed ${seed1} (${player1?.name ?? 'BYE'}) vs Seed ${seed2} (${player2?.name ?? 'BYE'})`);

    const slot1: MatchParticipant = {
      player: player1,
      score: 0,
      raceTo: defaultRace,
      isWinner: false,
      isBye: isBye1,
    };

    const slot2: MatchParticipant = {
      player: player2,
      score: 0,
      raceTo: defaultRace,
      isWinner: false,
      isBye: isBye2,
    };

    // If one player has a BYE, the other player is automatically the winner of Round 1
    if (isBye2 && player1) {
      slot1.isWinner = true;
    } else if (isBye1 && player2) {
      slot2.isWinner = true;
    }

    pairings.push({ slot1, slot2 });
  }

  return pairings;
}

/**
 * Performs a random Fisher-Yates blind draw shuffle on a list of players.
 * Used for unrated bar tournaments where participants draw chips or cards from a hat.
 *
 * @param players - Array of players to randomize
 * @returns New array of players in randomized order with updated seed numbers 1..N
 */
export function shufflePlayers(players: Player[]): Player[] {
  const shuffled = [...players];

  // Fisher-Yates shuffle algorithm
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = temp;
  }

  // Re-assign seeds 1..N based on random draw order
  return shuffled.map((player, index) => ({
    ...player,
    seed: index + 1,
  }));
}

/**
 * Parses a bulk sign-up list pasted from a notepad, text message, or napkin.
 * Supports line-separated names, comma-separated names, and optional rating tags.
 *
 * @param rawText - Raw pasted text string
 * @returns Parsed player array with unique IDs and sequential seeds
 *
 * @example
 * parseRosterText("Shane Van Boening\nJoshua Filler\nBig Dave")
 */
export function parseRosterText(rawText: string): Player[] {
  if (!rawText.trim()) return [];

  // Split by newlines, or semicolons
  const lines = rawText.split(/[\r\n;]+/);
  const parsedPlayers: Player[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Remove leading numbering like "1. ", "1) ", or "#1 "
    const cleanLine = trimmed.replace(/^(\d+[\.\)]\s*|#\d+\s*)/, '').trim();
    if (!cleanLine) continue;

    // Check if line contains a comma (e.g. "Dave, 550" or "Mike, SL 5")
    let name = cleanLine;
    let fargoRate: number | undefined = undefined;
    let skillLevel: number | undefined = undefined;

    if (cleanLine.includes(',')) {
      const parts = cleanLine.split(',').map((p) => p.trim());
      name = parts[0];
      const secondPart = parts[1];

      if (/^\d{3}$/.test(secondPart)) {
        // 3-digit number is typically a FargoRate (e.g. 550)
        fargoRate = parseInt(secondPart, 10);
      } else if (/^(SL\s*)?[2-7]$/i.test(secondPart)) {
        // APA Skill Level (e.g. "SL 5" or "5")
        const slNum = secondPart.replace(/SL\s*/i, '');
        skillLevel = parseInt(slNum, 10);
      }
    }

    parsedPlayers.push({
      id: `p-${Date.now()}-${parsedPlayers.length + 1}-${Math.floor(Math.random() * 1000)}`,
      name,
      fargoRate,
      skillLevel,
      seed: parsedPlayers.length + 1,
    });
  }

  return parsedPlayers;
}

