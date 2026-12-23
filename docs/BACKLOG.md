# Backlog

Status: `draft` -> `ready` -> `in-review` -> `done`. **Only Chris sets `ready` or `done`.**
Direct slices are built in a normal session. Loop slices use `/draft-spec`, then `/build-slice`.

| ID | Slice | Mode | Depends on | ADRs | Status |
|---|---|---|---|---|---|
| S001 | pnpm workspace, Next.js app, Vitest, `check` and `test:acceptance` scripts | direct | ADR 0001 accepted | 0001 | draft |
| S002 | Docker Compose: Postgres + RDKit cartridge, chem service skeleton, Mailpit, health checks, dbmate migrations | direct | S001 | 0001 | draft |
| S003 | CI runs all checks; flags PRs touching specs, `.claude/`, or existing acceptance tests | direct | S002 | | draft |
| S010a | Local sign-up, email verification, sign-in, sign-out, password rules, sessions; new accounts are pending | loop | S003 | 0011 | in-review |
| S010b | Existing-email sign-up without enumeration, resending verification, rate limiting; needed before any deployment | loop | S010a | 0011 | draft |
| S011 | Google sign-in and linking to a verified local account | loop | S010b | 0011 | draft |
| S012 | First admin claim, approval and rejection, roles, deactivation and reactivation, last-admin guard, admin password reset, server-side permission checks | loop | S010b | 0010, 0011 | draft |
| S020 | Chem service: parse, standardize parent, change flags, hash layers, classified non-standardizable structures | loop | S003 | 0002 | draft |
| S021 | Chem service: undefined-stereo detection, declarations, escape labels, stereo category, chiral separation records | loop | S020 | 0004 | draft |
| S022 | Salt and solvent dictionary (seed migration, read from the database); salt-form detection and stoichiometry | loop | S020 | 0003 | draft |
| S023 | Registration service: compound, salt form, batch, IDs, idempotency key, concurrency constraints | loop | S021, S022 | 0002-0006 | draft |
| S024 | Registration form by SMILES or molfile: flags, declarations, duplicate confirmation | loop | S023 | 0004, 0005 | draft |
| S025 | Structure drawing (Ketcher) in the registration form | loop | S024 | 0001 | draft |
| S026 | Compound and batch pages, list, exact and substructure search | loop | S023 | 0002 | draft |
| S027 | Batch metadata edits with history; admin supersedes a batch | loop | S026 | 0005 | draft |
| S028 | Move a batch to another compound; merge and reopen compounds; matching against merged compounds | loop | S044 | 0005, 0008, 0012 | draft |
| S030 | Bulk registration: upload SDF/CSV, validate, per-row preview | loop | S023 | 0007 | draft |
| S031 | Bulk commit per row, safe retry, downloadable error report | loop | S030 | 0007 | draft |
| S040 | Location tree with grid positions | loop | S012 | 0009 | draft |
| S041 | Single container creation: barcode, state, amount, units; container solvent list edited by admins | loop | S040, S023 | 0006, 0008 | draft |
| S042 | Move, check out and check in, with event history | loop | S041 | 0008 | draft |
| S043 | Adjust amount (negative warning) and dispose | loop | S041 | 0008 | draft |
| S044 | Correct an event; reassign containers of a superseded batch | loop | S043, S027 | 0005, 0008 | draft |
| S045 | Aliquot into child containers | loop | S043 | 0008 | draft |
| S046 | Container CSV import with preview and per-row commit | loop | S041, S031 | 0007 | draft |
| S047 | Container search by barcode, compound, batch and location | loop | S042 | 0008, 0009 | draft |
| S050 | Experiment results: domain interview and split into slices | direct | S043 | | draft |
