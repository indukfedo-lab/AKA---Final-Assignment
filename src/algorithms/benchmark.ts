import type {
  BenchmarkPoint,
  BenchmarkScenario,
  BenchmarkScenarioResult,
  OrderRecord,
} from "../types";
import { mergeSortOrders } from "./mergeSort";
import {
  LinearSearchStrategy,
  RecursiveBinarySearchStrategy,
} from "./searchStrategies";

export const BENCHMARK_SIZES = [100, 250, 400, 600, 800, 1000] as const;
export const MAX_BENCHMARK_SIZES = 10;

/** Validate and order input sizes without using a built-in sorting function. */
export function normalizeBenchmarkSizes(
  sizes: readonly number[],
  availableOrders: number,
): number[] {
  const normalized: number[] = [];
  const seen = new Set<number>();

  for (const size of sizes) {
    if (!Number.isInteger(size) || size < 1 || size > availableOrders) {
      throw new Error(
        `Ukuran input harus bilangan bulat antara 1 dan ${availableOrders}.`,
      );
    }
    if (seen.has(size)) continue;
    seen.add(size);
    if (normalized.length >= MAX_BENCHMARK_SIZES) {
      throw new Error(
        `Maksimal ${MAX_BENCHMARK_SIZES} ukuran dalam satu benchmark.`,
      );
    }

    // Insert each size in ascending order; no Array.sort() is used.
    let position = normalized.length;
    while (position > 0 && normalized[position - 1] > size) {
      normalized[position] = normalized[position - 1];
      position -= 1;
    }
    normalized[position] = size;
  }

  return normalized;
}

const linear = new LinearSearchStrategy();
const binary = new RecursiveBinarySearchStrategy();

// Each timed batch is long enough to reduce the effect of timer resolution.
const MIN_BATCH_DURATION_MS = 15;
const MAX_SEARCH_ROUNDS = 16_777_216;
const MAX_SORT_ROUNDS = 65_536;
const SEARCH_WARMUP_ROUNDS = 25;
const SORT_WARMUP_ROUNDS = 10;
const TIMING_BATCHES = 3;

interface Measurement {
  millisecondsPerSearch: number;
  comparisonsPerSearch: number;
}

interface SortMeasurement {
  sortedData: OrderRecord[];
  millisecondsPerSort: number;
}

interface PreparedBenchmarkSize {
  size: number;
  sample: OrderRecord[];
  sortedSample: OrderRecord[];
  binarySortMs: number;
}

function selectDistributed<T>(data: T[], count: number): T[] {
  if (data.length === 0) return [];

  const selected: T[] = [];
  const safeCount = Math.min(count, data.length);

  for (let index = 0; index < safeCount; index += 1) {
    const sourceIndex =
      safeCount === 1
        ? Math.floor(data.length / 2)
        : Math.floor((index * (data.length - 1)) / (safeCount - 1));
    selected.push(data[sourceIndex]);
  }

  return selected;
}

