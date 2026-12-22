# 0005: Batches and duplicate handling

- Status: proposed
- Date: 2026-12-22

## Context

A compound is made or bought many times. Each lot needs its own provenance and purity. Registration has to handle a
structure that already exists, and must not create duplicates on retries or concurrent submissions.

## Decision

**A batch** is one synthesis run or one purchased lot of exactly one salt form. Every registration creates a batch.
Virtual compounds (no physical material) are out of scope.

**Metadata:**

- Required: source (`synthesized` or `purchased`), registered by, date made or received.
- Synthesized: chemist, notebook reference.
- Purchased: vendor, catalogue number, lot number.
- Optional: purity % and method, ee/dr, appearance, notes, amount made or received (information only; inventory lives
  on containers, ADR 0008).
- No custom fields in v1.

**Duplicates:**

- Single registration: when the compound and salt form exist, show the match and ask the chemist to confirm "add as a
  new batch of FLM-000123", or go back.
- Bulk: add the batch to the existing compound automatically; the preview marks the row `new batch of existing
  compound` before commit.

**Idempotency:** each submission carries a client-generated idempotency key, unique in the database. A retry with the
same key returns the original result. Concurrent identical structures are resolved by the unique constraints on
compound and salt form (ADRs 0002, 0003).

**Edits:** chemists edit metadata on their own batches, admins on any. Each edit appends a history entry (who, when,
field, old value, new value, reason). Nothing is overwritten without history.

**Corrections:** a batch registered against the wrong structure or salt form is never moved. An admin marks it
`superseded` with a reason and a link to a newly registered, correct batch. Its containers move to the new batch
through container events (ADR 0008).

## Alternatives considered

- **Always ask on duplicates, including bulk**: unworkable for a 5,000-row file.
- **Move and renumber wrong batches**: simpler for users, but breaks printed labels and references.

## Consequences

- Registering aspirin twice from the form gives FLM-000123-001, then a confirmation prompt, then FLM-000123-002.
- Double-clicking Submit sends the same idempotency key twice and creates one batch.
- Batch FLM-000123-003, registered as the free acid but actually the sodium salt, becomes `superseded` by
  FLM-000123-004 (sodium salt). Its label still resolves and points to the replacement.
