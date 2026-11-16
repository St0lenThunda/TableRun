/**
 * @file swarmPersistence.ts
 * @description Offline-First Dexie Persistence Bridge for Swarm Simulations.
 * Provides defensive IndexedDB storage with automatic in-memory fallback for headless test runners.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import { db, type PersistedSimulationRecord, type PersistedSimulationSnapshotRecord } from '../db';
import { logger } from '../utils/logger';

// In-memory fallback caches for Node.js / headless test runs / private browsing
const inMemorySimulations = new Map<string, PersistedSimulationRecord>();
const inMemorySnapshots = new Map<string, PersistedSimulationSnapshotRecord>();

/**
 * Checks whether Dexie and native IndexedDB are functional in current execution environment.
 */
export function isDexieAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && !!db && !!db.simulations;
}

/**
 * Sanitizes an object by removing Vue 3 reactive proxies and non-cloneable references.
 * Prevents DataCloneError when writing to IndexedDB.
 */
export function sanitizeForStorage<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

/**
 * Saves or updates a simulation session manifest.
 *
 * @param sim - Simulation session record to persist
 */
export async function persistSimulation(sim: PersistedSimulationRecord): Promise<void> {
  const clean = sanitizeForStorage(sim);
  inMemorySimulations.set(clean.id, clean);
  try {
    if (db.simulations) {
      await db.simulations.put(clean);
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Failed to persist simulation to Dexie; retained in memory', err);
  }
}

/**
 * Retrieves a persisted simulation manifest by ID.
 *
 * @param id - Simulation ID
 * @returns PersistedSimulationRecord or null if not found
 */
export async function fetchSimulation(id: string): Promise<PersistedSimulationRecord | null> {
  try {
    if (db.simulations) {
      const record = await db.simulations.get(id);
      if (record) return record;
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Dexie read failed; checking in-memory cache', err);
  }
  return inMemorySimulations.get(id) ?? null;
}

/**
 * Lists all persisted simulations, ordered newest first.
 *
 * @returns Array of PersistedSimulationRecord
 */
export async function listAllSimulations(): Promise<PersistedSimulationRecord[]> {
  try {
    if (db.simulations) {
      const records = await db.simulations.orderBy('updatedAt').reverse().toArray();
      if (records.length > 0) return records;
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Dexie list failed; falling back to memory', err);
  }
  return Array.from(inMemorySimulations.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Deletes a simulation session and all associated world state snapshots.
 *
 * @param id - Simulation ID
 */
export async function deleteSimulation(id: string): Promise<void> {
  inMemorySimulations.delete(id);
  for (const [snapId, snap] of inMemorySnapshots.entries()) {
    if (snap.simulationId === id) {
      inMemorySnapshots.delete(snapId);
    }
  }
  try {
    if (db.simulations) {
      await db.simulations.delete(id);
    }
    if (db.simulationSnapshots) {
      await db.simulationSnapshots.where('simulationId').equals(id).delete();
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Dexie delete failed', err);
  }
}

/**
 * Saves a world state snapshot to Dexie.
 *
 * @param snap - Snapshot record to persist
 */
export async function persistSnapshot(snap: PersistedSimulationSnapshotRecord): Promise<void> {
  const clean = sanitizeForStorage(snap);
  inMemorySnapshots.set(clean.id, clean);
  try {
    if (db.simulationSnapshots) {
      await db.simulationSnapshots.put(clean);
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Failed to persist snapshot to Dexie; retained in memory', err);
  }
}

/**
 * Retrieves a persisted snapshot record by ID.
 *
 * @param id - Snapshot persistence ID
 * @returns PersistedSimulationSnapshotRecord or null if not found
 */
export async function fetchSnapshot(id: string): Promise<PersistedSimulationSnapshotRecord | null> {
  try {
    if (db.simulationSnapshots) {
      const record = await db.simulationSnapshots.get(id);
      if (record) return record;
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Dexie snapshot read failed; checking in-memory cache', err);
  }
  return inMemorySnapshots.get(id) ?? null;
}

/**
 * Retrieves all snapshots captured for a simulation session, sorted oldest first.
 *
 * @param simulationId - Simulation session ID
 * @returns Array of PersistedSimulationSnapshotRecord
 */
export async function listSnapshots(
  simulationId: string
): Promise<PersistedSimulationSnapshotRecord[]> {
  try {
    if (db.simulationSnapshots) {
      const snaps = await db.simulationSnapshots
        .where('simulationId')
        .equals(simulationId)
        .sortBy('virtualTimestamp');
      if (snaps.length > 0) return snaps;
    }
  } catch (err) {
    logger.warn('[SwarmPersistence] Dexie snapshot list failed', err);
  }
  return Array.from(inMemorySnapshots.values())
    .filter((s) => s.simulationId === simulationId)
    .sort((a, b) => a.virtualTimestamp - b.virtualTimestamp);
}

/**
 * Clears the ephemeral in-memory storage fallback cache.
 * Designed for unit test isolation in headless runners.
 */
export function clearInMemoryStorage(): void {
  inMemorySimulations.clear();
  inMemorySnapshots.clear();
}
