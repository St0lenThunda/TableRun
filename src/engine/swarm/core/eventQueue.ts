/**
 * @file eventQueue.ts
 * @description High-Performance Binary Min-Heap Priority Queue for the TableRun
 * Discrete-Event Simulation (DES) Subsystem.
 *
 * Physics & Algorithmic Design:
 * - Priority Key: Virtual simulation timestamp in milliseconds (`timestamp: number`).
 * - Time Complexity:
 *   - push(): O(log N)
 *   - pop(): O(log N)
 *   - peek(): O(1)
 *   - size() / isEmpty(): O(1)
 * - Determinism Invariant: Identical timestamps are resolved using a monotonic
 *   insertion sequence counter, strictly preserving FIFO (First-In, First-Out)
 *   order for concurrent events.
 * - Zero Component Math: Pure TypeScript data structure with zero DOM dependencies.
 *
 * Provenance: ⚡ ASTP • Another Stolen Thunda Product
 */

import type {
  SimulationEvent,
  EventQueue,
  EventQueueSnapshot,
} from './types';

/**
 * Recursively creates a deep clone of an event payload to guarantee complete
 * memory isolation during snapshot capture and rewind restoration.
 *
 * Design:
 * - Prefers `globalThis.structuredClone` for native C++ performance and full object graph fidelity.
 * - Falls back to recursive object cloning if `structuredClone` is unavailable or throws
 *   (e.g., when payload contains unsupported functions or un-cloneable objects).
 * - Correctly handles primitives, null, undefined, Arrays, Dates, Maps, Sets, and plain Objects.
 * - Prevents circular reference infinite loops via WeakMap tracking in the recursive fallback.
 *
 * @param value - The payload value to deeply clone
 * @param seen - WeakMap memoizing visited objects to handle cyclic references in fallback
 * @returns An isolated deep clone of the value
 */
export function deepClonePayload<T>(value: T, seen: WeakMap<object, unknown> = new WeakMap()): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (typeof globalThis.structuredClone === 'function') {
    try {
      return globalThis.structuredClone(value);
    } catch {
      // Fall through to manual recursive clone if structuredClone fails
    }
  }

  if (seen.has(value)) {
    return seen.get(value) as T;
  }

  if (Array.isArray(value)) {
    const copy: unknown[] = new Array(value.length);
    seen.set(value, copy);
    for (let i = 0; i < value.length; i++) {
      copy[i] = deepClonePayload(value[i], seen);
    }
    return copy as unknown as T;
  }

  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T;
  }

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    for (const [k, v] of value.entries()) {
      copy.set(deepClonePayload(k, seen), deepClonePayload(v, seen));
    }
    return copy as unknown as T;
  }

  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    for (const v of value.values()) {
      copy.add(deepClonePayload(v, seen));
    }
    return copy as unknown as T;
  }

  const copy: Record<string, unknown> = {};
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = deepClonePayload((value as Record<string, unknown>)[key], seen);
  }
  return copy as unknown as T;
}

/**
 * Internal heap container node bundling a SimulationEvent with its
 * unique insertion sequence number for deterministic FIFO tie-breaking.
 */
interface HeapNode {
  readonly event: SimulationEvent;
  readonly sequence: number;
}

/**
 * Binary Min-Heap implementation of the EventQueue contract.
 *
 * Array-based binary tree representation:
 * - Root at index 0.
 * - For node at index i:
 *   - Left child at index: 2 * i + 1
 *   - Right child at index: 2 * i + 2
 *   - Parent at index: floor((i - 1) / 2) -> ((i - 1) >> 1)
 */
export class MinHeapEventQueue implements EventQueue {
  /** Flat array storing binary heap nodes. */
  private heap: HeapNode[] = [];

  /**
   * Monotonically increasing sequence counter.
   * Incremented on every push to break ties deterministically when
   * two events share the exact same virtual timestamp.
   */
  private sequenceCounter: number = 0;

  /**
   * Initializes a new, empty MinHeapEventQueue.
   */
  constructor() {
    this.heap = [];
    this.sequenceCounter = 0;
  }

  /* ========================================================================
     PUBLIC API (EventQueue Contract)
     ======================================================================== */

  /**
   * Pushes a new simulation event into the priority queue in O(log N) time.
   *
   * @param event - The SimulationEvent to enqueue
   * @throws {TypeError} If event is null/undefined or contains empty id/type
   * @throws {RangeError} If timestamp is negative, NaN, or non-finite
   */
  public push(event: SimulationEvent): void {
    this.validateEvent(event);

    const seq = this.sequenceCounter++;
    // Augment event with sequence if not already assigned
    const augmentedEvent: SimulationEvent = {
      ...event,
      sequence: event.sequence ?? seq,
      sequenceNumber: event.sequenceNumber ?? seq,
    };

    const node: HeapNode = {
      event: augmentedEvent,
      sequence: seq,
    };

    this.heap.push(node);
    this.siftUp(this.heap.length - 1);
  }

