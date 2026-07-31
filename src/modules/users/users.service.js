import {
  findOrCreateProfile,
  updateAvatar as repoUpdateAvatar,
  updatePreferences as repoUpdatePreferences,
  findUserById,
  updateUserName,
  addUserAddress,
  updateUserAddress,
  removeUserAddress,
  listUsers as repoListUsers,
  updateUserRole,
  setUserActiveStatus,
} from './users.repository.js';
import { toAddressDto, toUserAdminDto } from './users.types.js';
import { NotFoundError } from '../../utils/ApiError.js';

/**
 * users.service.js — orchestration logic for the Users module. No HTTP
 * concerns; users.controller.js is the only caller.
 */

function toPreferencesDto(profileDoc) {
  return {
    theme: profileDoc.theme,
    language: profileDoc.language,
    timezone: profileDoc.timezone,
    notificationSettings: {
      email: profileDoc.notificationSettings.email,
      sms: profileDoc.notificationSettings.sms,
      push: profileDoc.notificationSettings.push,
    },
  };
}

function toAvatarDto(profileDoc) {
  return {
    avatarUrl: profileDoc.avatarUrl,
    updatedAt: profileDoc.updatedAt ? profileDoc.updatedAt.toISOString() : undefined,
  };
}

// ---- Profile ----

export async function getProfile(userId) {
  const user = await findUserById(userId);
  if (!user) throw new NotFoundError('Account not found.');
  return { id: user._id.toString(), email: user.email, name: user.name };
}

export async function updateProfile(userId, { name }) {
  const user = await updateUserName(userId, name);
  if (!user) throw new NotFoundError('Account not found.');
  return { id: user._id.toString(), email: user.email, name: user.name };
}

// ---- Addresses ----

export async function listAddresses(userId) {
  const user = await findUserById(userId);
  if (!user) throw new NotFoundError('Account not found.');
  return user.addresses.map(toAddressDto);
}

export async function addAddress(userId, addressData) {
  const user = await addUserAddress(userId, addressData);
  if (!user) throw new NotFoundError('Account not found.');
  return user.addresses.map(toAddressDto);
}

export async function updateAddress(userId, addressId, updates) {
  const user = await updateUserAddress(userId, addressId, updates);
  if (!user) throw new NotFoundError('Address not found.');
  return user.addresses.map(toAddressDto);
}

export async function removeAddress(userId, addressId) {
  const user = await removeUserAddress(userId, addressId);
  if (!user) throw new NotFoundError('Account not found.');
  return user.addresses.map(toAddressDto);
}

// ---- Avatar ----

export async function updateAvatar(userId, { avatarUrl, avatarPublicId }) {
  const profile = await repoUpdateAvatar(userId, { avatarUrl, avatarPublicId });
  return toAvatarDto(profile);
}

// ---- Preferences ----

export async function getPreferences(userId) {
  const profile = await findOrCreateProfile(userId);
  return toPreferencesDto(profile);
}

export async function updatePreferences(userId, data) {
  const profile = await repoUpdatePreferences(userId, data);
  return toPreferencesDto(profile);
}

// ---- Admin User Management ----

export async function adminListUsers({ page, limit }) {
  const { users, total } = await repoListUsers({ page, limit });
  return {
    users: users.map(toUserAdminDto),
    total,
    page,
    limit,
  };
}

export async function adminGetUser(userId) {
  const user = await findUserById(userId);
  if (!user) throw new NotFoundError('User not found.');
  return toUserAdminDto(user);
}

export async function adminUpdateRole(userId, role) {
  const user = await updateUserRole(userId, role);
  if (!user) throw new NotFoundError('User not found.');
  return toUserAdminDto(user);
}

export async function adminSetActiveStatus(userId, isActive) {
  const user = await setUserActiveStatus(userId, isActive);
  if (!user) throw new NotFoundError('User not found.');
  return toUserAdminDto(user);
}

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
  adminSetActiveStatus,
};
