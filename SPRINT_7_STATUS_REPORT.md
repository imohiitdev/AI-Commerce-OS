# Sprint 7 Completion Report — Orders Management
**For:** Product Manager review
**Status: Complete.**

---

## 1. What Was Built

A full order management system, working end-to-end against a real running server:

- **Placing an order from a cart** — freezing prices, product names, and both addresses permanently at that exact moment
- **Real inventory deduction** — stock is genuinely reduced when an order is placed, with automatic, verified rollback if anything goes wrong partway through
- **A unique order confirmation number** for every order
- **Customer order history and lookup** — a customer can view their own past orders, and only their own
- **Admin order management** — viewing any order, listing all orders, and moving an order through its correct lifecycle stages (e.g., pending → paid → fulfilled → delivered), with any invalid or out-of-sequence change correctly refused

Everything excluded from this sprint (payments, refunds, shipment tracking, notifications, coupons, reviews) was correctly left out.

---

## 2. The Flagged Trade-Off From Earlier in This Sprint

As reported at the start of this sprint: since payment processing doesn't exist yet, orders in this sprint are created directly from checkout in a "pending" state, with stock deducted immediately rather than waiting for payment confirmation. That remains true and unchanged — it's a deliberate, temporary trade-off that will need to be revisited once payments are built.

---

## 3. A Notable Discovery, Now Fully Resolved

Across this entire sprint, a complete but unfinished set of files for this module was found already sitting on disk from earlier exploratory work — never tested, never reported on, and built against designs that had since been improved and replaced. Every one of these was carefully checked, and each turned out to be incompatible with the final, tested version of the system in real, concrete ways — mismatched function names, an outdated way of handling addresses, and even one genuine bug that would have silently broken order confirmation numbers. All of them have now been fully replaced with tested, working versions, and the full accounting of what was found and why has been consolidated in one place in the engineering log for a clean paper trail.

Separately, during testing of the brand-new order-creation logic itself, a real and important safety flaw was caught and fixed: the system was originally set up to always blame "insufficient stock" for ANY problem during the stock-deduction step, even if the real cause was something else entirely. That's now fixed so the system reports the true cause honestly, whatever it turns out to be.

---

## 4. How This Was Verified

- A complete, realistic test simulating an actual purchase: browsing to a product, adding it to a cart, placing the order, and confirming the price, the stock deduction, and the emptied cart were all correct.
- **Directly confirmed the most important safety behavior in this whole sprint** — deliberately set up a scenario where part of an order would fail due to real insufficient stock, and confirmed the part that had already succeeded was automatically and correctly undone.
- Confirmed a customer can view their own order and order history, and admin actions (viewing, listing, changing status) all work correctly, including correctly refusing an invalid status change.
- Specifically re-confirmed the health check, Users, Product Catalog, and Inventory modules all continue working exactly as before.
- The complete Authentication test suite (23 checks) was re-run one final time — still 100% passing.

---

## 5. Bottom Line

Sprint 7 (Orders Management) is genuinely complete and verified with the same rigor as every sprint before it. No completed module's actual behavior was changed. This was the most complex sprint in the project so far, and it received correspondingly thorough scrutiny — including uncovering and properly resolving a substantial amount of stale, unverified work that predated this sprint's actual build process.
