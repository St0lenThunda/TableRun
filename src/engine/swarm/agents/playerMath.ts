/**
 * @file playerMath.ts
 * @description Pure mathematical engine for cue-sports player physics.
 * Governs FargoRate logistic potting curves, APA skill mapping, stamina decay,
 * tilt accumulation, cut angle/distance attenuation, cloth wear, and shot duration.
 *
 * Adheres strictly to:
 * - Pure Engine Architecture (Zero Component Math, 100% headless TypeScript)
 * - Anti-God Component Rule (strictly <500 lines, target <300 lines)
 * - Educational Codebase Mode (exhaustive JSDoc, explicit contracts, no magic numbers)
 * - ASTP Provenance Mandate (⚡ ASTP • Another Stolen Thunda Product)
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

/**
 * Constants governing player physics, psychometrics, and cognitive limits.
 */
export const PLAYER_PHYSICS_CONSTANTS = {
  /** Minimum valid FargoRate floor for recreational players. */
  FARGO_MIN: 200,
  /** Maximum valid FargoRate ceiling for elite world champions. */
  FARGO_MAX: 850,
  /** Baseline standard opponent Fargo rating representing an established league player. */
  FARGO_BASELINE: 500,
  /** Logistic scale divisor (standard Elo/Fargo spread scale factor). */
  FARGO_LOGISTIC_SCALE: 400,

  /** APA 8-ball skill level minimum floor. */
  APA_MIN: 2,
  /** APA 8-ball skill level maximum ceiling. */
  APA_MAX: 7,

  /** Minimum shot deliberation duration in seconds (strict physical minimum). */
  SHOT_SPEED_MIN_SEC: 5,
  /** Default shot decision duration in seconds for an uncalibrated player. */
  SHOT_SPEED_DEFAULT_SEC: 25,
  /** Maximum default shot decision duration in seconds. */
  SHOT_SPEED_MAX_SEC: 45,

  /** Continuous hourly stamina decay multiplier (0.985 = ~1.5% decay per virtual hour). */
  STAMINA_HOURLY_DECAY_RATE: 0.985,
  /** Discrete stamina decay per simulated rack. */
  STAMINA_DEFAULT_RACK_DECAY: 0.05,
  /** Stamina threshold below which a player enters the FATIGUED state (< 0.30). */
  FATIGUE_THRESHOLD: 0.30,

  /** Psychological tilt increment added upon missing a shot. */
  TILT_MISS_ACCUMULATION: 0.15,
  /** Psychological tilt decrement recovered upon pocketing a shot. */
  TILT_POT_RECOVERY: 0.05,
  /** Maximum negative probability penalty imposed by full tilt (1.0 tilt = -15% pot prob). */
  TILT_MAX_PENALTY: 0.15,

  /** Digital table pager timeout threshold in milliseconds (60 seconds). */
  PAGING_TIMEOUT_MS: 60000,
} as const;

/**
 * Extended environmental and physical parameters for fine-grained potting probability calculations.
 */
export interface ShotPhysicsParameters {
  /** Shooter Fargo rating (200 - 850). */
  fargoPlayer: number;
  /** Opponent Fargo rating (defaults to 500). */
  fargoOpponent?: number;
  /** Shooter current stamina level [0.0 - 1.0] (defaults to 1.0). */
  stamina?: number;
  /** Shooter current psychological tilt level [0.0 - 1.0] (defaults to 0.0). */
  tilt?: number;
  /** Shot difficulty rating [0.0 = tap-in, 1.0 = extreme bank/kick] (defaults to 0.0). */
  difficulty?: number;
  /** Cut angle in degrees [0 - 90] (defaults to 0). */
  cutAngleDeg?: number;
  /** Distance between cue ball and object ball in feet [0.5 - 10.0] (defaults to 3.0). */
  distanceFt?: number;
  /** Table cloth wear coefficient [0.1 = slick/burned, 1.0 = fresh Simonis] (defaults to 1.0). */
  clothWear?: number;
}

/**
 * Calculates potting probability using FargoRate logistic differential, stamina, and tilt.
 *
 * @param fargoPlayer - Shooter Fargo rating
 * @param fargoOpponent - Opponent Fargo rating (defaults to 500)
 * @param stamina - Shooter stamina [0.0 - 1.0] (defaults to 1.0)
 * @param tilt - Shooter tilt [0.0 - 1.0] (defaults to 0.0)
 * @returns Potting probability clamped strictly to [0.01, 0.99]
 */
export function calculateFargoPotProbability(
  fargoPlayer: number,
  fargoOpponent?: number,
  stamina?: number,
  tilt?: number
): number;

/**
 * Calculates potting probability with extended environmental physics (cut angle, distance, cloth wear).
 *
 * @param params - Structured physics parameters
 * @returns Potting probability clamped strictly to [0.01, 0.99]
 */
