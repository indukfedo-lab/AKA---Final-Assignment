import type { OrderRecord, SearchMode, SearchResult } from '../types';
import { compareOrderIds } from './mergeSort';

/** Common contract: both strategies accept the same data and key, and return the same result shape. */
export interface SearchStrategy {
  readonly mode: SearchMode;
  readonly name: string;
  search(data: OrderRecord[], targetOrderId: string): Omit<SearchResult<OrderRecord>, 'executionTimeMs'>;
}

export class LinearSearchStrategy implements SearchStrategy {
  readonly mode = 'linear' as const;
  readonly name = 'Linear Search';

  /** Iterative scan from the first record to the last record. */
  search(data: OrderRecord[], targetOrderId: string) {
    let comparisons = 0;

    for (let index = 0; index < data.length; index += 1) {
      comparisons += 1;
      if (data[index].orderId === targetOrderId) {
        return { record: data[index], comparisons, found: true };
      }
    }

    return { record: null, comparisons, found: false };
  }
}

export class RecursiveBinarySearchStrategy implements SearchStrategy {
  readonly mode = 'binary' as const;
  readonly name = 'Binary Search';

  /** Recursive binary search. `data` must already be sorted by Order ID. */
  search(data: OrderRecord[], targetOrderId: string) {
    const state = { comparisons: 0 };
    const record = this.searchRecursive(data, targetOrderId, 0, data.length - 1, state);
    return {
      record,
      comparisons: state.comparisons,
      found: record !== null,
    };
  }

  private searchRecursive(
    data: OrderRecord[],
    targetOrderId: string,
    left: number,
    right: number,
    state: { comparisons: number },
  ): OrderRecord | null {
    if (left > right) return null;

    const middle = Math.floor((left + right) / 2);
    state.comparisons += 1;
    const comparison = compareOrderIds(targetOrderId, data[middle].orderId);

    if (comparison === 0) return data[middle];
    if (comparison < 0) {
      return this.searchRecursive(data, targetOrderId, left, middle - 1, state);
    }
    return this.searchRecursive(data, targetOrderId, middle + 1, right, state);
  }
}

const MIN_MEASURED_SEARCHES = 500;
const MAX_MEASURED_SEARCHES = 25_000;
const TARGET_COMPARISONS_PER_BATCH = 250_000;
const WARMUP_SEARCHES = 100;
const TIMING_BATCHES = 3;

/**
 * Measures an average search duration instead of timing one extremely short call.
 * The repetition count adapts to the number of comparisons in a single search,
 * keeping the benchmark reasonably bounded for both early hits and full scans.
 */
function measureAverageSearchTimeMs(
  strategy: SearchStrategy,
  data: OrderRecord[],
  targetOrderId: string,
  comparisonsPerSearch: number,
): number {
  const safeComparisons = Math.max(1, comparisonsPerSearch);
  const repetitions = Math.min(
    MAX_MEASURED_SEARCHES,
    Math.max(
      MIN_MEASURED_SEARCHES,
      Math.ceil(TARGET_COMPARISONS_PER_BATCH / safeComparisons),
    ),
  );

  // Warm up the JavaScript engine; warm-up calls are excluded from timing.
  for (let index = 0; index < WARMUP_SEARCHES; index += 1) {
    strategy.search(data, targetOrderId);
  }

  const samples: number[] = [];
  let resultChecksum = 0;

  for (let batch = 0; batch < TIMING_BATCHES; batch += 1) {
    const start = performance.now();

    for (let index = 0; index < repetitions; index += 1) {
      const measuredResult = strategy.search(data, targetOrderId);
      // Consume the result so each measured call contributes observable work.
      resultChecksum += measuredResult.comparisons + (measuredResult.found ? 1 : 0);
    }

    const elapsedMs = performance.now() - start;
    samples.push(elapsedMs / repetitions);
  }

  // Three samples: median is less sensitive to a single scheduling interruption.
  if (samples[0] > samples[1]) [samples[0], samples[1]] = [samples[1], samples[0]];
  if (samples[1] > samples[2]) [samples[1], samples[2]] = [samples[2], samples[1]];
  if (samples[0] > samples[1]) [samples[0], samples[1]] = [samples[1], samples[0]];

  // Keep the checksum observable without adding work inside the timed section.
  if (resultChecksum < 0) throw new Error('Unexpected search measurement checksum.');

  return samples[1];
}

/** Strategy Pattern context: caller can replace the strategy without changing the search flow. */
export class SearchContext {
  constructor(private strategy: SearchStrategy) {}

  setStrategy(strategy: SearchStrategy): void {
    this.strategy = strategy;
  }

  execute(data: OrderRecord[], targetOrderId: string): SearchResult<OrderRecord> {
    // Run once outside the timer to obtain the actual result and comparison count.
    const result = this.strategy.search(data, targetOrderId);
    const executionTimeMs = measureAverageSearchTimeMs(
      this.strategy,
      data,
      targetOrderId,
      result.comparisons,
    );

    return { ...result, executionTimeMs };
  }
}
