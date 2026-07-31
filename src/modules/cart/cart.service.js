import {
  findOrCreateCart,
  findExistingItem,
  pushNewItem,
  incrementItemQuantity,
  setItemQuantity,
  removeItem as repoRemoveItem,
  clearCart as repoClearCart,
} from './cart.repository.js';
import { calculateCartTotals, getCurrentUnitPrice } from './cart.calculation.service.js';
import { toCartItemEmbeddedShape, CART_LIMITS } from './cart.types.js';
import { getInventoryForProduct } from '../inventory/inventory.service.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

/**
 * cart.service.js — orchestration and business rules for the Cart
 * module. Calls INTO cart.calculation.service.js for any price/total,
 * and INTO inventory.service.js for stock checks — never computes a
 * price itself, never touches Inventory's repository.
 */

/**
 * Fails CLOSED, not open: a product with no inventory record at all is
 * treated as unverifiable and therefore not addable — see the file-level
 * note on why "no record = unlimited" would undermine this sprint's
 * inventory-validation requirement entirely.
 */
async function assertInventoryAvailable(productId, variantId, requestedQuantity) {
  const inventoryRecords = await getInventoryForProduct(productId);
  const matching = inventoryRecords.find((inv) => (inv.variantId || null) === (variantId || null));

  if (!matching) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.OUT_OF_STOCK,
      'This item is not currently available.',
    );
  }
  if (matching.availableQuantity < requestedQuantity) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.OUT_OF_STOCK,
      'Not enough stock available for the requested quantity.',
    );
  }
}

export async function getCart(userId) {
  const cart = await findOrCreateCart(userId);
  return calculateCartTotals(cart);
}

/**
 * Adds an item — merging into an existing line for the same
 * product+variant rather than creating a duplicate, per this sprint's
 * explicit "business rules belong in the Cart Service" instruction.
 */
export async function addItem(userId, { productId, variantId = null, quantity }) {
  const existing = await findExistingItem(userId, productId, variantId);
  const currentQuantityInCart = existing ? existing.quantity : 0;
  const newTotalQuantity = currentQuantityInCart + quantity;

  if (newTotalQuantity > CART_LIMITS.MAX_QUANTITY_PER_ITEM) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      `Cannot exceed ${CART_LIMITS.MAX_QUANTITY_PER_ITEM} of a single item in your cart.`,
    );
  }

  await assertInventoryAvailable(productId, variantId, newTotalQuantity);

  if (existing) {
    await incrementItemQuantity(userId, existing._id.toString(), quantity);
  } else {
    const unitPriceAtAdd = await getCurrentUnitPrice(productId, variantId);
    const newItem = toCartItemEmbeddedShape({ productId, variantId, quantity, unitPriceAtAdd });
    await pushNewItem(userId, newItem);
  }

  const cart = await findOrCreateCart(userId);
  return calculateCartTotals(cart);
}

export async function updateItemQuantity(userId, itemId, quantity) {
  const cart = await findOrCreateCart(userId);
  const item = cart.items.find((i) => i._id.toString() === itemId);
  if (!item) {
    throw new NotFoundError('Cart item not found.');
  }

  await assertInventoryAvailable(
    item.productId.toString(),
    item.variantId ? item.variantId.toString() : null,
    quantity,
  );

  const updated = await setItemQuantity(userId, itemId, quantity);
  return calculateCartTotals(updated);
}

/**
 * Idempotent: ensures a cart exists first, so removing an item from a
 * cart that was never created yet (or removing an item that was never
 * actually in the cart) succeeds rather than 404ing — matching the same
 * idempotent-DELETE precedent as Auth's logout endpoint (Sprint 2).
 */
export async function removeItem(userId, itemId) {
  await findOrCreateCart(userId);
  const updated = await repoRemoveItem(userId, itemId);
  return calculateCartTotals(updated);
}

/**
 * Also idempotent, same reasoning as removeItem.
 */
export async function clearCart(userId) {
  await findOrCreateCart(userId);
  const updated = await repoClearCart(userId);
  return calculateCartTotals(updated);
}

export default {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
