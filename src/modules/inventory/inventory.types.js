import { STOCK_DISPLAY_STATUS } from '../products/products.types.js';

/**
 * inventory.types.js
 *
 * Foundational data shapes for the Inventory module. Zero dependencies
 * on any Inventory file — only reuses STOCK_DISPLAY_STATUS from
 * products.types.js (a plain constants import, not a repository/model
 * import, so this does not violate the "Product must NOT depend on
 * Inventory" rule — the dependency here runs Inventory -> Product's
 * types, which is fine; Product never imports anything from Inventory).
 *
 * KEY DESIGN DECISION, flagged before any model exists: availableQuantity
 * is NEVER stored — it is always computed as stockQuantity minus
 * reservedQuantity at read time. Storing all three as independent
 * numbers would require every write path to keep them in sync
 * perfectly, forever; deriving one of them removes that entire class of
 * drift bug by construction.
 *
 * "Single Warehouse Architecture, designed for future multi-warehouse
 * support": every inventory record carries a warehouseId now, even
 * though only one warehouse (DEFAULT_WAREHOUSE_ID) exists this sprint —
 * this avoids a schema migration later purely to add multi-warehouse
 * support, the same forward-compatible pattern used for
 * avatarPublicId in the Users module and priceOverride in Products.
 */

export const DEFAULT_WAREHOUSE_ID = 'default';

/**
 * Why a stock adjustment happened — required on every adjustment,
 * feeding the audit trail (this sprint's "all stock changes must
 * create an audit record" rule). RESERVE/RELEASE_RESERVATION exist now,
 * ahead of Cart/Orders (Sprints 6-7), because reservation is a stock
 * concept Inventory must support from day one, even before anything
 * calls it yet.
 */
export const STOCK_ADJUSTMENT_REASON = Object.freeze({
  INITIAL_STOCK: 'initial_stock',
  RESTOCK: 'restock',
  SALE: 'sale',
  RETURN: 'return',
  DAMAGE: 'damage',
  CORRECTION: 'correction',
  RESERVE: 'reserve',
  RELEASE_RESERVATION: 'release_reservation',
});

/**
 * @typedef {Object} InventoryDto
 * @property {string} id
 * @property {string} productId
 * @property {string|null} variantId
 * @property {string} sku
 * @property {string} warehouseId
 * @property {number} stockQuantity - total physical units on hand
 * @property {number} reservedQuantity - committed but not yet fulfilled
 * @property {number} availableQuantity - COMPUTED: stockQuantity - reservedQuantity, never stored
 * @property {number} lowStockThreshold
 * @property {string} stockDisplayStatus - one of STOCK_DISPLAY_STATUS (products.types.js)
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} StockAdjustmentDto
 * @property {string} id
 * @property {string} inventoryId
 * @property {string} productId
 * @property {string} reason - one of STOCK_ADJUSTMENT_REASON
 * @property {number} quantityDelta - signed change (+restock, -sale)
 * @property {number} quantityBefore
 * @property {number} quantityAfter
 * @property {string|null} actorUserId - admin who made a manual adjustment; null for system-driven changes
 * @property {string} createdAt
 */

/**
 * Derives the coarse public-facing stock signal from actual quantities —
 * feeds STOCK_DISPLAY_STATUS, which Products (Sprint 4) already built
 * its DTO shape to accommodate but had no real data source for until now.
 *
 * @param {number} availableQuantity
 * @param {number} lowStockThreshold
 * @returns {string} one of STOCK_DISPLAY_STATUS
 */
export function deriveStockDisplayStatus(availableQuantity, lowStockThreshold) {
  if (availableQuantity <= 0) return STOCK_DISPLAY_STATUS.OUT_OF_STOCK;
  if (availableQuantity <= lowStockThreshold) return STOCK_DISPLAY_STATUS.LOW_STOCK;
  return STOCK_DISPLAY_STATUS.IN_STOCK;
}

/**
 * @param {import('mongoose').Document} inventoryDoc
 * @returns {InventoryDto}
 */
export function toInventoryDto(inventoryDoc) {
  const availableQuantity = inventoryDoc.stockQuantity - inventoryDoc.reservedQuantity;
  return {
    id: inventoryDoc._id.toString(),
    productId: inventoryDoc.productId.toString(),
    variantId: inventoryDoc.variantId ? inventoryDoc.variantId.toString() : null,
    sku: inventoryDoc.sku,
    warehouseId: inventoryDoc.warehouseId,
    stockQuantity: inventoryDoc.stockQuantity,
    reservedQuantity: inventoryDoc.reservedQuantity,
    availableQuantity,
    lowStockThreshold: inventoryDoc.lowStockThreshold,
    stockDisplayStatus: deriveStockDisplayStatus(availableQuantity, inventoryDoc.lowStockThreshold),
    updatedAt: inventoryDoc.updatedAt ? inventoryDoc.updatedAt.toISOString() : undefined,
  };
}

/**
 * @param {import('mongoose').Document} adjustmentDoc
 * @returns {StockAdjustmentDto}
 */
export function toStockAdjustmentDto(adjustmentDoc) {
  return {
    id: adjustmentDoc._id.toString(),
    inventoryId: adjustmentDoc.inventoryId.toString(),
    productId: adjustmentDoc.productId.toString(),
    reason: adjustmentDoc.reason,
    quantityDelta: adjustmentDoc.quantityDelta,
    quantityBefore: adjustmentDoc.quantityBefore,
    quantityAfter: adjustmentDoc.quantityAfter,
    actorUserId: adjustmentDoc.actorUserId ? adjustmentDoc.actorUserId.toString() : null,
    createdAt: adjustmentDoc.createdAt ? adjustmentDoc.createdAt.toISOString() : undefined,
  };
}

export default {
  DEFAULT_WAREHOUSE_ID,
  STOCK_ADJUSTMENT_REASON,
  deriveStockDisplayStatus,
  toInventoryDto,
  toStockAdjustmentDto,
};
