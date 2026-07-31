import * as cartService from './cart.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const getCart = asyncHandler(async (req, res) => {
  const cart = await cartService.getCart(req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, cart);
});

export const addItem = asyncHandler(async (req, res) => {
  const cart = await cartService.addItem(req.user.id, {
    productId: req.body.productId,
    variantId: req.body.variantId,
    quantity: req.body.quantity,
  });
  sendSuccess(res, HTTP_STATUS.CREATED, cart);
});

export const updateItemQuantity = asyncHandler(async (req, res) => {
  const cart = await cartService.updateItemQuantity(
    req.user.id,
    req.params.itemId,
    req.body.quantity,
  );
  sendSuccess(res, HTTP_STATUS.OK, cart);
});

export const removeItem = asyncHandler(async (req, res) => {
  const cart = await cartService.removeItem(req.user.id, req.params.itemId);
  sendSuccess(res, HTTP_STATUS.OK, cart);
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await cartService.clearCart(req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, cart);
});

export default {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
};
