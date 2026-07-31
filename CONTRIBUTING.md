# Contributing

Thanks for your interest in this project. It's primarily a solo portfolio
build, but the guidelines below document the standards it's held to, whether
you're reading the code, proposing a change, or picking up where a sprint
left off.

## Coding Standards

- **Layered architecture, no exceptions.** Every module follows
  `routes → controller → service → repository → model`. Controllers stay
  thin; business logic lives in services; only a module's own repository
  may query its database collections directly.
- **Cross-module calls go through services, never repositories.** This is
  enforced by an ESLint rule (`import/no-restricted-paths`), not just
  convention — a cross-module repository import will fail lint.
- **Dependency-first file ordering.** Within a module, `*.types.js` (zero
  dependencies) comes first; the model, validators, repository, service,
  controller, and routes build on it in that order.
- **Lint and format must pass** (`npm run lint`, `npm run format:check`)
  before any change is considered done.
- **No completed module is modified** except to fix a critical, verified
  defect — and any such fix must be documented in `IMPLEMENTATION_LOG.md`
  with the reasoning for why it qualified.

## Commit Conventions

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short summary>

[optional body]
```

Common types used in this repository:

| Type | Use for |
|---|---|
| `feat` | A new feature or capability |
| `fix` | A bug fix |
| `docs` | Documentation-only changes |
| `chore` | Tooling, config, or maintenance changes with no production code impact |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `test` | Adding or correcting tests |

Scope is typically the module name (`auth`, `users`, `products`, `inventory`,
`cart`, `orders`) or `eslint`/`config` for tooling changes.

Examples from this project's actual history:
```
feat(orders): add order service (creation from cart, compensating-rollback inventory deduction)
fix(inventory): add missing variantId to toInventoryDto — critical defect breaking per-variant stock lookups
fix(eslint): extend cross-module repository import ban to users and products
```

## Branching Model

- `main` is always deployable and reflects the latest completed sprint.
- Work in progress for a sprint happens on a feature branch named
  `sprint-<n>-<short-description>` (e.g. `sprint-8-payments`), merged into
  `main` once the sprint's files are complete and tested.
- Tags mark sprint completion milestones (e.g. `v0.7.0`), matching the
  version noted in `CHANGELOG.md`.

## Testing Expectations

Every new file should be verified by actually running it — unit-level
behavioral tests for models/services, and real HTTP requests through the
assembled Express app for controllers/routes — before being considered
complete. See `IMPLEMENTATION_LOG.md` for the level of detail expected in
documenting what was tested and what was found.
