import { body, param, query } from 'express-validator';

/**
 * users.validators.js — request validation for the Users module,
 * following the same pattern established by auth.validators.js.
 */

export const updateProfileValidators = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Name must be 1-100 characters.'),
];

export const addAddressValidators = [
  body('label').optional().trim().isLength({ max: 50 }),
  body('line1').trim().notEmpty().withMessage('line1 is required.'),
  body('line2').optional().trim(),
  body('city').trim().notEmpty().withMessage('city is required.'),
  body('state').optional().trim(),
  body('postalCode').trim().notEmpty().withMessage('postalCode is required.'),
  body('country').trim().notEmpty().withMessage('country is required.'),
  body('isDefault').optional().isBoolean().withMessage('isDefault must be a boolean.'),
];

export const updateAddressValidators = [
  param('addressId').isMongoId().withMessage('Invalid address id.'),
  body('label').optional().trim().isLength({ max: 50 }),
  body('line1').optional().trim().notEmpty(),
  body('line2').optional().trim(),
  body('city').optional().trim().notEmpty(),
  body('state').optional().trim(),
  body('postalCode').optional().trim().notEmpty(),
  body('country').optional().trim().notEmpty(),
  body('isDefault').optional().isBoolean(),
];

export const removeAddressValidators = [
  param('addressId').isMongoId().withMessage('Invalid address id.'),
];

// Avatar Management this sprint = storing an already-hosted image URL,
// not raw file upload (no Cloudinary/multer integration exists yet —
// flagged when this module's scope was decided).
export const updateAvatarValidators = [
  body('avatarUrl').trim().isURL().withMessage('avatarUrl must be a valid URL.'),
  body('avatarPublicId').optional().trim(),
];

export const updatePreferencesValidators = [
  body('theme').optional().isIn(['light', 'dark', 'system']).withMessage('Invalid theme.'),
  body('language').optional().trim().isLength({ min: 2, max: 10 }),
  body('timezone').optional().trim().isLength({ min: 1, max: 64 }),
  body('notificationSettings.email').optional().isBoolean(),
  body('notificationSettings.sms').optional().isBoolean(),
  body('notificationSettings.push').optional().isBoolean(),
];

export const adminListUsersValidators = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

export const adminUserIdValidators = [param('userId').isMongoId().withMessage('Invalid user id.')];

export const adminUpdateRoleValidators = [
  param('userId').isMongoId().withMessage('Invalid user id.'),
  body('role').isIn(['customer', 'admin']).withMessage('Invalid role.'),
];

export default {
  updateProfileValidators,
  addAddressValidators,
  updateAddressValidators,
  removeAddressValidators,
  updateAvatarValidators,
  updatePreferencesValidators,
  adminListUsersValidators,
  adminUserIdValidators,
  adminUpdateRoleValidators,
};
