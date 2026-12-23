# Flimsy

Learning-project LIMS: compound registration, container inventory, later experiment results.
Use public or synthetic compounds only (e.g. ChEMBL). Never add proprietary data.

## Stack (ADR 0001)

- `apps/web`: Next.js, TypeScript, Better Auth (local + Google), Ketcher, Kysely
- `services/chem`: Python, FastAPI, RDKit (pinned). The only place structures are parsed, standardized or hashed
- `db/migrations`: Postgres with the RDKit cartridge, plain SQL applied by dbmate
- Tests: Vitest, pytest, Playwright. Mailpit catches email in development

## Commands (created in S001)

- `pnpm check`: lint, typecheck, fast tests. Excludes acceptance tests
- `pnpm test:acceptance`: tests in `tests/acceptance`
- `pnpm dev`: the web app on http://localhost:3000
- `pnpm services:up` / `services:down`: Postgres, chem service, Mailpit and migrations in Docker Compose
- RDKit is pinned in two places that must match: `services/chem/pyproject.toml` and `docker/postgres/Dockerfile`

## Domain (ADRs 0002-0012)

- Compound (standardized parent) -> salt form -> batch -> container. Containers sit in a location tree.
- Identity: RegistrationHash of the standardized parent, all layers. Tautomers and isotopes are distinct; charges are
  neutralized. Stereo: absolute, relative, racemic, E/Z `mixture` and unknown are distinct compounds.
- Uncertain matches show candidates and the user decides; there is no default. Admins repair wrong decisions by
  moving batches or merging compounds (ADR 0012).
- IDs: compound `FLM-000123`, batch `FLM-000123-001`, container barcode or `FLC-000001`. Gaps allowed, never reused.
- Roles: viewer, chemist, inventory manager, admin (ADR 0010). New accounts need admin approval (ADR 0011).

## Invariants

- Registration is idempotent. Concurrent identical submissions create one compound, enforced by a database constraint.
- Keep the structure exactly as submitted alongside the standardized form. Non-standardizable structures (R-groups,
  query atoms, polymers) are still registered, and flagged. Any other failure is invalid with a reason.
- Never silently discard or guess stereochemistry, salts, isotopes or charge. Flag them, or reject with a reason.
- Never re-hash existing compounds. Store the RDKit and rules versions with each one.
- v1 has one rules version: RDKit stays pinned, and the salt dictionary changes only by migration.
- Bulk rows succeed or fail individually, each with a stored reason.
- Container changes append an event. Never overwrite history. Amounts always carry units and use exact decimals.
  Negative amounts are allowed and flagged.
- Every endpoint checks authentication and role on the server. Roles come from the database on every request.
- Migrations are forward-only. Never edit a merged one.

## Code style

- TypeScript, never plain JavaScript. Arrow functions wherever possible.
- SQL: `ON` goes on the same line as its `JOIN`; aliases without `AS`; a blank line between main sections.

## Workflow

- Work comes from `docs/BACKLOG.md`. Specs are in `docs/specs/`, decisions in `docs/decisions/`.
- Only Chris marks a slice `ready` or `done`, accepts an ADR, or merges a PR.
- Never weaken, skip or delete a test to get a pass. Don't use shell commands to edit files your role may not edit.
- One slice, one branch, one PR.
- If you can't finish, make the last line of your reply `BLOCKED: <reason>`. This releases the quality gate.
- Done means acceptance criteria are tested, checks pass, confirmed review findings are fixed and docs are updated.
