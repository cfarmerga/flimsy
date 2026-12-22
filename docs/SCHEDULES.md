# Scheduled progress

Don't schedule builds until `/build-slice` has worked a few times while you watched.

1. **In a session:** `/loop 30m check CI on my open PR and fix failures`. Runs only while the session is open.
2. **Desktop scheduled task:** uses your local files and Docker. The computer must be on.
3. **Cloud task (`/schedule`):** works from a fresh GitHub clone, at most hourly, with your computer off. First confirm that
   Postgres/RDKit, the chem service and all tests run in the cloud environment.

## Nightly build prompt

> Read docs/BACKLOG.md. If any PR from a `claude/` branch is open, report its status and stop. Otherwise take the first slice
> marked `ready` whose dependencies are all `done` and run /build-slice on it. If there is none, say so and stop. Never merge,
> never mark a slice `ready` or `done`, and never start a second slice.

## Weekly read-only review prompt

> Review everything merged to main in the last 7 days against CLAUDE.md and the accepted ADRs. Report drift, missing tests and
> outdated docs with file:line evidence. Don't change files.
