# Security Checklist

Same principle as the other two checklists: specific to what this
system actually has, not a generic list.

## Already In Place (Confirmed With Real Evidence, Not Assumed)

- [x] Global and auth-specific rate limiting (Sprint 10, Feature 2),
      directly tested against real blocking behavior, not just
      configured and trusted.
- [x] trust proxy correctly configured - without it, IP-based rate
      limiting would be silently broken behind any real reverse proxy,
      a gap found and fixed in Sprint 10 before it could become a real
      production issue.
- [x] Multi-origin CORS validation, rejecting anything not explicitly
      configured. A real bug found during Sprint 10 - a rejected origin
      was surfacing as a misleading 500 with a leaked stack trace
      outside production, rather than a clean 403 - has been fixed and
      directly re-verified.
- [x] Helmet's full header set reviewed line by line against actual
      response headers (Sprint 10), not assumed sound: CSP, X-Frame-
      Options, X-Content-Type-Options, Referrer-Policy, HSTS, and the
      deliberately-disabled legacy X-XSS-Protection header all
      confirmed present and correctly configured.
- [x] JWT secrets validated at startup: must be present, must differ
      from each other, and - in production specifically - must be at
      least 32 characters (Sprint 10, Feature 0). See the deployment
      checklist for the important caveat this can't fully cover:
      length is checked, actual randomness is not.
- [x] .env gitignored since Sprint 1; every credential-bearing config
      value (SMTP, JWT secrets, Mongo URI) is read from the
      environment, never hardcoded.
- [x] Password hashing (bcrypt, Sprint 2), JWT access + rotating
      refresh tokens with reuse detection (Sprint 2), and role-based
      access control enforced consistently across every admin endpoint
      added in every subsequent sprint.
- [x] Idempotency protection on payment creation (Sprint 8), including
      a real, found-and-fixed security gap: the original idempotency
      check didn't verify a matched existing payment belonged to the
      same user, which could have leaked one user's payment details to
      another via a colliding key. Fixed and verified with a dedicated
      cross-user collision test before it shipped.

## Requires Operational Action, Not Application Code - Explicitly Called Out

- [ ] GET /metrics is deliberately unauthenticated at the application
      layer (Sprint 10, Feature 3), matching standard Prometheus
      scraping conventions. It exposes internal operational detail
      (request patterns, memory/CPU usage) and must be restricted at
      the network/ingress level in any real deployment - a private
      scrape network or IP allowlist, not application code. This is the
      correct, standard practice for this kind of endpoint, not a gap
      in the code - but it is a real, easy-to-miss operational
      requirement.
- [ ] Real production secrets (JWT signing keys, SMTP credentials, the
      Mongo connection string) should come from an actual secrets
      manager at deploy time, not a .env file baked into any image
      layer or CI artifact.
- [ ] Run npm audit as a standing part of the deployment process, not a
      one-time check. The one currently-known issue (brace-expansion,
      transitive via eslint-plugin-import and nodemon - both
      devDependencies, no production exposure) has been re-confirmed
      harmless after every dependency addition since Sprint 2.5, but
      that re-confirmation needs to keep happening for anything added
      after this sprint too.

## Known, Explicitly Flagged Limitations

- [ ] The rate limiter's in-memory store (Sprint 10, Feature 2) does
      not share state across multiple instances behind a load balancer
      - each instance enforces its own independent limit. In a
      multi-instance deployment, this means the effective limit for an
      attacker distributing requests across instances is higher than
      the configured per-instance number. A Redis-backed store would
      close this gap; the current in-memory store is a real, working
      protection for a single instance, not a placebo, but its
      real-world effectiveness scales down as instance count scales up.
- [ ] No Web Application Firewall (WAF) or DDoS protection layer is
      part of this application - that is expected to sit in front of
      it at the infrastructure level (a CDN, a cloud load balancer's
      own protections, or similar), not something this codebase
      provides on its own.
