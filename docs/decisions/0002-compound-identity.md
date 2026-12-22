# 0002: Compound identity

- Status: accepted
- Date: 2026-12-22

## Context

Registration must decide whether a submitted structure is a compound that already exists. That depends on which
differences are ignored (salts, charge state, drawing conventions) and which are kept (isotopes, stereo, tautomers).
It also depends on the RDKit version and the rules in force, both of which may change over the project's life.

## Decision

**Scope:** Flimsy registers compounds of interest. Reagents and catalysts (LiAlH4, K2CO3, Pd(PPh3)4) are out of scope
for v1; the rules below don't try to represent them well.

**Identity is the standardized parent.** Salts and solvents are handled at the salt-form level (ADR 0003); stereo
rules are in ADR 0004.

Standardization in the chem service, in order:

1. Parse the submission (molfile V2000/V3000, SMILES or CXSMILES). Keep the exact submitted text. Record the formal
   charges as drawn, for the charge-balance check (ADR 0003).
2. RDKit cleanup: sanitize, normalize functional groups, reionize.
3. **Metal disconnection, restricted:** a bond from a group 1 or group 2 metal to O, N, S or a halogen is broken,
   unless that metal also has a bond to carbon or bonds to four or more nitrogen atoms (porphyrin-like). Every other
   metal-containing structure is kept as drawn and flagged `metal_complex`.
4. Separate salt and solvent fragments using the dictionary (ADR 0003), which also decides the parent.
5. Neutralize charges where possible (uncharger). Permanent charges, such as quaternary ammonium, stay.
6. Do **not** canonicalize tautomers.
7. Keep isotopes.

Every step that changed the structure adds a **flag** to the submission (for example `neutralized`,
`metal_disconnected`, `stereo_simplified`), stored with the batch. Flags that only describe an expected change, such
as `neutralized` on a salt whose stripped counterions balance the charge, are shown as information rather than as
warnings.

**Identity key:** RDKit RegistrationHash of the standardized parent and its escape value (ADR 0004) with all layers
(`HashScheme.ALL_LAYERS`), which keeps tautomers, stereo and isotopes distinct. Data S-groups (comments, Ketcher data
fields) are not part of the hash. Each hash layer is also stored separately, including the tautomer layer and the
stereo-free SMILES layer (`NO_STEREO_SMILES`), which has a non-unique index for near-match lookups. The chem service
also returns the RegistrationHash of the parent without its escape value (RDKit has no scheme that leaves out only
that layer, so it hashes the parent alone); it is stored in an indexed column for stereo-sibling lookups (ADR 0004).

**Rules versions:** a `rules_version` names one combination of standardization rules, RDKit version, stereo
perception mode and salt dictionary content (ADR 0003). They live in a table, and v1 has exactly one row. The chem
service returns the `rules_version` it used with every result, and every registration transaction, including one that
only adds a batch to an existing compound, refuses a result whose `rules_version` isn't that row. States, cutover and
re-keying are designed later (see "No re-hashing" below).

**Salt dictionary source:** the chem service loads the salt dictionary from the database and returns a content hash
of what it loaded. The hash covers only the fields that affect identity (structure, kind, charge or proton count,
`can_be_parent`, `nominal_ratio_unknown`, lineage), not names, so a name correction (ADR 0003) leaves it unchanged.
The `rules_version` row stores the hash of its dictionary, and a registration whose hash differs is refused. All
dictionary matching happens in the chem service; the Postgres cartridge never parses dictionary entries for identity.

**Identity keys:** `identity_key(compound_id, rules_version, hash)`.

- `UNIQUE (rules_version, hash)`
- `UNIQUE (compound_id, rules_version)`: a compound has at most one key per version.
- Lookup reads keys of the current `rules_version` only.
- How collisions and failures are recorded during re-keying is designed with re-keying (OPEN.md).
- A merged compound keeps its keys; matching on them is uncertain (ADR 0012).

**Stored per compound:** standardized parent molfile, canonical CXSMILES, escape value, InChIKey, formula, molecular
weight, and its identity keys with their layers. **Stored per submission (on the batch):** the exact submitted
structure, its flags, and the `rules_version` it was standardized under.

**Certain and uncertain matches:** an exact match of the full identity key is certain: the submission is that compound
(ADR 0005 covers adding the batch). The exception is stereo that doesn't name one substance (a plain OR group, a
single atropisomer): ADR 0004 treats such a match as uncertain, and so is a match on a merged compound (ADR 0012).
Where the match is uncertain, Flimsy doesn't guess and has no default: it shows the candidates and the user decides.
Flimsy is a demonstration system, so this favours simple rules and the user's judgement over complete automatic
rules; a wrong choice is repaired by an admin moving the batch or merging compounds (ADR 0012).

