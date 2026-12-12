/**
 * @file payoutCalculator.ts
 * @description Pure mathematical calculation engine for tournament financial payouts,
 * tiered prize distributions, cash bill rounding, placement mapping, and late-night chop agreements.
 */

import type {
  PayoutConfig,
  PayoutScheduleType,
  PayoutSummary,
  PayoutTier,
  ChopType,
  ChopAgreement,
} from '../../types/payout';
import type { Match, BracketFormat, Player } from '../../types/bracket';
import { getWinnersBracketStandings } from '../bracket/progression';

/**
 * Returns the default recommended payout schedule depth based on player count.
 *
 * @param playerCount - Total number of registered competitors
 * @returns Recommended PayoutScheduleType
 */
export function getDefaultScheduleType(playerCount: number): PayoutScheduleType {
  if (playerCount <= 8) return 'TOP_2';
  if (playerCount <= 16) return 'TOP_4';
  if (playerCount <= 32) return 'TOP_8';
  return 'TOP_16';
}

/**
 * Internal tier definition structure for schedule templates.
 */
interface ScheduleTierSpec {
  place: number;
  label: string;
  percentage: number;
  recipients: number;
}

/**
 * Returns the percentage breakdown for a given schedule template.
 *
 * @param scheduleType - The requested template (AUTO, TOP_2, TOP_4, etc.)
 * @param playerCount - Optional player count used when scheduleType is AUTO
 * @returns Array of ScheduleTierSpec
 */
export function getScheduleTierSpecs(
  scheduleType: PayoutScheduleType,
  playerCount: number = 8
): ScheduleTierSpec[] {
  const resolved = scheduleType === 'AUTO' ? getDefaultScheduleType(playerCount) : scheduleType;

  switch (resolved) {
    case 'TOP_2':
      return [
        { place: 1, label: '1st Place', percentage: 0.65, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.35, recipients: 1 },
      ];
    case 'TOP_3':
      return [
        { place: 1, label: '1st Place', percentage: 0.50, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.30, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.20, recipients: 1 },
      ];
    case 'TOP_4':
      return [
        { place: 1, label: '1st Place', percentage: 0.50, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.25, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.15, recipients: 1 },
        { place: 4, label: '4th Place', percentage: 0.10, recipients: 1 },
      ];
    case 'TOP_5':
      return [
        { place: 1, label: '1st Place', percentage: 0.42, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.25, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.15, recipients: 1 },
        { place: 4, label: '4th Place', percentage: 0.10, recipients: 1 },
        { place: 5, label: '5th Place', percentage: 0.08, recipients: 1 },
      ];
    case 'TOP_8':
      return [
        { place: 1, label: '1st Place', percentage: 0.40, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.25, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.15, recipients: 1 },
        { place: 4, label: '4th Place', percentage: 0.10, recipients: 1 },
        { place: 5, label: '5th / 6th Place', percentage: 0.10, recipients: 2 }, // 5% each
      ];
    case 'TOP_16':
      return [
        { place: 1, label: '1st Place', percentage: 0.35, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.20, recipients: 1 },
        { place: 3, label: '3rd Place', percentage: 0.12, recipients: 1 },
        { place: 4, label: '4th Place', percentage: 0.08, recipients: 1 },
        { place: 5, label: '5th / 6th Place', percentage: 0.10, recipients: 2 }, // 5% each
        { place: 7, label: '7th / 8th Place', percentage: 0.06, recipients: 2 }, // 3% each
        { place: 9, label: '9th – 12th Place', percentage: 0.09, recipients: 4 }, // 2.25% each
      ];
    default:
      return [
        { place: 1, label: '1st Place', percentage: 0.65, recipients: 1 },
        { place: 2, label: '2nd Place', percentage: 0.35, recipients: 1 },
      ];
  }
}

/**
 * Calculates the complete financial purse and tiered dollar distributions.
 * Automatically rounds payouts to match physical cash bills ($1, $5, or $10)
 * and resolves any breakage delta to 1st Place so the sum of prizes perfectly matches net purse.
 *
 * @param playerCount - Total number of registered players
 * @param config - Financial settings (entry fee, added cash, deductions, schedule)
 * @returns Complete PayoutSummary
 */
