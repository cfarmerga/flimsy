# 0007: Bulk registration and container import

- Status: proposed
- Date: 2026-12-22

## Context

Chemists register many compounds from SDF or CSV files, and inventory managers import container lists. One bad row
must not block or roll back the others, and a retry must not duplicate anything.

## Decision

**Flow:** upload -> validate -> preview -> commit. The same flow serves bulk registration and container import.

- **Upload:** SDF (V2000 or V3000) or CSV with a SMILES or CXSMILES column, plus metadata columns. The file and its
  checksum are stored.
- **Validate:** every row is processed and gets a stored status (`valid`, `valid with flags`, `invalid`), its flags
  and its reasons. Nothing is registered yet.
- **Preview:** a table of every row with status, flags and what commit will do (`new compound`, `new salt form`,
  `new batch of existing compound`).
- **Commit:** valid rows only, each in its own transaction. Each row's outcome (created IDs, or failure reason) is
  stored. Committing again skips rows already committed, so a retry after a crash is safe.
- **Error report:** downloadable CSV of the original rows plus status and reason.

**Limits:** 5,000 rows or 10 MB per file.

**Container import** requires each row's batch to exist already. It never registers compounds.

Bulk rows need the same explicit declarations as single registration, such as the stereo declaration column
(ADR 0004).

## Alternatives considered

- **All-or-nothing commit**: one bad row would block a whole file.
- **Commit without preview**: faster, but surprises users with duplicates and flags after the fact.

## Consequences

- A 100-row SDF with 3 invalid structures commits 97 rows; the error report lists the 3 with reasons.
- If the server dies after row 40 of commit, committing again creates rows 41 onwards and nothing twice.
- A container row naming batch FLM-000999-001, which doesn't exist, fails with `unknown_batch`.
