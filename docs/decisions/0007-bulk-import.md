# 0007: Bulk registration and container import

- Status: accepted
- Date: 2026-12-22

## Context

Chemists register many compounds from SDF or CSV files, and inventory managers import container lists. One bad row
must not block or roll back the others, and a retry must not duplicate anything.

## Decision

**Flow:** upload -> validate -> preview -> commit. The same flow serves bulk registration and container import.

- **Upload:** SDF (V2000 or V3000) or CSV with a SMILES or CXSMILES column, plus metadata columns. The file and its
  checksum are stored.
- **Validate:** every row is processed and gets a stored status (`valid`, `valid with flags`, `needs decision`,
  `invalid`), its flags and its reasons. Nothing is registered yet.
- **Preview:** a table of every row with status, flags and what commit will do (`new compound`, `new salt form`,
  `new batch of existing compound`).
- **Commit:** valid rows only, in file order, each in its own transaction. Each row's outcome (created IDs, or failure
  reason) is stored in the same transaction as its registration, keyed `UNIQUE (upload_file_id, row_no)`. That key
  survives validating the file again, so committing again skips rows already committed and a retry after a crash is
  safe. A row whose preview depends on an earlier row (`new batch of row n`) fails with `depends_on_row_failed` if
  that row failed.
- **Error report:** downloadable CSV of the original rows plus status and reason.

**Limits:** 5,000 rows or 10 MB per file.

**Container import** requires each row's batch to exist already. It never registers compounds.

Bulk rows need the same explicit declarations as single registration, such as the stereo declaration column
(ADR 0004). Only whole-molecule declarations are allowed in bulk, because atom numbers change after salt stripping. A
file-level default declaration is allowed for `unknown` only; every row it applies to is flagged. A row's own
declaration overrides the default. `not stereogenic` is allowed per row only.

**Rows that repeat each other:** a row that is a certain match (ADR 0005) for an earlier row that will create its
compound is shown as `new batch of row n`.

**Near matches:** checked against existing compounds and against earlier rows in the file, with the same rules as
single registration (ADRs 0002, 0004, 0005).

- A row with an uncertain match (a possible tautomer, an OR-only row, a single atropisomer, a peak from a new
  separation, or a match on a merged compound, ADR 0012) gets status `needs decision` and is shown as `possible
  tautomer of` or `possible isomer of`, with its candidates (`FLM-...` or `row n`). It is never committed by default.
- The user decides each such row in the preview, or in the file: a `target_compound` column naming an existing
  compound (`FLM-000123`) or an earlier row (`row:12`), or a `new_compound` column set to `yes`. An optional
  `decision_note` column is stored with the decision. Rows still undecided at commit are skipped and reported.
- A `target_compound` that isn't one of the row's candidates makes the row `invalid`, reason `target_not_candidate`;
  one that names a merged compound gives `compound_merged`, naming the compound it was merged into (ADR 0012).
  If the candidates change between preview and commit, the row fails with `preview_stale` (ADR 0002).
- Other stereo and isotope siblings are shown for information only.
- Commit takes the matching lock (ADR 0002) for every row that inserts a compound or carries a decision.

**Separations in bulk:** optional `separation_id` and `peak_ordinal` columns; the separation must already exist. On a
row with an OR group they give the row its `peak` value (ADR 0004); on any other row they are batch metadata only.

**Non-standardizable rows:** a row with a classified non-standardizable structure (ADR 0002) is `invalid` unless its
`non_standardizable` column is set to confirm it. A row the chem service failed on for any other reason is `invalid`
with that reason; a timeout can be validated again.

**Unknown fragments:** a row with `unknown_fragment` (ADR 0003) is `invalid`, reason `unknown_fragment`, unless its
`multi_component` column is set to confirm it. There is no held state: the row is corrected and uploaded again.
(Dictionary changes wait for re-keying, ADR 0002.)

**Rules version:** each row's validation stores the `rules_version` it used. Commit checks at the start that it is
still the current one, and refuses the file otherwise, asking for it to be validated again. A row whose version
doesn't match at insert fails with `stale_rules_version` (ADR 0002). v1 has one rules version, so this only guards a
later re-keying.

**Batch columns:** batch stoichiometry with its method, batch formula weight and optical rotation (ADR 0005) are
optional columns. Method `assumed` must be given per row; it is never a file default.

**Stale previews:** commit reuses each row's stored validation result. If a near match that the preview didn't show
has appeared since (a new possible tautomer or sibling-route candidate), the row fails with `preview_stale` instead
of committing.

**Repeated files:** uploading a file whose checksum matches an earlier upload warns before validation, because its
rows have new row keys and would register again.

## Alternatives considered

- **All-or-nothing commit**: one bad row would block a whole file.
- **Commit without preview**: faster, but surprises users with duplicates and flags after the fact.

## Consequences

- A 100-row SDF with 3 invalid structures commits 97 rows; the error report lists the 3 with reasons.
- If the server dies after row 40 of commit, committing again creates rows 41 onwards and nothing twice.
- A container row naming batch FLM-000999-001, which doesn't exist, fails with `unknown_batch`.
- An SDF of 200 flat ChEMBL structures uploaded with file default `unknown`: rows with undefined stereo register with
  flag `stereo_unknown`; a row whose own column says `racemic` uses that instead. A file default of `racemic` is
  refused.
