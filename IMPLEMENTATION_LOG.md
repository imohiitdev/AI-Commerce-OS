# Implementation Log — AI Commerce OS Backend

Tracks every implementation step against the Backend Engineering Blueprint (BEB) roadmap. This file was lost during a mid-project sandbox reset and has been reconstructed here from the complete project record, alongside the code itself.

---

## Sprint 1 — Backend Foundation ✅ Complete
Project scaffolding, Express app setup, config/logging/error-handling infrastructure, health check, ESLint/Prettier, Docker (dev + production multi-stage build). One real bug found and fixed during this sprint: a Docker dev/prod dependency mismatch (nodemon missing from the compose workflow), resolved via a multi-stage Dockerfile.

## Sprint 2 — Authentication & Identity ✅ Complete
15 planned files + 2 flagged additions (`user.model.js`, `session.model.js`) + formal test suite (`auth.test.js`, 23/23 passing). Full detail, including every bug found and the mid-sprint environment-reset incident and recovery, is in `docs/engineering/authentication-retrospective.md`.

## Sprint 2.5 — Authentication Integration & Documentation ✅ Complete
OpenAPI 3.1 spec, Postman collection + environment, engineering retrospective, completion checklist — all independently validated (real OpenAPI validator, real Postman SDK), not just visually reviewed. Full project re-verification performed, which caught 4 more files (`Dockerfile`, `docker-compose.yml`, `.dockerignore`, `README.md`) that had been missed during the reset recovery — all restored and re-verified.

---

## Sprint 3 — Users Module (in progress)

**Scope:** User Profile (view/update), Address Management, Avatar Management, User Preferences, Admin User Management. Authentication is treated as a completed, unmodified dependency this sprint.

