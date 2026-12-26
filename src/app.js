import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';

import { config } from './config/env.js';
import { ForbiddenError } from './utils/ApiError.js';
import { isOriginAllowed } from './utils/isOriginAllowed.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';
import { requestLoggerMiddleware } from './middlewares/requestLogger.middleware.js';
import { globalRateLimiter, authRateLimiter } from './middlewares/rateLimiter.middleware.js';
import { metricsMiddleware } from './modules/health/metrics.service.js';
import { notFoundMiddleware } from './middlewares/notFound.middleware.js';
import { errorHandlerMiddleware } from './middlewares/errorHandler.middleware.js';

import healthRoutes from './modules/health/health.routes.js';
import metricsRoutes from './modules/health/metrics.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes, { adminRouter as usersAdminRoutes } from './modules/users/users.routes.js';
import productsRoutes, {
  categoriesRouter,
  brandsRouter,
  adminRouter as productsAdminRoutes,
} from './modules/products/products.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import cartRoutes from './modules/cart/cart.routes.js';
import orderRoutes, { adminRouter as ordersAdminRoutes } from './modules/orders/order.routes.js';
import paymentRoutes from './modules/payments/payment.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';
import reviewRoutes, { adminRouter as reviewsAdminRoutes } from './modules/reviews/review.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import automationRoutes from './modules/automation/automation.routes.js';
import { wireAutomation } from './modules/automation/automation.service.js';
import eventBus from './events/eventBus.service.js';
import notificationRoutes, {
  adminRouter as notificationsAdminRoutes,
} from './modules/notifications/notification.routes.js';

const app = express();

// Sprint 10 finding: without this, req.ip reports the load balancer's
// own IP for every request behind ANY real reverse proxy (nginx, an
// AWS ALB, Heroku's router, etc.) — a near-universal production
// topology — which would silently break IP-based rate limiting below,
// either lumping every real user together under one shared limit or
// letting a single bad actor exhaust it for everyone. `1` trusts
// exactly one proxy hop, matching a single load balancer in front of
// this app; adjust if the real deployment topology has more hops.
app.set('trust proxy', 1);

app.use(requestIdMiddleware);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"],
  styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'https:'],
  connectSrc: ["'self'"],
} } }));
app.use(
  cors({
    // Sprint 10: validates against config.cors.origins (comma-separated
    // support added in Feature 0), not just a single hardcoded string —
    // supports legitimate multi-environment/multi-frontend setups while
    // still rejecting anything not explicitly allowed. Requests with no
    // Origin header (server-to-server calls, curl, native mobile apps)
    // are allowed through: CORS is a browser-enforced mechanism and
    // doesn't meaningfully apply to non-browser clients in the first
    // place. Rejects with a proper ForbiddenError (403, logged as a
    // routine warning), not a plain Error — found during testing that a
    // plain Error surfaces through errorHandlerMiddleware as a
    // misleading 500 "unexpected error" (with a leaked stack trace
    // outside production), when a disallowed origin is routine,
    // expected traffic, not a genuine server malfunction.
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, config.cors.origins)) {
        callback(null, true);
      } else {
        callback(new ForbiddenError('This origin is not permitted to access this API.'));
      }
    },
    credentials: true,
  }),
);
app.use(compression());
app.use(metricsMiddleware);
app.use(globalRateLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());
app.use(requestLoggerMiddleware);

// Sprint 19 frontend: customer store + admin dashboard (static, same origin)
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
app.use(express.static(publicDir));

// --- Routes ---
app.use('/health', healthRoutes);
app.use('/metrics', metricsRoutes);
app.use('/api/v1/auth', authRateLimiter, authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/admin/users', usersAdminRoutes);
app.use('/api/v1/products', productsRoutes);
app.use('/api/v1/categories', categoriesRouter);
app.use('/api/v1/brands', brandsRouter);
app.use('/api/v1/admin', productsAdminRoutes);
app.use('/api/v1/admin/inventory', inventoryRoutes);
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/admin/orders', ordersAdminRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/admin', reviewsAdminRoutes);
app.use('/api/v1/admin/notifications', notificationsAdminRoutes);
app.use('/api/v1/admin/analytics', analyticsRoutes);
app.use('/api/v1/automation', automationRoutes);
wireAutomation(eventBus);

// --- 404 + Centralized Error Handler (must be registered last) ---
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

export default app;
