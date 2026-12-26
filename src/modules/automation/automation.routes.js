import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from './automation.controller.js';
import { AUTOMATION_EVENTS } from './automation.service.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
const router = Router();
const admin = [authenticate, requireRole(ROLES.ADMIN)];
router.post('/subscriptions', ...admin, validate([
  body('url').isString().trim().notEmpty().isLength({ max: 500 }),
  body('events').optional().isArray({ max: 10 }),
  body('events.*').optional().isIn(AUTOMATION_EVENTS),
  body('secret').optional().isString().isLength({ min: 16, max: 200 }),
  body('description').optional().isString().isLength({ max: 200 }),
]), c.createSubscription);
router.get('/subscriptions', ...admin, c.listSubscriptions);
router.delete('/subscriptions/:id', ...admin, validate([param('id').isString().notEmpty()]), c.deleteSubscription);
router.post('/test', ...admin, c.testSubscription);
router.get('/deliveries', ...admin, c.deliveries);
router.post('/inbound', validate([
  body('event').isString().trim().matches(/^[a-z0-9_.-]+$/).isLength({ max: 80 }),
  body('data').optional().isObject(),
]), c.inbound);
export default router;
