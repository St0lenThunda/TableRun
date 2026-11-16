/**
 * @file monteCarloMetrics.ts
 * @description Pure statistical aggregation functions for Monte Carlo batch simulation sweeps.
 *
 * Computes:
 * - Statistical distribution curves (min, max, mean, median, p90, p95, standard deviation)
 * - Player win-rate and championship title distributions
 * - Upset metrics and underdog frequencies
 * - Payout distributions and late-night chop frequencies
 *
 * Pure TypeScript — 100% headless, zero DOM, zero external side effects.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type { DistributionCurve, IterationResult, MonteCarloSummary } from './types';

/**
 * Computes a standard 7-point statistical distribution curve across an array of numbers.
 *
 * @param values - Array of numeric samples to analyze
 * @returns Comprehensive DistributionCurve
 */
export function calculateDistributionCurve(values: number[]): DistributionCurve {
  if (values.length === 0) {
    return { min: 0, max: 0, mean: 0, median: 0, p90: 0, p95: 0, stdDev: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0]!;
  const max = sorted[n - 1]!;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;

  // Median (middle value or average of two central values)
  const mid = Math.floor(n / 2);
  const median = n % 2 !== 0 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;

  // Nearest rank percentiles
  const p90Index = Math.min(n - 1, Math.floor(0.9 * n));
  const p95Index = Math.min(n - 1, Math.floor(0.95 * n));
  const p90 = sorted[p90Index]!;
  const p95 = sorted[p95Index]!;

  // Sample standard deviation (Bessel's correction n - 1 for n > 1)
  const variance =
    n > 1
      ? sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1)
      : 0;
  const stdDev = Math.sqrt(variance);

  return { min, max, mean, median, p90, p95, stdDev };
}

/**
 * Computes player win rates and tournament appearances across iteration results.
 *
 * @param results - Array of completed iteration results
 * @returns Map of player ID to win rate statistics
 */
export function calculateWinRates(
  results: IterationResult[]
): Record<string, { wins: number; matches: number; winRate: number }> {
  const winRates: Record<string, { wins: number; matches: number; winRate: number }> = {};

  for (const r of results) {
    if (r.error) continue;

    // Track participants from payouts or winner/runner-up
    const participants = new Set<string>();
    if (r.winnerId) participants.add(r.winnerId);
    if (r.runnerUpId) participants.add(r.runnerUpId);
    for (const pid of Object.keys(r.payouts)) {
      participants.add(pid);
    }

    for (const pid of participants) {
      if (!winRates[pid]) {
        winRates[pid] = { wins: 0, matches: 0, winRate: 0 };
      }
      winRates[pid].matches++;
      if (r.winnerId === pid) {
        winRates[pid].wins++;
      }
      winRates[pid].winRate = winRates[pid].matches > 0
        ? winRates[pid].wins / winRates[pid].matches
        : 0;
    }
  }

  return winRates;
}

/**
 * Aggregates raw Monte Carlo iteration records into a unified statistical summary report.
 *
 * @param results - Completed iteration telemetry records
 * @param totalRequestedIterations - Number of iterations originally requested
 * @param wallClockDurationMs - Total wall-clock time in ms elapsed during execution
 * @returns Aggregated MonteCarloSummary
 */
