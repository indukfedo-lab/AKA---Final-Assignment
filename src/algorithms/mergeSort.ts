import type { OrderRecord } from '../types';

/** Lexicographical comparison used consistently by Merge Sort and Binary Search. */
export function compareOrderIds(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/** Custom recursive Merge Sort. No built-in sorting function is used. */
export function mergeSortOrders(data: OrderRecord[]): OrderRecord[] {
  if (data.length <= 1) return data.slice();

  const middle = Math.floor(data.length / 2);
  const left = mergeSortOrders(data.slice(0, middle));
  const right = mergeSortOrders(data.slice(middle));
  return merge(left, right);
}

function merge(left: OrderRecord[], right: OrderRecord[]): OrderRecord[] {
  const merged: OrderRecord[] = [];
  let leftIndex = 0;
  let rightIndex = 0;

  while (leftIndex < left.length && rightIndex < right.length) {
    if (compareOrderIds(left[leftIndex].orderId, right[rightIndex].orderId) <= 0) {
      merged.push(left[leftIndex]);
      leftIndex += 1;
    } else {
      merged.push(right[rightIndex]);
      rightIndex += 1;
    }
  }

  while (leftIndex < left.length) {
    merged.push(left[leftIndex]);
    leftIndex += 1;
  }

  while (rightIndex < right.length) {
    merged.push(right[rightIndex]);
    rightIndex += 1;
  }

  return merged;
}
