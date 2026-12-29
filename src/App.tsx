import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BenchmarkChart } from "./components/BenchmarkChart";
import { MetricCard } from "./components/MetricCard";
import {
  BENCHMARK_SIZES,
  MAX_BENCHMARK_SIZES,
  normalizeBenchmarkSizes,
  runFullBenchmark,
} from "./algorithms/benchmark";
import {
  LinearSearchStrategy,
  RecursiveBinarySearchStrategy,
  SearchContext,
} from "./algorithms/searchStrategies";
import { prepareDataset } from "./data/prepareDataset";
import { mergeSortOrders } from "./algorithms/mergeSort";
import type {
  BenchmarkScenarioResult,
  OrderRecord,
  PreparedDataset,
  RawSuperstoreRow,
  SearchMode,
  SearchResult,
} from "./types";

function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits }).format(
    value,
  );
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatSearchDuration(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return "Below timer resolution";
  }

  const microseconds = value * 1000;

  if (microseconds < 0.0005) {
    return "< 0.001 µs/search";
  }

  if (value < 0.001) {
    return `${microseconds.toFixed(3)} µs/search`;
  }

  if (value < 1) {
    return `${value.toFixed(4)} ms/search`;
  }

  return `${value.toFixed(3)} ms/search`;
}

function formatMilliseconds(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    return "N/A";
  }

  return `${value.toFixed(3)} ms`;
}

function formatBenchmarkDuration(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return "Below timer resolution";
  }

  return `${(value * 1000).toFixed(3)} µs/search`;
}

type SearchScope = Pick<PreparedDataset, "orders" | "sortedOrders" | "sortingTimeMs">;

// Both strategies receive exactly the same set of orders. A prefix makes the
// presentation reproducible and keeps smaller samples inside larger samples.
function prepareSearchScope(dataset: PreparedDataset, size: number): SearchScope {
  if (!Number.isInteger(size) || size < 1 || size > dataset.orders.length) {
    throw new RangeError("Invalid search input size.");
  }
  if (size === dataset.orders.length) return dataset;

  const orders = dataset.orders.slice(0, size);
  const start = performance.now();
  const sortedOrders = mergeSortOrders(orders);
  const sortingTimeMs = performance.now() - start;
  return { orders, sortedOrders, sortingTimeMs };
}