export function calculatePayoutPurse(playerCount: number, config: PayoutConfig): PayoutSummary {
  const safeCount = Math.max(0, playerCount);
  const grossEntryPot = safeCount * Math.max(0, config.entryFee);
  const addedMoney = safeCount > 0 ? Math.max(0, config.addedMoney) : 0;
  const greenFeeDeductions = safeCount * Math.max(0, config.venueGreenFeePerPlayer);
  const adminFeeDeductions = Math.round((grossEntryPot * Math.max(0, config.adminFeePercentage)) / 100);
  const totalDeductions = greenFeeDeductions + adminFeeDeductions;
  const netPrizePurse = Math.max(0, grossEntryPot + addedMoney - totalDeductions);

  const tierSpecs = getScheduleTierSpecs(config.scheduleType, safeCount);
  const roundIncrement = config.roundToBill || 5;

  if (netPrizePurse === 0 || tierSpecs.length === 0) {
    const emptyTiers: PayoutTier[] = tierSpecs.map((spec) => ({
      place: spec.place,
      placeLabel: spec.label,
      percentage: spec.percentage,
      totalTierAmount: 0,
      recipientCount: spec.recipients,
      payoutPerPlayer: 0,
      playerIds: [],
      playerNames: [],
      isDisbursed: false,
    }));

    return {
      playerCount: safeCount,
      grossEntryPot,
      addedMoney,
      greenFeeDeductions,
      adminFeeDeductions,
      totalDeductions,
      netPrizePurse: 0,
      tiers: emptyTiers,
      chopAgreement: null,
    };
  }

  // Calculate raw amounts per tier
  const rawTiers = tierSpecs.map((spec) => {
    const rawTotal = netPrizePurse * spec.percentage;
    // Round each individual recipient payout to the desired bill denomination
    const rawPerPlayer = rawTotal / spec.recipients;
    let roundedPerPlayer = Math.round(rawPerPlayer / roundIncrement) * roundIncrement;
    if (roundedPerPlayer === 0 && rawPerPlayer > 0 && roundIncrement === 1) {
      roundedPerPlayer = 1;
    }
    const roundedTotal = roundedPerPlayer * spec.recipients;
    return {
      spec,
      roundedPerPlayer,
      roundedTotal,
    };
  });

  // Calculate the breakage remainder (the difference between sum of rounded tiers and net purse)
  const sumOfRoundedTiers = rawTiers.reduce((acc, t) => acc + t.roundedTotal, 0);
  const breakageDelta = netPrizePurse - sumOfRoundedTiers;

  // Absorb breakage into 1st place so ledger balances to the exact dollar
  if (rawTiers.length > 0 && breakageDelta !== 0) {
    rawTiers[0].roundedTotal += breakageDelta;
    rawTiers[0].roundedPerPlayer += Math.round(breakageDelta / rawTiers[0].spec.recipients);
  }

  const tiers: PayoutTier[] = rawTiers.map(({ spec, roundedPerPlayer, roundedTotal }) => ({
    place: spec.place,
    placeLabel: spec.label,
    percentage: spec.percentage,
    totalTierAmount: Math.max(0, roundedTotal),
    recipientCount: spec.recipients,
    payoutPerPlayer: Math.max(0, roundedPerPlayer),
    playerIds: [],
    playerNames: [],
    isDisbursed: false,
  }));

  return {
    playerCount: safeCount,
    grossEntryPot,
    addedMoney,
    greenFeeDeductions,
    adminFeeDeductions,
    totalDeductions,
    netPrizePurse,
    tiers,
    chopAgreement: null,
  };
}

/**
 * Calculates a late-night tournament prize chop agreement.
 * Supports:
 * 1. EQUAL: Even split across all surviving players.
 * 2. POSITION_WEIGHTED: 2-player split weighted by bracket life (0-loss Winners champ gets 2/3 equity over base).
 *
 * @param remainingPurse - Total cash available to be divided
 * @param players - Surviving players participating in the split
 * @param chopType - EQUAL or POSITION_WEIGHTED
 * @param roundToBill - Cash rounding denomination ($1, $5, $10)
 * @returns ChopAgreement object
 */
