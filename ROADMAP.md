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

## Planned Sprints

### Sprint 8 — Payment Processing ✅ Complete
- Payment intent creation and confirmation
- Reconciling order status with real payment confirmation (see note above)
- Handling payment failure: order cancellation and inventory restoration

### Sprint 9 — Reviews & Ratings
- Product reviews tied to verified purchases (via Orders)
- Rating aggregation on products

### Sprint 10 — Notifications
- Transactional email/notification triggers (order confirmation, status
  changes, low stock alerts)

### Sprint 11 — AI Gateway
- Claude API integration for AI-assisted commerce features

### Sprint 12 — Automation Gateway (n8n / Zapier)
- Webhook-based workflow automation hooks

### Sprint 13 — Deployment & Monitoring
- Production deployment pipeline
- Application monitoring, alerting, and observability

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
