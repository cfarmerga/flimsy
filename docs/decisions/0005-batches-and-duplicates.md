# 0005: Batches and duplicate handling

- Status: accepted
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
- Optional: batch stoichiometry per salt component (exact rational) with its method, such as elemental analysis, Karl
  Fischer or `assumed`, and a batch formula weight with its source, such as a measurement or a vendor's certificate.
  `assumed` is entered explicitly by the chemist, never prefilled or taken from a file default, and is flagged and
  shown wherever molar amounts are. When present, the batch formula weight is used for molar amounts instead of the
  salt form's (ADR 0003). It never changes the batch's salt form.
- Stored on every batch: a snapshot of the formula weight used for its molar amounts.
- Optional: optical rotation with sign, solvent, concentration, wavelength and temperature (information only, never
  identity), and the chiral separation the batch came from, with its peak ordinal (ADR 0004).
- Stored on every batch: the exact submitted structure, its standardization flags and the `rules_version` it was
  standardized under (ADR 0002).
- No custom fields in v1.

**Duplicates:**

- **Certain match** (the full identity key matches, except where ADR 0004 says the stereo doesn't name one substance,
  as for a plain OR group or a single atropisomer):
  - Single registration: when the compound and salt form exist, show the match and ask the chemist to confirm "add as
    a new batch of FLM-000123", or go back.
  - Bulk: add the batch to the existing compound automatically; the preview marks the row `new batch of existing
    compound` before commit.
- **Uncertain match** (a possible tautomer, ADR 0002; an OR-only submission, a single atropisomer or a peak from a new
  separation, ADR 0004; a match on a merged compound, ADR 0012): show every candidate with its structure, stereo,
  salt forms and number of batches. The user chooses "add as a new batch of" one candidate, "register a new
  compound" (unless a merged compound holds the exact key, ADR 0012), or goes back. There is no default and no reason
  is required. The choice and the candidates shown are stored with the batch (`near_match_decision`). In bulk
  the row waits for a decision (ADR 0007).
- Stereo and isotope siblings that are certainly different are listed for information and block nothing.
- A chosen compound must be one of the candidates shown; otherwise the choice is refused, `target_not_candidate`.
- A single submission that loses a race gets the current prompt: `needs_confirmation` for a certain match, the
  decision prompt for an uncertain one (ADR 0002).

**Idempotency:** each single submission carries a client-generated idempotency key, unique in the database. A retry
with the same key returns the original result. Each bulk row is keyed by its file and row number (ADR 0007).
Concurrent identical structures are resolved by the unique constraints on compound and salt form (ADRs 0002, 0003).

**Edits:** chemists edit metadata on their own batches, admins on any. Each edit appends a history entry (who, when,
field, old value, new value, reason). Nothing is overwritten without history.

**Corrections:** a batch registered against the wrong structure or salt form keeps its ID. An admin marks it
`superseded` with a reason and a link to a newly registered, correct batch. Its containers move to the new batch
through container events (ADR 0008). A batch under the wrong compound, from a wrong near-match decision, is moved in
one step by an admin (ADR 0012), which supersedes it the same way.

**Configuration learned later:** when evidence shows which isomer a batch is (an X-ray of a separation peak, or of
one batch of an `unknown` compound), an admin moves that batch to the correct compound, or merges the whole compound
into it (ADRs 0004, 0012). Compounds are never superseded.

## Alternatives considered

- **Always ask on duplicates, including bulk**: unworkable for a 5,000-row file.
- **Move and renumber wrong batches**: simpler for users, but breaks printed labels and references.

## Consequences

- Registering aspirin twice from the form gives FLM-000123-001, then a confirmation prompt, then FLM-000123-002.
- Double-clicking Submit sends the same idempotency key twice and creates one batch.
- Batch FLM-000123-003, registered as the free acid but actually the sodium salt, becomes `superseded` by
  FLM-000123-004 (sodium salt). Its label still resolves and points to the replacement.
- Two batches of the TFA salt measured at 0.7 and 1.2 TFA belong to the same salt form, "TFA, ?". Each has its own
  formula weight, so the same mass gives different molar amounts.