  /**
   * Enqueues an array of simulation events in batch.
   * Preserves relative order for events sharing identical timestamps.
   *
   * @param events - Array of events to push
   * @throws {TypeError} If events is not an array
   */
  public pushAll(events: SimulationEvent[]): void {
    if (!Array.isArray(events)) {
      throw new TypeError('[EventQueue] pushAll expects an array of SimulationEvent objects.');
    }
    for (let i = 0; i < events.length; i++) {
      this.push(events[i]!);
    }
  }

  /**
   * Removes and returns the event with the earliest virtual timestamp in O(log N) time.
   * If multiple events share the earliest timestamp, returns the one inserted first (FIFO).
   *
   * @returns Earliest SimulationEvent, or undefined if the queue is empty
   */
  public pop(): SimulationEvent | undefined {
    const length = this.heap.length;
    if (length === 0) {
      return undefined;
    }

    if (length === 1) {
      return this.heap.pop()!.event;
    }

    // Save root event (minimum timestamp)
    const rootEvent = this.heap[0]!.event;

    // Move last element to root position and sift down
    this.heap[0] = this.heap.pop()!;
    this.siftDown(0);

    return rootEvent;
  }

  /**
   * Inspects the earliest event without removing it in O(1) time.
   *
   * @returns Earliest SimulationEvent, or undefined if the queue is empty
   */
  public peek(): SimulationEvent | undefined {
    return this.heap[0]?.event;
  }

  /**
   * Returns the virtual timestamp of the earliest event in O(1) time.
   *
   * @returns Earliest timestamp in milliseconds, or undefined if queue is empty
   */
  public peekTimestamp(): number | undefined {
    return this.heap[0]?.event.timestamp;
  }

  /**
   * Returns total count of events currently queued in O(1) time.
   *
   * @returns Integer count >= 0
   */
  public size(): number {
    return this.heap.length;
  }

  /**
   * Checks whether the event queue is currently empty in O(1) time.
   *
   * @returns True if empty, false otherwise
   */
  public isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /**
   * Clears all scheduled events and resets the sequence counter.
   */
  public clear(): void {
    this.heap = [];
    this.sequenceCounter = 0;
  }

  /**
   * Returns all currently queued events in chronological order
   * without modifying or draining the queue.
   *
   * @returns Chronologically sorted array of SimulationEvent
   */
  public toArray(): SimulationEvent[] {
    if (this.heap.length === 0) {
      return [];
    }
    const copy = [...this.heap];
    copy.sort((a, b) => this.compare(a, b));
    return copy.map((node) => node.event);
  }

  /**
   * Drains the queue completely and returns all scheduled events in chronological order.
   *
   * @returns Chronologically sorted array of SimulationEvent
   */
  public drain(): SimulationEvent[] {
    const result: SimulationEvent[] = [];
    while (!this.isEmpty()) {
      const event = this.pop();
      if (event) {
        result.push(event);
      }
    }
    return result;
  }

  /**
   * Cancels and removes an event by its unique ID in O(N) lookup and O(log N) rebalance.
   *
   * @param id - The unique event ID to remove
   * @returns True if found and removed, false if not found
   */
  public removeById(id: string): boolean {
    if (typeof id !== 'string' || id === '') {
      return false;
    }

    const index = this.heap.findIndex((node) => node.event.id === id);
    if (index === -1) {
      return false;
    }

    const lastIndex = this.heap.length - 1;
    if (index === lastIndex) {
      this.heap.pop();
      return true;
    }

    // Move last element to the target index
    const replacement = this.heap.pop()!;
    this.heap[index] = replacement;

    // Restore min-heap property
    const parentIndex = (index - 1) >> 1;
    if (index > 0 && this.compare(replacement, this.heap[parentIndex]!) < 0) {
      this.siftUp(index);
    } else {
      this.siftDown(index);
    }

    return true;
  }

  /**
   * Captures an immutable snapshot of the queue state for time-travel.
   *
   * @returns EventQueueSnapshot
   */
  public getSnapshot(): EventQueueSnapshot {
    return {
      items: this.heap.map((node) => ({
        event: {
          ...node.event,
          payload: deepClonePayload(node.event.payload),
        },
        sequence: node.sequence,
      })),
      sequenceCounter: this.sequenceCounter,
    };
  }

