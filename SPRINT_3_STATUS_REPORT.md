# Sprint 3 Completion Report — Users Module
**For:** Product Manager review
**Status: Complete.**

---

## 1. What Was Built

Everything asked for this sprint, working end-to-end against a real running server:

- **View and update profile** (name)
- **Full address management** — add, edit, remove saved addresses
- **Avatar management** — save/update a profile picture (see the scope note below)
- **User preferences** — theme (light/dark/system), language, timezone, and notification settings (email/SMS/push toggles), with sensible defaults applied automatically the first time anyone checks them
- **Admin user management** — list all accounts (with paging), view any single account, change someone's role, and deactivate/reactivate an account

Every one of these correctly requires the person to be logged in, and the admin-only actions correctly refuse anyone who isn't an admin — verified by actually trying both as a real request, not just assumed from the code.

---

## 2. One Real Conflict, Resolved and Documented

Two things you asked for this sprint — profile pictures and user preferences — needed a place to live that didn't exist anywhere, and the most natural place for that data belongs to the finished login system, which you said not to touch. Rather than either quietly touching it anyway or quietly dropping those two features, a new, separate storage area was created specifically for this module, connected to a person's account without altering the account record itself. This was flagged before any code was written, and it's held up cleanly through testing — nothing about the finished Authentication module was modified, and it's been re-confirmed still fully working (all 23 of its own automated checks still pass).

**One scope clarification worth knowing:** "Avatar management" right now means saving a link to a profile picture that's already hosted somewhere — there's no actual photo-upload capability built anywhere in this project yet (that's a separate, sizeable piece of work involving a whole new external service). This was flagged at the very start of this sprint rather than discovered as a surprise later.

---

## 3. How This Was Verified

Not just written and assumed — actually run:

- Every file checked for basic correctness and code-quality standards, cleanly.
- **18 real, end-to-end tests** run against the actual live server: viewing and editing a profile, adding/editing/removing an address, updating an avatar (and confirming a bad/invalid link is correctly rejected), viewing and updating preferences (including confirming a nonsense theme value is correctly rejected, and that updating only one notification setting doesn't accidentally wipe out the others), an ordinary account correctly being refused access to admin-only actions, an admin correctly being allowed, and admin actions (listing, promoting, deactivating, reactivating) all confirmed working.
- The entire pre-existing Authentication test suite (23 checks) was re-run afterward specifically to confirm nothing broke — it didn't.

Two testing hiccups came up along the way and both turned out to be mistakes in the *test setup*, not the actual system — a stand-in test account was given an ID that didn't look like a real database ID, and the real system correctly flagged it as invalid. That's exactly the kind of thing the safety checks are supposed to catch, and they did.

---

## 4. Bottom Line

Sprint 3 (Users Module) is genuinely done and working, verified the same rigorous way every prior sprint has been — nothing marked complete without being actually run and checked. The Authentication module remains completely untouched and still fully passes its own tests.