function App() {
  const [dataset, setDataset] = useState<PreparedDataset | null>(null);
  const [loadingError, setLoadingError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activePage, setActivePage] = useState<"search" | "benchmark">(
    "search",
  );
  const [mode, setMode] = useState<SearchMode>("linear");
  const [orderIdInput, setOrderIdInput] = useState("");
  const [searchSizeInput, setSearchSizeInput] = useState("");
  const [searchScope, setSearchScope] = useState<SearchScope | null>(null);
  const [searchSizeError, setSearchSizeError] = useState("");
  const [searchResult, setSearchResult] =
    useState<SearchResult<OrderRecord> | null>(null);
  const [searchedOrderId, setSearchedOrderId] = useState("");
  const [benchmarkResults, setBenchmarkResults] = useState<
    BenchmarkScenarioResult[] | null
  >(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [benchmarkSizes, setBenchmarkSizes] = useState<number[]>([...BENCHMARK_SIZES]);
  const [customSize, setCustomSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [benchmarkError, setBenchmarkError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDataset() {
      try {
        setIsLoading(true);
        const response = await fetch(
          `${import.meta.env.BASE_URL}superstore.json`,
        );
        if (!response.ok)
          throw new Error(`Dataset gagal dimuat (HTTP ${response.status}).`);
        const rows = (await response.json()) as RawSuperstoreRow[];
        if (!Array.isArray(rows) || rows.length === 0)
          throw new Error("Format dataset tidak valid atau kosong.");
        const prepared = prepareDataset(rows);
        if (!cancelled) {
          setDataset(prepared);
          setSearchScope(null);
          setSearchSizeInput(String(prepared.orderCount));
          setBenchmarkSizes(BENCHMARK_SIZES.filter((size) => size <= prepared.orderCount));
          setOrderIdInput(prepared.orders[0]?.orderId ?? "");
          setLoadingError("");
        }
      } catch (error) {
        if (!cancelled) {
          setLoadingError(
            error instanceof Error
              ? error.message
              : "Terjadi kesalahan saat memuat dataset.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadDataset();
    return () => {
      cancelled = true;
    };
  }, []);

  const strategy = useMemo(
    () =>
      mode === "linear"
        ? new LinearSearchStrategy()
        : new RecursiveBinarySearchStrategy(),
    [mode],
  );

  const activeSearchScope = searchScope ?? dataset;
  const activeSearchSize = activeSearchScope?.orders.length ?? 0;
  const hasPendingSearchSize =
    !searchSizeInput.trim() || Number(searchSizeInput) !== activeSearchSize;

  function handleSearchSizeChange(value: string) {
    setSearchSizeInput(value);
    setSearchSizeError("");
  }

  function applySearchSize(value: string = searchSizeInput) {
    if (!dataset) return;
    const size = Number(value.trim());
    if (!value.trim() || !Number.isInteger(size) || size < 1 || size > dataset.orderCount) {
      setSearchSizeError(`Masukkan bilangan bulat antara 1 dan ${formatNumber(dataset.orderCount)}.`);
      return;
    }

    if (size !== activeSearchSize) {
      // Reuse the full dataset's pre-sorted array when restoring the default.
      // Only prepare a new sample when the applied size actually changes.
      setSearchScope(size === dataset.orderCount ? null : prepareSearchScope(dataset, size));
      setSearchResult(null);
      setSearchedOrderId("");
    }
    setSearchSizeInput(String(size));
    setSearchSizeError("");
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSearchScope || hasPendingSearchSize) return;

    const target = orderIdInput.trim().toUpperCase();
    if (!target) {
      setSearchResult(null);
      setSearchedOrderId("");
      return;
    }

    const context = new SearchContext(strategy);
    const data = mode === "linear"
      ? activeSearchScope.orders
      : activeSearchScope.sortedOrders;
    setSearchResult(context.execute(data, target));
    setSearchedOrderId(target);
  }

  function handleModeChange(nextMode: SearchMode) {
    setMode(nextMode);
    setSearchResult(null);
  }

  function updateBenchmarkSizes(nextSizes: readonly number[]) {
    if (!dataset || isBenchmarking) return;
    setBenchmarkSizes(normalizeBenchmarkSizes(nextSizes, dataset.orderCount));
    // Old results no longer represent the selected input sizes.
    setBenchmarkResults(null);
    setBenchmarkError("");
    setSizeError("");
  }

  function handleAddSize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dataset || isBenchmarking) return;
    const size = Number(customSize.trim());
    if (!customSize.trim() || !Number.isInteger(size) || size < 1 || size > dataset.orderCount) {
      setSizeError(`Masukkan bilangan bulat antara 1 dan ${formatNumber(dataset.orderCount)}.`);
      return;
    }
    if (benchmarkSizes.includes(size)) {
      setSizeError("Ukuran input tersebut sudah dipilih.");
      return;
    }
    if (benchmarkSizes.length >= MAX_BENCHMARK_SIZES) {
      setSizeError(`Maksimal ${MAX_BENCHMARK_SIZES} ukuran dalam satu benchmark.`);
      return;
    }
    updateBenchmarkSizes([...benchmarkSizes, size]);
    setCustomSize("");
  }

  function handleRemoveSize(size: number) {
    updateBenchmarkSizes(benchmarkSizes.filter((value) => value !== size));
  }

  function handleResetSizes() {
    if (!dataset || isBenchmarking) return;
    updateBenchmarkSizes(BENCHMARK_SIZES.filter((size) => size <= dataset.orderCount));
    setCustomSize("");
  }

  function handleRunBenchmark() {
    if (!dataset || isBenchmarking || benchmarkSizes.length === 0) return;
    const selectedSizes = [...benchmarkSizes];
    setIsBenchmarking(true);
    setBenchmarkError("");
    setBenchmarkResults(null);
    // Let React paint the loading state before running the synchronous benchmark.
    window.setTimeout(() => {
      try {
        setBenchmarkResults(runFullBenchmark(dataset.orders, selectedSizes));
      } catch (error) {
        setBenchmarkError(error instanceof Error ? error.message : "Benchmark gagal dijalankan.");
      } finally {
        setIsBenchmarking(false);
      }
    }, 40);
  }

  if (isLoading) {
    return (
      <main className="loading-screen">
        <div className="loading-mark">S</div>
        <div className="loading-spinner" />
        <h1>Menyiapkan Superstore</h1>
        <p>Memuat 9.994 baris data dan mengelompokkan pesanan...</p>
      </main>
    );
  }

  if (loadingError || !dataset) {
    return (
      <main className="error-screen">
        <div className="error-panel">
          <span className="eyebrow">DATASET ERROR</span>
          <h1>Dataset belum dapat dimuat</h1>
          <p>{loadingError || "Tidak ada data yang tersedia."}</p>
          <p className="muted">
            Pastikan file <code>public/superstore.json</code> tersedia, lalu
            jalankan ulang aplikasi.
          </p>
          <button
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            Coba lagi
          </button>
        </div>
      </main>
    );
  }

  const foundOrder = searchResult?.record ?? null;
  const duplicateOrders = dataset.multiItemOrderCount;
  const activeSortTimeMs = activeSearchScope?.sortingTimeMs ?? dataset.sortingTimeMs;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Superstore home">
          <span className="brand-mark">
            <img
              src={`${import.meta.env.BASE_URL}aka-logo.png`}
              alt="Superstore logo"
            />
          </span>
          <span className="brand-copy">
            <strong>superstore</strong>
            <small>TRANSACTION INTELLIGENCE</small>
          </span>
        </a>
        <div className="topbar-right">
          <span className="dataset-status">Dataset loaded</span>
          <span className="topbar-divider" />
          <span className="topbar-source">Superstore Dataset · 2014–2017</span>
        </div>
      </header>

      <main id="top" className="main-container">
        <section className="page-intro">
          <div>
            <div className="eyebrow">
              <span className="eyebrow-line" /> RETAIL OPERATIONS / FINANCE
            </div>
            <h1>
              Transaction <span>search</span>
            </h1>
            <p className="page-description">
              Temukan detail pesanan dan bandingkan performa algoritma pencarian
              pada dataset Superstore.
            </p>
          </div>
          <div className="intro-date">
            <span>DATA PERIOD</span>
            <strong>2014 — 2017</strong>
          </div>
        </section>

        <nav className="page-tabs" aria-label="Halaman dashboard">
          <button
            className={`page-tab ${activePage === "search" ? "active" : ""}`}
            onClick={() => setActivePage("search")}
          >
            <span className="tab-icon">⌕</span> Transaction Search
          </button>
          <button
            className={`page-tab ${activePage === "benchmark" ? "active" : ""}`}
            onClick={() => setActivePage("benchmark")}
          >
            <span className="tab-icon">▥</span> Algorithm Benchmark
          </button>
          <span className="tab-spacer" />
          <span className="tab-dataset">SOURCE: KAGGLE / SUPERSTORE</span>
        </nav>

        <section className="metrics-grid" aria-label="Dataset overview">
          <MetricCard
            label="SOURCE ROWS"
            value={formatNumber(dataset.rowCount)}
            detail="Baris produk dari dataset asli"
            icon="▤"
          />
          <MetricCard
            label="UNIQUE ORDERS"
            value={formatNumber(dataset.orderCount)}
            detail="Order ID setelah pengelompokan"
            icon="#"
          />
          <MetricCard
            label="MULTI-ITEM ORDERS"
            value={formatNumber(duplicateOrders)}
            detail="Pesanan berisi lebih dari satu produk"
            icon="▦"
          />
          <MetricCard
            label="BINARY SORT SETUP"
            value={formatMilliseconds(activePage === "search" ? activeSortTimeMs : dataset.sortingTimeMs)}
            detail={activePage === "search"
              ? `Sorting untuk n = ${formatNumber(activeSearchSize)}, diukur terpisah`
              : "Sorting dataset penuh, diukur terpisah"}
            icon="↕"
          />
        </section>

        {activePage === "search" ? (
          <SearchPage
            dataset={dataset}
            mode={mode}
            onModeChange={handleModeChange}
            orderIdInput={orderIdInput}
            onInputChange={setOrderIdInput}
            searchSizeInput={searchSizeInput}
            activeSearchSize={activeSearchSize}
            activeSortTimeMs={activeSortTimeMs}
            searchSizeError={searchSizeError}
            hasPendingSearchSize={hasPendingSearchSize}
            onSearchSizeChange={handleSearchSizeChange}
            onApplySearchSize={() => applySearchSize()}
            onResetSearchSize={() => applySearchSize(String(dataset.orderCount))}
            onSearch={handleSearch}
            result={searchResult}
            searchedOrderId={searchedOrderId}
            order={foundOrder}
          />
        ) : (
          <BenchmarkPage
            results={benchmarkResults}
            isRunning={isBenchmarking}
            onRun={handleRunBenchmark}
            availableOrders={dataset.orderCount}
            sizes={benchmarkSizes}
            customSize={customSize}
            sizeError={sizeError}
            benchmarkError={benchmarkError}
            onCustomSizeChange={(value) => {
              setCustomSize(value);
              setSizeError("");
            }}
            onAddSize={handleAddSize}
            onRemoveSize={handleRemoveSize}
            onResetSizes={handleResetSizes}
          />
        )}

        <footer className="footer">
          <span>SUPERSTORE TRANSACTION SEARCH</span>
          <span>
            Linear Search · Recursive Binary Search · Strategy Pattern
          </span>
        </footer>
      </main>
    </div>
  );
}

interface SearchPageProps {
  dataset: PreparedDataset;
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  orderIdInput: string;
  onInputChange: (value: string) => void;
  searchSizeInput: string;
  activeSearchSize: number;
  activeSortTimeMs: number;
  searchSizeError: string;
  hasPendingSearchSize: boolean;
  onSearchSizeChange: (value: string) => void;
  onApplySearchSize: () => void;
  onResetSearchSize: () => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  result: SearchResult<OrderRecord> | null;
  searchedOrderId: string;
  order: OrderRecord | null;
}

function SearchPage({
  dataset,
  mode,
  onModeChange,
  orderIdInput,
  onInputChange,
  searchSizeInput,
  activeSearchSize,
  activeSortTimeMs,
  searchSizeError,
  hasPendingSearchSize,
  onSearchSizeChange,
  onApplySearchSize,
  onResetSearchSize,
  onSearch,
  result,
  searchedOrderId,
  order,
}: SearchPageProps) {
  return (
    <section className="content-section">
      <div className="section-heading">
        <div>
          <span className="section-kicker">01 / SEARCH CONSOLE</span>
          <h2>Find a transaction</h2>
        </div>
        <span className="section-note">Exact match by Order ID</span>
      </div>

      <div className="search-layout">
        <section className="search-panel panel">
          <div className="panel-overline">SEARCH CONFIGURATION</div>
          <form onSubmit={onSearch} noValidate>
            <label className="field-label" htmlFor="order-id">
              Order ID
            </label>
            <div className="search-input-wrap">
              <span className="input-search-icon">⌕</span>
              <input
                id="order-id"
                value={orderIdInput}
                onChange={(event) => onInputChange(event.target.value)}
                placeholder="Contoh: CA-2016-152156"
                autoComplete="off"
                spellCheck={false}
              />
              {orderIdInput && (
                <button
                  type="button"
                  className="clear-input"
                  onClick={() => onInputChange("")}
                  aria-label="Hapus input"
                >
                  ×
                </button>
              )}
            </div>

            <div className="search-size-config">
              <div className="search-size-heading">
                <label className="field-label" htmlFor="search-input-size">Input size (n)</label>
                <button
                  type="button"
                  className="search-size-reset"
                  onClick={onResetSearchSize}
                  disabled={activeSearchSize === dataset.orderCount && !hasPendingSearchSize}
                >
                  Use full dataset
                </button>
              </div>
              <div className="search-size-controls">
                <input
                  id="search-input-size"
                  type="number"
                  min={1}
                  max={dataset.orderCount}
                  step={1}
                  value={searchSizeInput}
                  onChange={(event) => onSearchSizeChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      onApplySearchSize();
                    }
                  }}
                  aria-invalid={Boolean(searchSizeError)}
                  aria-describedby="search-size-help"
                />
                <button
                  type="button"
                  className="button search-size-apply"
                  onClick={onApplySearchSize}
                  disabled={!hasPendingSearchSize}
                >
                  Apply
                </button>
              </div>
              <p className="search-size-help" id="search-size-help">
                Rentang: 1–{formatNumber(dataset.orderCount)} pesanan unik.
                Sampel menggunakan n pesanan pertama dari urutan asli.
              </p>
              {searchSizeError && <p className="search-size-error" role="alert">{searchSizeError}</p>}
              {hasPendingSearchSize && !searchSizeError && (
                <p className="search-size-pending" role="status">Klik Apply untuk menggunakan ukuran baru.</p>
              )}
              {activeSearchSize < dataset.orderCount && (
                <p className="search-size-notice">Mode sampel aktif. Pesanan di luar sampel tidak akan ditemukan.</p>
              )}
            </div>

            <label className="field-label algorithm-label">
              Search algorithm
            </label>
            <div
              className="algorithm-options"
              role="radiogroup"
              aria-label="Pilih algoritma pencarian"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "linear"}
                className={`algorithm-option ${mode === "linear" ? "selected" : ""}`}
                onClick={() => onModeChange("linear")}
              >
                <span className="algorithm-radio">
                  {mode === "linear" ? "●" : ""}
                </span>
                <span className="algorithm-option-copy">
                  <strong>Linear Search</strong>
                  <small>Iterative · O(n)</small>
                </span>
                <span className="algorithm-tag">UNSORTED</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "binary"}
                className={`algorithm-option ${mode === "binary" ? "selected" : ""}`}
                onClick={() => onModeChange("binary")}
              >
                <span className="algorithm-radio">
                  {mode === "binary" ? "●" : ""}
                </span>
                <span className="algorithm-option-copy">
                  <strong>Binary Search</strong>
                  <small>Recursive · O(log n)</small>
                </span>
                <span className="algorithm-tag sorted">SORTED</span>
              </button>
            </div>

            <div className="algorithm-hint">
              {mode === "linear"
                ? "Memeriksa data secara berurutan dari awal hingga Order ID ditemukan."
                : `Data telah diurutkan dengan Merge Sort sebelum pencarian. Biaya sorting awal: ${formatMilliseconds(activeSortTimeMs)} (tidak dihitung dalam waktu pencarian).`}
            </div>
            <button
              type="submit"
              className="button button-primary search-submit"
              disabled={hasPendingSearchSize}
            >
              <span>Run search</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <div className="search-panel-foot">
            <span>SEARCH SPACE</span>
            <strong>{formatNumber(activeSearchSize)} unique Order IDs</strong>
          </div>
        </section>

        <section className="result-panel panel">
          <div className="result-header">
            <div>
              <span className="section-kicker">02 / SEARCH OUTPUT</span>
              <h3>Transaction details</h3>
            </div>
            {result && (
              <span
                className={`result-status ${result.found ? "found" : "not-found"}`}
              >
                {result.found ? "MATCH FOUND" : "NOT FOUND"}
              </span>
            )}
          </div>
          {!result ? (
            <div className="empty-result">
              <div className="empty-graphic">
                <span>⌕</span>
                <i />
                <i />
                <i />
              </div>
              <strong>Belum ada pencarian</strong>
              <p>
                Masukkan Order ID dan jalankan algoritma untuk melihat detail
                pesanan serta metrik pencarian.
              </p>
            </div>
          ) : result.found && order ? (
            <>
              <div className="found-order-id">
                <span>ORDER REFERENCE</span>
                <strong>{searchedOrderId}</strong>
              </div>
              <div className="order-meta-grid">
                <MetaItem label="Customer" value={order.customerName} />
                <MetaItem label="Customer ID" value={order.customerId} />
                <MetaItem label="Order date" value={order.orderDate} />
                <MetaItem label="Ship date" value={order.shipDate} />
                <MetaItem label="Ship mode" value={order.shipMode} />
                <MetaItem
                  label="Location"
                  value={`${order.city}, ${order.state}`}
                />
              </div>
              <div className="order-summary-grid">
                <div>
                  <span>ORDER SALES</span>
                  <strong>{formatCurrency(order.totalSales)}</strong>
                </div>
                <div>
                  <span>ITEM QUANTITY</span>
                  <strong>{formatNumber(order.totalQuantity)}</strong>
                </div>
                <div>
                  <span>NET PROFIT</span>
                  <strong
                    className={order.totalProfit < 0 ? "negative-value" : ""}
                  >
                    {formatCurrency(order.totalProfit)}
                  </strong>
                </div>
              </div>
              <div className="items-heading">
                <div>
                  <strong>Ordered items</strong>
                  <span>
                    {order.items.length} product line
                    {order.items.length === 1 ? "" : "s"}
                  </span>
                </div>
                <span>ROW-LEVEL DETAILS</span>
              </div>
              <div className="table-scroll">
                <table className="items-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Qty</th>
                      <th>Discount</th>
                      <th>Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.rowId}>
                        <td>
                          <span className="product-name">
                            {item.productName}
                          </span>
                          <small>Product ID: {item.productId}</small>
                        </td>
                        <td>
                          <span className="category-chip">{item.category}</span>
                          <small>{item.subCategory}</small>
                        </td>
                        <td>{formatNumber(item.quantity)}</td>
                        <td>{formatNumber(item.discount * 100, 1)}%</td>
                        <td className="sales-cell">
                          {formatCurrency(item.sales)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="not-found-state">
              <span className="not-found-icon">!</span>
              <strong>Order ID tidak ditemukan</strong>
              <p>
                Tidak ada transaksi dengan ID <b>{searchedOrderId}</b> dalam
                {" "}{formatNumber(activeSearchSize)} pesanan yang sedang dicari.
                {activeSearchSize < dataset.orderCount
                  ? " ID mungkin berada di luar sampel. Gunakan full dataset untuk memeriksa seluruh pesanan."
                  : " Periksa kembali penulisan Order ID."}
              </p>
            </div>
          )}

          {result && (
            <div className="performance-strip">
              <div>
                <span>ALGORITHM</span>
                <strong>
                  {mode === "linear"
                    ? "Linear Search"
                    : "Recursive Binary Search"}
                </strong>
              </div>
              <div>
                <span>COMPARISONS</span>
                <strong>{formatNumber(result.comparisons)}</strong>
              </div>
              <div>
                <span>AVG. SEARCH TIME</span>
                <strong>{formatSearchDuration(result.executionTimeMs)}</strong>
              </div>
              <div>
                <span>COMPLEXITY</span>
                <strong>{mode === "linear" ? "O(n)" : "O(log n)"}</strong>
              </div>
            </div>
          )}
        </section>
      </div>
      <div className="search-explainer">
        <span className="explainer-icon">i</span>
        <p>
          <strong>Catatan struktur data:</strong> satu Order ID dapat muncul
          pada beberapa baris produk. Aplikasi mengelompokkan baris tersebut
          menjadi satu pesanan, sehingga hasil pencarian menampilkan seluruh
          produk dalam pesanan yang sama tanpa menghapus data item.
        </p>
      </div>
    </section>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="meta-item">
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

