import type { OrderRecord, PreparedDataset, RawSuperstoreRow } from '../types';
import { mergeSortOrders } from '../algorithms/mergeSort';

function toItem(row: RawSuperstoreRow) {
  return {
    rowId: row.rowId,
    productId: row.productId,
    productName: row.productName,
    category: row.category,
    subCategory: row.subCategory,
    sales: Number(row.sales) || 0,
    quantity: Number(row.quantity) || 0,
    discount: Number(row.discount) || 0,
    profit: Number(row.profit) || 0,
  };
}

/**
 * Converts product-line rows into one record per distinct Order ID.
 * Repeated Order IDs are expected: they represent multiple products in one order.
 */
export function groupRowsByOrder(rows: RawSuperstoreRow[]): OrderRecord[] {
  const byOrderId = new Map<string, OrderRecord>();
  const orders: OrderRecord[] = [];

  for (const row of rows) {
    if (!row || typeof row.orderId !== 'string' || row.orderId.length === 0) continue;

    let order = byOrderId.get(row.orderId);
    if (!order) {
      order = {
        orderId: row.orderId,
        orderDate: row.orderDate,
        shipDate: row.shipDate,
        shipMode: row.shipMode,
        customerId: row.customerId,
        customerName: row.customerName,
        segment: row.segment,
        country: row.country,
        city: row.city,
        state: row.state,
        postalCode: row.postalCode,
        region: row.region,
        items: [],
        totalSales: 0,
        totalQuantity: 0,
        totalProfit: 0,
      };
      byOrderId.set(row.orderId, order);
      orders.push(order);
    }

    const item = toItem(row);
    order.items.push(item);
    order.totalSales += item.sales;
    order.totalQuantity += item.quantity;
    order.totalProfit += item.profit;
  }

  return orders;
}

export function prepareDataset(rows: RawSuperstoreRow[]): PreparedDataset {
  const groupingStart = performance.now();
  const orders = groupRowsByOrder(rows);
  const groupingTimeMs = performance.now() - groupingStart;

  // Binary Search uses a separately sorted copy; the original order is preserved for Linear Search.
  const sortingStart = performance.now();
  const sortedOrders = mergeSortOrders(orders);
  const sortingTimeMs = performance.now() - sortingStart;

  return {
    rows,
    orders,
    sortedOrders,
    rowCount: rows.length,
    orderCount: orders.length,
    multiItemOrderCount: orders.reduce((count, order) => count + (order.items.length > 1 ? 1 : 0), 0),
    groupingTimeMs,
    sortingTimeMs,
  };
}
