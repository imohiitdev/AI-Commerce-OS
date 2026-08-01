# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows sprint-based versioning (each completed sprint bumps
the minor version) rather than strict [Semantic Versioning](https://semver.org/)
pre-1.0.

## [0.9.0] — Event-Driven Notification Platform

### Added
- Internal Event Bus (`src/events/`): synchronous, in-process publish/subscribe
  with per-subscriber failure isolation — one failing or slow subscriber can
  never affect another or propagate back to the publisher
- A complete, standalone Notification Platform (`src/modules/notifications/`):
  - Provider-agnostic architecture (current channel: Email via NodeMailer;
    architecture ready for SMS, WhatsApp, Push, Slack, Discord, Webhooks,
    Microsoft Teams without changing business logic)
  - Synchronous, queue-ready Notification Queue abstraction
  - 8 reusable templates (welcome, verify email, reset password, payment
    success/failed, order confirmation, order cancelled, low stock alert),
    each with real enforced data validation and HTML-escaping
  - Idempotent-safe delivery with bounded automatic retry and full
    notification history (recipient, channel, provider, template, status,
    error, delivery attempt count)
  - Customer self-service history view and admin-only full-history and
    single-notification detail views
  - Dedicated OpenAPI 3.1 documentation, genuinely schema-validated
- Event-publishing wiring into all 4 previously-completed modules (Auth,
  Orders, Payments, Inventory) — 9 domain events now genuinely trigger the
  right notification, each wired as the smallest possible additive,
  defensively-wrapped line with no existing business logic altered
- `ADMIN_NOTIFICATION_EMAIL` and SMTP configuration added to `.env.example`
- `nodemailer` added as a dependency

### Design decisions worth noting
- Business modules publish plain domain events and have no awareness of the
  Notification Platform's existence — a stronger decoupling than a direct
  service call, approved as an architectural enhancement before
  implementation began
- A failed order cancellation triggered by a payment failure does not also
  trigger a separate, redundant "order cancelled" notification — only a
  genuine admin-direct cancellation does
- A low-stock alert only fires when stock first crosses the threshold, not
  on every subsequent decrease while already low

## [0.8.0] — Payment Processing

### Added
- Payment model (the Payment Intent itself) with a unique idempotency key and
  a partial unique index guaranteeing at most one successful payment per order
- Append-only PaymentAudit trail for every payment lifecycle event
- Mock Payment Gateway implementing a provider-agnostic contract — a real
  Stripe/Razorpay/PayPal adapter can be swapped in with zero business-logic
  changes
- Idempotent payment intent creation and idempotent payment confirmation
- Full success/failure reconciliation: a successful payment moves its order
  to paid; a failed payment cancels the order and restores every deducted
  item's inventory (single- and multi-item orders both verified)
- Payment history and full audit trail lookup, scoped to the owning customer

### Fixed
- `createPaymentIntent`'s idempotency check did not originally verify that a
  matched existing payment belonged to the same user — a global-uniqueness
  idempotency-key collision could otherwise have leaked one user's payment
  details to another. Fixed and verified with a dedicated cross-user
  collision test before this was published.

### Resolved
- The architectural tension flagged at the end of Sprint 7 (orders created
  directly from checkout with immediate inventory deduction, pending
  Payments' existence) — this sprint delivers the actual reconciliation.

## [0.7.0] — Orders Management

### Added
- Order model with frozen product, price, shipping, and billing snapshots
- Order creation from cart, with sequential inventory deduction and automatic
  compensating rollback on any failure partway through
- Unique order number generation (`ORD-YYYYMMDD-XXXXXX`), verified against
  the database rather than assumed unique
- Validated order status workflow (pending → paid → fulfilled → delivered,
  with cancellation from pending/paid only)
- Customer order history and scoped single-order lookup by order number
- Admin order listing, single-order view, and status transition endpoints

### Fixed
- `toInventoryDto` (Inventory module) was missing `variantId` in its output,
  making it impossible for any external caller to distinguish between two
  variants' inventory records — discovered while building Orders, fixed at
  the source
- Inventory-deduction rollback logic was misreporting any error as
  "insufficient stock," masking genuinely different failure causes

### Changed
- Retroactively extended the cross-module repository-import ESLint guard to
  cover the Users and Products modules, which had been unprotected since
  Sprint 3 despite an explicit note that they would need it

## [0.6.0] — Shopping Cart

### Added
- Cart model with embedded line items and a 30-day inactivity TTL
- Add/update/remove item, clear cart, and view current cart
- Dedicated Cart Calculation Service — the sole place cart prices and totals
  are computed, always from live current data, never a stored snapshot
- Inventory validation (fail-closed) before every add or quantity update

## [0.5.0] — Inventory Management

### Added
- Inventory model (stock/reserved/available quantity, per-SKU tracking)
- Append-only StockAdjustment audit trail for every stock change
- Atomic, race-condition-safe stock adjustment, reservation, and release
- Low-stock detection and admin inventory management endpoints

## [0.4.0] — Product Catalog

### Added
- Product model with embedded variants and images, integer minor-unit pricing
- Category (hierarchical) and Brand models
- Cursor-based paginated search, with public visibility strictly limited to
  active products
- Admin product/category/brand management endpoints

## [0.3.0] — Users Module

### Added
- User profile view/update, address management, avatar (URL-based),
  preferences
- Admin user management (list, view, role update, deactivate/activate)

## [0.2.1] — API Documentation & Quality Gate

### Added
- OpenAPI 3.1 specification and Postman collection/environment for all
  live Authentication endpoints
- Engineering retrospective and sprint completion checklist

## [0.2.0] — Authentication & Identity

### Added
- Registration, login, logout, logout-all
- JWT access tokens and rotating refresh tokens with reuse detection
- Password hashing, session management, role-based access control
- Email verification and forgot/reset-password service logic

## [0.1.0] — Backend Foundation

### Added
- Project scaffold: Express app, MongoDB connection, structured logging
- Centralized error handling, request ID tracing, standard response envelope
- Health check endpoint
- ESLint/Prettier configuration and module-boundary enforcement rule
- Docker and Docker Compose setup