export function aggregateMonteCarloMetrics(
  results: IterationResult[],
  totalRequestedIterations: number,
  wallClockDurationMs: number
): MonteCarloSummary {
  const successfulResults = results.filter((r) => !r.error);
  const successfulCount = successfulResults.length;
  const failedCount = results.length - successfulCount;

  // 1. Win rates & title distribution
  const winRates = calculateWinRates(results);
  const titleDistribution: Record<string, { championships: number; percentage: number }> = {};
  const podiumDistribution: Record<string, { runnerUp: number; thirdPlace: number }> = {};

  for (const r of successfulResults) {
    if (r.winnerId && r.championshipAwarded) {
      if (!titleDistribution[r.winnerId]) {
        titleDistribution[r.winnerId] = { championships: 0, percentage: 0 };
      }
      titleDistribution[r.winnerId].championships++;
    }

    if (r.runnerUpId) {
      if (!podiumDistribution[r.runnerUpId]) {
        podiumDistribution[r.runnerUpId] = { runnerUp: 0, thirdPlace: 0 };
      }
      podiumDistribution[r.runnerUpId].runnerUp++;
    }
  }

  // Calculate championship title percentages
  const totalTitles = Object.values(titleDistribution).reduce((acc, v) => acc + v.championships, 0);
  for (const pid of Object.keys(titleDistribution)) {
    titleDistribution[pid]!.percentage =
      totalTitles > 0 ? titleDistribution[pid]!.championships / totalTitles : 0;
  }

  // 2. Upset metrics
  const totalMatches = successfulCount;
  const upsets = successfulResults.filter((r) => r.isUpset).length;
  const upsetFrequency = totalMatches > 0 ? upsets / totalMatches : 0;

  // 3. Duration curves
  const virtualDurations = successfulResults.map((r) => r.virtualDurationMs);
  const racksSimulated = successfulResults.map((r) => r.racksSimulated);
  const matchDurations = successfulResults.map((r) =>
    r.racksSimulated > 0 ? r.virtualDurationMs / r.racksSimulated : r.virtualDurationMs
  );

  const durationCurves = {
    matchDurationMs: calculateDistributionCurve(matchDurations),
    totalDurationMs: calculateDistributionCurve(virtualDurations),
    racksPerMatch: calculateDistributionCurve(racksSimulated),
  };

  // 4. Payout summary
  const payoutSummary: Record<
    string,
    { totalPayoutUsd: number; averagePayoutUsd: number; minPayoutUsd: number; maxPayoutUsd: number }
  > = {};
  const playerPayoutLists: Record<string, number[]> = {};

  for (const r of successfulResults) {
    for (const [pid, payout] of Object.entries(r.payouts)) {
      if (!playerPayoutLists[pid]) {
        playerPayoutLists[pid] = [];
      }
      playerPayoutLists[pid].push(payout);
    }
  }

  for (const [pid, payouts] of Object.entries(playerPayoutLists)) {
    const total = payouts.reduce((acc, v) => acc + v, 0);
    payoutSummary[pid] = {
      totalPayoutUsd: total,
      averagePayoutUsd: payouts.length > 0 ? total / payouts.length : 0,
      minPayoutUsd: Math.min(...payouts),
      maxPayoutUsd: Math.max(...payouts),
    };
  }

  // 5. Chop distribution
  const chopResults = successfulResults.filter((r) => r.chopOccurred);
  const totalChops = chopResults.length;
  const chopFrequency = successfulCount > 0 ? totalChops / successfulCount : 0;
  const byType: Record<string, number> = {};
  let totalChopPayout = 0;
  let chopPayoutEntriesCount = 0;

  for (const r of chopResults) {
    const typeKey = r.chopType ?? 'standard';
    byType[typeKey] = (byType[typeKey] ?? 0) + 1;
    for (const p of Object.values(r.payouts)) {
      totalChopPayout += p;
      chopPayoutEntriesCount++;
    }
  }

  const chopDistribution = {
    totalChops,
    chopFrequency,
    byType,
    averagePayoutUnderChop:
      chopPayoutEntriesCount > 0 ? totalChopPayout / chopPayoutEntriesCount : 0,
  };

  // 6. Errors list
  const errors = results
    .filter((r) => r.error)
    .map((r) => ({ iteration: r.iterationIndex, message: r.error!.message }));

  return {
    totalIterations: totalRequestedIterations,
    successfulIterations: successfulCount,
    failedIterations: failedCount,
    wallClockDurationMs,
    winRates,
    titleDistribution,
    podiumDistribution,
    upsetMetrics: { totalMatches, upsets, upsetFrequency },
    durationCurves,
    payoutSummary,
    chopDistribution,
    errors,
  };
}
