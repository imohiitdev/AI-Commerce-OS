import { Cart } from './cart.model.js';

/**
 * cart.repository.js
 *
 * The only file permitted to query the Cart collection directly.
 * Deliberately "dumb": provides primitives only — whether adding a
 * duplicate product should merge into an existing line or create a new
 * one is a BUSINESS decision left entirely to cart.service.js, per this
 * sprint's explicit architecture rule. This file has no opinion on that.
 */

export async function findByUserId(userId) {
  return Cart.findOne({ userId });
}

/**
 * Atomically finds a user's cart, creating an empty one if none exists
 * yet — mirrors the same findOrCreate pattern already used for
 * UserProfile in the Users module.
 */
export async function findOrCreateCart(userId) {
  return Cart.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId, items: [] } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

/**
 * Finds the specific embedded item matching a product (+ optional
 * variant) within a user's cart, if one already exists — used by the
 * service layer to decide whether to merge or create a new line.
 */
export async function findExistingItem(userId, productId, variantId = null) {
  const cart = await Cart.findOne({ userId });
  if (!cart) return null;
  return (
    cart.items.find(
      (item) =>
        item.productId.toString() === productId &&
        (item.variantId ? item.variantId.toString() : null) === variantId,
    ) || null
  );
}

/**
 * Appends a brand-new line item.
 */
export async function pushNewItem(userId, itemData) {
  return Cart.findOneAndUpdate(
    { userId },
    { $push: { items: itemData } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

/**
 * Increments an existing item's quantity by a signed amount (used when
 * merging a duplicate add into an existing line).
 */
export async function incrementItemQuantity(userId, itemId, incrementBy) {
  return Cart.findOneAndUpdate(
    { userId, 'items._id': itemId },
    { $inc: { 'items.$.quantity': incrementBy } },
    { new: true, runValidators: true },
  );
}

/**
 * Sets an existing item's quantity to an absolute value (used by the
 * "update quantity" endpoint, as opposed to incrementing).
 */
export async function setItemQuantity(userId, itemId, quantity) {
  return Cart.findOneAndUpdate(
    { userId, 'items._id': itemId },
    { $set: { 'items.$.quantity': quantity } },
    { new: true, runValidators: true },
  );
}

export async function removeItem(userId, itemId) {
  return Cart.findOneAndUpdate({ userId }, { $pull: { items: { _id: itemId } } }, { new: true });
}

export async function clearCart(userId) {
  return Cart.findOneAndUpdate({ userId }, { $set: { items: [] } }, { new: true });
}

export default {
  findByUserId,
  findOrCreateCart,
  findExistingItem,
  pushNewItem,
  incrementItemQuantity,
  setItemQuantity,
  removeItem,
  clearCart,
};
