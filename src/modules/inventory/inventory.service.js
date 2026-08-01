import {
  findBySku,
  findByProductId,
  findById,
  createInventory as repoCreateInventory,
  atomicAdjustStock,
  atomicReserve,
  atomicReleaseReservation,
  updateLowStockThreshold as repoUpdateLowStockThreshold,
  findLowStock as repoFindLowStock,
  createAdjustmentRecord,
  listAdjustmentsForInventory,
  listAdjustmentsForProduct,
} from './inventory.repository.js';
import {
  toInventoryDto,
  toStockAdjustmentDto,
  STOCK_ADJUSTMENT_REASON,
} from './inventory.types.js';
import { getProductByIdAdmin } from '../products/products.service.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

/**
 * inventory.service.js
 *
 * THE single, centralized doorway for every stock change in the system
 * (this sprint's hard architecture rule). Every function that changes a
 * quantity here ALSO writes an audit record in the same call — there is
 * no code path in this file that adjusts stock without producing one.
 */

async function recordAdjustment({ inventory, reason, delta, before, actorUserId = null }) {
  await createAdjustmentRecord({
    inventoryId: inventory._id,
    productId: inventory.productId,
    reason,
    quantityDelta: delta,
    quantityBefore: before,
    quantityAfter: before + delta,
    actorUserId,
  });
}

export async function createInventory(data) {
  const existing = await findBySku(data.sku);
  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.SLUG_ALREADY_EXISTS,
      'An inventory record with this SKU already exists.',
    );
  }
  const inventory = await repoCreateInventory(data);
  if (inventory.stockQuantity > 0) {
    await recordAdjustment({
      inventory,
      reason: STOCK_ADJUSTMENT_REASON.INITIAL_STOCK,
      delta: inventory.stockQuantity,
      before: 0,
    });
  }
  return toInventoryDto(inventory);
}

export async function getInventoryBySku(sku) {
  const inventory = await findBySku(sku);
  if (!inventory) throw new NotFoundError('Inventory record not found.');
  return toInventoryDto(inventory);
}

export async function getInventoryForProduct(productId) {
  const records = await findByProductId(productId);
  return records.map(toInventoryDto);
}

/**
 * Adjusts physical stock (restock, damage, correction, return). Uses the
 * atomic conditional update — if it returns null, the adjustment would
 * have driven stock negative, and this throws OUT_OF_STOCK rather than
 * silently doing nothing or corrupting state.
 */
export async function adjustStock(inventoryId, { delta, reason, actorUserId = null }) {
  const before = await findById(inventoryId);
  if (!before) throw new NotFoundError('Inventory record not found.');

  const updated = await atomicAdjustStock(inventoryId, delta);
  if (!updated) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.OUT_OF_STOCK,
      'This adjustment would result in negative stock.',
    );
  }

  await recordAdjustment({
    inventory: updated,
    reason,
    delta,
    before: before.stockQuantity,
    actorUserId,
  });

  // Additive only — see auth.service.js's register() for the same
  // pattern. Two deliberately narrow conditions, not "any adjustment":
  //
  // INVENTORY_LOW_STOCK only fires when CROSSING into low stock (was
  // above threshold, now at or below it) — not on every subsequent
  // decrease while already low, which would otherwise alert-fatigue an
  // admin for the same ongoing situation.
  const crossedIntoLowStock =
    delta < 0 &&
    before.stockQuantity > before.lowStockThreshold &&
    updated.stockQuantity <= updated.lowStockThreshold;
  if (crossedIntoLowStock) {
    getProductByIdAdmin(updated.productId)
      .then((product) =>
        eventBus.publish(DOMAIN_EVENTS.INVENTORY_LOW_STOCK, {
          productId: updated.productId,
          productName: product.name,
          sku: updated.sku,
          availableQuantity: updated.stockQuantity - updated.reservedQuantity,
          threshold: updated.lowStockThreshold,
          adminEmail: process.env.ADMIN_NOTIFICATION_EMAIL,
        }),
      )
      .catch(() => {});
  }

  // INVENTORY_RESTORED only fires for a CORRECTION-reasoned increase —
  // this is specifically what Payment's failure-triggered restoration
  // uses (see payment.service.js's restoreInventoryForOrder), not a
  // normal RESTOCK from a supplier delivery, which is a completely
  // different business event with no notification need.
  if (delta > 0 && reason === STOCK_ADJUSTMENT_REASON.CORRECTION) {
    eventBus
      .publish(DOMAIN_EVENTS.INVENTORY_RESTORED, { productId: updated.productId })
      .catch(() => {});
  }

  return toInventoryDto(updated);
}

/**
 * Reserves stock (e.g., for a future Cart/Orders flow). Fails with
 * OUT_OF_STOCK if insufficient AVAILABLE stock exists — deliberately
 * checked against availableQuantity (stock - reserved), not raw stock.
 */
export async function reserveStock(inventoryId, amount, { actorUserId = null } = {}) {
  const before = await findById(inventoryId);
  if (!before) throw new NotFoundError('Inventory record not found.');

  const updated = await atomicReserve(inventoryId, amount);
  if (!updated) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.OUT_OF_STOCK,
      'Insufficient available stock to reserve this quantity.',
    );
  }

  await recordAdjustment({
    inventory: updated,
    reason: STOCK_ADJUSTMENT_REASON.RESERVE,
    delta: amount,
    before: before.reservedQuantity,
    actorUserId,
  });

  return toInventoryDto(updated);
}

export async function releaseReservation(inventoryId, amount, { actorUserId = null } = {}) {
  const before = await findById(inventoryId);
  if (!before) throw new NotFoundError('Inventory record not found.');

  const updated = await atomicReleaseReservation(inventoryId, amount);
  if (!updated) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.VALIDATION_ERROR,
      'Cannot release more than is currently reserved.',
    );
  }

  await recordAdjustment({
    inventory: updated,
    reason: STOCK_ADJUSTMENT_REASON.RELEASE_RESERVATION,
    delta: -amount,
    before: before.reservedQuantity,
    actorUserId,
  });

  return toInventoryDto(updated);
}

export async function updateLowStockThreshold(inventoryId, threshold) {
  const updated = await repoUpdateLowStockThreshold(inventoryId, threshold);
  if (!updated) throw new NotFoundError('Inventory record not found.');
  return toInventoryDto(updated);
}

export async function listLowStock() {
  const records = await repoFindLowStock();
  return records.map(toInventoryDto);
}

export async function getAdjustmentHistory(inventoryId) {
  const records = await listAdjustmentsForInventory(inventoryId);
  return records.map(toStockAdjustmentDto);
}

export async function getProductAdjustmentHistory(productId) {
  const records = await listAdjustmentsForProduct(productId);
  return records.map(toStockAdjustmentDto);
}

export default {
  createInventory,
  getInventoryBySku,
  getInventoryForProduct,
  adjustStock,
  reserveStock,
  releaseReservation,
  updateLowStockThreshold,
  listLowStock,
  getAdjustmentHistory,
  getProductAdjustmentHistory,
};
