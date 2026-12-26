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

import { i18n, t, type StrictTranslate } from '../../i18n';

/**
 * Resolves the FargoRate descriptive skill tier based on the player's numerical rating.
 *
 * @param rating - Numerical Fargo rating (typically 200 - 850)
 * @param translate - Optional translation function for reactive UI updates
 * @returns Descriptive skill tier name
 */
export function formatFargoTier(rating: number, translate: StrictTranslate = t): string {
  if (rating >= 750) return translate('swarm.formatting.tierGrandmaster');
  if (rating >= 675) return translate('swarm.formatting.tierMaster');
  if (rating >= 575) return translate('swarm.formatting.tierAdvanced');
  if (rating >= 475) return translate('swarm.formatting.tierIntermediate');
  return translate('swarm.formatting.tierNovice');
}

/**
 * Formats a numerical USD dollar amount into a standard localized currency string.
 *
 * @param amount - Dollar amount in USD
 * @returns Formatted currency string (e.g. "$1,250")
 */
export function formatUsd(amount: number): string {
  const localeTag = i18n.global.locale.value === 'es' ? 'es-US' : 'en-US';
  return new Intl.NumberFormat(localeTag, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats millisecond duration into an easy-to-read "Xm Ys" string for poolside display.
 *
 * @param ms - Duration in milliseconds
 * @param translate - Optional translation function for reactive UI updates
 * @returns Formatted duration string (e.g. "45m 12s")
 */
export function formatDurationMs(ms: number, translate: StrictTranslate = t): string {
  if (!Number.isFinite(ms) || ms < 0) {
    return translate('swarm.formatting.duration', { minutes: 0, seconds: 0 });
  }
  const totalSec = Math.round(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return translate('swarm.formatting.duration', { minutes, seconds });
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
 * @param translate - Optional translation function for reactive UI updates
 * @returns Human-readable stamina fatigue status
 */
export function formatStaminaStatus(stamina: number, translate: StrictTranslate = t): string {
  if (stamina < 0.3) return translate('swarm.formatting.staminaLow');
  if (stamina < 0.7) return translate('swarm.formatting.staminaMild');
  return translate('swarm.formatting.staminaPeak');
}

/**
 * Interprets a player agent's psychological tilt level and returns composure status.
 *
 * @param tilt - Normalized psychological tilt float [0.0 - 1.0]
 * @param translate - Optional translation function for reactive UI updates
 * @returns Composure description for the player
 */
export function formatTiltStatus(tilt: number, translate: StrictTranslate = t): string {
  if (tilt > 0.6) return translate('swarm.formatting.tiltHigh');
  if (tilt > 0.3) return translate('swarm.formatting.tiltMid');
  return translate('swarm.formatting.tiltCalm');
}

/**
 * Formats table size dimension codes into standard pool hall vernacular.
 *
 * @param size - Raw table size key ('7ft', '8ft', '9ft', '10ft')
 * @param translate - Optional translation function for reactive UI updates
 * @returns Display string (e.g. "9ft Tournament")
 */
export function formatTableSize(size: string, translate: StrictTranslate = t): string {
  switch (size) {
    case '7ft':
      return translate('swarm.formatting.table7ft');
    case '8ft':
      return translate('swarm.formatting.table8ft');
    case '9ft':
      return translate('swarm.formatting.table9ft');
    case '10ft':
      return translate('swarm.formatting.table10ft');
    default:
      return translate('swarm.formatting.tableDefault', { size });
  }
}

/**
 * Translates a Swarm entity type identifier via `swarm.entityTypes.*`.
 *
 * @param entityType - Raw entity type key (`'PLAYER'`, `'TABLE'`)
 * @param translate - Optional translation function for reactive UI updates
 * @returns Localized entity type label
 */
export function formatSwarmEntityType(entityType: string, translate: StrictTranslate = t): string {
  switch (entityType) {
    case 'PLAYER': return translate('swarm.entityTypes.PLAYER');
    case 'TABLE': return translate('swarm.entityTypes.TABLE');
    default: return entityType;
  }
}

/**
 * Translates a Swarm agent role via `swarm.roles.*`.
 *
 * @param role - Raw agent role identifier
 * @param translate - Optional translation function for reactive UI updates
 * @returns Localized role label
 */
export function formatSwarmRole(role: string, translate: StrictTranslate = t): string {
  switch (role) {
    case 'PLAYER': return translate('swarm.roles.PLAYER');
    case 'CAPTAIN': return translate('swarm.roles.CAPTAIN');
    case 'DIRECTOR': return translate('swarm.roles.DIRECTOR');
    case 'VENUE_OPERATOR': return translate('swarm.roles.VENUE_OPERATOR');
    case 'SPECTATOR': return translate('swarm.roles.SPECTATOR');
    case 'REFEREE': return translate('swarm.roles.REFEREE');
    default: return role;
  }
}

/**
 * Translates a Swarm simulation, agent, or table status via `swarm.statuses.*`.
 *
 * @param status - Raw status key
 * @param translate - Optional translation function for reactive UI updates
 * @returns Localized status label
 */
export function formatSwarmStatus(status: string, translate: StrictTranslate = t): string {
  switch (status) {
    case 'WAITING': return translate('swarm.statuses.WAITING');
    case 'PLAYING': return translate('swarm.statuses.PLAYING');
    case 'IDLE': return translate('swarm.statuses.IDLE');
    case 'ACTIVE': return translate('swarm.statuses.ACTIVE');
    case 'COMPLETED': return translate('swarm.statuses.COMPLETED');
    case 'OPEN': return translate('swarm.statuses.OPEN');
    case 'AVAILABLE': return translate('swarm.statuses.AVAILABLE');
    case 'IN_MATCH': return translate('swarm.statuses.IN_MATCH');
    case 'WARMUP': return translate('swarm.statuses.WARMUP');
    case 'RESERVED': return translate('swarm.statuses.RESERVED');
    case 'MAINTENANCE': return translate('swarm.statuses.MAINTENANCE');
    case 'RUNNING': return translate('swarm.statuses.RUNNING');
    case 'PAUSED': return translate('swarm.statuses.PAUSED');
    case 'SUSPENDED': return translate('swarm.statuses.SUSPENDED');
    case 'FATIGUED': return translate('swarm.statuses.FATIGUED');
    case 'TERMINATED': return translate('swarm.statuses.TERMINATED');
    default: return status;
  }
}
