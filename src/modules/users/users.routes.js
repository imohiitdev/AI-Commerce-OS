import { Router } from 'express';
import * as usersController from './users.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  updateProfileValidators,
  addAddressValidators,
  updateAddressValidators,
  removeAddressValidators,
  updateAvatarValidators,
  updatePreferencesValidators,
  adminListUsersValidators,
  adminUserIdValidators,
  adminUpdateRoleValidators,
} from './users.validators.js';

/**
 * users.routes.js — every route requires authentication (this module's
 * stated instruction: "All endpoints must use the existing
 * authentication middleware"). Admin routes additionally require the
 * admin role via requireRole, built in Sprint 2 and unmodified here.
 */

const router = Router();

// ---- Self-service (any authenticated user) ----
router.get('/me', authenticate, usersController.getProfile);
router.patch('/me', authenticate, validate(updateProfileValidators), usersController.updateProfile);

router.get('/me/addresses', authenticate, usersController.listAddresses);
router.post(
  '/me/addresses',
  authenticate,
  validate(addAddressValidators),
  usersController.addAddress,
);
router.patch(
  '/me/addresses/:addressId',
  authenticate,
  validate(updateAddressValidators),
  usersController.updateAddress,
);
router.delete(
  '/me/addresses/:addressId',
  authenticate,
  validate(removeAddressValidators),
  usersController.removeAddress,
);

router.patch(
  '/me/avatar',
  authenticate,
  validate(updateAvatarValidators),
  usersController.updateAvatar,
);

router.get('/me/preferences', authenticate, usersController.getPreferences);
router.patch(
  '/me/preferences',
  authenticate,
  validate(updatePreferencesValidators),
  usersController.updatePreferences,
);

// ---- Admin User Management ----
// Mounted under /api/v1/admin/users in app.js, per RAS Section 10's
// admin namespace — pre-empting a future dedicated Admin module, which
// doesn't exist yet. Flagged for relocation if/when that module is built.
const adminRouter = Router();
adminRouter.get(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminListUsersValidators),
  usersController.adminListUsers,
);
adminRouter.get(
  '/:userId',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminUserIdValidators),
  usersController.adminGetUser,
);
adminRouter.patch(
  '/:userId/role',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminUpdateRoleValidators),
  usersController.adminUpdateRole,
);
adminRouter.patch(
  '/:userId/deactivate',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminUserIdValidators),
  usersController.adminDeactivateUser,
);
adminRouter.patch(
  '/:userId/activate',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminUserIdValidators),
  usersController.adminActivateUser,
);

export { adminRouter };
export default router;
