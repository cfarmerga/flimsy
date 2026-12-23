# 0001: Stack

- Status: accepted
- Date: 2026-12-22

## Context

Flimsy needs a web UI, authentication with local and Google accounts, chemistry-aware storage and search, and one
trustworthy place where structures are interpreted. It is a learning project run by one person with agents, so the
stack should be conventional and well documented.

## Decision

- **Monorepo:** pnpm workspace. `apps/web`, `services/chem`, `db/migrations`, `tests/acceptance`, `tests/fixtures`.
- **Web:** Next.js (App Router) and TypeScript. Server actions and route handlers are the only API; the browser never
  talks to the database or the chem service.
- **Auth:** Better Auth with email and password plus Google. Roles live in Flimsy's own tables (ADR 0010), not in the
  auth library's session.
- **Database:** Postgres with the RDKit cartridge for exact and substructure search. Plain SQL migrations, forward-only,
  applied by dbmate. Kysely for typed queries in TypeScript (Better Auth also supports it).
- **Database image:** a Dockerfile in the repo installs `postgresql` and `rdkit-postgresql` from conda-forge on a
  micromamba base, with the cartridge pinned to the same RDKit version as the chem service. S002 confirms that the
  versions exist and records them.
- **Chem service:** Python 3.12, FastAPI, RDKit at a pinned version. The only place structures are parsed, standardized
  or hashed. Called only by the web server, over the internal network.
- **Drawing:** Ketcher in the browser. It produces a V3000 molfile that the chem service interprets; the browser's own
  interpretation is never trusted.
- **Local services:** Docker Compose runs Postgres, the chem service and Mailpit (development mail catcher).
- **Tests:** Vitest (TypeScript), pytest (chem service), Playwright (acceptance, through the UI and API).

## Alternatives considered

- **RDKit in the database only**: the cartridge can parse and canonicalize, but standardization, salt handling and
  RegistrationHash are easier to test and version in Python.
- **RDKit.js in the browser**: useful for previews later, but would create a second place where structures are
  interpreted.
- **An ORM (Prisma, Drizzle)**: hides the SQL the project wants to learn, and handles the cartridge's types poorly.
- **A community cartridge image**: no build step, but its RDKit version may differ from the chem service's, and its
  upkeep depends on a third party.
- **Building the cartridge from source on the official Postgres image**: slow, fragile builds for a learning project.

## Consequences

- RDKit runs in two places, the chem service and the cartridge. Both are pinned to the same version, recorded in the
  `rules_version` of each compound (ADR 0002). Search results come from the cartridge; identity comes only from the
  chem service.
- Example: a user pastes `OC(=O)c1ccccc1O` into the form. Next.js sends it to the chem service, which returns the
  standardized parent and hash; Next.js writes them to Postgres. The browser never decides whether it is new.
