import { Router } from 'express';
import { query } from 'express-validator';
import * as c from './analytics.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
/** Admin-only revenue dashboard + analytics (Sprints 14–15). */
const router = Router();
router.use(authenticate, requireRole(ROLES.ADMIN));
const rangeValidators = [query('from').optional().isISO8601(), query('to').optional().isISO8601()];
router.get('/dashboard', validate(rangeValidators), c.dashboard);
router.get('/revenue', validate(rangeValidators), c.revenue);
router.get('/sales-by-day', validate(rangeValidators), c.sales);
router.get('/top-products', validate([query('limit').optional().isInt({ min: 1, max: 50 })]), c.products);
router.get('/customers', c.customers);
export default router;