**Near matches:** the chem service also computes two layers on a copy of the parent with isotopes removed: the
stereo-free tautomer layer (`NO_STEREO_TAUTOMER_HASH`) and the stereo-free SMILES.

- **Possible tautomer (uncertain):** the tautomer layer matches an existing compound and the stereo-free SMILES
  differs. Registration shows each match with its structure, stereo, salt forms and number of batches. The user
  chooses "add as a batch of FLM-x" for one of them, "register a new compound", or goes back. There is no default and
  no reason is required; an optional note is stored. The choice is stored with the batch as `near_match_decision`,
  together with the candidates shown. If the candidates have changed by the time it is saved, it is refused and shown
  again. A chosen compound must be one of the candidates shown; otherwise the submission is refused,
  `target_not_candidate`.
  - A match whose isotopes differ from the submission's is not a candidate but an isotope sibling, because isotopes
    are always a separate identity and the batch would get the wrong formula weight.
  - A match whose stereo differs stays a candidate, with the difference highlighted.
- **Batches that differ from their compound:** a batch added to a compound whose identity key differs from the
  submission's (a tautomer, a stereo difference, or a compound shown in place of a merged one, ADR 0012) is flagged
  `structure_differs_from_compound`, whatever the route. A batch moved to another compound is flagged the same way
  when the two compounds' keys differ.
- **Stereo or isotope siblings (certainly different):** compounds with the same stereo-free SMILES but different
  declared stereo or isotopes are listed beside the submission for information. They block nothing. Stereo-specific
  uncertain cases (OR-only submissions, atropisomers, separation peaks) are in ADR 0004.
- Bulk validation applies the same checks against existing compounds and within the file; an uncertain row waits for
  the user's decision (ADR 0007). The tautomer layer is a check only, never identity.

**One lock for matching:** every transaction that inserts a compound, saves a near-match decision, moves a batch or
merges compounds (ADR 0012) first takes a
transaction advisory lock keyed on the isotope-stripped `NO_STEREO_TAUTOMER_HASH` (on `raw_hash` for a
non-standardizable structure). Tautomers, stereo siblings and isotope siblings all share that key. The isotope-stripped
`NO_STEREO_TAUTOMER_HASH` and the isotope-stripped stereo-free SMILES are stored on the compound with non-unique
indexes.

Under the lock, every such transaction re-runs the candidate and certain-match queries. If the candidates differ from
those shown (including none becoming some), or a certain match now exists, it rolls back: single registration shows
the current prompt, and a bulk row fails with `preview_stale`. Changes in siblings shown only for information don't
count. The unique constraints remain the backstop: a collision on a certain match returns `needs_confirmation`
(single) or becomes a batch of the first (bulk); a collision on an uncertain match returns the decision prompt
(single) or fails with `preview_stale` (bulk).

**Non-standardizable structures** are only those with a classified, deterministic cause: R-groups, query atoms and
polymers. They can still be registered. They get `structure_status = non_standardizable` and are excluded from
substructure search. Every other failure makes the submission invalid, never non-standardizable: a timeout or service
error is invalid and can be retried, and a structure that fails sanitization or kekulization (indole drawn
`c1ccc2c(c1)ccn2`, a pentavalent nitro group) is invalid with the reason, to be redrawn.

Non-standardizable structures are matched by `raw_hash`, a hash of the submitted text after a fixed normalization
(molfile header lines removed, line endings and trailing whitespace normalized). The normalization never changes,
because `raw_hash` is not versioned; changing it would need a new key kind. `raw_hash` is its own column with a
partial unique index on non-standardizable compounds; it never shares a column or constraint with the
RegistrationHash. Empty or "no structure" submissions are never matched to each other: each needs a label and
becomes its own compound.

**No re-hashing, and no rules change in v1.** Existing identity keys are never changed or deleted. Moving to a new
`rules_version` (a dictionary change that can change a parent, an RDKit upgrade, or a rules change) needs existing
compounds to be keyed under the new version, and two compounds can then collide. Collisions can be resolved by a
merge (ADR 0012), but the re-keying procedure (version states, cutover, recording collisions and failures) isn't
designed. So **v1 runs on one rules version and RDKit stays pinned.** A later ADR designs re-keying when the first
change is needed (OPEN.md).

## Alternatives considered

- **InChIKey as identity**: widely known, but its stereo and tautomer handling can't be configured and differs from
  RDKit's.
- **Tautomers merged now**: fewer duplicates, but the canonical tautomer can change between RDKit versions. Deferred;
  the stored tautomer layer makes it possible later, and the check reduces duplicates until then.
- **One hash column on the compound**: simpler, but an RDKit upgrade could hash an existing compound differently, miss
  it, and silently create a duplicate with no constraint firing.
