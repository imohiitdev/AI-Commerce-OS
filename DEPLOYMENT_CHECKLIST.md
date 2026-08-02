# Deployment Checklist

This checklist reflects what this specific system actually needs,
built up across Sprints 1-10 - not a generic template. Where an item
references a real, specific feature or finding from this project, that
context is included rather than left as an unexplained bullet.

## Before Deploying

- [ ] `NODE_ENV=production` is set. `src/config/env.js` (Sprint 10)
      enforces meaningfully stricter validation in production than in
      development/test - a misconfigured `NODE_ENV` means those
      protections silently don't apply.
- [ ] `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are both at least 32
      characters **and are genuinely random**, not just long. The
      startup validation only checks length and that the two secrets
      differ from each other - it cannot verify actual entropy. Use a
      real secret generator (`openssl rand -base64 48`, or your
      secrets manager's own generator), not a memorable phrase padded
      to 32 characters.
- [ ] `CORS_ORIGIN` is set to the real frontend origin(s) - comma-
      separated if there is more than one (Sprint 10 added multi-
      origin support). Startup validation already refuses a localhost
      value here in production.
- [ ] `MONGO_URI` points at the real production database, using
      `mongodb+srv://` for a managed cluster where applicable.
- [ ] `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`/`SMTP_FROM_ADDRESS` are set
      to real values if outbound email (the Notification Platform,
      Sprint 9) is expected to work. Missing SMTP config doesn't block
      startup - it logs a warning and email sends will simply fail - so
      this is easy to overlook.
- [ ] `ADMIN_NOTIFICATION_EMAIL` is set to a real, monitored inbox -
      otherwise low-stock alerts have nowhere to go.
- [ ] Secrets come from a real secrets manager (your platform's native
      one, or Vault, or equivalent) at deploy time - never a committed
      `.env` file. `.env` has been gitignored since Sprint 1; confirm
      your actual deployment pipeline doesn't reintroduce it some
      other way (a baked-in image layer, a leftover CI artifact, etc.).
- [ ] `trust proxy` in `src/app.js` is currently set to `1` (trusts
      exactly one reverse-proxy hop). Confirm this matches your real
      topology - more hops between the internet and this app (e.g., a
      CDN *and* a load balancer) need a higher number, or IP-based rate
      limiting (Sprint 10) will not see real client IPs correctly.
- [ ] The Docker image is built from the current `Dockerfile`
      (`node:22-alpine`, not the prior `node:18-alpine` - Node 18
      reached end-of-life in April 2025 and no longer receives security
      patches at all).
- [ ] `npm audit` has been run against the exact dependency set being
      deployed. One pre-existing, already-investigated issue
      (`brace-expansion`, a transitive devDependency of
      `eslint-plugin-import`/`nodemon`) has been confirmed harmless and
      dev-only across every dependency added since Sprint 2.5 - but
      re-check after any new dependency addition.

## Orchestrator / Platform Configuration

- [ ] Liveness probe points at `GET /health/live` - this check never
      touches the database; a failure here should restart the
      container (Sprint 10, Feature 3).
- [ ] Readiness probe points at `GET /health/ready` - this checks the
      database connection and the graceful-shutdown flag, and
      correctly returns `503` (not a misleading `200`) when not ready.
      A failure here should stop routing traffic to this instance
      **without** restarting it.
- [ ] The platform's own termination grace period (e.g. Kubernetes'
      `terminationGracePeriodSeconds`, default 30s) is longer than
      this app's own `SHUTDOWN_TIMEOUT_MS` (default 10s) - otherwise
      the platform could kill the container before this app's own
      graceful shutdown has a chance to finish cleanly.
- [ ] `GET /metrics` is restricted at the network/ingress level (a
      private scrape network, an IP allowlist, or your platform's
      equivalent) - it is deliberately unauthenticated at the
      application layer, matching standard Prometheus scraping
      conventions, and relies on network-level restriction instead
      (Sprint 10, Feature 3).
- [ ] If running more than one instance behind a load balancer: be
      aware that both the rate limiter (Sprint 10, Feature 2) and the
      cache abstraction (Sprint 10, Feature 4) currently use
      **in-memory, per-instance state** - each instance enforces its
      own independent limit/cache, not a shared one. This is a known,
      explicitly documented limitation, not an oversight; a
      Redis-backed implementation of either would close this gap for a
      genuinely multi-instance deployment.

## After Deploying

- [ ] `GET /health/live` and `GET /health/ready` both return `200`.
- [ ] `GET /metrics` returns real Prometheus-format output (from
      inside the restricted network, not publicly).
- [ ] A real end-to-end smoke test: register a test account, browse
      products, add to cart, place an order, confirm a payment - the
      full path this project has been built and tested against since
      Sprint 7 onward.
- [ ] Confirm logs are reaching wherever they're expected to (this
      project logs to local files and console via Winston - if your
      platform expects logs shipped externally, confirm that pipeline
      is actually receiving them).