**Architecture decision made before writing any code, flagged explicitly:** Avatar Management and User Preferences require data fields that don't exist in the DDD's Users collection and can't be added to `user.model.js` without violating the "do not modify Authentication" instruction for this sprint. Resolution: a brand-new, separate collection owned by the Users module (not yet built) will hold avatar/preferences data, keyed by `userId`. For `name`/`addresses` (which already exist on the Auth-owned User schema), the Users module's own repository will import the shared `User` model directly — a narrow, flagged exception mirroring the precedent set by `refreshToken.service.js`/`session.service.js` in Sprint 2.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/users/users.types.js` | Foundational DTOs (AddressDto, UserAdminDto, forward-declared Avatar/PreferencesDto) and safe mapper functions | ✅ Done |
| 2 | `src/modules/users/userProfile.model.js` | New, separate collection for avatar/theme/language/timezone/notification settings — referenced to (never embedded in) the Auth-owned `User` model | ✅ Done, tested |
| 3 | `src/modules/users/users.repository.js` | Owns `UserProfile` collection access; flagged narrow exception reading/writing `name`/`addresses`/`role`/`isActive` on the shared `User` model, importing it directly (no Auth files modified) | ✅ Done |
| 4 | `src/modules/users/users.validators.js` | Request validation for every Users module endpoint | ✅ Done |
| 5 | `src/modules/users/users.service.js` | Orchestration logic — profile, addresses, avatar, preferences, admin user management | ✅ Done |
| 6 | `src/modules/users/users.controller.js` | HTTP layer for all Users module endpoints | ✅ Done |
| 7 | `src/modules/users/users.routes.js` | Routes wired with the existing (unmodified) `authenticate`/`requireRole` middleware from Sprint 2 | ✅ Done |
| 8 | `src/app.js` (updated) | Mounted `/api/v1/users` and `/api/v1/admin/users` | ✅ Done |

**Sprint 3 (Users Module): ✅ COMPLETE.** All endpoints verified via a full HTTP integration test against the real, assembled application — 18/18 scenarios passing, including profile view/update, full address CRUD, avatar update (URL-based — see scope note below), preferences view/update with correct partial-merge behavior, RBAC enforcement in both directions (customer blocked, admin allowed), and full admin user management (list with pagination, role update, deactivate/activate). The existing Authentication test suite (23/23) was re-run and remains fully passing — zero regressions from adding this module. No Authentication file was modified.

**Scope note carried through from the sprint's start:** "Avatar Management" this sprint means storing/updating an avatar URL, not raw file upload — no Cloudinary or file-handling infrastructure exists yet in this codebase.

**Debugging note:** two rounds of false alarms during testing, both resolved by checking the real code before assuming a bug — a test mock generated fake IDs (`addr-xxxxx`, `user-1`) that don't match real MongoDB ObjectId shape, which the `isMongoId()` validators correctly rejected. The validators were right; the mocks were wrong. Fixed by generating realistic 24-character hex IDs in the mocks.

**Next up (not yet built):** wiring Avatar Management to real file-upload infrastructure once Cloudinary integration exists; relocating the Admin User Management routes to a dedicated Admin module if/when one is built (currently pre-empted here, flagged in `users.routes.js`).

---

## Sprint 4 — Product Catalog (in progress)

**Scope:** Product Model, Categories, Brands, Product Variants, Pricing, Product Images (URL-based), Product Status, Search metadata, Admin product management foundation. Explicitly excludes Inventory quantities, Cart, Orders, Payments, Reviews (future sprints).

**Two deliberate DDD extensions, flagged before writing any code:** Brands (not an original DDD collection) modeled as its own small collection, mirroring Categories. Product Variants (also not original) modeled as embedded sub-documents within Product — chosen specifically because it follows the DDD's own Section 6 embedding rule (bounded, always co-read, same write frequency as parent) more precisely than a separate collection would.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/products/products.types.js` | Foundational DTOs (Product/Category/Brand/Variant/Image shapes), status enums, and safe mapper functions — zero dependencies | ✅ Done, tested |
| 2 | `src/modules/products/category.model.js` | Self-referencing category tree per DDD Section 4.5 — unique slug, soft delete only | ✅ Done, tested |
| 3 | `src/modules/products/brand.model.js` | Flagged DDD extension, structurally mirroring Category (unique slug, soft delete, no hierarchy) | ✅ Done, tested |
| 4 | `src/modules/products/product.model.js` | The central catalog entity — integer minor-unit pricing, status enum, embedded images/variants, category/brand references, search metadata (text index) | ✅ Done, tested |
| 5 | `src/modules/products/products.repository.js` | Sole data access for Product/Category/Brand — cursor-based pagination (DDD Section 12); public search unconditionally forces `status=active` (RAS ADR #8) | ✅ Done, tested |
| 6 | `src/modules/products/products.validators.js` | Request validation for Products, Categories, Brands (create/update/search/admin-list) | ✅ Done, tested — 1 bug found and fixed (duplicate error entry on missing slug) |
| 7 | `src/modules/products/products.service.js` | Orchestration — referential-integrity checks (category/brand existence), slug-conflict prevention, public-vs-admin visibility enforcement (re-checked at individual product lookup, not just search) | ✅ Done, tested |

**Flagged addition alongside this file:** added `SLUG_ALREADY_EXISTS` to `errorCodes.js` — no existing code fit a slug conflict (reusing `DUPLICATE_CODE`, tied specifically to coupons per the RAS, would have been semantically wrong). Same minimal-flagged-addition pattern as `INVALID_CURRENT_PASSWORD` in Sprint 3.

| 8 | `src/modules/products/products.controller.js` | HTTP layer for Products/Categories/Brands (public + admin) | ✅ Done, tested |
| 9 | `src/modules/products/products.routes.js` + `app.js` mount | Public browsing routes (no auth) + admin CRUD (`authenticate` + `requireRole(ADMIN)`, unmodified from Sprint 2) | ✅ Done, tested |

**Sprint 4 (Product Catalog): ✅ COMPLETE.** Verified via a 15-scenario end-to-end HTTP test against the real, fully mounted application: RBAC enforcement in both directions, full product lifecycle (create as draft → invisible to public → activate → publicly visible and searchable → archive → invisible again), category/brand creation and public browsing, and — critically — explicit regression checks confirming Sprint 1 (health check) and Sprint 3 (Users module) continue working completely unaffected. The full Sprint 2 Authentication test suite (23/23) was also re-run and remains fully green. No completed module (Backend Foundation, Authentication, Users) was modified.

---

## Sprint 5 — Inventory Management (in progress)

**Scope:** Inventory Model, Stock/Reserved/Available Quantity, Stock Adjustments, Inventory Audit Trail, Low Stock Detection, Admin Inventory Management, Single Warehouse Architecture (designed for future multi-warehouse support). Explicitly excludes Cart, Orders, Payments, Shipping, Reviews (future sprints). Architecture rule: Inventory depends on Product; Product must never depend on Inventory.

**Key design decision, flagged before any model exists:** `availableQuantity` is never stored — always computed as `stockQuantity - reservedQuantity` at read time, eliminating an entire class of three-numbers-drifting-out-of-sync bug by construction.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/inventory/inventory.types.js` | Foundational DTOs/enums — stock adjustment reasons, computed availability/display-status logic, zero dependencies except the reused `STOCK_DISPLAY_STATUS` from `products.types.js` | ✅ Done, tested |

**SIGNIFICANT RETROACTIVE FIX made during this step, not just a new-file addition:** while testing this new module's ability to safely reference `products.types.js`, I stress-tested the cross-module repository-import ESLint guard rail (the same mechanism whose Sprint 2 version was found completely non-functional) and discovered it had **never been extended to cover `users.repository.js` or `products.repository.js`** — despite an explicit note left in Sprint 2 saying each new module's repository would need its own protective zone added. This meant, since Sprint 3, any module could have silently imported Users' or Products' repository files directly with zero warning — a real, silent gap for two full sprints. Fixed by adding the missing zones for both, then verified exhaustively: all 4 possible cross-module violations (inventory→products, inventory→users, products→users, users→products) now correctly blocked, and all 3 legitimate same-module imports (products, users, auth) confirmed still working with no false positives. Full existing test suite (23/23) re-confirmed passing afterward.

| 2 | `src/modules/inventory/inventory.model.js` | One record per stockable SKU (DDD Section 4.7) — fulfills the global SKU-uniqueness responsibility deferred here from Sprint 4's `product.model.js`; deliberately tolerates (at the schema level) a reserved>stock state that the service layer will enforce atomically | ✅ Done, tested |
| 3 | `src/modules/inventory/stockAdjustment.model.js` | Append-only audit trail (this sprint's "all stock changes must create an audit record" rule) — `updatedAt` disabled entirely, not just unused | ✅ Done, tested |
| 4 | `src/modules/inventory/inventory.repository.js` | Sole data access — atomic conditional updates for stock adjustment, reservation, and release, each preventing over-decrement/over-reservation/over-release at the database-query level | ✅ Done, tested |
| 5 | `src/modules/inventory/inventory.service.js` | THE single centralized doorway for all stock changes (hard sprint rule) — every quantity-changing function also writes a matching audit record in the same call, verified with zero exceptions | ✅ Done, tested |
| 6 | `src/modules/inventory/inventory.controller.js` + `inventory.validators.js` + `inventory.routes.js` + `app.js` mount | HTTP layer, request validation, and routing — every endpoint requires `authenticate` + `requireRole(ADMIN)` (Sprint 2, unmodified), matching this sprint's "Admin Inventory Management" scope | ✅ Done, tested |

**Sprint 5 (Inventory Management): ✅ COMPLETE.** Verified via a 12-scenario end-to-end HTTP test against the real, fully mounted application: RBAC enforcement, inventory creation, stock adjustment, reservation with correct available-vs-raw-stock enforcement, over-reservation rejection, low-stock detection, full audit-trail history, invalid-input rejection, and explicit regression checks confirming Sprints 1, 3, and 4 remain completely unaffected. The full Sprint 2 Authentication test suite (23/23) was re-run one final time and remains fully green. No completed module was modified beyond the retroactive ESLint fix documented above.

---

## Sprint 6 — Shopping Cart (in progress)

**Scope:** Cart Model, Cart Items, Add/Update/Remove Item, Clear Cart, View Current Cart, Automatic Cart Total Calculation, Inventory Validation before Add/Update, admin-independent customer cart management. Explicitly excludes Checkout, Orders, Payments, Coupons, Shipping, Reviews (future sprints). Architecture rules: Cart depends on Auth, Users, Products, Inventory; Cart must never modify Product data directly; inventory validation goes through Inventory's service; price calculation is centralized in a dedicated Cart Calculation Service (separate from the general Cart Service).

**Ordering note:** the sprint brief's suggested file order listed `cart.model.js` before `cart.types.js` — flagged and not followed, since it would invert the dependency-first principle used in every prior module (the model always imports shared enums from types, not the reverse).

**Key design decision, flagged before any model exists:** a cart's subtotal, and each line's unit price and line total, are never stored — always computed fresh from the product's current price at read time. The stored `unitPriceAtAdd` is purely an informational snapshot (DDD Section 4.9 / SAD Section 6.3) and never feeds into any total shown to the customer. Same "derive, don't store" principle already used for Inventory's `availableQuantity` in Sprint 5.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/cart/cart.types.js` | Foundational DTOs/enums — cart item embedded shape builder, zero dependencies | ✅ Done, tested |
| 2 | `src/modules/cart/cart.model.js` | One document per user, embedded line items (DDD Section 4.8/4.9); 30-day TTL cleanup on inactivity (DDD ADR #13), independent of the future Automation module | ✅ Done, tested |
| 3 | `src/modules/cart/cart.validators.js` | Request validation for add/update/remove — quantity bounds match `CART_LIMITS` from `cart.types.js` (defense in depth alongside the schema-level check) | ✅ Done, tested |
| 4 | `src/modules/cart/cart.repository.js` | Sole data access, deliberately free of business logic (merge-vs-new-line decision left to the service, per this sprint's explicit rule) — atomic positional-operator updates for quantity changes | ✅ Done, tested |
| 5 | `src/modules/cart/cart.calculation.service.js` | THE single, centralized place cart prices/totals are ever computed, per this sprint's explicit rule — live current pricing, never the stale snapshot | ✅ Done, tested |
| 6 | `src/modules/cart/cart.service.js` | Orchestration and business rules — merge-vs-new-line decision, quantity cap enforcement, fail-closed inventory validation before every add/update, idempotent remove/clear | ✅ Done, tested |
| 7 | `src/modules/cart/cart.controller.js` | HTTP layer for all Cart endpoints (GET/POST/PATCH/DELETE) | ✅ Done, tested |

**SIGNIFICANT RETROACTIVE FIX — a real, previously-undiscovered defect in a completed module (Sprint 5):** while testing this new file's ability to correlate a cart line with its specific inventory record, discovered that `inventory.types.js`'s `toInventoryDto` **never included `variantId` in its output**, despite the underlying `Inventory` model having that field and Inventory's entire design being built specifically to support per-variant stock tracking. This silently made it impossible for ANY external caller (not just Cart) to distinguish between two variants' inventory records via the public DTO since Sprint 5 was built — confirmed by tracing a real test failure (a base-product cart line was incorrectly matched against a *different variant's* inventory record, showing the wrong stock status) back to its root cause rather than assuming the new file was at fault. This meets the "critical defect" bar for touching a completed module: it directly broke a stated design capability for any consumer, not a style preference. Fixed by adding `variantId` to the DTO (and its JSDoc), verified against Sprint 5's original test scenarios (no regressions — the fix is purely additive), and re-confirmed the Cart calculation logic now correctly resolves variant-specific and base-product-specific stock statuses. Full Authentication test suite (23/23) re-run afterward and remains fully green.

**Next up (not yet built):** routes (wiring `authenticate`, mounting into `app.js`).

| 7 | `src/modules/cart/cart.controller.js` | HTTP layer for all Cart endpoints (GET/POST/PATCH/DELETE) | ✅ Done, tested |
| 8 | `src/modules/cart/cart.routes.js` + `app.js` mount | Routes wired with `authenticate` only (no admin role — "admin-independent customer cart management"); path uses `itemId`, a deliberate deviation from the original RAS's `productId` naming (predates Product Variants) | ✅ Done, tested |

**Sprint 6 (Shopping Cart): ✅ COMPLETE.** Verified via a 12-scenario end-to-end HTTP test against the real, fully mounted application: authentication enforcement, cart auto-creation, item add/merge, quantity update, item removal, cart clearing, and explicit regression checks confirming Sprints 1, 3, 4, and 5 remain completely unaffected. The full Sprint 2 Authentication test suite (23/23) was re-run one final time and remains fully green.

**Two test-design mistakes caught and corrected during the capstone test, neither a real application bug:** (1) a test case intended to isolate "insufficient stock" used a quantity (100) that also exceeded the validator's own 99-per-request cap, so it correctly hit `VALIDATION_ERROR` first rather than `OUT_OF_STOCK` — re-tested in isolation with a properly chosen value (20, against 5 in real stock) to confirm the actual inventory check works correctly. (2) That re-test's own setup initially failed silently (a forgotten `Inventory.findOne` mock caused a real 10-second Mongoose timeout on inventory creation), which would have made the "insufficient stock" assertion pass for the wrong reason — caught by checking the inventory-creation response status rather than assuming success, then fixed and re-verified properly.

---

## Sprint 7 — Orders Management (in progress)

**Scope:** Order Model, Order Items, Create Order from Cart, Order Number Generation, Order Status Workflow, Shipping/Billing Address Snapshots, Product Price Snapshot, Inventory Deduction, Customer Order History, Admin Order Management. Explicitly excludes Payments, Refunds, Shipment Tracking, Notifications, Coupons, Reviews (future sprints). Architecture rules: Orders depend on Auth/Users/Products/Inventory/Cart; never re-read live prices after creation; immutable snapshots of product info/prices/addresses; inventory deducted through Inventory's service; cart cleared only after successful order creation; status transitions validated.

**Ordering note (same pattern as Sprint 6):** the sprint brief's suggested order again listed the model before the types file — not followed, for the same dependency-first reasoning.

**A significant, flagged architectural tension — not silently resolved:** every prior document in this project (SAD, DDD, RAS, and the Authentication retrospective, which named it the single most important architectural decision in the system) establishes that an Order must never exist until payment is confirmed. This sprint explicitly excludes Payments while requiring working "Create Order from Cart" and "Inventory Deduction" now. Resolution for this sprint: orders are created directly from checkout with `PENDING` status (awaiting payment, to be reconciled in Sprint 8), and inventory is deducted immediately at creation time rather than merely reserved. This is a deliberate, temporary deviation, flagged for explicit reconciliation when Payments is built (most likely: payment failure triggers cancellation + inventory restoration, already anticipated by DDD Section 9).

**Flagged scope extension:** DDD Section 4.11 only specified a shipping address snapshot; this sprint's explicit requirement for a Billing Address Snapshot as well is modeled as a second, independent frozen copy.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/orders/order.types.js` | Foundational DTOs/enums — order status state machine, frozen-snapshot mappers (the deliberate opposite of Cart's derive-don't-store principle) | ✅ Done, tested |
| 2 | `src/modules/orders/order.model.js` | Frozen item/address snapshots (DDD Section 4.11/4.12) — order items use `_id:false` (never individually addressed after creation); no soft-delete flag (Orders are never deleted, only status-transitioned) | ✅ Done, tested |
| 3 | `src/modules/orders/order.validators.js` | Request validation for order creation (nested shipping/billing address fields, billing optional — defaults to shipping), status transitions, admin/customer listing | ✅ Done, tested |
| 4 | `src/modules/orders/order.repository.js` | Sole data access, cursor-based pagination for order history/admin listing (DDD Section 12) — includes a scoped `findByOrderNumberForUser` lookup preventing cross-user order access at the query level | ✅ Done, tested |
| 5 | `src/modules/orders/order-number.service.js` | Unique order number generation (`ORD-YYYYMMDD-XXXXXX`) — verifies uniqueness against the database itself with a retry loop, rather than deferring to a caught duplicate-key error at insert time | ✅ Done, tested |
| 6 | `src/modules/orders/order.service.js` | THE core sprint file — order creation from cart with frozen price/address snapshots, sequential inventory deduction with compensating rollback on any failure, order-number generation, status-transition validation, scoped customer lookup, admin listing | ✅ Done, tested — 1 real bug found and fixed |
| 7 | `src/modules/orders/order.controller.js` | HTTP layer for all Orders endpoints, matching the actual `order.service.js` exports | ✅ Done, tested |
| 8 | `src/modules/orders/order.routes.js` + `app.js` mount | Customer routes require `authenticate` only; admin routes additionally require `requireRole(ADMIN)` (Sprint 2, unmodified) — customer single-order lookup uses `:orderNumber` (a string), admin lookup uses `:id` (a Mongo ID), each validated correctly for its own shape | ✅ Done, tested |

**Note:** the pre-existing, untested `order.routes.js` draft imported a validator name (`listOrdersValidators`) that doesn't exist in the actual `order.validators.js`, called a controller function name (`getMyOrder`) that doesn't exist in the actual controller, and validated the customer's single-order route as a Mongo ID when it should be an order-number string. Replaced with a version consistent with everything built and tested this sprint. This — combined with the controller and service findings above — completes the full accounting of stale drafts discovered across all 8 files this sprint.

**Sprint 7 (Orders Management): ✅ COMPLETE.** Verified via a 14-scenario end-to-end HTTP test against the real, fully mounted application: order creation from cart with correct frozen snapshots and totals, real inventory deduction, cart clearing only on success, customer order lookup and history, admin order listing and status transitions (valid and correctly-rejected-invalid), authentication/authorization enforcement, empty-cart rejection, and explicit regression checks confirming Sprints 1, 3, 4, and 5 remain completely unaffected. The full Sprint 2 Authentication test suite (23/23) was re-run one final time and remains fully green. No completed module was modified.

**Note on stale drafts, consolidated:** pre-existing, untested drafts of `order.validators.js`, `order.repository.js`, `order-number.service.js`, `order.service.js`, and `order.controller.js` were all found already on disk from an earlier exploration — none logged or tested. The order-number draft took a synchronous, no-DB-verification design; the order.service.js draft was built against that AND the superseded `shippingAddressId`-based validators, and contained a genuine bug (`generateOrderNumber()` called without `await` against what is actually an async function — would have silently assigned a Promise object instead of a string); the controller draft called function names (`getOrderForUser`, `listMyOrders`, `getOrderAdmin`, `adminListOrders`) that don't match what the actual `order.service.js` exports at all. All five were superseded by the versions tested and documented here.

**Real bug found and fixed during testing of the new order.service.js:** the inventory-deduction rollback logic originally caught *any* error from `adjustStock` and unconditionally reinterpreted it as "not enough stock" — masking genuinely different failure causes (e.g., the inventory record vanishing between an existence check and the deduction call, or an unrelated environmental error). This surfaced directly during testing when a missing test mock produced an unrelated error, which the code then misreported as a stock problem. Fixed to only reinterpret the error when it's genuinely an `OUT_OF_STOCK`-coded `ApiError` from `adjustStock` itself; every other error now propagates as-is (after rollback still runs).

**Verified directly, not just asserted:** a multi-item order where the second item fails correctly rolls back the first item's already-completed deduction to its exact original value; an order-creation failure occurring *after* successful deduction also triggers a full rollback; the cart is never cleared on any failure path, only after genuine success.

---

## Sprint 8 — Payment Processing (in progress)

**Scope:** Payment Model, Payment Intent, Payment Service, Payment Status Workflow, Mock Payment Gateway (Stripe-ready architecture), Payment Validation, Payment Failure Handling, Payment Success Handling, Order Status Update after Payment, Payment History, Payment Audit Trail, Idempotency Protection. Explicitly excludes Refunds, Shipment Tracking, Notifications, Coupons, Reviews (future sprints). Architecture rules: Payments depend on Orders; Orders must never depend on Payments; every payment has an immutable audit trail; payment processing is idempotent; success updates the order; failure leaves inventory/order state consistent; gateway designed so Stripe/Razorpay/PayPal can be added later without changing business logic.

**This sprint reconciles the architectural tension flagged at the start of Sprint 7** (orders created directly from checkout with `PENDING` status and immediate inventory deduction, since Payments didn't exist yet — tracked in `ROADMAP.md` as needing resolution here). Resolution, implemented in this file: a `SUCCEEDED` payment moves its order `pending → paid` via Orders' own validated transition (built in Sprint 7); a `FAILED` payment moves its order to `cancelled` and restores the inventory deducted at order-creation time — exactly what DDD Section 9 anticipated for order cancellation, now applied concretely to the payment-failure path.

| Step | File | Purpose | Status |
|---|---|---|---|
| 1 | `src/modules/payments/payment.types.js` | Foundational DTOs/enums — payment status state machine, the order-status-reconciliation mapping (the actual tension resolution), the gateway-agnostic contract every provider implementation must conform to | ✅ Done, tested |
| 2 | `src/modules/payments/payment.model.js` | The Payment Intent itself — unique `idempotencyKey`; a partial unique index on `orderId` (scoped to `status=succeeded`) makes double-successful-payment on one order structurally impossible at the database level, not just an application-layer check | ✅ Done, tested — 1 real finding investigated and resolved |
| 3 | `src/modules/payments/paymentAudit.model.js` | Append-only audit trail (this sprint's immutable-audit-trail rule) — `updatedAt` disabled entirely, mirroring the exact pattern already proven for StockAdjustment in Sprint 5 | ✅ Done, tested |
| 4 | `src/modules/payments/payment.repository.js` | Sole data access for Payment/PaymentAudit — the idempotency *lookup* (`findByIdempotencyKey`) lives here; the decision of what to do with a match is left to the service | ✅ Done, tested |
| 5 | `src/modules/payments/mockPaymentGateway.service.js` | First implementation of the provider-agnostic `PaymentGateway` contract — a testability hook (`metadata.forceOutcome`) is kept entirely internal to the mock, never touching the shared contract signature real adapters must satisfy | ✅ Done, tested |
| 6 | `src/modules/payments/payment.service.js` | THE core sprint file — idempotent intent creation, gateway confirmation, and the actual reconciliation (success → order paid; failure → order cancelled + inventory restored) that closes the tension flagged at the start of Sprint 7 | ✅ Done, tested with 25 scenarios given the financial stakes |
| 7 | `src/modules/payments/payment.validators.js` | Request validation for intent creation, confirmation, history, and audit trail — `.bail()` applied proactively on `idempotencyKey` this time, avoiding a repeat of the Sprint 4 duplicate-error-message bug | ✅ Done, tested |

**Real finding, investigated rather than dismissed (on the Payment model):** Mongoose warned of a "duplicate index" on `orderId`, since both the general lookup index and the partial unique safeguard shared the same bare key pattern. Verified this was a false positive (a partial index only covers documents matching its filter, so it cannot serve general queries outside that filter — the two indexes are genuinely not redundant), then resolved it cleanly by giving the general lookup index a compound shape (`orderId + createdAt`, which is also a more useful index in its own right) rather than leaving a warning to be re-explained every time the schema is read.

**Known, honest testing limitation** (consistent with the same gap noted since Sprint 2): the partial unique index's actual live-database enforcement cannot be tested in this sandbox (no real MongoDB instance available) — only that it is correctly configured. Real enforcement would need verification against an actual MongoDB deployment.

**Given payment.service.js's stakes (real payment logic, cross-module reconciliation), it received the deepest testing of any file in the project so far — 25 total scenarios across two test passes:** intent creation (success, idempotent duplicate-key handling, wrong-owner rejection, non-pending-order rejection), the order-status check vs. the defense-in-depth "already-succeeded-payment" check tested both together and in isolation, the full success chain (payment → succeeded, order → paid, 4 audit events in the correct order, inventory correctly *un*touched), idempotent re-confirmation on an already-succeeded payment (zero re-processing, zero duplicate audit events), the full failure chain for both single-item and multi-item orders (payment → failed, order → cancelled, **every** item's inventory correctly restored, not just the first), idempotent re-confirmation on an already-failed payment (critically: confirmed inventory is *not* double-restored, which would otherwise silently corrupt stock counts), and ownership/not-found enforcement across every entry point.

**Two test-process findings, both traced to their real cause before drawing conclusions:** (1) an early "audit ordering" test failure was traced to the test's own mock not actually implementing sort order — fixed, then re-verified with a properly isolated payment showing the correct most-recent-first order; (2) a second "failure" was traced to the test's own wrong expectation, not a bug — when an order is already `paid`, the order-status check correctly fires before the separate "already has a succeeded payment" defense-in-depth check ever runs, which is the correct, primary code path; the defense-in-depth check itself was then verified in a properly isolated scenario.

**CRITICAL FIX, found while designing `payment.validators.js` and fixed immediately rather than deferred:** `createPaymentIntent`'s idempotency check looked up an existing payment by `idempotencyKey` alone and returned it without verifying it belonged to the *same* user. Since `idempotencyKey` carries a global unique index (not scoped per user), a colliding key — from a buggy client, coincidence, or deliberate probing — would have let a second user receive a **different user's payment details** (order ID, amount, gateway reference, status) in the response. Fixed by verifying `existing.userId === userId` before treating a match as a legitimate idempotent replay; a mismatch is now rejected as a conflict rather than ever exposing the other user's data. Verified directly with a real cross-user collision test (confirmed the leak is closed) and a same-user repeat-key test (confirmed the legitimate idempotency path still works unchanged). Full regression (lint, format, 23/23 automated tests) re-confirmed clean after the fix.

| 8 | `src/modules/payments/payment.controller.js` | HTTP layer for all Payments endpoints (create intent, confirm, history, audit trail) | ✅ Done, tested |
| 9 | `src/modules/payments/payment.routes.js` + `app.js` mount | Every route requires only `authenticate` (Sprint 2, unmodified) — no admin routes, matching this sprint's scope which listed no "Admin Payment Management" | ✅ Done, tested |

**Sprint 8 (Payment Processing): ✅ COMPLETE.** Verified via a 17-scenario end-to-end HTTP test against the real, fully mounted application — critically, testing **both the success and failure paths through real HTTP requests**, not just at the service level: a full cart → order → payment intent → confirmation → paid flow, and a second full flow where confirmation was forced to fail via the real `PATCH /payments/:id/confirm` endpoint, confirming the order transitioned to cancelled and inventory was genuinely restored through the actual HTTP layer. Authentication enforcement, payment history, and audit trail retrieval were all confirmed working end-to-end. Explicit regression checks confirmed Sprints 1, 3, 4, 5, 6, and 7 all remain completely unaffected. The full Sprint 2 Authentication test suite (23/23) was re-run one final time and remains fully green.

**This sprint also resolved the architectural tension flagged at the start of Sprint 7** — orders created directly from checkout with immediate inventory deduction now have their proper reconciliation: a successful payment confirms the order as paid; a failed payment cancels the order and restores every deducted item's stock, verified with both single-item and multi-item orders and confirmed idempotent under retry.

**One critical security fix was made mid-sprint** (documented in full above): `createPaymentIntent`'s idempotency check did not originally verify that a matched existing payment belonged to the same user — a global-uniqueness `idempotencyKey` collision could otherwise have leaked one user's payment details to another. Found while designing the validators file, fixed immediately, and verified with a dedicated cross-user collision test.

No completed module was modified beyond this sprint's own fix.