- **Designing re-keying now**: it can't be tested while there is only one rules version.
- **Version states and a cutover lock now** (`building`, `active`, `retired`): no procedure uses them until re-keying
  is designed.
- **Tautomer check on the plain tautomer layer**: it would also match stereoisomers and isotopologues, such as D- and
  L-alanine.
- **Automatic defaults for near matches** ("add as a batch" when stereo and isotopes agree): every version reviewed
  had cases that merged different substances, and the result depended on what the RDKit tautomer layer covers. The
  user decides instead.
- **Disconnect all metals (RDKit default)**: breaks coordination compounds such as cisplatin.
- **Keep metals bonded to two or more N**: splits salts by drawing style, such as esomeprazole magnesium drawn with
  Mg-N bonds.
- **Disconnect only bonds described as ionic**: a molfile has no ionic bond type, so the rule can't be applied.
- **Reject non-standardizable structures**: simpler search, but loses material that physically exists.
- **Non-standardizable as a catch-all for any failure**: a transient error or a sloppy drawing would register a second
  compound beside the real one, matched only by its text.

## Consequences

- Benzoic acid and sodium benzoate have the same parent, so they are one compound with two salt forms.
- 2-hydroxypyridine and 2-pyridone are **two** compounds until tautomer merging is turned on. Registering the second
  shows the first, and the chemist chooses: a batch of it, or a new compound. The same applies to `Cc1c[nH]cn1` and
  `Cc1cnc[nH]1`, and to mesityl oxide `CC(C)=CC(C)=O` and isomesityl oxide `C=C(C)CC(C)=O` if the tautomer layer
  pairs them.
- L- and D-alanine, and benzene and benzene-d6, don't trigger the tautomer check; they are listed as siblings.
- An (R)-hydroxypyridine `C[C@@H](O)c1ccc(O)nc1` submitted when the (S)-pyridone `C[C@H](O)c1ccc(=O)[nH]c1` exists is
  shown as a possible tautomer, with the stereo difference highlighted; the chemist chooses, and a batch added to the
  pyridone is flagged `structure_differs_from_compound`, as is a 2-pyridone batch added to 2-hydroxypyridine. A
  deuterated 2-pyridone submitted when only unlabelled 2-hydroxypyridine exists is shown it as an isotope sibling, not
  a candidate.
- 2-hydroxypyridine and 2-pyridone submitted at the same moment, with neither registered: the second to take the lock
  finds the first as a candidate, rolls back, and is shown the prompt.
- Flat ibuprofen declared `unknown` shows racemic ibuprofen as a sibling, and still registers as its own compound.
- `C[N+](C)(C)C` keeps its charge; `CC(=O)[O-]` on its own is neutralized to acetic acid and flagged `neutralized`.
- Calcium succinate, esomeprazole magnesium and calcium saccharinate are the parent acid with salt form "Ca, 1",
  "Mg, 1/2" or "Ca, 1/2", however they are drawn. Thiopental sodium drawn with an S-Na bond is thiopental "Na, 1".
- Cisplatin `N[Pt](N)(Cl)Cl` and transplatin stay intact, flagged `metal_complex`, and are two compounds. Chlorophyll a
  (Mg bonded to four N), `C[Mg]Br` and `CCCC[Li]` (metal-carbon bonds) stay intact.
- A result computed under another rules version, or with a different dictionary hash, is refused at insert with
  `stale_rules_version`, and the submission is standardized again.
- Two identical single submissions at the same moment hit the unique constraint; one inserts, and the other rolls
  back and returns `needs_confirmation`, showing the new compound, as for any duplicate (ADR 0005). That response is
  not stored under the idempotency key, so the confirmed resubmission proceeds. In bulk, the second becomes a batch of
  the first. For a plain OR drawing, whose match is uncertain, the second is shown the decision prompt instead, or in
  bulk fails with `preview_stale`.
- A chem-service timeout on a large structure such as cyclosporin A makes the submission invalid and retryable; it
  never registers it as non-standardizable.
- Known limits:
  - Salts of other metals split by drawing style: zinc undecylenate drawn with Zn-O bonds stays intact as
    `metal_complex`, while drawn as ions it becomes undecylenic acid with a zinc salt form. Iron, aluminium and bismuth
    salts behave the same way.
  - A wrong choice at a near match leaves a duplicate compound or a batch under the wrong compound. An admin repairs
    it by merging the compounds or moving the batch (ADR 0012).
  - The same Markush structure drawn as a V2000 and a V3000 molfile, or redrawn with new atom order, gets two
    `raw_hash` values and becomes two compounds.
  - A rules change would make collisions that only a merge can resolve (for example, 50 batches of `X.Y` registered as
    one `multi_component` compound, then Y added to the dictionary, so the old compound collides with free X). This
    is why rules changes wait for a re-keying design.