export function calculateChop(
  remainingPurse: number,
  players: {
    playerId: string;
    playerName: string;
    bracketLife: 'WINNERS_CHAMP' | 'LOSERS_CHAMP' | 'ALIVE';
  }[],
  chopType: ChopType,
  roundToBill: 1 | 5 | 10 = 5
): ChopAgreement {
  const count = players.length;
  if (count === 0 || remainingPurse <= 0) {
    return {
      isActive: false,
      chopType,
      remainingPot: remainingPurse,
      players: [],
      timestamp: new Date().toISOString(),
    };
  }

  // 1. EQUAL CHOP
  if (chopType === 'EQUAL' || count < 2) {
    const rawEach = remainingPurse / count;
    const baseEach = Math.floor(remainingPurse / count / roundToBill) * roundToBill;
    let remainder = remainingPurse - baseEach * count;

    const resultPlayers = players.map((p) => {
      const bonus = remainder >= roundToBill ? roundToBill : (remainder > 0 ? remainder : 0);
      remainder -= bonus;
      return {
        ...p,
        calculatedAmount: rawEach,
        finalAmount: baseEach + bonus,
      };
    });

    return {
      isActive: true,
      chopType: 'EQUAL',
      remainingPot: remainingPurse,
      players: resultPlayers,
      timestamp: new Date().toISOString(),
    };
  }

  // 2. POSITION_WEIGHTED CHOP for >2 surviving players (undefeated Winners = 2x weight, 1-loss = 1x weight)
  if (count > 2) {
    const weights = players.map((p) => (p.bracketLife === 'WINNERS_CHAMP' ? 2 : 1));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    const rawAmounts = weights.map((w) => (remainingPurse * w) / totalWeight);
    const baseAmounts = rawAmounts.map((raw) => Math.floor(raw / roundToBill) * roundToBill);
    let remainder = remainingPurse - baseAmounts.reduce((sum, amt) => sum + amt, 0);

    const resultPlayers = players.map((p, idx) => {
      const bonus = remainder >= roundToBill ? roundToBill : (remainder > 0 ? remainder : 0);
      remainder -= bonus;
      return {
        ...p,
        calculatedAmount: rawAmounts[idx],
        finalAmount: baseAmounts[idx] + bonus,
      };
    });

    return {
      isActive: true,
      chopType: 'POSITION_WEIGHTED',
      remainingPot: remainingPurse,
      players: resultPlayers,
      timestamp: new Date().toISOString(),
    };
  }

  // 2. POSITION_WEIGHTED CHOP (Specifically for 2-player Double Elimination finals)
  const winnersChamp = players.find((p) => p.bracketLife === 'WINNERS_CHAMP') || players[0];
  const losersChamp = players.find((p) => p.bracketLife === 'LOSERS_CHAMP') || players[1];

  // In Double Elimination, 1st life is worth an equity premium (~60/40 or 2/3 delta spread)
  // Baseline: each gets 40% of the pot; the remaining 20% delta goes to the undefeated player
  const baseFraction = 0.38;
  const rawLosers = remainingPurse * baseFraction;
  const rawWinners = remainingPurse - rawLosers;

  const roundedLosers = Math.round(rawLosers / roundToBill) * roundToBill;
  const roundedWinners = remainingPurse - roundedLosers; // Exact balance

  return {
    isActive: true,
    chopType: 'POSITION_WEIGHTED',
    remainingPot: remainingPurse,
    players: [
      {
        ...winnersChamp,
        calculatedAmount: rawWinners,
        finalAmount: roundedWinners,
      },
      {
        ...losersChamp,
        calculatedAmount: rawLosers,
        finalAmount: roundedLosers,
      },
    ],
    timestamp: new Date().toISOString(),
  };
}

/**
 * Extracts verified finishing positions (1st, 2nd, 3rd, 4th, 5th/6th, etc.)
 * directly from completed matches in the bracket DAG.
 *
 * @param matches - Complete tournament match list
 * @param format - Tournament format (SINGLE_ELIMINATION or DOUBLE_ELIMINATION)
 * @returns Map of placement rank -> array of player objects
 */