function median(values: number[]): number {
  const copy = values.slice();

  // Manual insertion sort: no built-in sorting function is used.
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

/**
 * Run a batch of searches and return only its elapsed time.
 * Comparison counting is measured separately so its accumulation does not
 * become extra work inside the timed section.
 */
function runSearchBatch(
  strategy: typeof linear | typeof binary,
  data: OrderRecord[],
  targets: string[],
  rounds: number,
): number {
  let lastComparisons = 0;
  const start = performance.now();

  for (let round = 0; round < rounds; round += 1) {
    for (const target of targets) {
      lastComparisons = strategy.search(data, target).comparisons;
    }
  }

  const elapsed = performance.now() - start;

  // Read the result after stopping the timer and guard against invalid metrics.
  if (!Number.isFinite(lastComparisons) || lastComparisons < 0) {
    throw new Error("Search strategy returned an invalid comparison count.");
  }

  return elapsed;
}

function calibrateSearchRounds(
  strategy: typeof linear | typeof binary,
  data: OrderRecord[],
  targets: string[],
): number {
  let rounds = 1;

  while (true) {
    const elapsed = runSearchBatch(strategy, data, targets, rounds);

    if (elapsed >= MIN_BATCH_DURATION_MS || rounds >= MAX_SEARCH_ROUNDS) {
      return rounds;
    }

    rounds = Math.min(rounds * 2, MAX_SEARCH_ROUNDS);
  }
}

function measure(
  strategy: typeof linear | typeof binary,
  data: OrderRecord[],
  targets: string[],
): Measurement {
  if (targets.length === 0) {
    return { millisecondsPerSearch: 0, comparisonsPerSearch: 0 };
  }

  // Warm up the JavaScript engine. Warm-up runs are excluded from reported time.
  for (let warmup = 0; warmup < SEARCH_WARMUP_ROUNDS; warmup += 1) {
    for (const target of targets) {
      strategy.search(data, target);
    }
  }

  // Calibrate each algorithm/scenario independently so every timed batch is
  // long enough, even when the target is found in only one comparison.
  const rounds = calibrateSearchRounds(strategy, data, targets);
  const searchesPerBatch = rounds * targets.length;
  const timingSamples: number[] = [];

  for (let batch = 0; batch < TIMING_BATCHES; batch += 1) {
    const elapsed = runSearchBatch(strategy, data, targets, rounds);
    timingSamples.push(elapsed / searchesPerBatch);
  }

  // Comparisons are deterministic for a fixed dataset, strategy, and target.
  // Count each target once outside the timed section, then report the average.
  let totalComparisons = 0;
  for (const target of targets) {
    totalComparisons += strategy.search(data, target).comparisons;
  }

  return {
    millisecondsPerSearch: median(timingSamples),
    comparisonsPerSearch: totalComparisons / targets.length,
  };
}

function runSortBatch(
  data: OrderRecord[],
  rounds: number,
): { elapsedMs: number; sortedData: OrderRecord[] } {
  let sortedData = data;
  const start = performance.now();

  for (let round = 0; round < rounds; round += 1) {
    sortedData = mergeSortOrders(data);
  }

  const elapsedMs = performance.now() - start;

  // Validate the final returned array after stopping the timer.
  if (sortedData.length !== data.length) {
    throw new Error("Merge Sort returned an unexpected number of records.");
  }

  return { elapsedMs, sortedData };
}

function calibrateSortRounds(data: OrderRecord[]): number {
  let rounds = 1;

  while (true) {
    const { elapsedMs } = runSortBatch(data, rounds);

    if (elapsedMs >= MIN_BATCH_DURATION_MS || rounds >= MAX_SORT_ROUNDS) {
      return rounds;
    }

    rounds = Math.min(rounds * 2, MAX_SORT_ROUNDS);
  }
}

/**
 * Measure one Merge Sort operation by repeating it in calibrated batches.
 * The returned sorted array is reused by Binary Search. This preparation is
 * performed once per data size, not once per scenario.
 */
function measureMergeSort(data: OrderRecord[]): SortMeasurement {
  for (let warmup = 0; warmup < SORT_WARMUP_ROUNDS; warmup += 1) {
    mergeSortOrders(data);
  }

  const rounds = calibrateSortRounds(data);
  const timingSamples: number[] = [];
  let sortedData = data;

  for (let batch = 0; batch < TIMING_BATCHES; batch += 1) {
    const result = runSortBatch(data, rounds);
    timingSamples.push(result.elapsedMs / rounds);
    sortedData = result.sortedData;
  }

  return {
    sortedData,
    millisecondsPerSort: median(timingSamples),
  };
}

function findWorstMissingTarget(sortedData: OrderRecord[]): string {
  // Test the gap before the first key and the gap immediately after each key.
  // These n+1 absent targets cover all insertion gaps for fixed-width Order IDs.
  let worstTarget = "\u0000";
  let maximumComparisons = -1;
  const candidates: string[] = ["\u0000"];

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

function prepareBenchmarkSize(
  allOrders: OrderRecord[],
  size: number,
): PreparedBenchmarkSize {
  const sample = selectDistributed(allOrders, size);
  const sortMeasurement = measureMergeSort(sample);

  return {
    size,
    sample,
    sortedSample: sortMeasurement.sortedData,
    binarySortMs: sortMeasurement.millisecondsPerSort,
  };
}

function benchmarkOneSize(
  prepared: PreparedBenchmarkSize,
  scenario: BenchmarkScenario,
): BenchmarkPoint {
  const { size, sample, sortedSample, binarySortMs } = prepared;

  let linearTargets: string[];
  let binaryTargets: string[];

  if (scenario === "best") {
    // Match the initial midpoint used by Binary Search:
    // floor((0 + size - 1) / 2).
    linearTargets = [sample[0].orderId];
    binaryTargets = [sortedSample[Math.floor((size - 1) / 2)].orderId];
  } else if (scenario === "average") {
    const distributed = selectDistributed(sample, 24);
    linearTargets = distributed.map((order) => order.orderId);
    binaryTargets = linearTargets;
  } else {
    // Both algorithms search for the same absent Order ID.
    const worstMissingTarget = findWorstMissingTarget(sortedSample);
    linearTargets = [worstMissingTarget];
    binaryTargets = [worstMissingTarget];
  }

  const linearMeasurement = measure(linear, sample, linearTargets);
  const binaryMeasurement = measure(binary, sortedSample, binaryTargets);

  return {
    size,
    linearMs: linearMeasurement.millisecondsPerSearch,
    binaryMs: binaryMeasurement.millisecondsPerSearch,
    linearComparisons: linearMeasurement.comparisonsPerSearch,
    binaryComparisons: binaryMeasurement.comparisonsPerSearch,
    binarySortMs,
  };
}

const SCENARIOS: Array<
  Pick<BenchmarkScenarioResult, "scenario" | "label" | "description">
> = [
  {
    scenario: "best",
    label: "Best Case",
    description:
      "Linear mencari data pada indeks pertama. Binary mencari data yang berada tepat di indeks tengah array terurut.",
  },
  {
    scenario: "average",
    label: "Average Case",
    description:
      "Rata-rata dihitung dari hingga 24 target yang tersebar merata pada sampel. Waktu dan perbandingan ditampilkan per satu pencarian.",
  },
  {
    scenario: "worst",
    label: "Worst Case",
    description:
      "Kedua algoritma mencari Order ID yang tidak ditemukan. Linear memeriksa seluruh elemen, sedangkan Binary menggunakan target pada celah penyisipan yang menghasilkan jumlah perbandingan maksimum.",
  },
];

export function runFullBenchmark(
  orders: OrderRecord[],
  sizes: readonly number[] = BENCHMARK_SIZES.filter(
    (size) => size <= orders.length,
  ),
): BenchmarkScenarioResult[] {
  const usableSizes = normalizeBenchmarkSizes(sizes, orders.length);
  if (usableSizes.length === 0) {
    throw new Error(
      "Pilih minimal satu ukuran input untuk menjalankan benchmark.",
    );
  }

  // Prepare and measure each size once. The same sort setup measurement and
  // sorted sample are reused by Best, Average, and Worst Case.
  const preparedSizes = usableSizes.map((size) =>
    prepareBenchmarkSize(orders, size),
  );

  return SCENARIOS.map((scenario) => ({
    ...scenario,
    points: preparedSizes.map((prepared) =>
      benchmarkOneSize(prepared, scenario.scenario),
    ),
  }));
}
