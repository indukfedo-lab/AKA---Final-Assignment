import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BenchmarkChart } from "./components/BenchmarkChart";
import { MetricCard } from "./components/MetricCard";
import { BENCHMARK_SIZES, runFullBenchmark } from "./algorithms/benchmark";
import {
  LinearSearchStrategy,
  RecursiveBinarySearchStrategy,
  SearchContext,
} from "./algorithms/searchStrategies";
import { prepareDataset } from "./data/prepareDataset";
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

function App() {
  const [dataset, setDataset] = useState<PreparedDataset | null>(null);
  const [loadingError, setLoadingError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [activePage, setActivePage] = useState<"search" | "benchmark">(
    "search",
  );
  const [mode, setMode] = useState<SearchMode>("linear");
  const [orderIdInput, setOrderIdInput] = useState("");
  const [searchResult, setSearchResult] =
    useState<SearchResult<OrderRecord> | null>(null);
  const [searchedOrderId, setSearchedOrderId] = useState("");
  const [benchmarkResults, setBenchmarkResults] = useState<
    BenchmarkScenarioResult[] | null
  >(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);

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

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dataset) return;

    const target = orderIdInput.trim().toUpperCase();
    if (!target) {
      setSearchResult(null);
      setSearchedOrderId("");
      return;
    }

    const context = new SearchContext(strategy);
    const data = mode === "linear" ? dataset.orders : dataset.sortedOrders;
    setSearchResult(context.execute(data, target));
    setSearchedOrderId(target);
  }

  function handleModeChange(nextMode: SearchMode) {
    setMode(nextMode);
    setSearchResult(null);
  }

  function handleRunBenchmark() {
    if (!dataset || isBenchmarking) return;
    setIsBenchmarking(true);
    // Let React paint the loading state before running the synchronous benchmark.
    window.setTimeout(() => {
      try {
        setBenchmarkResults(runFullBenchmark(dataset.orders));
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
            value={formatMilliseconds(dataset.sortingTimeMs)}
            detail="Biaya sorting awal, diukur terpisah"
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
          <form onSubmit={onSearch}>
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
                : `Data telah diurutkan dengan Merge Sort sebelum pencarian. Biaya sorting awal: ${formatMilliseconds(dataset.sortingTimeMs)} (tidak dihitung dalam waktu pencarian).`}
            </div>
            <button
              type="submit"
              className="button button-primary search-submit"
            >
              <span>Run search</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
          <div className="search-panel-foot">
            <span>SEARCH SPACE</span>
            <strong>{formatNumber(dataset.orderCount)} unique Order IDs</strong>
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
                Tidak ada transaksi dengan ID <b>{searchedOrderId}</b> pada
                dataset ini. Periksa kembali penulisan Order ID.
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
}

function BenchmarkPage({
  results,
  isRunning,
  onRun,
  availableOrders,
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
          disabled={isRunning}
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
          <strong>{BENCHMARK_SIZES.join(" · ")}</strong>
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

      {!results ? (
        <div className="benchmark-placeholder panel">
          <div className="benchmark-placeholder-mark">↗</div>
          <h3>Ready to measure</h3>
          <p>
            Jalankan benchmark untuk membandingkan Linear Search dan Recursive
            Binary Search pada enam ukuran data serta tiga skenario pencarian.
          </p>
          <div className="benchmark-placeholder-tags">
            <span>6 DATA SIZES</span>
            <span>3 SCENARIOS</span>
            <span>2 ALGORITHMS</span>
          </div>
        </div>
      ) : (
        <>
          <div className="benchmark-result-banner">
            <div>
              <span className="section-kicker">BENCHMARK COMPLETED</span>
              <strong>18 data points per algorithm</strong>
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
