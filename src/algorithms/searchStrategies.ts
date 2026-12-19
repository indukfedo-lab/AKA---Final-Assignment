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

/** Strategy Pattern context: caller can replace the strategy without changing the search flow. */
export class SearchContext {
  constructor(private strategy: SearchStrategy) {}

  setStrategy(strategy: SearchStrategy): void {
    this.strategy = strategy;
  }

  execute(data: OrderRecord[], targetOrderId: string): SearchResult<OrderRecord> {
    const start = performance.now();
    const result = this.strategy.search(data, targetOrderId);
    const executionTimeMs = performance.now() - start;
    return { ...result, executionTimeMs };
  }
}
