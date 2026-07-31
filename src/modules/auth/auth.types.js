export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  ADMIN: 'admin',
});

export const TOKEN_TYPES = Object.freeze({
  ACCESS: 'access',
  REFRESH: 'refresh',
});

export function toUserProfileDto(userDoc) {
  return {
    id: userDoc._id.toString(),
    email: userDoc.email,
    name: userDoc.name,
    role: userDoc.role,
    emailVerified: userDoc.emailVerified,
    isActive: userDoc.isActive,
    createdAt: userDoc.createdAt ? userDoc.createdAt.toISOString() : undefined,
  };
}

export default {
  ROLES,
  TOKEN_TYPES,
  toUserProfileDto,
};