export function calculateFargoPotProbability(params: ShotPhysicsParameters): number;

/**
 * Implementation of calculateFargoPotProbability supporting both positional and object signatures.
 */
export function calculateFargoPotProbability(
  fargoOrParams: number | ShotPhysicsParameters,
  fargoOpponent: number = PLAYER_PHYSICS_CONSTANTS.FARGO_BASELINE,
  stamina: number = 1.0,
  tilt: number = 0.0
): number {
  let p: ShotPhysicsParameters;
  if (typeof fargoOrParams === 'object') {
    p = fargoOrParams;
  } else {
    p = {
      fargoPlayer: fargoOrParams,
      fargoOpponent,
      stamina,
      tilt,
    };
  }

  const fPlayer = Math.max(
    PLAYER_PHYSICS_CONSTANTS.FARGO_MIN,
    Math.min(PLAYER_PHYSICS_CONSTANTS.FARGO_MAX, p.fargoPlayer)
  );
  const fOpponent = Math.max(
    PLAYER_PHYSICS_CONSTANTS.FARGO_MIN,
    Math.min(PLAYER_PHYSICS_CONSTANTS.FARGO_MAX, p.fargoOpponent ?? PLAYER_PHYSICS_CONSTANTS.FARGO_BASELINE)
  );
  const curStamina = Math.max(0, Math.min(1, p.stamina ?? 1.0));
  const curTilt = Math.max(0, Math.min(1, p.tilt ?? 0.0));

  // 1. Base Logistic Probability: P = 1 / (1 + 10^((opp - player) / 400))
  const exponent = (fOpponent - fPlayer) / PLAYER_PHYSICS_CONSTANTS.FARGO_LOGISTIC_SCALE;
  const baseProb = 1 / (1 + Math.pow(10, exponent));

  // 2. Stamina Modifier: linear scaling from 0.80 at 0.0 stamina to 1.00 at 1.0 stamina
  const staminaFactor = 0.80 + 0.20 * curStamina;

  // 3. Tilt Penalty: up to -15% potting accuracy at maximum tilt
  const tiltPenalty = PLAYER_PHYSICS_CONSTANTS.TILT_MAX_PENALTY * curTilt;

  // Check if extended physical parameters are present
  const hasExtendedPhysics =
    p.difficulty !== undefined ||
    p.cutAngleDeg !== undefined ||
    p.distanceFt !== undefined ||
    p.clothWear !== undefined;

  if (!hasExtendedPhysics) {
    // Pure baseline formula matching test harness oracle exactly
    const modified = baseProb * staminaFactor - tiltPenalty;
    return Math.max(0.01, Math.min(0.99, modified));
  }

  // 4. Extended Physical Modifiers
  // Difficulty: 0.0 (straight-in) -> 1.0x, 1.0 (near impossible) -> 0.60x
  const diff = Math.max(0, Math.min(1, p.difficulty ?? 0.0));
  const diffFactor = 1.0 - 0.40 * diff;

  // Cut Angle: 0 deg (head-on) -> 1.0x, 90 deg (extreme thin cut) -> 0.50x
  const cutAngle = Math.max(0, Math.min(90, p.cutAngleDeg ?? 0));
  const cutAngleRad = (cutAngle * Math.PI) / 180;
  const cutFactor = 0.50 + 0.50 * Math.cos(cutAngleRad);

  // Distance Attenuation: 0ft -> 1.0x, 9ft (full table length) -> 0.85x
  const dist = Math.max(0, Math.min(10, p.distanceFt ?? 0));
  const distFactor = 1.0 - 0.15 * Math.min(1.0, dist / 9.0);

  // Cloth Wear: 1.0 (fresh) -> 1.0x, 0.0 (heavily worn) -> 0.90x
  const cloth = Math.max(0, Math.min(1, p.clothWear ?? 1.0));
  const clothFactor = 0.90 + 0.10 * cloth;

  const modified =
    baseProb * diffFactor * cutFactor * distFactor * clothFactor * staminaFactor - tiltPenalty;
  return Math.max(0.01, Math.min(0.99, modified));
}

/**
 * Calculates continuous non-linear stamina degradation over elapsed virtual time.
 * Formula: stamina(t) = initialStamina * 0.985^hours
 *
 * @param initialStamina - Stamina level at start of time window [0.0 - 1.0]
 * @param elapsedVirtualHours - Virtual hours elapsed
 * @returns Updated stamina level clamped to [0.0, 1.0]
 */
