# Flimsy

Learning-project LIMS: compound registration, container inventory, later experiment results.
Use public or synthetic compounds only (e.g. ChEMBL). Never add proprietary data.

## Stack (planned; confirm in the ADRs)

- `apps/web`: Next.js, TypeScript, Better Auth (local + Google), Ketcher
- `services/chem`: Python, FastAPI, RDKit. The only place structures are parsed or standardized
- `db/migrations`: Postgres with the RDKit cartridge
- Tests: Vitest, pytest, Playwright

## Commands (created in S001)

- `pnpm check`: lint, typecheck, fast tests. Excludes acceptance tests
- `pnpm test:acceptance`: tests in `tests/acceptance`

## Invariants

- Registration is idempotent. Concurrent identical submissions create one compound, enforced by a database constraint.
- Keep the structure exactly as submitted alongside the standardized form.
- Never silently discard or guess stereochemistry, salts, isotopes or charge. Flag them.
- Bulk rows succeed or fail individually, each with a stored reason.
- Container changes append an event. Never overwrite history. Amounts always carry units.
- Every endpoint checks authentication and role on the server.
- Migrations are forward-only. Never edit a merged one.

## Code style

- TypeScript, never plain JavaScript. Arrow functions wherever possible.
- SQL: `ON` goes on the same line as its `JOIN`; aliases without `AS`; a blank line between main sections.

## Workflow

- Work comes from `docs/BACKLOG.md`. Specs are in `docs/specs/`, decisions in `docs/decisions/`.
- Only Chris marks a slice `ready` or `done`, or merges a PR.
- Never weaken, skip or delete a test to get a pass. Don't use shell commands to edit files your role may not edit.
- One slice, one branch, one PR.
- If you can't finish, make the last line of your reply `BLOCKED: <reason>`. This releases the quality gate.
- Done means acceptance criteria are tested, checks pass, confirmed review findings are fixed and docs are updated.
