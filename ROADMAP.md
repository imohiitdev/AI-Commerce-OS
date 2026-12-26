# Roadmap

This document outlines the planned direction for AI Commerce OS beyond the
current release. For what's already shipped, see [`CHANGELOG.md`](./CHANGELOG.md)
and [`IMPLEMENTATION_LOG.md`](./IMPLEMENTATION_LOG.md).

## Known Architectural Note — RESOLVED in Sprint 8

Orders were previously created directly from checkout with a `pending` status,
with inventory deducted immediately — a deliberate, temporary deviation from
this project's otherwise strict "no order without confirmed payment"
principle, made necessary because Payments didn't exist yet.

**This is now resolved.** Sprint 8 (Payment Processing) delivers the actual
reconciliation: a successful payment moves its order to `paid`; a failed
payment cancels the order and restores every deducted item's inventory,
verified for both single-item and multi-item orders. See
[`IMPLEMENTATION_LOG.md`](./IMPLEMENTATION_LOG.md) for the full detail.

## Known, Pending Decision — Flagged in Sprint 10, Awaiting Approval

Sprint 10's database query review identified 39 read-only queries across 8
completed modules (Products, Auth, Inventory, Payments, Orders, Cart, Users,
Notifications) that could use Mongoose's `.lean()` for lower memory/CPU
overhead — a real, low-risk, quantified improvement. It has deliberately
**not** been applied: doing so means editing every completed module's
repository layer for a performance reason, not a critical defect, which
needs the same kind of explicit approval Sprint 9's event-publishing wiring
required. See `PERFORMANCE_CHECKLIST.md` and `IMPLEMENTATION_LOG.md`'s
Sprint 10 Feature 4 entry for the full detail.

## Planned Sprints

### Sprint 8 — Payment Processing ✅ Complete
- Payment intent creation and confirmation
- Reconciling order status with real payment confirmation (see note above)
- Handling payment failure: order cancellation and inventory restoration

### Sprint 9 — Event-Driven Notification Platform ✅ Complete
- Internal Event Bus (publish/subscribe, per-subscriber failure isolation)
- Multi-channel-ready Notification Platform (Email live via NodeMailer;
  SMS/WhatsApp/Push/Slack/Discord/Webhooks/Teams architected for, not yet
  implemented)
- 8 reusable templates, queue-ready synchronous delivery with retry, full
  notification history, admin + customer HTTP views
- All 9 in-scope domain events wired into Auth, Orders, Payments, and
  Inventory

### Sprint 10 — Production Readiness & Platform Hardening ✅ Complete
- Real, schema-validated environment configuration; correlation ID
  propagation; rate limiting and a full security-header/CORS review;
  health, readiness, liveness, and metrics endpoints; a cache
  abstraction; graceful shutdown hardening; Docker review; deployment,
  performance, and security checklists
- Substantially delivers what was originally envisioned for "Sprint 13
  — Deployment & Monitoring" — see that entry below, refined to cover
  only what this sprint didn't

### Sprint 11 — Reviews & Ratings ✅ Complete
- Product reviews tied to verified purchases (via Orders)
- Rating aggregation on products, helpful votes, admin moderation

### Sprint 12 — AI Gateway ✅ Complete
- Provider-agnostic AI layer (Claude / OpenAI / Gemini / Ollama / offline mock)
- Product descriptions, support-reply drafts, review summaries, recommendations

### Sprint 13 — Automation Gateway (n8n / Zapier)
- Webhook-based workflow automation hooks

### Sprint 14 — Remaining Deployment & Monitoring Work
- Originally planned as a broader "Deployment & Monitoring" sprint;
  Sprint 10 already delivered health/readiness/liveness/metrics
  endpoints, rate limiting, graceful shutdown, and Docker/checklist
  review. What remains, not yet covered by anything built so far:
  - A real CI/CD pipeline (this project has none yet — every sprint so
    far has been verified locally, not via automated pipeline)
  - A real Redis-backed implementation of the rate limiter's and
    cache's provider contracts, closing the known in-memory,
    per-instance limitation both were explicitly built to flag
  - Log aggregation/shipping to an external system (currently local
    file + console only, via Winston)
  - Genuine multi-instance deployment support and validation

## Design Principles Going Forward

Every sprint added to this roadmap will follow the same discipline already
established:
- Dependency-first file ordering within each module
- Real, executed testing before any file is marked complete — not just
  code review
- Explicit flagging of any architecture document deviation before writing
  code, not silently working around it
- No modification of a completed module unless a critical defect is found,
  and any such fix fully documented in the implementation log

### Sprint 12 — AI Commerce Features ✅ Complete (0.13.0)
- SEO, tags, category, translation, moderation, chat; prompt registry, usage tracking, retry/timeout

### Sprint 14–15 — Revenue Dashboard + Analytics ✅ Complete (0.15.0)

### Sprint 18 — Automation Layer ✅ Complete (0.18.0)

### Sprint 16–17 — Deployment + CI/CD ✅ Complete (0.19.0)

### Sprint 19 — Frontend ✅ Complete (1.0.0)

## Status: Sprints 1–19 complete 🎉
