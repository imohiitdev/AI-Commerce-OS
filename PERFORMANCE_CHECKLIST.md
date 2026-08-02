# Performance Checklist

Same principle as the deployment checklist: specific to what this
system actually has, not a generic list.

## Already In Place (Confirmed, Not Assumed)

- [x] Response compression (`compression()`, active since Sprint 1) -
      directly re-confirmed in Sprint 10 with real requests: `gzip` is
      genuinely applied to larger responses, and genuinely skipped for
      small ones (below the ~1KB default threshold, where compressing
      would cost more CPU than it saves).
- [x] ETags active by default (Express's own default), enabling
      conditional `GET` / `304 Not Modified` responses.
- [x] Explicit JSON/urlencoded body size limits (100kb, Sprint 10) -
      bounds worst-case request payload processing cost.
- [x] Cursor-based pagination on every list endpoint across every
      module (Products, Orders, Payments, Notifications, etc.) - avoids
      the classic offset-pagination performance cliff on large
      collections.
- [x] Purpose-built database indexes on every model, added as each
      module was built (e.g., Payments' partial unique index, Orders'
      compound userId+createdAt index, Notifications' status+createdAt
      index) - not generic, added for the specific query patterns each
      module actually needs.
- [x] Real request-timing data now available via `GET /metrics`
      (Sprint 10, Feature 3) - the `http_request_duration_seconds`
      histogram, labeled by route pattern (not raw URL, to keep
      cardinality bounded), is the actual basis for any future
      capacity planning, not a guess.

## Available, Not Yet Applied - Deliberately Flagged, Not Silently Skipped

- [ ] The cache abstraction (Sprint 10, Feature 4) is built and tested
      but not wired into any read path. The most natural candidate is
      Products' public catalog reads (getPublicProductBySlug,
      searchProducts) - read far more often than written. Wiring it in
      was deliberately held back: it would mean modifying a completed
      module's repository or service for a performance reason, not a
      critical defect, which needs the same kind of explicit approval
      Sprint 9's event-wiring required. Ready to apply on request.
- [ ] A concrete, quantified .lean() opportunity: 39 read-only queries
      across 8 repository files (Products: 9, Auth: 6, Inventory: 6,
      Payments: 6, Orders: 4, Cart: 3, Users: 3, Notifications: 2)
      currently return full Mongoose documents where a plain object
      would do, for reads that never call .save() or rely on
      Mongoose-specific document behavior. Same status as the cache:
      identified, quantified, and deliberately not applied without
      explicit sign-off, since it touches every completed module's
      repository layer.

## Known, Explicitly Flagged Limitations for a Multi-Instance Deployment

- [ ] The rate limiter's store (Sprint 10, Feature 2) and the cache
      abstraction's current implementation (Sprint 10, Feature 4) are
      both in-memory and per-process. Running more than one instance
      behind a load balancer means each instance enforces its own
      independent limit and holds its own independent cache - not a
      shared one. Both are designed as swappable contracts specifically
      so a Redis-backed implementation could close this gap later
      without changing any calling code.

## Worth Reviewing as Real Traffic Patterns Emerge

- [ ] The global and auth-specific rate limits (RATE_LIMIT_MAX=300,
      AUTH_RATE_LIMIT_MAX=20 per window by default) are reasonable
      starting points, not measured against real production traffic -
      revisit once actual usage data exists.
- [ ] The 100kb request body limit is untested against real usage - if
      a future feature needs larger payloads (bulk product image
      uploads, for instance), this will need deliberately raising, not
      just removing.
