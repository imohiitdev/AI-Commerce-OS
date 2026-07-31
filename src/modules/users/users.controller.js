import * as usersService from './users.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

// ---- Profile ----

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await usersService.getProfile(req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, profile);
});

export const updateProfile = asyncHandler(async (req, res) => {
  const profile = await usersService.updateProfile(req.user.id, { name: req.body.name });
  sendSuccess(res, HTTP_STATUS.OK, profile);
});

// ---- Addresses ----

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await usersService.listAddresses(req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, addresses);
});

export const addAddress = asyncHandler(async (req, res) => {
  const addresses = await usersService.addAddress(req.user.id, req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, addresses);
});

export const updateAddress = asyncHandler(async (req, res) => {
  const addresses = await usersService.updateAddress(req.user.id, req.params.addressId, req.body);
  sendSuccess(res, HTTP_STATUS.OK, addresses);
});

export const removeAddress = asyncHandler(async (req, res) => {
  const addresses = await usersService.removeAddress(req.user.id, req.params.addressId);
  sendSuccess(res, HTTP_STATUS.OK, addresses);
});

// ---- Avatar ----

export const updateAvatar = asyncHandler(async (req, res) => {
  const avatar = await usersService.updateAvatar(req.user.id, {
    avatarUrl: req.body.avatarUrl,
    avatarPublicId: req.body.avatarPublicId,
  });
  sendSuccess(res, HTTP_STATUS.OK, avatar);
});

// ---- Preferences ----

export const getPreferences = asyncHandler(async (req, res) => {
  const preferences = await usersService.getPreferences(req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, preferences);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const preferences = await usersService.updatePreferences(req.user.id, req.body);
  sendSuccess(res, HTTP_STATUS.OK, preferences);
});

// ---- Admin User Management ----

export const adminListUsers = asyncHandler(async (req, res) => {
  const result = await usersService.adminListUsers({
    page: req.query.page || 1,
    limit: req.query.limit || 20,
  });
  sendSuccess(res, HTTP_STATUS.OK, result.users, {
    pagination: { page: result.page, limit: result.limit, total: result.total },
  });
});

export const adminGetUser = asyncHandler(async (req, res) => {
  const user = await usersService.adminGetUser(req.params.userId);
  sendSuccess(res, HTTP_STATUS.OK, user);
});

export const adminUpdateRole = asyncHandler(async (req, res) => {
  const user = await usersService.adminUpdateRole(req.params.userId, req.body.role);
  sendSuccess(res, HTTP_STATUS.OK, user);
});

export const adminDeactivateUser = asyncHandler(async (req, res) => {
  const user = await usersService.adminSetActiveStatus(req.params.userId, false);
  sendSuccess(res, HTTP_STATUS.OK, user);
});

export const adminActivateUser = asyncHandler(async (req, res) => {
  const user = await usersService.adminSetActiveStatus(req.params.userId, true);
  sendSuccess(res, HTTP_STATUS.OK, user);
});

export default {
  getProfile,
  updateProfile,
  listAddresses,
  addAddress,
  updateAddress,
  removeAddress,
  updateAvatar,
  getPreferences,
  updatePreferences,
  adminListUsers,
  adminGetUser,
  adminUpdateRole,
  adminDeactivateUser,
  adminActivateUser,
};