  /**
   * Restores queue contents and sequence state from a snapshot.
   *
   * @param snapshot - The snapshot to restore
   * @throws {TypeError} If snapshot payload is invalid
   */
  public restoreSnapshot(snapshot: EventQueueSnapshot): void {
    if (
      !snapshot ||
      !Array.isArray(snapshot.items) ||
      typeof snapshot.sequenceCounter !== 'number'
    ) {
      throw new TypeError('[EventQueue] Invalid EventQueueSnapshot payload.');
    }

    this.heap = snapshot.items.map((item) => ({
      event: {
        ...item.event,
        payload: deepClonePayload(item.event.payload),
      },
      sequence: item.sequence,
    }));
    this.sequenceCounter = snapshot.sequenceCounter;
  }

  /* ========================================================================
     INTERNAL MIN-HEAP MECHANICS
     ======================================================================== */

  /**
   * Compares two heap nodes to establish min-heap ordering.
   *
   * Evaluation order:
   * 1. Primary: Virtual timestamp ascending (earlier timestamp = earlier execution)
   * 2. Secondary: Optional priority ascending (lower value = higher priority)
   * 3. Tertiary: Monotonic sequence counter ascending (FIFO tie-breaking)
   *
   * @param a - First node
   * @param b - Second node
   * @returns Negative if a < b, positive if a > b, 0 if equal
   */
  private compare(a: HeapNode, b: HeapNode): number {
    // 1. Primary: Virtual timestamp
    if (a.event.timestamp !== b.event.timestamp) {
      return a.event.timestamp - b.event.timestamp;
    }

    // 2. Secondary: Optional priority tie-breaker (lower number = higher priority)
    const prioA = a.event.priority ?? 0;
    const prioB = b.event.priority ?? 0;
    if (prioA !== prioB) {
      return prioA - prioB;
    }

    // 3. Tertiary: Monotonic sequence counter (FIFO preservation)
    return a.sequence - b.sequence;
  }

  /**
   * Sifts a newly inserted element up the tree until min-heap property holds.
   *
   * @param startIndex - Array index of element to sift up
   */
  private siftUp(startIndex: number): void {
    let currentIndex = startIndex;
    const targetNode = this.heap[currentIndex]!;

    while (currentIndex > 0) {
      const parentIndex = (currentIndex - 1) >> 1;
      const parentNode = this.heap[parentIndex]!;

      if (this.compare(targetNode, parentNode) < 0) {
        this.heap[currentIndex] = parentNode;
        currentIndex = parentIndex;
      } else {
        break;
      }
    }

    this.heap[currentIndex] = targetNode;
  }

  /**
   * Sifts an element down the tree until min-heap property holds.
   *
   * @param startIndex - Array index of element to sift down
   */
  private siftDown(startIndex: number): void {
    const length = this.heap.length;
    let currentIndex = startIndex;
    const targetNode = this.heap[currentIndex]!;
    const halfLength = length >> 1;

    while (currentIndex < halfLength) {
      let smallestChildIndex = (currentIndex << 1) + 1;
      const rightChildIndex = smallestChildIndex + 1;

      if (
        rightChildIndex < length &&
        this.compare(this.heap[rightChildIndex]!, this.heap[smallestChildIndex]!) < 0
      ) {
        smallestChildIndex = rightChildIndex;
      }

      if (this.compare(targetNode, this.heap[smallestChildIndex]!) <= 0) {
        break;
      }

      this.heap[currentIndex] = this.heap[smallestChildIndex]!;
      currentIndex = smallestChildIndex;
    }

    this.heap[currentIndex] = targetNode;
  }

  /**
   * Validates incoming SimulationEvent fields defensively.
   *
   * @param event - The event to validate
   * @throws {TypeError} If event is null/undefined or contains invalid strings
   * @throws {RangeError} If timestamp is not a non-negative finite number
   */
  private validateEvent(event: SimulationEvent): void {
    if (!event) {
      throw new TypeError('[EventQueue] Cannot push null or undefined event.');
    }

    if (typeof event.id !== 'string' || event.id.trim() === '') {
      throw new TypeError('[EventQueue] SimulationEvent id must be a non-empty string.');
    }

    if (typeof event.type !== 'string' || event.type.trim() === '') {
      throw new TypeError('[EventQueue] SimulationEvent type must be a non-empty string.');
    }

    if (
      typeof event.timestamp !== 'number' ||
      !Number.isFinite(event.timestamp) ||
      event.timestamp < 0
    ) {
      throw new RangeError(
        `[EventQueue] SimulationEvent timestamp must be a non-negative finite number. Received: ${event.timestamp}`
      );
    }
  }
}

/**
 * Factory helper creating a new MinHeapEventQueue instance.
 *
 * @returns Fresh EventQueue instance
 */
export function createEventQueue(): EventQueue {
  return new MinHeapEventQueue();
}

export default MinHeapEventQueue;
