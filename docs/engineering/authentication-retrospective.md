# Authentication Module — Engineering Retrospective

**Scope:** Sprint 2 (Authentication & Identity) and Sprint 2.5 (Integration & Documentation), AI Commerce OS backend.
**Status at time of writing:** 15 of 15 planned files complete, plus 2 flagged additions (`user.model.js`, `session.model.js`) and a formal test suite (`auth.test.js`, 23/23 passing). OpenAPI spec and Postman collection/environment complete for the 6 live endpoints.

---

## 1. What We Built

A complete authentication system: registration, login, logout (single-device and all-devices), JWT access tokens, rotating refresh tokens with reuse detection, password hashing, a session-limit policy, and the service-layer logic for email verification and password reset. Six endpoints are fully wired end-to-end (register, login, refresh, logout, logout-all, change-password); two additional flows (email verification, forgot/reset password) have complete, tested service logic but no route wiring yet — a deliberate, tracked gap, not an oversight.

---

## 2. Architecture Decisions

| Decision | Reasoning |
|---|---|
| **Layered module structure** (`types → validators → model → repository → password/jwt services → refreshToken/session services → auth.service → controller → routes → middleware`) | Built in dependency order so each file only ever depended on something that already existed and was already tested — this discipline is what made incremental, confident testing possible throughout. |
| **Repository is the only layer touching MongoDB directly** | Standard BEB layering — `auth.repository.js` is the sole gateway to the Users collection; enforced mechanically via ESLint (`import/no-restricted-paths`), not just convention. |
| **`refreshToken.service.js` and `session.service.js` own direct Mongoose access to `Session`** | A narrow, explicitly-flagged exception to the repository/service split — no separate `session.repository.js` was in scope, and adding one purely for ceremony wasn't worth the indirection for this closely-related pair of files. |
| **JWT access tokens are short-lived and stateless; refresh tokens are persisted and rotatable** | Standard SAD-documented split — fast, DB-free authorization for most requests, with a database-backed mechanism specifically for the security-critical refresh path. |
| **Separate signing secrets for access vs. refresh tokens, plus an explicit `type` claim on every token** | Two independent layers of defense against token-type confusion — even a shared-secret misconfiguration wouldn't by itself allow a refresh token to pass as an access token. |
| **SHA-256 (not bcrypt) for refresh/verification/reset token hashing** | These tokens are high-entropy random values, not human-chosen passwords — the token's own unguessability, not a slow hash function, is what protects it. Reusing `hashToken()` across refresh, email-verification, and password-reset tokens avoided duplicating this reasoning three times. |
| **Session-limit enforcement (10 concurrent sessions, oldest evicted)** | Not mandated by any prior document — added because unbounded session growth is a real, common production bug class. Flagged explicitly as an addition when built. |
| **DDD gap-filling: verification/reset tokens stored as hashed fields directly on `User`** | The original Database Design Document never specified storage for either token — a real gap in a "final" document, discovered only when the feature needing it was actually built. Resolved with a minimal, explicit decision rather than a new collection or silent invention. |
| **Auth-as-API-client principle carried through even to the AI module's future design** | Not built this sprint, but every decision here (stateless access tokens, service-layer boundaries) was made compatible with the SAD's earlier commitment that the AI Assistant will only ever act through the same authorized service calls a human request would use. |

---

## 3. Security Decisions

- **bcrypt, cost factor 12**, with a `needsRehash()` mechanism for transparent, login-time cost-factor upgrades — no forced mass password reset needed if the cost factor is raised later.
- **Anti-enumeration**: identical error and identical response shape for "wrong password" and "no such account," verified directly via testing, not just asserted in a comment. The same principle extended to `forgotPassword.service.js`'s deactivated-account handling.
- **Fail-closed password comparison**: missing or malformed input returns `false` rather than throwing, so a caller bug degrades to "access denied," never a crash that could leak information via a stack trace.
- **Refresh token rotation with reuse detection**: presenting an already-rotated-out refresh token doesn't just get rejected — it triggers revocation of the user's *entire* session family, on the reasoning that reuse is a strong signal of theft.
- **Password change and password reset both revoke all sessions** — treated as security-relevant events, not just data updates.
- **Refresh token cookie**: `HttpOnly`, `Secure` in production, `SameSite=Strict`, scoped to `/api/v1/auth` specifically — verified as actual response headers via real HTTP tests, not just code inspection.
- **Mechanically enforced import boundaries**: `bcrypt` and `jsonwebtoken` can only be imported from their one designated service file each, enforced by ESLint with explicit test-file overrides where legitimate fixture construction requires it.
- **One-shot, single-use tokens**: email verification and password reset tokens are cleared from the database immediately upon successful use — verified directly by testing that a token cannot be replayed.
- **`auth.middleware.js` deliberately does not hit the database on every request** (fast-path JWT trust) — the SAD's guidance to re-verify sensitive actions against the database is intentionally deferred to specific future high-sensitivity endpoints, not built into general-purpose authentication, to avoid undermining the entire rationale for using stateless tokens.

