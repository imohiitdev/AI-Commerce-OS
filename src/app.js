import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';

import { config } from './config/env.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';
import { requestLoggerMiddleware } from './middlewares/requestLogger.middleware.js';
import { notFoundMiddleware } from './middlewares/notFound.middleware.js';
import { errorHandlerMiddleware } from './middlewares/errorHandler.middleware.js';

import healthRoutes from './modules/health/health.routes.js';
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
import notificationRoutes, {
  adminRouter as notificationsAdminRoutes,
} from './modules/notifications/notification.routes.js';

const app = express();

app.use(requestIdMiddleware);
app.use(helmet());
app.use(
  cors({
    origin: config.cors.origin,
    credentials: true,
  }),
);
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(requestLoggerMiddleware);

// --- Routes ---
app.use('/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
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
app.use('/api/v1/admin/notifications', notificationsAdminRoutes);

// --- 404 + Centralized Error Handler (must be registered last) ---
app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

export default app;
