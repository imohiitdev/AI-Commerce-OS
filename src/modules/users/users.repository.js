import { UserProfile } from './userProfile.model.js';
import { User } from '../auth/user.model.js';

/**
 * users.repository.js
 *
 * Two distinct responsibilities, kept clearly separated within this one
 * file:
 *
 * (A) Full ownership of the UserProfile collection (avatar, theme,
 *     language, timezone, notifications) — genuinely new data this
 *     module owns outright.
 *
 * (B) A narrow, explicitly-flagged exception: reading/writing specific
 *     fields (name, addresses, and — for Admin User Management — role
 *     and isActive) on the shared `User` model, imported directly from
 *     the Auth module. This is the same exception flagged when this
 *     module's architecture was decided: it requires zero changes to
 *     any Auth file, but does mean two modules' repositories touch the
 *     same Mongoose model. Every function in section (B) is scoped to
 *     only the fields explicitly needed — never passwordHash, never any
 *     token field.
 */

// ============================================================
// (A) UserProfile — this module's own collection
// ============================================================

/**
 * Atomically finds a user's profile, creating a default one if none
 * exists yet. Used because no UserProfile document is created at
 * registration time (Auth's register() is untouched this sprint) — this
 * is the lazy-creation point instead.
 *
 * @param {string} userId
 */
export async function findOrCreateProfile(userId) {
  return UserProfile.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

/**
 * @param {string} userId
 * @param {{ avatarUrl: string, avatarPublicId?: string }} data
 */
export async function updateAvatar(userId, { avatarUrl, avatarPublicId = null }) {
  return UserProfile.findOneAndUpdate(
    { userId },
    { avatarUrl, avatarPublicId },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

/**
 * @param {string} userId
 * @param {{ theme?: string, language?: string, timezone?: string, notificationSettings?: object }} data
 */
export async function updatePreferences(userId, data) {
  const update = {};
  if (data.theme !== undefined) update.theme = data.theme;
  if (data.language !== undefined) update.language = data.language;
  if (data.timezone !== undefined) update.timezone = data.timezone;
  if (data.notificationSettings !== undefined) {
    // Merge rather than replace, so a partial update doesn't silently
    // reset unspecified notification channels to their schema defaults.
    const existing = await UserProfile.findOne({ userId });
    update.notificationSettings = {
      ...(existing?.notificationSettings?.toObject?.() ?? existing?.notificationSettings ?? {}),
      ...data.notificationSettings,
    };
  }
  return UserProfile.findOneAndUpdate({ userId }, update, {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  });
}

// ============================================================
// (B) Shared User model — flagged, scoped exception (no Auth files
// modified; only specific fields ever touched)
// ============================================================

/**
 * @param {string} userId
 */
export async function findUserById(userId) {
  return User.findById(userId);
}

/**
 * @param {string} userId
 * @param {string} name
 */
export async function updateUserName(userId, name) {
  return User.findByIdAndUpdate(userId, { name }, { new: true });
}

/**
 * @param {string} userId
 * @param {object} addressData
 */
export async function addUserAddress(userId, addressData) {
  return User.findByIdAndUpdate(
    userId,
    { $push: { addresses: addressData } },
    { new: true, runValidators: true },
  );
}

/**
 * @param {string} userId
 * @param {string} addressId
 * @param {object} updates
 */
export async function updateUserAddress(userId, addressId, updates) {
  const setFields = Object.fromEntries(
    Object.entries(updates).map(([key, value]) => [`addresses.$.${key}`, value]),
  );
  return User.findOneAndUpdate(
    { _id: userId, 'addresses._id': addressId },
    { $set: setFields },
    { new: true, runValidators: true },
  );
}

/**
 * @param {string} userId
 * @param {string} addressId
 */
export async function removeUserAddress(userId, addressId) {
  return User.findByIdAndUpdate(
    userId,
    { $pull: { addresses: { _id: addressId } } },
    { new: true },
  );
}

/**
 * Admin User Management — same flagged exception, scoped to role and
 * isActive only.
 *
 * @param {{ page?: number, limit?: number }} options
 */
export async function listUsers({ page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments({}),
  ]);
  return { users, total, page, limit };
}

/**
 * @param {string} userId
 * @param {string} role
 */
export async function updateUserRole(userId, role) {
  return User.findByIdAndUpdate(userId, { role }, { new: true });
}

/**
 * @param {string} userId
 * @param {boolean} isActive
 */
export async function setUserActiveStatus(userId, isActive) {
  return User.findByIdAndUpdate(userId, { isActive }, { new: true });
}

export default {
  findOrCreateProfile,
  updateAvatar,
  updatePreferences,
  findUserById,
  updateUserName,
  addUserAddress,
  updateUserAddress,
  removeUserAddress,
  listUsers,
  updateUserRole,
  setUserActiveStatus,
};
