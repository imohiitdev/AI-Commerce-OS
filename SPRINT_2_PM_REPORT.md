# Sprint 2 Progress Report — Authentication & Identity
**For:** Product Manager review
**Sprint Goal:** Build a complete, production-grade authentication system (registration, login, logout, JWT + refresh tokens, password reset, email verification, session management, role foundation).

---

## 1. Where we are right now

**The Authentication module is complete: all 15 planned files, plus 2 necessary additions (a User database record and a Session record) that had to exist before the plan could proceed, and a formal automated test suite. Every file has been actually tested through real execution — not just written and assumed correct.**

| # | File | What it does in plain terms | Status |
|---|---|---|---|
| 1 | `auth.types.js` | Defines data shapes and guarantees a user's hashed password can never accidentally be sent to the browser | ✅ |
| 2 | `auth.validators.js` | Rejects malformed registration/login/reset requests before any real logic runs | ✅ |
| — | `user.model.js` *(added)* | The actual database definition of a user record | ✅ |
| 3 | `auth.repository.js` | The one place allowed to read/write user records in the database | ✅ |
| 4 | `password.service.js` | The one place passwords are ever scrambled (hashed) or checked | ✅ |
| 5 | `jwt.service.js` | The one place login tokens are created or checked | ✅ |
| — | `session.model.js` *(added)* | The database definition of a logged-in "session" (one per device) | ✅ |
| 6 | `refreshToken.service.js` | Handles safely renewing a login without re-entering a password, and detects token theft | ✅ |
| 7 | `session.service.js` | Manages how many devices a person can be logged into at once | ✅ |
| 8 | `auth.service.js` | The actual business logic behind register/login/logout/refresh/change-password | ✅ |
| 9 | `auth.controller.js` | Translates that logic into actual web responses | ✅ |
| 10 | `auth.routes.js` | Wires web addresses (URLs) to the above | ✅ |
| 11 | `auth.middleware.js` | Checks that a request is genuinely from a logged-in user before allowing protected actions | ✅ |
| 12 | `emailVerification.service.js` | Confirms a user actually owns the email they registered with | ✅ |
| 13 | `forgotPassword.service.js` | The "I lost my password" recovery flow | ✅ |
| 14 | `auth.test.js` | A permanent, automated suite that re-checks all of the above every time we run it | ✅ **23/23 tests passing** |

---

## 2. Key Architectural Decisions Made This Sprint

- **Config loader is the single source of truth for environment access** — missing configuration fails the app fast and loudly rather than causing a confusing bug later.
- **Every thrown error is a typed, consistent error object** carrying a status code and a specific error code, so one central piece of code can turn any error into the correct response.
- **A correlation ID is attached to every request**, appearing in every log line for that request, so a reported issue can be traced end-to-end.
- **ESLint mechanically blocks dangerous import patterns** — no file outside `password.service.js` can touch the password-scrambling library directly, and the same for the login-token library. This isn't just a rule on paper; it's enforced by tooling that fails the build if violated.
- **Refresh tokens rotate on every use, and reuse of an old one triggers full logout everywhere** — the mechanism that makes a stolen "stay logged in" token a limited, detectable event instead of a standing compromise.
- **A password reset or password change logs the user out of every device**, not just the one being used.
- **The "forgot password" flow gives identical responses whether or not an email is actually registered** — otherwise, someone could use it to discover who has an account on our system.

---

## 3–8. Prior Updates (Files 1 Through 13)

*(Full detail on each of these was reported as the work happened — condensed here to keep this document focused. The most notable items, kept for the record:)*

- **A genuinely non-functional safety check was caught and fixed.** An automated rule meant to stop different parts of the system from reaching into each other's private data was found, during testing, to not actually work for the realistic case — verified directly by deliberately trying to break it. Fixed and re-verified in both directions.
- **A second safety check (for the password-scrambling library) was added proactively**, before any mistake happened, following the same pattern.
- **A wrong-password-during-change-password bug was caught during self-review, before it ever ran**: an early draft would have sent the wrong error code to the app, which could confuse any frontend built against our documented contract. Fixed and then verified working through the complete real system, not just the one line changed.
- **Session-limit handling (max 10 devices per account) was added** as a deliberate choice beyond what was strictly required, to prevent a account from accumulating unlimited "logged in" devices forever.
- **Two real gaps in our own foundational design documents were found and closed**: neither our database design nor our earlier planning had ever specified where "email verification" or "password reset" codes should actually be stored. Both were resolved with a clear, minimal decision (store a scrambled version of the code on the user's own record) rather than silently guessing.

---

## 9. Update — Formal Test Suite Built (auth.test.js)

Every manual check performed throughout this sprint has now been converted into a permanent, automatically re-runnable test suite — **23 individual checks across 7 categories**, covering password handling, login tokens, the core account flows, refresh-token theft detection, and both recovery flows. Anyone (or any future automated system) can now run one command and get a pass/fail answer on the entire Authentication module in about 3 seconds, rather than relying on manual spot-checks.

---

## 10. Update — A Real Infrastructure Incident, Handled Transparently

**What happened:** partway through building the final test file, the development environment (the computer this work was being done on) unexpectedly reset, wiping every file that had been created — the equivalent of a hard drive being wiped mid-project.

**Why this did NOT cause any actual loss of work:** every file's complete, final content had already been recorded, in full, in our working conversation — the equivalent of having a complete written transcript of every document ever produced. Nothing needed to be re-invented or guessed at; it needed to be re-typed from an existing, complete record.

**What we did about it:**
1. Immediately stopped and disclosed the problem rather than quietly working around it or pretending nothing happened.
2. Rebuilt the entire project — all 27 foundational files plus all 15 Authentication files — from that complete record.
3. **Critically: re-ran everything from scratch as if it were brand new** — every file, re-tested, not just assumed to be fine because "it was fine before."

**This turned out to matter, because the rebuild caught three more real, previously-hidden problems:**

1. **A bug in the test file itself** that had never actually been run before the reset happened (the reset occurred in the narrow window between writing the file and being able to check it) — it broke one of our own safety rules by taking a shortcut that real application code isn't allowed to take. Fixed properly by adding a clear, narrow, documented exception for test files specifically, rather than weakening the rule everywhere.
2. **Two smaller code-quality issues in that same file** — an unused piece of code, and a minor style violation. Both fixed.
3. **A bug in our own "run the tests" command that has existed since the very first sprint**, silently, simply because there had never been an actual test file to expose it until now. The documented way to run our test suite didn't actually work as written. Found and fixed, and now verified working correctly.

**Bottom line:** a real, unplanned incident occurred, was disclosed immediately and honestly, cost some rework time, but resulted in a *more* thoroughly verified codebase than before it happened — because it forced a genuine from-scratch re-test rather than a routine continuation. The Authentication module, as it stands right now, has been proven to work by actually running it, not by memory of it having worked once.

**One process takeaway worth acting on:** this incident is a strong argument for treating a real GitHub repository as the actual source of truth going forward, rather than this development sandbox — so that a future environment hiccup costs us nothing more than a `git clone`.

---

## 11. Plain-English Glossary

- **JWT (JSON Web Token):** a signed, tamper-proof digital "ID badge" issued after login.
- **Refresh token:** a longer-lived credential that renews a login without re-entering a password.
- **Password hashing:** scrambling a password with a one-way function before storing it.
- **RBAC:** the system deciding what a "customer" versus an "admin" is allowed to do.
- **Reuse detection:** noticing when an old, already-replaced login credential is used again — a strong sign of theft.
