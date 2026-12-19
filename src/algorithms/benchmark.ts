import type {
  BenchmarkPoint,
  BenchmarkScenario,
  BenchmarkScenarioResult,
  OrderRecord,
} from '../types';
import { mergeSortOrders } from './mergeSort';
import { LinearSearchStrategy, RecursiveBinarySearchStrategy } from './searchStrategies';

export const BENCHMARK_SIZES = [100, 250, 400, 600, 800, 1000] as const;

const linear = new LinearSearchStrategy();
const binary = new RecursiveBinarySearchStrategy();

interface Measurement {
  millisecondsPerSearch: number;
  comparisonsPerSearch: number;
}

function selectDistributed<T>(data: T[], count: number): T[] {
  if (data.length === 0) return [];
  const selected: T[] = [];
  const safeCount = Math.min(count, data.length);

  for (let index = 0; index < safeCount; index += 1) {
    const sourceIndex = safeCount === 1
      ? Math.floor(data.length / 2)
      : Math.floor((index * (data.length - 1)) / (safeCount - 1));
    selected.push(data[sourceIndex]);
  }

  return selected;
}

function median(values: number[]): number {
  const copy = values.slice();
  // There are only three timing samples. A tiny manual insertion sort avoids using a built-in sort.
  for (let index = 1; index < copy.length; index += 1) {
    const current = copy[index];
    let cursor = index - 1;
    while (cursor >= 0 && copy[cursor] > current) {
      copy[cursor + 1] = copy[cursor];
      cursor -= 1;
    }
    copy[cursor + 1] = current;
  }
  return copy[Math.floor(copy.length / 2)] ?? 0;
}

function measure(
  strategy: typeof linear | typeof binary,
  data: OrderRecord[],
  targets: string[],
  rounds: number,
): Measurement {
  if (targets.length === 0) return { millisecondsPerSearch: 0, comparisonsPerSearch: 0 };

  // Warm up the JavaScript engine; warm-up executions are excluded from reported time.
  for (let warmup = 0; warmup < 12; warmup += 1) {
    for (const target of targets) strategy.search(data, target);
  }

  const timingSamples: number[] = [];
  let totalComparisons = 0;
  let totalSearches = 0;

  for (let batch = 0; batch < 3; batch += 1) {
    let batchComparisons = 0;
    const start = performance.now();

    for (let round = 0; round < rounds; round += 1) {
      for (const target of targets) {
        const result = strategy.search(data, target);
        batchComparisons += result.comparisons;
      }
    }

    const elapsed = performance.now() - start;
    const searchesInBatch = rounds * targets.length;
    timingSamples.push(elapsed / searchesInBatch);
    totalComparisons += batchComparisons;
    totalSearches += searchesInBatch;
  }

  return {
    millisecondsPerSearch: median(timingSamples),
    comparisonsPerSearch: totalSearches > 0 ? totalComparisons / totalSearches : 0,
  };
}

function findWorstMissingTarget(sortedData: OrderRecord[]): string {
  // Superstore Order IDs have a fixed-width format. These n+1 sentinels represent
  // the gaps before, between, and after the sorted keys. Pick the deepest miss.
  let worstTarget = '\u0000';
  let maximumComparisons = -1;
  const candidates: string[] = ['\u0000'];

  for (let index = 0; index < sortedData.length; index += 1) {
    candidates.push(`${sortedData[index].orderId}\uFFFF`);
  }

  for (const candidate of candidates) {
    const result = binary.search(sortedData, candidate);
    if (result.comparisons > maximumComparisons) {
      maximumComparisons = result.comparisons;
      worstTarget = candidate;
    }
  }

  return worstTarget;
}

function benchmarkOneSize(allOrders: OrderRecord[], size: number, scenario: BenchmarkScenario): BenchmarkPoint {
  const sample = allOrders.slice(0, size);
  const sortStart = performance.now();
  const sortedSample = mergeSortOrders(sample);
  const binarySortMs = performance.now() - sortStart;

  let linearTargets: string[];
  let binaryTargets: string[];
  let rounds: number;

  if (scenario === 'best') {
    linearTargets = [sample[0].orderId];
    binaryTargets = [sortedSample[Math.floor(size / 2)].orderId];
    rounds = 1600;
  } else if (scenario === 'average') {
    const distributed = selectDistributed(sample, 24);
    linearTargets = distributed.map((order) => order.orderId);
    binaryTargets = linearTargets;
    rounds = 160;
  } else {
    // Use the same missing Order ID for both algorithms. The selected insertion gap
    // causes Binary Search to perform the maximum comparisons among all n+1 gaps.
    const worstMissingTarget = findWorstMissingTarget(sortedSample);
    linearTargets = [worstMissingTarget];
    binaryTargets = [worstMissingTarget];
    rounds = 1000;
  }

  const linearMeasurement = measure(linear, sample, linearTargets, rounds);
  const binaryMeasurement = measure(binary, sortedSample, binaryTargets, rounds);

  return {
    size,
    linearMs: linearMeasurement.millisecondsPerSearch,
    binaryMs: binaryMeasurement.millisecondsPerSearch,
    linearComparisons: linearMeasurement.comparisonsPerSearch,
    binaryComparisons: binaryMeasurement.comparisonsPerSearch,
    binarySortMs,
  };
}

const SCENARIOS: Array<Pick<BenchmarkScenarioResult, 'scenario' | 'label' | 'description'>> = [
  {
    scenario: 'best',
    label: 'Best Case',
    description: 'Linear mencari data pada indeks pertama. Binary mencari data yang berada tepat di indeks tengah array terurut.',
  },
  {
    scenario: 'average',
    label: 'Average Case',
    description: 'Rata-rata dihitung dari 24 target yang tersebar merata pada sampel. Waktu dan perbandingan ditampilkan per satu pencarian.',
  },
  {
    scenario: 'worst',
    label: 'Worst Case',
    description: 'Linear mencari data pada indeks terakhir. Binary mencari Order ID yang tidak ada dan berada setelah Order ID terbesar.',
  },
];

export function runFullBenchmark(orders: OrderRecord[]): BenchmarkScenarioResult[] {
  const availableOrders = orders.length;
  const usableSizes = BENCHMARK_SIZES.filter((size) => size <= availableOrders);

  return SCENARIOS.map((scenario) => ({
    ...scenario,
    points: usableSizes.map((size) => benchmarkOneSize(orders, size, scenario.scenario)),
  }));
}
