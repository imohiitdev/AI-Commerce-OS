import * as inventoryService from './inventory.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const createInventory = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.createInventory(req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, inventory);
});

export const getInventoryBySku = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.getInventoryBySku(req.params.sku);
  sendSuccess(res, HTTP_STATUS.OK, inventory);
});

export const getInventoryForProduct = asyncHandler(async (req, res) => {
  const records = await inventoryService.getInventoryForProduct(req.params.productId);
  sendSuccess(res, HTTP_STATUS.OK, records);
});

export const adjustStock = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.adjustStock(req.params.id, {
    delta: req.body.delta,
    reason: req.body.reason,
    actorUserId: req.user.id,
  });
  sendSuccess(res, HTTP_STATUS.OK, inventory);
});

export const reserveStock = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.reserveStock(req.params.id, req.body.amount, {
    actorUserId: req.user?.id,
  });
  sendSuccess(res, HTTP_STATUS.OK, inventory);
});

export const releaseReservation = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.releaseReservation(req.params.id, req.body.amount, {
    actorUserId: req.user?.id,
  });
  sendSuccess(res, HTTP_STATUS.OK, inventory);
});

export const updateLowStockThreshold = asyncHandler(async (req, res) => {
  const inventory = await inventoryService.updateLowStockThreshold(
    req.params.id,
    req.body.lowStockThreshold,
  );
  sendSuccess(res, HTTP_STATUS.OK, inventory);
});

export const listLowStock = asyncHandler(async (req, res) => {
  const records = await inventoryService.listLowStock();
  sendSuccess(res, HTTP_STATUS.OK, records);
});

export const getAdjustmentHistory = asyncHandler(async (req, res) => {
  const history = await inventoryService.getAdjustmentHistory(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, history);
});

export const getProductAdjustmentHistory = asyncHandler(async (req, res) => {
  const history = await inventoryService.getProductAdjustmentHistory(req.params.productId);
  sendSuccess(res, HTTP_STATUS.OK, history);
});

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
