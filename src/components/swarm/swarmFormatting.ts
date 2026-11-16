/**
 * ⚡ ASTP • Another Stolen Thunda Product
 * File: src/components/swarm/swarmFormatting.ts
 * Description: Pure presentation and formatting helpers for Swarm UI.
 *
 * Adheres to:
 * - Pure Engine Architecture (Zero Component Math: formatting only)
 * - Educational JSDoc on all exports
 * - Type Safety (Zero 'any', explicit return types)
 */

/**
 * Resolves the FargoRate descriptive skill tier based on the player's numerical rating.
 *
 * @param rating - Numerical Fargo rating (typically 200 - 850)
 * @returns Descriptive skill tier name
 */
export function formatFargoTier(rating: number): string {
  if (rating >= 750) return 'Grandmaster';
  if (rating >= 675) return 'Master';
  if (rating >= 575) return 'Advanced';
  if (rating >= 475) return 'Intermediate';
  return 'Novice';
}

/**
 * Formats a numerical USD dollar amount into a standard localized currency string.
 *
 * @param amount - Dollar amount in USD
 * @returns Formatted currency string (e.g. "$1,250")
 */
export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats millisecond duration into an easy-to-read "Xm Ys" string for poolside display.
 *
 * @param ms - Duration in milliseconds
 * @returns Formatted duration string (e.g. "45m 12s")
 */
export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0m 0s';
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${s}s`;
}

/**
 * Formats a floating-point ratio [0.0 - 1.0] into a whole-percentage string.
 *
 * @param val - Floating point ratio between 0.0 and 1.0
 * @returns Whole percentage string (e.g. "85%")
 */
export function formatPercentage(val: number): string {
  if (!Number.isFinite(val)) return '0%';
  return `${Math.round(val * 100)}%`;
}

/**
 * Interprets a player agent's stamina level and returns a human-readable operational status.
 *
 * @param stamina - Normalized stamina float [0.0 - 1.0]
 * @returns Human-readable stamina fatigue status
 */
export function formatStaminaStatus(stamina: number): string {
  if (stamina < 0.3) return 'Fatigue Impairment Active (-15% Pot Rate)';
  if (stamina < 0.7) return 'Mild Fatigue';
  return 'Peak Energy / Optimum Execution';
}

/**
 * Interprets a player agent's psychological tilt level and returns composure status.
 *
 * @param tilt - Normalized psychological tilt float [0.0 - 1.0]
 * @returns Composure description for the player
 */
export function formatTiltStatus(tilt: number): string {
  if (tilt > 0.6) return 'ON TILT (High Error & Miss Probability)';
  if (tilt > 0.3) return 'Pressurized / Deliberate Focus';
  return 'Composed & Balanced';
}

/**
 * Formats table size dimension codes into standard pool hall vernacular.
 *
 * @param size - Raw table size key ('7ft', '8ft', '9ft', '10ft')
 * @returns Display string (e.g. "9ft Tournament")
 */
export function formatTableSize(size: string): string {
  switch (size) {
    case '7ft':
      return '7ft Bar Box';
    case '8ft':
      return '8ft Pro-8';
    case '9ft':
      return '9ft Tournament';
    case '10ft':
      return '10ft Big Foot';
    default:
      return `${size} Regulation`;
  }
}
