import { ROLES } from '../auth/auth.types.js';

/**
 * users.types.js
 *
 * Foundational data shapes for the Users module — every other file in
 * this module depends on this one; this file depends on nothing except
 * auth.types.js's ROLES constant (a pure, side-effect-free enum with no
 * database access — safe to share across modules, unlike importing a
 * repository or model, which would violate the module-boundary rule).
 *
 * ARCHITECTURE NOTE (read before touching this module further): the
 * Users module does NOT own the underlying `User` MongoDB collection —
 * per the DDD, that collection is owned by the Auth/Identity module
 * (src/modules/auth/user.model.js, built in Sprint 2, not modified this
 * sprint per explicit instruction). For the two profile fields that
 * already live there (`name`, `addresses`), this module's own repository
 * will import that shared model directly (a narrow, flagged exception —
 * see users.repository.js). For Avatar and Preferences — required by
 * this sprint's stated scope but backed by NO existing schema field
 * anywhere — this module will own a brand-new, separate collection
 * (arriving in the next file), rather than adding fields to Auth's
 * schema.
 */

/**
 * @typedef {Object} AddressDto
 * @property {string} id
 * @property {string} [label]
 * @property {string} line1
 * @property {string} [line2]
 * @property {string} city
 * @property {string} [state]
 * @property {string} postalCode
 * @property {string} country
 * @property {boolean} isDefault
 */

/**
 * @typedef {Object} UpdateProfileInput
 * @property {string} [name]
 * @property {string} [phone]
 */

/**
 * @typedef {Object} AddressInput
 * @property {string} [label]
 * @property {string} line1
 * @property {string} [line2]
 * @property {string} city
 * @property {string} [state]
 * @property {string} postalCode
 * @property {string} country
 * @property {boolean} [isDefault]
 */

/**
 * @typedef {Object} AvatarDto
 * NOT YET BACKED BY ANY SCHEMA — defined here as a forward declaration;
 * the collection storing this arrives in the next file.
 * @property {string} avatarUrl
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} PreferencesDto
 * NOT YET BACKED BY ANY SCHEMA — same status as AvatarDto.
 * @property {string} [language]
 * @property {string} [currency]
 * @property {boolean} [emailNotifications]
 */

/**
 * @typedef {Object} UserAdminDto
 * Extended profile shape for Admin User Management — includes fields an
 * admin needs to see that a user's own profile view doesn't (role,
 * isActive, emailVerified), but still never includes passwordHash or
 * any token field, matching the same allow-list discipline as
 * auth.types.js's toUserProfileDto.
 * @property {string} id
 * @property {string} email
 * @property {string} name
 * @property {string} role
 * @property {boolean} isActive
 * @property {boolean} emailVerified
 * @property {string} createdAt
 */

/**
 * Converts a raw address sub-document (embedded in a User document) into
 * its public DTO shape.
 *
 * @param {import('mongoose').Types.Subdocument} addressDoc
 * @returns {AddressDto}
 */
export function toAddressDto(addressDoc) {
  return {
    id: addressDoc._id.toString(),
    label: addressDoc.label,
    line1: addressDoc.line1,
    line2: addressDoc.line2,
    city: addressDoc.city,
    state: addressDoc.state,
    postalCode: addressDoc.postalCode,
    country: addressDoc.country,
    isDefault: addressDoc.isDefault,
  };
}

/**
 * Converts a raw User document into the Admin-facing DTO. Deliberately
 * an allow-list (only these fields, nothing else), same discipline as
 * auth.types.js's toUserProfileDto — a field added to the User schema
 * later doesn't leak here until explicitly added below.
 *
 * @param {import('mongoose').Document} userDoc
 * @returns {UserAdminDto}
 */
export function toUserAdminDto(userDoc) {
  return {
    id: userDoc._id.toString(),
    email: userDoc.email,
    name: userDoc.name,
    role: userDoc.role,
    isActive: userDoc.isActive,
    emailVerified: userDoc.emailVerified,
    createdAt: userDoc.createdAt ? userDoc.createdAt.toISOString() : undefined,
  };
}

export { ROLES };

export default {
  toAddressDto,
  toUserAdminDto,
  ROLES,
};
