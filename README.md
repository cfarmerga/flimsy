# Flimsy

A learning-project LIMS: small-molecule registration, container inventory and, later, experiment results.
The real goal is learning Claude Code's agents, hooks, skills, workflows and schedules.

## Prerequisites

- Node 22.18+ or 24+ (the hooks are TypeScript run directly by Node; check with `node --version`)
- pnpm, Git, Docker, Python 3.12+
- GitHub CLI (`gh`) and a private GitHub repo, needed once slices open draft PRs

## First session

    git init -b main
    git add -A
    git commit -m "Claude Code starter"
    claude --permission-mode plan

Accept the folder trust prompt, then run `/agents` and `/hooks` to confirm the config loaded. Paste:

> Read CLAUDE.md, docs/BACKLOG.md and docs/decisions/OPEN.md. Don't write app code. Interview me one
> topic at a time through the open decisions, giving your recommendation and the trade-off for each.
> When we finish, write one ADR per decision from docs/decisions/TEMPLATE.md and propose changes to
> CLAUDE.md and the backlog.

## Running the app

    pnpm install
    pnpm dev                                  # http://localhost:3000
    pnpm check                                # lint, typecheck, unit tests
    pnpm exec playwright install chromium     # once, before the first acceptance run
    pnpm test:acceptance                      # Playwright, starts its own server on port 3100

`pnpm check` also lints and tests the chem service with uv (`uv` must be installed; it fetches Python 3.12).

Local services need Docker:

    pnpm services:up      # build and start, wait until healthy, apply migrations
    pnpm services:down    # stop (data stays in the postgres-data volume)

| Service | Address | Notes |
|---|---|---|
| Postgres 18 + RDKit cartridge | localhost:5432 | user and database `flimsy`; password `flimsy-dev` unless `POSTGRES_PASSWORD` is set |
| Chem service | http://localhost:8000/health | FastAPI and RDKit, pinned to the cartridge's RDKit version |
| Mailpit | http://localhost:8025 | SMTP on localhost:1025 |
| Migrations | `migrate` service | dbmate applies `db/migrations` on every `services:up`, then exits |

## Working rhythm

1. Build S001-S003 directly in a normal session. The review loop needs a test runner first.
2. `/draft-spec S010` writes a spec. Read it and edit it.
3. Change the slice to `ready` in docs/BACKLOG.md **yourself**, and commit the spec and backlog to `main`.
4. `/build-slice S010` writes tests, implements, reviews and opens a draft PR.
5. Review and merge it, then mark the slice `done`.

See docs/LEARNING.md for which feature to try when, and docs/SCHEDULES.md for unattended runs.

## What is enforced, and what isn't

| Rule | How |
|---|---|
| implementer can't edit specs, acceptance tests, ADRs or `.claude/` | Hook (Edit/Write only) |
| test-author, spec-writer and reviewers can only write in their own folders | Hook (Edit/Write only) |
| Code changes must pass `pnpm check` before Claude stops | Hook, active once that script exists |
| Shell commands don't bypass the folder rules | **Instruction only**, plus CI: a PR touching `docs/specs/`, `.claude/` or an existing acceptance test gets a warning and the `protected-paths` label |
| Only you mark slices `ready` or merge | **Instruction only**; use branch protection on `main` |
