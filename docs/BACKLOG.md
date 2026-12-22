# Backlog

Status: `draft` -> `ready` -> `in-review` -> `done`. **Only Chris sets `ready` or `done`.**
Direct slices are built in a normal session. Loop slices use `/draft-spec`, then `/build-slice`.

| ID | Slice | Mode | Depends on | Status |
|---|---|---|---|---|
| S001 | pnpm workspace, Next.js app, Vitest, `check` and `test:acceptance` scripts | direct | ADRs | draft |
| S002 | Docker Compose: Postgres + RDKit cartridge, chem service, health checks, migrations | direct | S001 | draft |
| S003 | CI runs all checks; flags PRs touching specs, `.claude/`, or existing acceptance tests | direct | S002 | draft |
| S010 | Local sign-up, sign-in, sign-out, email verification | loop | S003 | draft |
| S011 | Google sign-in and account linking | loop | S010 | draft |
| S012 | Roles and server-side authorization | loop | S010 | draft |
| S020 | Chem service: parse, standardize, hash | loop | S003 | draft |
| S021 | Register one compound by SMILES or molfile, with duplicate handling | loop | S012, S020 | draft |
| S022 | Structure drawing in the registration form | loop | S021 | draft |
| S023 | Salt forms and batches | loop | S021 | draft |
| S024 | Compound page, list, exact and substructure search | loop | S021 | draft |
| S030 | Upload and validate SDF/CSV with a per-row preview | loop | S023 | draft |
| S031 | Commit valid rows; safe retry; downloadable error report | loop | S030 | draft |
| S040 | Locations and single container creation | loop | S023 | draft |
| S041 | Container CSV import with preview | loop | S040 | draft |
| S042 | Move, check out, adjust amount, dispose, with full history | loop | S040 | draft |
| S043 | Container search by barcode, compound and location | loop | S040 | draft |
| S050 | Experiment results: domain interview and split into slices | direct | S042 | draft |
