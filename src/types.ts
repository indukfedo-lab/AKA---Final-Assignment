export interface RawSuperstoreRow {
  rowId: number;
  orderId: string;
  orderDate: string;
  shipDate: string;
  shipMode: string;
  customerId: string;
  customerName: string;
  segment: string;
  country: string;
  city: string;
  state: string;
  postalCode: string | number | null;
  region: string;
  productId: string;
  category: string;
  subCategory: string;
  productName: string;
  sales: number;
  quantity: number;
  discount: number;
  profit: number;
}

export interface OrderItem {
  rowId: number;
  productId: string;
  productName: string;
  category: string;
  subCategory: string;
  sales: number;
  quantity: number;
  discount: number;
  profit: number;
}

/** One distinct order. Multiple source rows are grouped into `items`. */
export interface OrderRecord {
  orderId: string;
  orderDate: string;
  shipDate: string;
  shipMode: string;
  customerId: string;
  customerName: string;
  segment: string;
  country: string;
  city: string;
  state: string;
  postalCode: string | number | null;
  region: string;
  items: OrderItem[];
  totalSales: number;
  totalQuantity: number;
  totalProfit: number;
}

export type SearchMode = 'linear' | 'binary';

export interface SearchResult<T> {
  record: T | null;
  comparisons: number;
  found: boolean;
  executionTimeMs: number;
}

export interface BenchmarkPoint {
  size: number;
  linearMs: number;
  binaryMs: number;
  linearComparisons: number;
  binaryComparisons: number;
  binarySortMs: number;
}

export type BenchmarkScenario = 'best' | 'average' | 'worst';

export interface BenchmarkScenarioResult {
  scenario: BenchmarkScenario;
  label: string;
  description: string;
  points: BenchmarkPoint[];
}

export interface PreparedDataset {
  rows: RawSuperstoreRow[];
  orders: OrderRecord[];
  sortedOrders: OrderRecord[];
  rowCount: number;
  orderCount: number;
  multiItemOrderCount: number;
  groupingTimeMs: number;
  sortingTimeMs: number;
}
