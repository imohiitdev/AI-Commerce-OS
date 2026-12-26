# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows sprint-based versioning (each completed sprint bumps
the minor version) rather than strict [Semantic Versioning](https://semver.org/)
pre-1.0.

## [0.12.0] — AI Gateway (Sprint 12) + Reviews & Ratings (Sprint 11)

### Added
- AI Gateway: provider-agnostic AI layer (Claude / OpenAI / Gemini /
  Ollama / deterministic offline mock) over plain HTTPS, no vendor
  SDKs; safe mock fallback when the chosen provider has no key
- AI endpoints: product descriptions (admin), support-reply drafts,
  review summaries, catalog recommendations scored from real products
  with reasons; facts-only prompt guardrails (never invent prices,
  stock, delivery dates, or policies); provider failures surface as
  503 without leaking upstream detail
- Reviews & Ratings: verified-purchase-only reviews tied to real
  orders, one review per buyer per product (unique index), rating
  aggregation denormalised onto Product (`ratingAverage`/`ratingCount`),
  helpful votes, owner edit/delete, admin publish/hide moderation
- 17 new unit tests (170 total, all passing)

## [0.10.0] — Production Readiness & Platform Hardening

### Added
- Real, schema-validated environment configuration (`zod`), replacing
  presence-only checks — type/format/range checks, cross-field
  validation, and production-only strictness (32-char minimum JWT
  secrets, no-localhost CORS) that never disrupts dev/test ergonomics
- `AsyncLocalStorage`-based correlation ID propagation — every log
  call anywhere in the codebase, including deep in business logic, now
  automatically carries the originating request's ID, with zero
  changes needed to any existing call site
- Global and auth-specific rate limiting, with a standard-envelope 429
  response
- Multi-origin CORS validation (`isOriginAllowed`), activating the
  comma-separated origin support added to config this same sprint
- `trust proxy` configuration — without it, IP-based rate limiting
  would have been silently broken behind any real reverse proxy
- `GET /health/live`, `GET /health/ready` (proper `503` when not
  ready, not a misleading `200`), and `GET /metrics` (Prometheus
  format, including a bounded-cardinality HTTP request duration
  histogram doubling as request-timing metrics)
- A cache abstraction (contract + in-memory implementation via
  `lru-cache`), Redis-ready but deliberately not wired into any
  completed module's read path this sprint
- Graceful shutdown hardening: the shutdown flag readiness depends on
  is now actually produced, the forced-exit timeout is configurable,
  shutdown is idempotent, `EADDRINUSE`/bind failures are handled
  explicitly, and unhandled rejections/uncaught exceptions both funnel
  through the same bounded, timeout-guarded shutdown path
- `DEPLOYMENT_CHECKLIST.md`, `PERFORMANCE_CHECKLIST.md`,
  `SECURITY_CHECKLIST.md` — project-specific, not generic templates
- Docker: base image updated (`node:18-alpine` → `node:22-alpine` —
  Node 18 reached end-of-life in April 2025), a real `HEALTHCHECK`
  using `/health/live`, and `.dockerignore` no longer bundles test
  code or internal docs into the production image

### Fixed
- A rejected CORS origin was surfacing as a `500` with a leaked stack
  trace and being logged as a server error, rather than a clean `403`
  logged as routine traffic
- The metrics middleware was initially ordered after the rate limiter,
  making rate-limited (429) requests invisible in observability data
- A Winston logger design flaw found during testing: `requestId`
  injection was duplicated per-transport rather than applied once at
  the logger level, meaning a future transport added without its own
  copy would have silently lost correlation IDs

### Noted, Not Applied (Pending Explicit Approval)
- 39 read-only database queries across 8 completed modules identified
  as candidates for Mongoose's `.lean()` — a real, quantified, low-risk
  performance improvement, deliberately not applied without explicit
  sign-off, since it touches every completed module's repository layer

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

## 0.13.0 — Sprint 12 complete
- AI features: SEO content, product tags, category suggestion (existing categories only), translation, content moderation (local rules + AI), AI chat
- Sprint 11 foundation completed: versioned prompt registry, token-usage tracking (`GET /api/v1/ai/usage`), retry with backoff + per-call timeout (`AI_TIMEOUT_MS`, `AI_MAX_RETRIES`)

## 0.15.0 — Sprints 14–15 Revenue Dashboard + Analytics
- Admin endpoints: `/api/v1/admin/analytics/dashboard|revenue|sales-by-day|top-products|customers`
- Revenue counts succeeded payments only; cancelled/pending never inflate numbers

## 0.18.0 — Sprint 18 Automation Layer
- n8n/Zapier webhook subscriptions for domain events, HMAC-SHA256 signed, retry + delivery log, SSRF guard
- Inbound automation events via `POST /api/v1/automation/inbound` (shared secret `N8N_WEBHOOK_SECRET`)

## 0.19.0 — Sprints 16–17 Deployment + CI/CD
- GitHub Actions CI: tests on Node 20/22 + Docker build on every push/PR
- `render.yaml` free-tier deployment blueprint (Docker, health check)
- Note: `.github/workflows/ci.yml` is ready in-repo locally; the GitHub App needs `workflows` permission to push it — add via GitHub web UI or grant permission.

## 1.0.0 — Sprint 19 Frontend 🎉 All sprints complete
- Customer storefront + admin revenue dashboard + AI chat at `/` (static, same origin, no build step)
- 184 tests passing
