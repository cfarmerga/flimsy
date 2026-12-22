# 0002: Compound identity

- Status: proposed
- Date: 2026-12-22

## Context

Registration must decide whether a submitted structure is a compound that already exists. That depends on which
differences are ignored (salts, charge state, drawing conventions) and which are kept (isotopes, stereo, tautomers).

## Decision

**Identity is the standardized parent.** Salts and solvents are handled at the salt-form level (ADR 0003); stereo
rules are in ADR 0004.

Standardization in the chem service, in order:

1. Parse the submission (molfile V2000/V3000, SMILES or CXSMILES). Keep the exact submitted text.
2. RDKit cleanup: sanitize, normalize functional groups, disconnect metals, reionize.
3. Separate salt and solvent fragments using the dictionary (ADR 0003). What remains is the parent.
4. Neutralize charges where possible (uncharger). Permanent charges, such as quaternary ammonium, stay.
5. Do **not** canonicalize tautomers.
6. Keep isotopes.

Every step that changed the structure adds a **flag** to the submission (for example `neutralized`,
`metal_disconnected`, `stereo_simplified`), shown to the user and stored with the batch.

**Identity key:** RDKit RegistrationHash of the standardized parent with all layers (`HashScheme.ALL_LAYERS`), which
keeps tautomers, stereo and isotopes distinct. A unique constraint on the hash enforces one compound per identity. Each
hash layer is also stored separately, including the tautomer layer, which is unused for now. The standard InChIKey is
stored for display and outside lookups only.

**Stored per compound:** submitted structure (first registration), standardized parent molfile, canonical CXSMILES,
hash and its layers, InChIKey, formula, molecular weight, RDKit version and a standardization rules version.

**Non-standardizable structures** (R-groups, query atoms, polymers, unparseable or empty structures, anything
standardization fails on) can still be registered. They get `structure_status = non_standardizable`, are matched only
by an exact hash of the canonicalized submitted text, and are excluded from substructure search.

**No re-hashing.** Existing compounds are never re-hashed when the rules or RDKit change. A future rules change is a
dedicated slice that reports, before doing anything, which compounds would merge.

## Alternatives considered

- **InChIKey as identity**: widely known, but its stereo and tautomer handling can't be configured and differs from
  RDKit's.
- **Tautomers merged now**: fewer duplicates, but the canonical tautomer can change between RDKit versions. Deferred;
  the stored tautomer layer makes it possible later.
- **Reject non-standardizable structures**: simpler search, but loses material that physically exists.

## Consequences

- Benzoic acid and sodium benzoate have the same parent, so they are one compound with two salt forms.
- 2-hydroxypyridine and 2-pyridone are **two** compounds until tautomer merging is turned on.
- Benzene and benzene-d6 are two compounds.
- `C[N+](C)(C)C` keeps its charge; `CC(=O)[O-]` is neutralized to acetic acid and flagged `neutralized`.
- Turning on tautomer merging later will merge compounds that already have batches. That slice must handle merges
  explicitly; nothing happens silently.
- Two identical submissions at the same moment hit the unique constraint; one inserts, the other reads the existing row.