interface BenchmarkPageProps {
  results: BenchmarkScenarioResult[] | null;
  isRunning: boolean;
  onRun: () => void;
  availableOrders: number;
  sizes: number[];
  customSize: string;
  sizeError: string;
  benchmarkError: string;
  onCustomSizeChange: (value: string) => void;
  onAddSize: (event: FormEvent<HTMLFormElement>) => void;
  onRemoveSize: (size: number) => void;
  onResetSizes: () => void;
}

function BenchmarkPage({
  results,
  isRunning,
  onRun,
  availableOrders,
  sizes,
  customSize,
  sizeError,
  benchmarkError,
  onCustomSizeChange,
  onAddSize,
  onRemoveSize,
  onResetSizes,
}: BenchmarkPageProps) {
  return (
    <section className="content-section benchmark-section">
      <div className="section-heading benchmark-heading">
        <div>
          <span className="section-kicker">02 / PERFORMANCE LAB</span>
          <h2>Algorithm benchmark</h2>
          <p>
            Ukur waktu eksekusi dan jumlah perbandingan pada ukuran data yang
            berbeda.
          </p>
        </div>
        <button
          className="button button-primary run-benchmark"
          onClick={onRun}
          disabled={isRunning || sizes.length === 0}
        >
          {isRunning ? (
            <>
              <span className="button-spinner" /> Running benchmark...
            </>
          ) : (
            <>
              <span>Run benchmark</span>
              <span>↗</span>
            </>
          )}
        </button>
      </div>

      <div className="benchmark-info-grid">
        <div className="benchmark-info-card">
          <span>DATA SIZE (n)</span>
          <strong>{sizes.length ? sizes.map((size) => formatNumber(size)).join(" · ") : "Belum dipilih"}</strong>
          <small>
            {availableOrders.toLocaleString("id-ID")} distinct orders tersedia
            dari dataset asli.
          </small>
        </div>
        <div className="benchmark-info-card">
          <span>MEASUREMENT</span>
          <strong>performance.now()</strong>
          <small>
            Timer presisi tinggi; hanya eksekusi search yang diukur.
          </small>
        </div>
        <div className="benchmark-info-card">
          <span>BINARY PREPARATION</span>
          <strong>Custom Merge Sort</strong>
          <small>
            Sorting dilakukan sebelum pengukuran search dan dicatat terpisah.
          </small>
        </div>
      </div>

      <section className="benchmark-config panel" aria-labelledby="benchmark-config-title">
        <div className="benchmark-config-heading">
          <div>
            <span className="section-kicker">BENCHMARK CONFIGURATION</span>
            <h3 id="benchmark-config-title">Input sizes (n)</h3>
            <p>Pilih ukuran data untuk menguji kedua algoritma. Enam ukuran default tetap tersedia.</p>
          </div>
          <button
            type="button"
            className="button benchmark-reset"
            onClick={onResetSizes}
            disabled={isRunning}
          >
            Reset defaults
          </button>
        </div>

        <div className="benchmark-size-list" aria-label="Ukuran input terpilih">
          {sizes.length === 0 ? (
            <span className="benchmark-config-help">Belum ada ukuran input. Tambahkan ukuran atau reset default.</span>
          ) : sizes.map((size) => (
            <span className="benchmark-size-chip" key={size}>
              {formatNumber(size)}
              <button
                type="button"
                onClick={() => onRemoveSize(size)}
                disabled={isRunning}
                aria-label={`Hapus ukuran ${size}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>

        <form className="benchmark-size-form" onSubmit={onAddSize} noValidate>
          <div className="benchmark-size-field">
            <label className="field-label" htmlFor="benchmark-custom-size">Custom input size</label>
            <input
              id="benchmark-custom-size"
              type="number"
              min={1}
              max={availableOrders}
              step={1}
              value={customSize}
              onChange={(event) => onCustomSizeChange(event.target.value)}
              placeholder="Contoh: 1500"
              disabled={isRunning || sizes.length >= MAX_BENCHMARK_SIZES}
              aria-invalid={Boolean(sizeError)}
              aria-describedby={sizeError ? "benchmark-size-error" : "benchmark-size-help"}
            />
          </div>
          <button
            type="submit"
            className="button button-primary benchmark-add-size"
            disabled={isRunning || sizes.length >= MAX_BENCHMARK_SIZES}
          >
            + Add size
          </button>
        </form>
        {sizeError && <p id="benchmark-size-error" className="benchmark-config-error" role="alert">{sizeError}</p>}
        <div className="benchmark-config-foot" id="benchmark-size-help">
          <span>Rentang: 1–{formatNumber(availableOrders)} pesanan unik. Maksimal {MAX_BENCHMARK_SIZES} ukuran per pengujian.</span>
          <strong aria-live="polite">{sizes.length} input size{sizes.length === 1 ? "" : "s"} selected</strong>
        </div>
      </section>

      {benchmarkError && <p className="benchmark-config-error" role="alert">{benchmarkError}</p>}

      {!results ? (
        <div className="benchmark-placeholder panel">
          <div className="benchmark-placeholder-mark">↗</div>
          <h3>{isRunning ? "Running benchmark..." : "Ready to measure"}</h3>
          <p>
            Jalankan benchmark untuk membandingkan Linear Search dan Recursive
            Binary Search pada ukuran data terpilih serta tiga skenario pencarian.
          </p>
          <div className="benchmark-placeholder-tags">
            <span>{sizes.length} DATA SIZES</span>
            <span>3 SCENARIOS</span>
            <span>2 ALGORITHMS</span>
          </div>
        </div>
      ) : (
        <>
          <div className="benchmark-result-banner">
            <div>
              <span className="section-kicker">BENCHMARK COMPLETED</span>
              <strong>{results.reduce((total, scenario) => total + scenario.points.length, 0)} data points per algorithm</strong>
              <small>
                Waktu ditampilkan sebagai rata-rata per satu pencarian. Klik
                tombol Run benchmark untuk mengulang pengujian.
              </small>
            </div>
            <span className="completed-icon">✓</span>
          </div>
          <div className="charts-grid">
            {results.map((scenario) => (
              <BenchmarkChart
                key={scenario.scenario}
                title={scenario.label}
                subtitle={scenario.description}
                points={scenario.points}
              />
            ))}
          </div>
          {results.map((scenario) => (
            <section
              className="benchmark-table-panel panel"
              key={`table-${scenario.scenario}`}
            >
              <div className="benchmark-table-heading">
                <div>
                  <span className="section-kicker">
                    {scenario.scenario.toUpperCase()} CASE
                  </span>
                  <h3>{scenario.label} measurements</h3>
                </div>
                <p>{scenario.description}</p>
              </div>
              <div className="table-scroll">
                <table className="benchmark-table">
                  <thead>
                    <tr>
                      <th>n</th>
                      <th>Linear time / search</th>
                      <th>Binary time / search</th>
                      <th>Linear comparisons</th>
                      <th>Binary comparisons</th>
                      <th>Binary sort setup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scenario.points.map((point) => (
                      <tr key={point.size}>
                        <td>
                          <strong>{point.size}</strong>
                        </td>
                        <td>{formatBenchmarkDuration(point.linearMs)}</td>
                        <td>{formatBenchmarkDuration(point.binaryMs)}</td>
                        <td>{formatNumber(point.linearComparisons, 2)}</td>
                        <td>{formatNumber(point.binaryComparisons, 2)}</td>
                        <td>{formatMilliseconds(point.binarySortMs)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </>
      )}

      <div className="complexity-grid">
        <article className="complexity-card">
          <span className="complexity-kicker">ITERATIVE</span>
          <h3>Linear Search</h3>
          <strong className="complexity-big">O(n)</strong>
          <p>
            Tidak membutuhkan data terurut. Cocok untuk dataset kecil atau
            pencarian sesekali ketika biaya sorting tidak sepadan.
          </p>
          <div className="complexity-foot">
            <span>BEST</span>
            <b>O(1)</b>
            <span>AVERAGE / WORST</span>
            <b>O(n)</b>
          </div>
        </article>
        <article className="complexity-card featured">
          <span className="complexity-kicker">RECURSIVE</span>
          <h3>Binary Search</h3>
          <strong className="complexity-big">O(log n)</strong>
          <p>
            Jauh lebih hemat per pencarian untuk dataset besar dan pencarian
            berulang, tetapi memerlukan data terurut lebih dulu.
          </p>
          <div className="complexity-foot">
            <span>BEST</span>
            <b>O(1)</b>
            <span>AVERAGE / WORST</span>
            <b>O(log n)</b>
          </div>
        </article>
      </div>
      <div className="search-explainer adr-note">
        <span className="explainer-icon">ADR</span>
        <p>
          <strong>Architecture Decision:</strong> pilih Linear Search untuk
          dataset kecil, data yang sering berubah, atau satu-dua kali pencarian.
          Pilih Binary Search ketika data sudah terurut atau akan dicari
          berkali-kali. Biaya sorting awal harus dipertimbangkan; untuk R
          pencarian, total biaya Binary Search secara kasar adalah O(n log n + R
          log n), sedangkan Linear Search adalah O(Rn).
        </p>
      </div>
    </section>
  );
}

export default App;
