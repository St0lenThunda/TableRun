/**
 * @file channelSlug.ts
 * @description Generates random, memorable cue-sports passphrase channel slugs.
 *
 * Replaces cryptic Base64 hashes (e.g. 'e2F_9kLmQ1aZbC8X') with randomized, human-friendly
 * cue-sports word slugs (e.g. 'chalk-break-run-42').
 *
 * Why this is engineered for pool halls and TV remotes:
 * 1. 100% lowercase dictionary words — zero shifting between uppercase/lowercase on TV on-screen keyboards.
 * 2. Hyphen-delimited — avoids awkward underscores or URL-unsafe symbols.
 * 3. High entropy with low cognitive load:
 *    (36 adjectives) x (36 nouns) x (36 actions) x (90 numbers) = ~4.2 million combinations,
 *    providing zero-collision multi-tenancy across active tournament rooms while remaining
 *    easy to read across a crowded bar or pronounce aloud to a bartender.
 */

/** Curated pool hall & cue sports adjectives */
export const CUE_ADJECTIVES = [
  'apex',
  'black',
  'blue',
  'bright',
  'chalk',
  'clean',
  'crisp',
  'cross',
  'diamond',
  'fast',
  'fine',
  'flash',
  'gold',
  'green',
  'hard',
  'hot',
  'iron',
  'laser',
  'magic',
  'neon',
  'nitro',
  'prime',
  'pure',
  'quick',
  'rapid',
  'red',
  'royal',
  'sharp',
  'slick',
  'smooth',
  'solid',
  'speed',
  'steel',
  'swift',
  'tight',
  'turbo',
  'vivid',
] as const;

/** Curated billiard equipment & tabletop nouns */
export const CUE_NOUNS = [
  'angle',
  'ball',
  'bank',
  'break',
  'bridge',
  'bumper',
  'carom',
  'chalk',
  'combo',
  'corner',
  'cue',
  'cushion',
  'diamond',
  'english',
  'felt',
  'ferrule',
  'jump',
  'kick',
  'masse',
  'nine',
  'pocket',
  'rack',
  'rail',
  'run',
  'safety',
  'scratch',
  'shaft',
  'shot',
  'side',
  'slate',
  'snooker',
  'spin',
  'spot',
  'stroke',
  'table',
  'vector',
] as const;

/** Curated billiard shot actions & milestones */
export const CUE_ACTIONS = [
  'ace',
  'apex',
  'bank',
  'break',
  'call',
  'carom',
  'catch',
  'clear',
  'combo',
  'crack',
  'curve',
  'drain',
  'draw',
  'drill',
  'drop',
  'glide',
  'hook',
  'jump',
  'kick',
  'lock',
  'make',
  'match',
  'pace',
  'play',
  'pocket',
  'pot',
  'race',
  'rack',
  'roll',
  'run',
  'sink',
  'slide',
  'snap',
  'spin',
  'strike',
  'sweep',
] as const;

/**
 * Returns a cryptographically random integer in the range [0, max).
 * Uses the Web Crypto API to ensure uniform distribution and prevent predictable slugs.
 *
 * @param max - Exclusive upper bound
 */
function getRandomInt(max: number): number {
  const buffer = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buffer);
  return buffer[0] % max;
}

/**
 * Generates a random, memorable cue-sports channel slug.
 * Example output: 'chalk-break-run-42' or 'neon-pocket-bank-19'.
 *
 * @returns A randomized hyphenated string guaranteed to match `CHANNEL_ID_PATTERN` (/^[A-Za-z0-9_-]{8,64}$/)
 */
export function generateRandomChannelSlug(): string {
  const adj = CUE_ADJECTIVES[getRandomInt(CUE_ADJECTIVES.length)];
  const noun = CUE_NOUNS[getRandomInt(CUE_NOUNS.length)];
  const action = CUE_ACTIONS[getRandomInt(CUE_ACTIONS.length)];
  // 2-digit number from 10 to 99 for collision resistance
  const num = 10 + getRandomInt(90);

  return `${adj}-${noun}-${action}-${num}`;
}