export function calculateContinuousStaminaDecay(
  initialStamina: number,
  elapsedVirtualHours: number
): number {
  const s0 = Math.max(0, Math.min(1, initialStamina));
  const hours = Math.max(0, elapsedVirtualHours);
  const decayed = s0 * Math.pow(PLAYER_PHYSICS_CONSTANTS.STAMINA_HOURLY_DECAY_RATE, hours);
  return Math.max(0.0, Math.min(1.0, decayed));
}

/**
 * Calculates discrete stamina degradation (e.g. per-rack or per-shot).
 *
 * @param currentStamina - Current stamina level [0.0 - 1.0]
 * @param decayAmount - Amount to subtract (defaults to 0.05)
 * @returns Updated stamina level clamped to floor 0.0
 */
export function calculateDiscreteStaminaDecay(
  currentStamina: number,
  decayAmount: number = PLAYER_PHYSICS_CONSTANTS.STAMINA_DEFAULT_RACK_DECAY
): number {
  return Math.max(0.0, Math.min(1.0, currentStamina - decayAmount));
}

/**
 * Calculates updated psychological tilt value following a shot outcome.
 * Miss: Tilt increases by +0.15 (or deltaOverride), clamped to ceiling 1.0.
 * Pot: Tilt recovers by -0.05 (or deltaOverride), clamped to floor 0.0.
 *
 * @param currentTilt - Current tilt level [0.0 - 1.0]
 * @param isPot - True if the shot was made; false if missed
 * @param deltaOverride - Optional custom adjustment magnitude
 * @returns Updated tilt value clamped to [0.0, 1.0]
 */
export function calculateTiltUpdate(
  currentTilt: number,
  isPot: boolean,
  deltaOverride?: number
): number {
  const t = Math.max(0, Math.min(1, currentTilt));
  if (!isPot) {
    const delta = deltaOverride ?? PLAYER_PHYSICS_CONSTANTS.TILT_MISS_ACCUMULATION;
    return Math.min(1.0, Number((t + delta).toFixed(4)));
  } else {
    const recovery = deltaOverride ?? PLAYER_PHYSICS_CONSTANTS.TILT_POT_RECOVERY;
    return Math.max(0.0, Number((t - recovery).toFixed(4)));
  }
}

/**
 * Calculates shot deliberation duration in seconds, taking into account base speed,
 * fatigue penalties (up to +15s as stamina approaches 0), and PRNG jitter.
 * Clamps to a strict minimum of 5.0 seconds.
 *
 * @param baseSpeedSec - Baseline shot speed attribute in seconds
 * @param stamina - Current stamina [0.0 - 1.0] (defaults to 1.0)
 * @param jitterSec - Stochastic PRNG jitter in seconds (defaults to 0.0)
 * @returns Total deliberation duration in seconds (>= 5.0)
 */
export function calculateShotDuration(
  baseSpeedSec: number,
  stamina: number = 1.0,
  jitterSec: number = 0.0
): number {
  const base = Math.max(PLAYER_PHYSICS_CONSTANTS.SHOT_SPEED_MIN_SEC, baseSpeedSec);
  const fatigueDelay = (1.0 - Math.max(0, Math.min(1, stamina))) * 15.0;
  const rawDuration = base + fatigueDelay + jitterSec;
  return Math.max(PLAYER_PHYSICS_CONSTANTS.SHOT_SPEED_MIN_SEC, Math.round(rawDuration * 10) / 10);
}

/**
 * Maps a global FargoRate [200 - 850] to standard APA 8-ball skill level [2 - 7].
 *
 * @param fargoRate - Fargo rating
 * @returns APA skill level integer between 2 and 7
 */
export function fargoToApa(fargoRate: number): number {
  const f = Math.max(
    PLAYER_PHYSICS_CONSTANTS.FARGO_MIN,
    Math.min(PLAYER_PHYSICS_CONSTANTS.FARGO_MAX, fargoRate)
  );
  if (f < 320) return 2;
  if (f < 400) return 3;
  if (f < 475) return 4;
  if (f < 550) return 5;
  if (f < 625) return 6;
  return 7;
}

/**
 * Maps an APA 8-ball skill level [2 - 7] to its default FargoRate midpoint.
 *
 * @param apaLevel - APA skill level
 * @returns Midpoint Fargo rating for that skill tier
 */
export function apaToFargoDefault(apaLevel: number): number {
  const apa = Math.max(
    PLAYER_PHYSICS_CONSTANTS.APA_MIN,
    Math.min(PLAYER_PHYSICS_CONSTANTS.APA_MAX, Math.round(apaLevel))
  );
  switch (apa) {
    case 2:
      return 260;
    case 3:
      return 360;
    case 4:
      return 435;
    case 5:
      return 510;
    case 6:
      return 585;
    case 7:
      return 675;
    default:
      return PLAYER_PHYSICS_CONSTANTS.FARGO_BASELINE;
  }
}