export function extractPlacementsFromMatches(
  matches: Match[],
  format: BracketFormat
): Record<number, { id: string; name: string }[]> {
  const placements: Record<number, { id: string; name: string }[]> = {};

  if (!matches || matches.length === 0) return placements;

  if (format === 'DOUBLE_ELIMINATION') {
    // 1st & 2nd Place: Grand Finals (GF-1 and optional GF-RESET)
    const gf1 = matches.find((m) => m.code === 'GF-1');
    const gfReset = matches.find((m) => m.code === 'GF-RESET');

    if (gfReset && gfReset.status === 'COMPLETED' && gfReset.winnerId) {
      const winner = gfReset.player1.player?.id === gfReset.winnerId ? gfReset.player1.player : gfReset.player2.player;
      const loser = gfReset.player1.player?.id === gfReset.loserId ? gfReset.player1.player : gfReset.player2.player;
      if (winner) placements[1] = [{ id: winner.id, name: winner.name }];
      if (loser) placements[2] = [{ id: loser.id, name: loser.name }];
    } else if (gf1 && gf1.status === 'COMPLETED' && gf1.winnerId) {
      // If GF-1 completed and winner was player 1 (Winners Champ), tournament ended!
      if (!gfReset || gfReset.status !== 'IN_PROGRESS') {
        const winner = gf1.player1.player?.id === gf1.winnerId ? gf1.player1.player : gf1.player2.player;
        const loser = gf1.player1.player?.id === gf1.loserId ? gf1.player1.player : gf1.player2.player;
        if (winner) placements[1] = [{ id: winner.id, name: winner.name }];
        if (loser) placements[2] = [{ id: loser.id, name: loser.name }];
      }
    }

    const losersMatches = matches.filter((m) => m.bracketType === 'LOSERS');
    const maxLosersRound = losersMatches.reduce((max, m) => {
      const rNum = parseInt(m.code.replace(/^L(\d+)-.*$/, '$1'), 10) || 0;
      return Math.max(max, rNum);
    }, 0);

    // 3rd Place: Loser of Losers Finals (LF or final Losers round L{max}-M1)
    const lf = matches.find(
      (m) => m.code === 'LF' || (maxLosersRound > 0 && m.code === `L${maxLosersRound}-M1`),
    );
    if (lf && lf.status === 'COMPLETED' && lf.loserId) {
      const loser = lf.player1.player?.id === lf.loserId ? lf.player1.player : lf.player2.player;
      if (loser) placements[3] = [{ id: loser.id, name: loser.name }];
    }

    // 4th Place: Loser of the match feeding LF (penultimate Losers round)

    if (maxLosersRound > 1) {
      // The round immediately before LF (e.g. L4 in 8-player)
      const penultimateMatches = losersMatches.filter((m) => m.code.startsWith(`L${maxLosersRound - 1}-`));
      const fourthLoser = penultimateMatches.find((m) => m.status === 'COMPLETED' && m.loserId);
      if (fourthLoser) {
        const loser = fourthLoser.player1.player?.id === fourthLoser.loserId ? fourthLoser.player1.player : fourthLoser.player2.player;
        if (loser) placements[4] = [{ id: loser.id, name: loser.name }];
      }

      // 5th / 6th Place: Losers from round prior to penultimate (e.g. L3 in 8-player)
      if (maxLosersRound > 2) {
        const fifthRoundMatches = losersMatches.filter((m) => m.code.startsWith(`L${maxLosersRound - 2}-`));
        const fifthLosers: { id: string; name: string }[] = [];
        for (const m of fifthRoundMatches) {
          if (m.status === 'COMPLETED' && m.loserId) {
            const p = m.player1.player?.id === m.loserId ? m.player1.player : m.player2.player;
            if (p) fifthLosers.push({ id: p.id, name: p.name });
          }
        }
        if (fifthLosers.length > 0) placements[5] = fifthLosers;
      }
    }
  } else {
    // SINGLE ELIMINATION
    const finalMatch = matches.find((m) => !m.nextMatchId);
    if (finalMatch && finalMatch.status === 'COMPLETED' && finalMatch.winnerId) {
      const winner = finalMatch.player1.player?.id === finalMatch.winnerId ? finalMatch.player1.player : finalMatch.player2.player;
      const loser = finalMatch.player1.player?.id === finalMatch.loserId ? finalMatch.player1.player : finalMatch.player2.player;
      if (winner) placements[1] = [{ id: winner.id, name: winner.name }];
      if (loser) placements[2] = [{ id: loser.id, name: loser.name }];
    }

    // Semifinal losers take 3rd & 4th
    if (finalMatch) {
      const semis = matches.filter((m) => m.nextMatchId === finalMatch.id);
      const semiLosers: { id: string; name: string }[] = [];
      for (const m of semis) {
        if (m.status === 'COMPLETED' && m.loserId) {
          const p = m.player1.player?.id === m.loserId ? m.player1.player : m.player2.player;
          if (p) semiLosers.push({ id: p.id, name: p.name });
        }
      }
      if (semiLosers.length > 0) placements[3] = semiLosers;
    }
  }

  return placements;
}

