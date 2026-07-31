import { Inventory } from './inventory.model.js';
import { StockAdjustment } from './stockAdjustment.model.js';

/**
 * inventory.repository.js — sole data access for Inventory and
 * StockAdjustment. Called exclusively by inventory.service.js.
 */

export async function findBySku(sku) {
  return Inventory.findOne({ sku });
}

export async function findByProductId(productId) {
  return Inventory.find({ productId });
}

export async function findById(id) {
  return Inventory.findById(id);
}

export async function createInventory(data) {
  return Inventory.create(data);
}

/**
 * Atomically adjusts stockQuantity by a signed delta, ONLY if the
 * result would not go negative. Returns null if the conditional check
 * fails (insufficient stock) — the service layer interprets that as a
 * business-rule failure, not a database error.
 */
export async function atomicAdjustStock(inventoryId, delta) {
  return Inventory.findOneAndUpdate(
    { _id: inventoryId, stockQuantity: { $gte: -delta } },
    { $inc: { stockQuantity: delta } },
    { new: true },
  );
}

/**
 * Atomically increases reservedQuantity, ONLY if enough is actually
 * available (stockQuantity - reservedQuantity >= amount). Uses $expr
 * since the comparison involves two fields on the same document, not a
 * fixed value.
 */
export async function atomicReserve(inventoryId, amount) {
  return Inventory.findOneAndUpdate(
    {
      _id: inventoryId,
      $expr: { $gte: [{ $subtract: ['$stockQuantity', '$reservedQuantity'] }, amount] },
    },
    { $inc: { reservedQuantity: amount } },
    { new: true },
  );
}

/**
 * Atomically releases a previously-made reservation.
 */
export async function atomicReleaseReservation(inventoryId, amount) {
  return Inventory.findOneAndUpdate(
    { _id: inventoryId, reservedQuantity: { $gte: amount } },
    { $inc: { reservedQuantity: -amount } },
    { new: true },
  );
}

export async function updateLowStockThreshold(inventoryId, threshold) {
  return Inventory.findByIdAndUpdate(inventoryId, { lowStockThreshold: threshold }, { new: true });
}

export async function findLowStock() {
  return Inventory.find({
    $expr: { $lte: [{ $subtract: ['$stockQuantity', '$reservedQuantity'] }, '$lowStockThreshold'] },
  });
}

export async function createAdjustmentRecord(data) {
  return StockAdjustment.create(data);
}

export async function listAdjustmentsForInventory(inventoryId, { limit = 20 } = {}) {
  return StockAdjustment.find({ inventoryId }).sort({ createdAt: -1 }).limit(limit);
}

export async function listAdjustmentsForProduct(productId, { limit = 20 } = {}) {
  return StockAdjustment.find({ productId }).sort({ createdAt: -1 }).limit(limit);
}

export default {
  findBySku,
  findByProductId,
  findById,
  createInventory,
  atomicAdjustStock,
  atomicReserve,
  atomicReleaseReservation,
  updateLowStockThreshold,
  findLowStock,
  createAdjustmentRecord,
  listAdjustmentsForInventory,
  listAdjustmentsForProduct,
};
