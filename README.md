# AI Commerce OS

> **Sprints 1–19 complete (v1.0.0)** — Auth · Catalog · Inventory · Cart · Orders · Payments · Notifications · Reviews · AI Gateway (Claude/OpenAI/Gemini/Ollama/mock) · Revenue Dashboard · Analytics · n8n/Zapier Automation · CI/CD · Storefront + Admin Frontend. 184 tests. — Backend

A production-grade e-commerce backend built sprint-by-sprint as a portfolio engineering project: Node.js, Express, MongoDB/Mongoose, and JWT authentication, architected around a strict layered pattern (routes → controller → service → repository → model) with hard module boundaries enforced by tooling, not just convention.

Every module in this repository has been built, tested, and verified end-to-end against a real running application before being marked complete — see [`IMPLEMENTATION_LOG.md`](./IMPLEMENTATION_LOG.md) for the full, honest build history, including bugs found and fixed along the way.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features Completed](#features-completed)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Folder Structure](#folder-structure)
- [Sprint Progress](#sprint-progress)
- [Setup Instructions](#setup-instructions)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Future Roadmap](#future-roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Project Overview

AI Commerce OS is a full-featured commerce backend covering the core lifecycle of an online store: user accounts, a product catalog with categories, brands, and variants, real-time inventory tracking, a shopping cart, and order management with frozen historical snapshots. It's designed and built the way a real production system would be — with layered architecture, centralized business rules, defense-in-depth validation, and an audit trail for every stock change.

This project is built incrementally, sprint by sprint, with each sprint's scope, architecture decisions, and testing results documented as they happen rather than reconstructed after the fact.

## Features Completed

- **Authentication & Identity** — registration, login, JWT access + rotating refresh tokens with reuse detection, password hashing, session management, role-based access control, email verification and password reset flows
- **User Profiles** — profile management, saved addresses, avatar (URL-based), preferences, admin user management
- **Product Catalog** — products with variants, pricing (integer minor units), categories (hierarchical), brands, image galleries, draft/active/archived lifecycle, cursor-paginated search
- **Inventory Management** — stock/reserved/available quantity tracking, atomic stock adjustments, a full append-only audit trail, low-stock detection, single-warehouse architecture designed for future multi-warehouse support
- **Shopping Cart** — add/update/remove items, automatic live-price total calculation, inventory validation before every change, one cart per user
- **Order Management** — order creation from cart, unique order number generation, frozen product/price/address snapshots at the moment of purchase, a validated order status workflow, customer order history, admin order management
- **Payment Processing** — idempotent payment intent creation and confirmation, a provider-agnostic Mock Payment Gateway (Stripe-ready architecture), full success/failure reconciliation with Orders and Inventory (successful payment → order paid; failed payment → order cancelled + inventory restored), an append-only payment audit trail, and payment history
- **Reviews & Ratings** (Sprint 11) — verified-purchase-only reviews tied to real orders, one review per buyer per product, rating aggregation denormalised onto products, helpful votes, admin moderation
- **AI Gateway** (Sprint 12) — provider-agnostic AI layer (Claude / OpenAI / Gemini / Ollama / offline mock) over plain HTTPS with no vendor SDKs: AI product descriptions, customer-support reply drafts, honest review summaries, and catalog recommendations scored from real products (never invented). Facts-only prompt guardrails: the model may never invent prices, stock, or policies. Works with zero API keys via the mock provider
- **Event-Driven Notification Platform** — an internal Event Bus (publish/subscribe with per-subscriber failure isolation) decoupling business modules from notification delivery entirely; a multi-channel-ready Notification Platform (Email live via NodeMailer, architected for SMS/WhatsApp/Push/Slack/Discord/Webhooks/Teams); 8 reusable templates; queue-ready synchronous delivery with automatic retry and full history; customer and admin HTTP views; all 9 in-scope business events (registration, email verification, password reset, order created/cancelled, payment succeeded/failed, low stock, inventory restored) genuinely wired end-to-end
- **Production Readiness & Platform Hardening** — schema-validated environment configuration with production-only strictness; `AsyncLocalStorage`-based correlation ID propagation into every log call, including business logic; global and auth-specific rate limiting; a full Helmet/CORS/HTTP configuration security review; `/health/live`, `/health/ready`, and Prometheus-format `/metrics` endpoints; a Redis-ready cache abstraction; hardened graceful shutdown with idempotent, timeout-guarded cleanup; a reviewed and updated Docker setup; and project-specific deployment, performance, and security checklists

See [`IMPLEMENTATION_LOG.md`](./IMPLEMENTATION_LOG.md) for the complete file-by-file build record of every module above.

## Architecture

The backend follows a strict layered architecture, applied consistently across every module:

```
Routes → Controller → Service → Repository → Model
```

- **Routes** wire HTTP verbs and paths to controllers, and apply middleware (authentication, role checks, request validation).
- **Controllers** are a thin HTTP translation layer — no business logic.
- **Services** hold all business rules and orchestration, including cross-module calls (always service-to-service, never reaching into another module's repository).
- **Repositories** are the *only* files permitted to query the database directly for their module.
- **Models** define the Mongoose schema and validation.

**Enforced module boundaries.** An ESLint rule blocks any module from importing another module's `*.repository.js` file directly — cross-module data access must go through the owning module's service layer. This is a real, tooling-enforced constraint, not just a convention (and one that was found to have a real two-sprint gap during development — see the Inventory/Users/Products retroactive fix noted in the implementation log).

**Key design principles applied throughout:**
- *Derive, don't store* — computed values (cart totals, available stock) are always calculated fresh from their source of truth, never cached in a way that can drift out of sync.
- *Freeze, don't re-derive* — the exact opposite principle, deliberately applied to Orders: once a purchase is made, prices, product names, and addresses are frozen forever as an independent snapshot, immune to later catalog or profile changes.
- *Fail closed* — where inventory can't be verified, an action is rejected rather than silently allowed.
- *Verify, don't assume* — uniqueness and conflicts (emails, slugs, SKUs, order numbers) are checked explicitly before insert, not left to a database error to catch.

## Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (>=18), ES Modules |
| Framework | Express 4 |
| Database | MongoDB, Mongoose ODM |
| Authentication | JSON Web Tokens (access + rotating refresh), bcrypt |
| Validation | express-validator |
| Security headers | Helmet |
| Logging | Winston |
| Linting / Formatting | ESLint, Prettier |
| Testing | Node.js built-in test runner (`node --test`) |
| Containerization | Docker, Docker Compose |
| API Documentation | OpenAPI 3.1, Postman |

## Folder Structure

```
.
├── docs/
│   └── engineering/          # Retrospectives, completion checklists
├── src/
│   ├── config/                # Env loading, DB connection, logger
│   ├── cache/                   # Cache abstraction (contract + in-memory implementation)
│   ├── constants/              # HTTP status codes, error codes
│   ├── events/                  # Internal Event Bus (publish/subscribe)
│   ├── middlewares/            # Cross-cutting request middleware
│   ├── modules/                 # One folder per business module
│   │   ├── auth/
│   │   ├── users/
│   │   ├── products/
│   │   ├── inventory/
│   │   ├── cart/
│   │   ├── orders/
│   │   ├── payments/
│   │   └── notifications/
│   ├── utils/                  # Shared helpers (ApiError, ApiResponse, asyncHandler)
│   ├── docs/                    # OpenAPI spec, Postman collection/environment
│   └── logs/                    # Runtime logs (gitignored)
├── tests/                      # Mirrors src/modules structure
├── IMPLEMENTATION_LOG.md        # Full, honest, file-by-file build history
├── CHANGELOG.md
├── ROADMAP.md
├── CONTRIBUTING.md
└── LICENSE
```

Each module under `src/modules/<name>/` consistently follows the same internal file pattern:

```
<name>.types.js        # Enums, DTOs, mapper functions (zero dependencies)
<name>.model.js         # Mongoose schema
<name>.validators.js    # express-validator request validation
<name>.repository.js    # Sole database access for this module
<name>.service.js       # Business logic and orchestration
<name>.controller.js    # HTTP request/response handling
<name>.routes.js        # Route definitions and middleware wiring
```

## Sprint Progress

| Sprint | Module | Status |
|---|---|---|
| 1 | Backend Foundation | ✅ Complete |
| 2 | Authentication & Identity | ✅ Complete |
| 2.5 | API Documentation & Quality Gate | ✅ Complete |
| 3 | Users Module | ✅ Complete |
| 4 | Product Catalog | ✅ Complete |
| 5 | Inventory Management | ✅ Complete |
| 6 | Shopping Cart | ✅ Complete |
| 7 | Orders Management | ✅ Complete |
| 8 | Payment Processing | ✅ Complete |
| 9 | Event-Driven Notification Platform | ✅ Complete |
| 10 | Production Readiness & Platform Hardening | ✅ Complete |
| 11 | Reviews & Ratings | ⬜ Planned |
| 12 | AI Gateway | ⬜ Planned |
| 13 | Automation Gateway (n8n / Zapier) | ⬜ Planned |
| 14 | Remaining Deployment & Monitoring Work | ⬜ Planned |

See [`ROADMAP.md`](./ROADMAP.md) for details on what's planned next, and [`CHANGELOG.md`](./CHANGELOG.md) for a version-by-version history.

## Setup Instructions

### Prerequisites

- Node.js `>=18.0.0`
- npm
- MongoDB (local instance, MongoDB Atlas, or via Docker Compose)
- Docker + Docker Compose (optional, for containerized local dev)

### Native

```bash
npm install
cp .env.example .env
# edit .env — at minimum MONGO_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
npm run dev
curl http://localhost:5000/health
```

### Docker Compose

```bash
cp .env.example .env
docker compose up --build
curl http://localhost:5000/health
```

### Available Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start with nodemon (auto-restart) |
| `npm start` | Start as in production |
| `npm run lint` / `lint:fix` | Lint check / auto-fix |
| `npm run format` / `format:check` | Format / check formatting |
| `npm test` | Run the automated test suite |

## Environment Variables

Copy `.env.example` to `.env` and fill in real values. **Never commit the real `.env` file.**

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `production`, or `test` |
| `PORT` | Yes | Port the server listens on |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Yes | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens (must differ from the access secret) |
| `JWT_ACCESS_EXPIRY` | Yes | Access token lifetime (e.g. `15m`) |
| `JWT_REFRESH_EXPIRY` | Yes | Refresh token lifetime (e.g. `7d`) |
| `CORS_ORIGIN` | Yes | Allowed CORS origin for the frontend |
| `LOG_LEVEL` | No | Winston log level (default `info`) |
| `STRIPE_SECRET_KEY` | Future | Reserved for the Payments sprint |
| `STRIPE_WEBHOOK_SECRET` | Future | Reserved for the Payments sprint |
| `CLOUDINARY_CLOUD_NAME` | Future | Reserved for real image upload support |
| `CLOUDINARY_API_KEY` | Future | Reserved for real image upload support |
| `CLOUDINARY_API_SECRET` | Future | Reserved for real image upload support |
| `CLAUDE_API_KEY` | Future | Reserved for the AI Gateway sprint |
| `N8N_WEBHOOK_SECRET` | Future | Reserved for the Automation Gateway sprint |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | Yes (for real email) | NodeMailer SMTP configuration for the Notification Platform |
| `SMTP_FROM_ADDRESS` | No | Default "from" address for outgoing email |
| `ADMIN_NOTIFICATION_EMAIL` | Yes (for low-stock alerts) | Recipient for low-stock admin alerts |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | No | Global rate limit window and request cap |
| `AUTH_RATE_LIMIT_WINDOW_MS` / `AUTH_RATE_LIMIT_MAX` | No | Stricter rate limit specifically for `/api/v1/auth` |
| `CACHE_DRIVER` | No | `memory` (implemented) or `redis` (reserved, not yet implemented — fails loudly if selected) |
| `CACHE_DEFAULT_TTL_SECONDS` | No | Default cache entry lifetime |
| `SHUTDOWN_TIMEOUT_MS` | No | Forced-exit timeout if graceful shutdown doesn't complete in time |

## API Documentation

- **OpenAPI 3.1 spec:** [`src/docs/openapi.yaml`](./src/docs/openapi.yaml)
- **Postman collection:** [`src/docs/postman_collection.json`](./src/docs/postman_collection.json)
- **Postman environment (local dev):** [`src/docs/postman_environment.local.json`](./src/docs/postman_environment.local.json)

All endpoints follow a consistent response envelope (`data` + `meta`, with cursor-based pagination for list endpoints) and a consistent error shape (`error.code`, `error.message`, `error.details`).

## Future Roadmap

See [`ROADMAP.md`](./ROADMAP.md) for the full detail on Sprints 8–13 (Payments, Reviews & Ratings, Notifications, AI Gateway, Automation Gateway, Deployment & Monitoring).

## Production Readiness

See [`DEPLOYMENT_CHECKLIST.md`](./DEPLOYMENT_CHECKLIST.md),
[`PERFORMANCE_CHECKLIST.md`](./PERFORMANCE_CHECKLIST.md), and
[`SECURITY_CHECKLIST.md`](./SECURITY_CHECKLIST.md) (Sprint 10) — each
written specifically for what this system actually has, not a generic
template.

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for coding standards, commit conventions, and the branching model used on this project.

## License

Released under the [MIT License](./LICENSE).


## AI Gateway & Reviews API (Sprints 11–12)

| Endpoint | Auth | Description |
|---|---|---|
| `GET /api/v1/ai/status` | public | Active AI provider/model (mock fallback shown honestly) |
| `POST /api/v1/ai/product-description` | admin | Generate a product description from name/category/features |
| `POST /api/v1/ai/support-reply` | user | Draft a customer-support reply |
| `GET /api/v1/ai/products/:productId/review-summary` | public | AI summary of published reviews |
| `GET /api/v1/ai/products/:productId/recommendations` | public | Ranked related products with reasons |
| `GET /api/v1/reviews/products/:productId` | public | Published reviews + rating summary/distribution |
| `POST /api/v1/reviews` | user | Create a verified-purchase review |
| `GET /api/v1/reviews/mine` | user | My reviews |
| `PATCH/DELETE /api/v1/reviews/:id` | owner | Edit/delete own review |
| `POST /api/v1/reviews/:id/helpful` | user | Mark a review helpful (once) |
| `PATCH /api/v1/admin/reviews/:id/visibility` | admin | Publish/hide a review |

Set `AI_PROVIDER=claude|openai|gemini|ollama` plus the matching API key
to go live; with no key the gateway runs on the deterministic offline
mock, so the whole API works and is testable with zero spend.
