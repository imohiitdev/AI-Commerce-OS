import { Router } from 'express';
import * as authController from './auth.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  registerValidators,
  loginValidators,
  changePasswordValidators,
} from './auth.validators.js';
import { authenticate } from './auth.middleware.js';

const router = Router();

router.post('/register', validate(registerValidators), authController.register);
router.post('/login', validate(loginValidators), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

router.post('/logout-all', authenticate, authController.logoutAll);
router.patch(
  '/change-password',
  authenticate,
  validate(changePasswordValidators),
  authController.changePassword,
);

export default router;
