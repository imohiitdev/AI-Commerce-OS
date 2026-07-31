import { body } from 'express-validator';

const PASSWORD_MIN_LENGTH = 8;
const passwordStrengthRule = (field) =>
  body(field)
    .isLength({ min: PASSWORD_MIN_LENGTH })
    .withMessage(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number.');

export const registerValidators = [
  body('email').trim().isEmail().withMessage('Must be a valid email address.').normalizeEmail(),
  passwordStrengthRule('password'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required.')
    .isLength({ max: 100 })
    .withMessage('Name must be 100 characters or fewer.'),
];

export const loginValidators = [
  body('email').trim().isEmail().withMessage('Must be a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
];

export const forgotPasswordValidators = [
  body('email').trim().isEmail().withMessage('Must be a valid email address.').normalizeEmail(),
];

export const resetPasswordValidators = [
  body('token').notEmpty().withMessage('Reset token is required.'),
  passwordStrengthRule('newPassword'),
];

export const changePasswordValidators = [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  passwordStrengthRule('newPassword'),
];

export const verifyEmailValidators = [
  body('token').notEmpty().withMessage('Verification token is required.'),
];

export default {
  registerValidators,
  loginValidators,
  forgotPasswordValidators,
  resetPasswordValidators,
  changePasswordValidators,
  verifyEmailValidators,
};
