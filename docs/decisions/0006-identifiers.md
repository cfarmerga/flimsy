# 0006: Identifiers

- Status: proposed
- Date: 2026-12-22

## Context

Compounds, batches and containers need IDs people can read, write on labels and search for.

## Decision

| Entity | Format | Allocated by |
|---|---|---|
| Compound | `FLM-000123` | Postgres sequence |
| Batch | `FLM-000123-001`, numbered per compound across all its salt forms | Counter on the compound row, incremented with `UPDATE ... RETURNING` in the registering transaction |
| Container | Barcode supplied by the user (unique), or generated `FLC-000001` | Postgres sequence |
| Salt form | No public ID; shown by its components, e.g. `FLM-000123 · HCl (2)` | Internal key |

- Numbers are zero-padded to at least 6 (compound, container) or 3 (batch) digits and grow beyond that.
- **Gaps are allowed.** A rolled-back registration skips a number.
- IDs are never reused or changed, including for superseded or moved batches, merged compounds and disposed
  containers. A moved batch gets a new ID under its new compound, and the old ID points to it (ADR 0012).
- Internal primary keys are separate from these IDs.

## Alternatives considered

- **Gapless IDs**: need a lock on every registration; regulators sometimes ask for them, but Flimsy doesn't need it.
- **Batch ID including the salt form**: changes meaning if the salt form is corrected.
- **UUIDs only**: unreadable on labels.

## Consequences

- If FLM-000124 fails validation after its number was taken, the next compound is FLM-000125.
- The 1,000th batch of FLM-000123 is FLM-000123-1000.
- A vendor tube with barcode `AB12345678` keeps that barcode; a tube without one gets `FLC-000042`.
- Batch FLM-000123-002 moved to FLM-000456 becomes FLM-000456-001; FLM-000123-002 stays, superseded, and links to it.