---

## 4. Bugs Found — Full Debugging Timeline

This is the complete, honest record, in the order things actually happened, including false alarms.

1. **Sprint 1 (foundation), post-hoc discovery:** MongoDB connection failures took the full 30-second Mongoose default (`serverSelectionTimeoutMS`) to surface. Fixed by setting an explicit 5-second timeout.
2. **Sprint 1:** A Prettier formatting violation in `requestLogger.middleware.js`, undetected until a dedicated debugging pass actually ran the formatter.
3. **`auth.validators.js`:** A line-length formatting violation, caught immediately by the same discipline.
4. **`user.model.js`:** A duplicate MongoDB index — `unique: true` on the `email` field plus a redundant explicit `schema.index({ email: 1 })` call, caught via a Mongoose runtime warning during testing, not by reading the code.
5. **The most significant bug of the sprint — a non-functional architecture guard rail:** the ESLint rule meant to block cross-module repository imports (`no-restricted-imports` with a glob pattern) was verified, via a deliberately constructed violation, to catch **zero real violations** for the realistic case (a sibling module importing another module's repository via a relative path). A first fix attempt (broadening the pattern) then over-blocked the *legitimate* same-module case. The correct fix used `import/no-restricted-paths`, which resolves actual file paths rather than matching literal strings — verified in both directions afterward.
6. **`password.service.js`:** clean on first real test — no bugs found, a useful contrast showing the debugging process wasn't manufacturing findings for their own sake.
7. **`jwt.service.js`:** also clean on first test — every attack scenario (type confusion, tampering, forged signature, expiry) behaved correctly immediately.
8. **A pre-emptive second guard rail** (the `bcrypt` import restriction) was added *before* any violation occurred, following the exact same pattern as #5 — proactive hardening rather than reactive bug-fixing.
9. **`auth.service.js` — a real bug caught during self-review, before any test ran:** an early draft used `ValidationError` for "wrong current password," which hardcodes the `VALIDATION_ERROR` code internally — silently violating the RAS's documented `INVALID_CURRENT_PASSWORD` contract. Caught by re-reading the code, fixed, then specifically re-verified end-to-end through the real HTTP stack in a later step to confirm the fix actually reached the client.
10. **Two mock-vs-real-bug investigations, both resolved by checking the real code rather than assuming a test failure meant an application bug:**
    - Email-casing behavior appeared broken; tracing it back confirmed the *test mock* didn't replicate the real `User` schema's `lowercase: true` transform. The application code was correct.
    - A production stack-trace-hiding test appeared to fail; the actual cause was that ES module `import` statements are hoisted and evaluate before any of the importing file's own top-level code — a `process.env.NODE_ENV` assignment placed after imports had no effect. Fixed the test, not the app.
11. **`session.service.js` — two Mongoose Query-mocking bugs, both in the test harness:** a naive `async` mock function broke Mongoose's synchronous, chainable `Query` semantics (`.sort().exec()`); a second attempt collapsed results to a single record before `.sort()` could operate on the full array. Both fixed by more carefully replicating real Mongoose behavior, not by changing the (correct) application code.
12. **`auth.test.js`, post-reconstruction:** three genuine issues, only caught because the sandbox reset (see below) forced a real first-time execution of a file that had been written but never actually run before the reset occurred: a violation of the `bcrypt`-import restriction *by the test file itself* (fixed with a scoped, explicit ESLint override for test files); an unused import; a `prefer-const` violation.
13. **The sandbox environment reset:** mid-sprint, the development environment was wiped, losing every file on disk (though nothing was lost conceptually — full source for every file existed in the working conversation record). The entire project was rebuilt from that record and, critically, **re-verified from scratch** rather than assumed correct because "it worked before."
14. **A bug in `package.json`'s `test` script that had existed silently since Sprint 1:** `node --test tests/` does not correctly recurse into a directory the way a glob pattern does — it was never caught because there was no test file to expose it until this sprint's reconstruction. Fixed to `node --test "tests/**/*.test.js"`, verified working.

---

## 5. Trade-offs, Stated Plainly

- **Fast-path JWT verification vs. per-request database re-verification**: chose fast-path for general auth, deliberately deferring DB re-checks to specific future sensitive endpoints. Trade-off: a role change or deactivation takes effect on next token refresh, not instantly on the very next request with an already-issued access token.
- **Session eviction (oldest-first) vs. blocking new logins at the limit**: chose eviction for friendlier UX, accepting the (low-probability, given a generous limit of 10) risk of evicting a device the user still uses infrequently.
- **SHA-256 vs. bcrypt for non-password tokens**: faster and correct for high-entropy random tokens; would be wrong for anything human-guessable.
- **No database index on `emailVerificationTokenHash` / `passwordResetTokenHash`**: acceptable at current scale; flagged explicitly as a gap rather than silently deferred.
- **Node's built-in `node:test` mocking vs. a dedicated mocking library**: sufficient for this module's needs and avoided an additional dependency; required more manual care in replicating Mongoose's exact Query-chaining semantics (see bug #11 above) than a purpose-built ODM-mocking library might have.
- **Narrow repository/service blending in `refreshToken.service.js` / `session.service.js`**: accepted indirection cost avoided in exchange for not creating a near-empty `session.repository.js` file purely for architectural symmetry.

---

## 6. Future Improvements

1. **Wire up the three remaining endpoints** (`forgot-password`, `reset-password`, `verify-email`) to their already-complete, already-tested service logic — the single largest piece of unfinished work.
2. **Build actual email-sending infrastructure** — every token-generating flow currently returns the raw token to its caller with an explicit TODO, since no email service exists yet.
3. **Add indexes** on the two token-hash fields once real traffic volume justifies it.
4. **Rate limiting** on auth endpoints (login, register, refresh) per the SAD's stated security architecture — not yet implemented at the middleware level.
5. **Resolve the standing ASD (Authentication & Security Design Document) gap** — referenced as "approved" multiple times across this project's history but never produced as a standalone document; auth/security decisions are fully covered across the SAD/DDD/RAS/BEB, but the document itself doesn't exist.
6. **Upgrade the ESLint toolchain** past the current 8.x line to resolve a transitive `brace-expansion` DoS advisory chain — deliberately not done mid-sprint since it's a breaking change outside this sprint's scope, but worth scheduling.
7. **Add a real MongoDB integration test tier**, per BEB Section 10, complementing the current mocked-model unit tests — this sprint's testing was thorough at the unit/mocked level but never validated against an actual running MongoDB instance (no `mongod` was available in the development sandbox).
8. **Expose `listActiveSessions`** (already built and correct) via a real endpoint — currently dead code from the API's perspective, kept only for internal/future use.
9. **Move to a real, externally-hosted git repository as the source of truth**, prompted directly by the sandbox reset incident.

---

## 7. Lessons Learned

- **A mechanically enforced rule that's silently broken is worse than no rule at all** — it creates false confidence. The cross-module-import guard rail (bug #5) is the clearest example this sprint: it looked correct, was written with good intent, and provided zero actual protection until deliberately stress-tested.
- **Test failures are not automatically application bugs.** Two separate incidents this sprint (email casing, production stack-trace hiding) initially looked like real bugs and were, on investigation, bugs in the *test* — specifically, an imperfect Mongoose mock and a misunderstanding of ES module import-hoisting order. The discipline of actually checking which side was wrong, rather than assuming the simplest explanation, mattered both times.
- **Writing a test is not the same as running it.** The sandbox reset accidentally proved this: `auth.test.js` had three real issues that sat completely undetected because the file was written and then the environment was lost before it could actually execute even once.
- **A from-scratch rebuild is a genuine opportunity to re-verify, not just a setback.** Treating the reconstruction as "recreate and trust" rather than "recreate and re-test everything" would have silently carried the `auth.test.js` bugs and the year-old `npm test` script bug forward undetected.
- **Small, cheap validations catch real problems disproportionately often.** A significant fraction of this sprint's real findings came from simple, fast checks (`npm run lint`, `npm run format:check`, a Mongoose runtime warning) rather than from elaborate test scenarios — worth continuing to run these habitually, every step, not just at milestones.
