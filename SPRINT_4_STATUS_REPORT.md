# Sprint 4 Completion Report — Product Catalog
**For:** Product Manager review
**Status: Complete.**

---

## 1. What Was Built

A full product catalog system, working end-to-end against a real running server:

- **Products** — name, description, pricing, and lifecycle status (draft/active/archived)
- **Categories** — organized in a tree structure, so categories can have subcategories
- **Brands** — a simple, reusable list products can be tagged with
- **Product variants** — different versions of the same product (e.g., size/color combinations), each with its own optional price
- **Product images** — stored as links to already-hosted images (same approach as last sprint's avatar handling — no photo-upload capability exists yet anywhere in this project)
- **Search metadata** — products can carry search tags to help customers find them
- **Admin product management** — creating, editing, and archiving products, categories, and brands, restricted to admin accounts only

Everything explicitly excluded from this sprint (stock counts, shopping cart, orders, payments, reviews) was correctly left out, as instructed — nothing was accidentally built ahead of schedule.

---

## 2. A Business Rule Worth Understanding

A product isn't visible to ordinary customers the moment it's created — it starts as a "draft," invisible to the public, and only becomes visible once an admin marks it "active." If it's later "archived" (effectively taken down), it disappears from public view again immediately. This was tested directly: a product was created, confirmed invisible, activated, confirmed visible and searchable, then archived, and confirmed invisible again — at every step, using the exact same request path a real customer's browser would use.

---

## 3. Two Decisions Made and Flagged Along the Way

- **"Brands" and "product variants"** weren't part of the original database plan from earlier in this project. Rather than quietly inventing how they should work, a deliberate, documented decision was made for each (brands got their own simple list, similar to categories; variants were bundled directly into the product they belong to, since they're never useful on their own).
- **A cosmetic bug was found and fixed**: when someone left off a required product name/slug, the system was reporting the same missing field twice in the error message instead of once. Minor, but the kind of rough edge worth catching before it ships.

---

## 4. How This Was Verified

Every claim above was actually tested, not just written and assumed:

- Every file checked for basic correctness and coding-standard compliance.
- Real database-style behavior tested directly — pricing that must be a whole number (no rounding-error-prone decimals), duplicate-name protection, category/brand references that must point to something real.
- A **15-step real test** run against the live server covering the entire catalog lifecycle described above, plus confirming ordinary users are correctly blocked from admin actions and admins are correctly allowed.
- Specifically re-confirmed that this new module didn't break anything already built — the site's basic health check and the entire Users module from last sprint were re-tested and still work exactly as before.
- The complete Authentication test suite (23 automated checks) was re-run one more time as a final safety net — still 100% passing.

---

## 5. Bottom Line

Sprint 4 (Product Catalog) is genuinely complete and verified the same rigorous way as every sprint before it. Nothing from Authentication or the Users module was touched or modified.