/**
 * Fills empty payout tiers with current surviving bracket players ordered by position
 * (Winners standings first, then surviving Losers bracket players) so live Payouts
 * modals show active competitors before the final match concludes.
 */
export function assignProvisionalTierPlayers(
  tiers: PayoutTier[],
  matches: Match[],
  players: Player[],
  format: BracketFormat,
  verifiedPlacements: Record<number, { id: string; name: string }[]>,
): PayoutTier[] {
  const placedIds = new Set<string>();
  for (const list of Object.values(verifiedPlacements)) {
    for (const p of list) placedIds.add(p.id);
  }

  const lossCount = new Map<string, number>();
  for (const m of matches) {
    if (m.status !== 'COMPLETED' || !m.winnerId) continue;
    const p1 = m.player1.player?.id;
    const p2 = m.player2.player?.id;
    if (p1 && p1 !== m.winnerId) lossCount.set(p1, (lossCount.get(p1) ?? 0) + 1);
    if (p2 && p2 !== m.winnerId) lossCount.set(p2, (lossCount.get(p2) ?? 0) + 1);
  }

  const maxAllowedLosses = format === 'SINGLE_ELIMINATION' ? 0 : 1;
  const rankedPool: { id: string; name: string }[] = [];
  const seenInPool = new Set<string>(placedIds);

  for (const entry of getWinnersBracketStandings(matches, players)) {
    if (!seenInPool.has(entry.playerId)) {
      seenInPool.add(entry.playerId);
      rankedPool.push({ id: entry.playerId, name: entry.playerName });
    }
  }

  if (format === 'DOUBLE_ELIMINATION') {
    const losersRoundByPlayer = new Map<string, number>();
    for (const m of matches) {
      if (m.bracketType !== 'LOSERS') continue;
      for (const p of [m.player1.player, m.player2.player]) {
        if (!p || seenInPool.has(p.id)) continue;
        if ((lossCount.get(p.id) ?? 0) > maxAllowedLosses) continue;
        const prev = losersRoundByPlayer.get(p.id) ?? 0;
        if (m.round >= prev) losersRoundByPlayer.set(p.id, m.round);
      }
    }
    const playerMap = new Map(players.map((p) => [p.id, p]));
    const losersSorted = Array.from(losersRoundByPlayer.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => playerMap.get(id))
      .filter((p): p is Player => Boolean(p));
    for (const p of losersSorted) {
      seenInPool.add(p.id);
      rankedPool.push({ id: p.id, name: p.name });
    }
  }

  let cursor = 0;
  return tiers.map((tier) => {
    const verified = verifiedPlacements[tier.place] || [];
    if (verified.length > 0) {
      return {
        ...tier,
        playerIds: verified.map((p) => p.id),
        playerNames: verified.map((p) => p.name),
      };
    }
    const provisional = rankedPool.slice(cursor, cursor + tier.recipientCount);
    cursor += provisional.length;
    return {
      ...tier,
      playerIds: provisional.map((p) => p.id),
      playerNames: provisional.map((p) => p.name),
    };
  });
}
