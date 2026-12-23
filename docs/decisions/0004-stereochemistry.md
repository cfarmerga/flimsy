# 0004: Stereochemistry

- Status: accepted
- Date: 2026-12-22

## Context

The same drawn constitution can be a single enantiomer, a racemate, a single isomer of unknown absolute configuration,
a known mixture of isomers, or simply unknown. These are different substances. A structure drawn without wedges is
ambiguous, and some stereo (axial chirality, isomers told apart only by a separation) can't be drawn at all.

## Decision

**Distinct compounds:** each absolute configuration, racemic, relative-only (one isomer, absolute configuration
unknown), mixture of isomers and unknown are different compounds.

**Source of truth is the structure.** Stereo is carried by the structure: wedges, and enhanced stereo groups (ABS, OR,
AND) from a V3000 molfile or CXSMILES, plus an escape value where the structure can't say enough. Both are part of the
RegistrationHash (ADR 0002). Plain SMILES can't carry stereo groups. Nothing about stereo is stored beside the
structure where it could disagree with it.

**Racemic or epimeric:** an AND group is *racemic* when inverting only its elements gives the mirror image of the whole
molecule; otherwise it is an *epimeric* mixture. The chem service decides this by inverting the group, canonicalizing,
and comparing with the mirror image.

**Stereo category:** derived from the structure, never typed in, and used for display and filtering, not identity.
The first that applies wins:

1. `unknown`: any element left undefined by declaration.
2. `mixture`: an epimeric AND group, or the `mixture` escape value.
3. `racemic`: only racemic AND groups.
4. `relative`: any OR group.
5. `absolute`: every element defined.
6. `achiral`: no stereo elements, including meso compounds.

Any combination these don't describe is shown as `mixture`.

**Undefined stereo:** a potential stereocentre or stereo double bond that is unassigned and not in any stereo group
needs an explicit declaration. Without one, the submission is rejected with reason `undefined_stereo`. The check runs
on the parent after salt stripping (ADR 0003). Each declaration becomes structure before hashing:

| Declaration | Applies to | Becomes |
|---|---|---|
| `racemic` | whole molecule, or one element whose AND group passes the racemic test | an AND group |
| `single isomer, unknown configuration` | whole molecule or element | an OR group |
| `epimeric mixture` | a stereocentre | an AND group on that centre |
| `mixture of isomers` | a double bond | the escape value `mixture` |
| `unknown` | whole molecule or element | the element left undefined, flagged `stereo_unknown` |
| `not stereogenic` | an axis flagged `possible_axial_stereo` | nothing; flagged `declared_not_stereogenic` |

A whole-molecule `racemic` or `single isomer, unknown configuration` is accepted only when the molecule has exactly one
stereo element, or when every element is drawn with wedges (the relative configuration). Otherwise it would have to
invent the relative configuration, and the submission is rejected with `ambiguous_relative_stereo`. With defined
centres present and one centre mixed, the declaration is `epimeric mixture`. `racemic` on a single element is accepted
only when its AND group passes the racemic test above.

Stereo groups can't express double-bond geometry, so an E/Z `unknown` leaves the bond undefined and an E/Z mixture
uses the escape value `mixture`: E/Z unknown and E/Z mixture are two compounds.

In bulk files only whole-molecule declarations are allowed, as a column, because atom numbers change after salt
stripping. A file-level default is allowed for `unknown` only, and every row it applies to is flagged.
`not stereogenic` is allowed per row, never as a file default.

**Escape values:** stored in their own column on the compound, with a `CHECK` on the format, and included in the hash.
There are three kinds:

- `mixture`: a fixed value, for E/Z mixtures.
- `peak:<separation id>:<ordinal>`: an isomer from a chiral separation with unknown configuration. A separation is a
  record (source batch, method, column, eluent, date). The compound stores `separation_id` (a foreign key) and
  `ordinal` as columns, with `UNIQUE (separation_id, ordinal)`, and the escape value is generated from them. The peak
  is drawn with an OR group plus this value. The value is set only on a submission whose parent has an OR group; on
  any other submission (a correction batch drawn as (R), say) the separation is batch metadata only.
- `isomer:<sequence>`: a generated value for a single isomer that the structure can't tell apart from an existing
  compound (see below), and for single atropisomers the pinned RDKit doesn't perceive. The sequence number is taken
  before the chem service computes the hash, because the value is part of it; gaps are allowed. An `isomer` value is
  only ever generated: a submitted one must name an existing compound, or the submission is rejected.

Method, column, eluent and optical rotation are metadata on the separation or batch, never part of the hash.

**Matching:** stereo follows the general rule in ADR 0002: a certain match is used, and an uncertain one is shown to
the user, who decides, with no default.

1. **Certain.** A submission whose full hash, escape value included, equals an existing compound's is that compound,
   when its stereo names one specific substance: absolute, racemic, epimeric mixture, `mixture`, `unknown`, or the
   same `peak` or `isomer` value. Every batch from peak 1 of separation 17 lands on `peak:17:1` this way.
2. **Uncertain: the user decides.** These submissions are shown their *candidates*: existing compounds with the same
   hash ignoring the escape value (ADR 0002) that have an OR group or a `peak` or `isomer` value.
   - a submission with an OR group and no escape value: a plain OR group can't say which enantiomer it is, so even a
     compound with the same full hash is only a candidate;
   - a single-atropisomer declaration (no OR group can be drawn, so the same applies);
   - a `peak` from a new separation; peaks of the same separation with another ordinal are certainly different and are
     not candidates.

   The user chooses "add as a batch of FLM-x" for one candidate, "register a new compound", or goes back. A new
   compound keeps its own `peak` value, or gets a new `isomer:<sequence>` value. No reason is required; the choice and
   the candidates shown are stored with the batch as `near_match_decision`. If the candidates have changed by the time
   it is saved, it is refused and shown again. When a candidate is chosen, the server checks again that the
   submission's hash, ignoring the escape value, equals the candidate's, except for a candidate shown in place of a
   merged compound (ADR 0012).
3. **Stereo siblings** (same stereo-free SMILES, ADR 0002) that are neither of the above, such as a racemate, an
   `unknown` form, a `mixture` compound or another configuration, are listed for information and block nothing.

Inserts and decisions take the matching lock in ADR 0002, which re-runs this matching before saving.

**Peaks of one separation stay apart:** a batch carrying separation S and peak n is refused, `peak_conflict`, on any
compound that already has a batch from S with a different peak, whatever route led there (certain match, candidate
choice, `row:n` target, `isomer` value, or a move or merge, ADR 0012). Each candidate is shown with the separations
and peaks of its batches.

**V2000 chiral flag:** wedges are read as absolute, and the V2000 chiral flag is not used for identity. A V2000
molfile with defined stereocentres and chiral flag 0 (common in vendor and ChEMBL files, and sometimes meaning a
racemate or relative configuration) is flagged `chiral_flag_absent`, shown in the preview and on the batch. A
whole-molecule `racemic` or `single isomer, unknown configuration` declaration overrides it. Bulk files don't require
a declaration for these rows.

**Configuration established later:** when an X-ray or other evidence shows which isomer a compound is (`peak:17:1` is
(R)), an admin merges it into the correct compound, or moves only the batches concerned (ADR 0012). No link
redirects later submissions: a later match on the merged compound is uncertain, and the user is shown the compound it
was merged into as a candidate.

**Axial chirality:** if the pinned RDKit perceives atropisomer stereo, that perception is used and the check below is
dropped. If it doesn't, a substructure check raises `possible_axial_stereo` on a biaryl bond with three or four ortho
substituents where the two ortho positions differ on **both** rings, compared by symmetry class (canonical rank
without tie-breaking). That flag needs a declaration, as for undefined stereo: `unknown` or `not stereogenic` is
flagged, `racemic` becomes the escape value `mixture`, and a single isomer is matched as uncertain (above) and gets an
`isomer:<sequence>` value if it is new. Other ortho-substituted biaryls get a warning only.

**Enantiomeric excess and diastereomeric ratio** are batch properties, not identity.

**Redundant stereo:** if canonicalization removes stereo that doesn't matter (a meso compound, a non-stereogenic
centre), the submitted drawing is kept and the submission is flagged `stereo_simplified`. An achiral or meso structure
gets one hash however its stereo groups are drawn, and category `achiral`.

## Alternatives considered

- **Treat unwedged centres as racemic**: common convention, but silently guesses.
- **Stereo as a separate field next to the structure**: easy to enter, but can disagree with the drawing.
- **Ignore stereo in identity, record it on the batch**: hides real differences between substances.
- **Free-text escape labels** (`enantiomer 1`): two separations would both say "enantiomer 1" for what may be opposite
  enantiomers, a false merge.
- **Escape from method and ordinal**: a second run on the same column repeats the value, and a different eluent can
  reverse the elution order, both false merges.
- **Sign of optical rotation as identity**: the sign changes with solvent, concentration and wavelength (L-leucine is
  (-) in water and (+) in 5 N HCl).
- **A fresh escape value for every OR-only submission**: breaks idempotency; the second batch of one isomer would
  become a third compound.
- **Near matches on the full hash**: an `isomer` compound could never be found again, so every batch of it would
  become a new compound.
- **Supersede compounds when their configuration is established**, with later submissions following the link: a
  superseded compound could become the only candidate and pull an unrelated submission onto one configuration.
  Merging (ADR 0012) keeps the user's decision instead.
- **Defaults for uncertain matches** (add to the only candidate): every version reviewed had cases that merged
  opposite enantiomers or different peaks. The user decides instead, and wrong choices are repaired by moving the
  batch or merging compounds (ADR 0012).
- **Drop the `peak` kind and use `isomer` for separations**: a later batch from one peak would face two candidates and
  could never match on the full hash.
- **Whole-molecule `racemic` with one undefined element beside defined ones**: the AND group's relative configuration
  would have to be invented.

## Consequences

- `C[C@H](N)C(=O)O` (L-alanine), `C[C@@H](N)C(=O)O` (D-alanine), `C[C@H](N)C(=O)O |&1:1|` (racemic) and
  `C[C@H](N)C(=O)O |o1:1|` (one enantiomer, unknown which) are four compounds, each listed as a sibling of the others.
- `CC(N)C(=O)O` with no declaration is rejected; with declaration `unknown` it is a fifth compound.
- Flat `CC1CCCCC1O` declared `racemic` is rejected with `ambiguous_relative_stereo`. Rac-cis must be drawn, for
  example `C[C@H]1CCCC[C@@H]1O |&1:1,7|`.
- `C[C@H](N)C(=O)OC(C)CC` declared whole-molecule `racemic` is rejected with `ambiguous_relative_stereo`; declared
  `epimeric mixture` on the ester centre it gets an AND group there, category `mixture`.
- Atropine, drawn with its tropane and an AND group on the tropic acid centre, passes the racemic test: category
  `racemic`.
- A chemist registers `C[C@H](N)c1ccc(Cl)cc1 |o1:1|`. A second chemist submitting the same drawing is shown the
  first compound as a candidate, and chooses: a batch of it (same enantiomer) or a new compound, which gets an
  `isomer` value (the other one). A third chemist is shown both and chooses.
- Peak 1 and peak 2 of separation 17 are two compounds, `peak:17:1` and `peak:17:2`, with no prompt between them.
  A later batch from peak 1 of separation 17 lands on `peak:17:1`. Peak 1 of separation 18 is shown `peak:17:1`,
  `peak:17:2` and any OR compounds as candidates; the chemist chooses one, or a new compound `peak:18:1`.
- When an X-ray shows `peak:17:1` is (R), an admin merges it into the (R) compound. A later batch from peak 1 of
  separation 17, or an OR drawing that would have matched `peak:17:1`, is shown the (R) compound as a candidate.
- Citral declared `unknown` is not matched to citral registered as an E/Z `mixture`; it is listed as a sibling.
- Meso-tartaric acid `O=C(O)[C@H](O)[C@@H](O)C(=O)O`, drawn plain, with `|&1:2,4|` or with `|o1:2,4|`, is one
  compound, category `achiral`, flagged `stereo_simplified` where groups were dropped.
- Citral sold as an E/Z mixture and citral of unknown geometry are two compounds.
- 2,2',6,6'-tetramethylbiphenyl `Cc1cccc(C)c1-c1c(C)cccc1C` and `Cc1cccc(C)c1-c1c(Cl)cccc1Br` are not flagged (one
  ring is symmetric about the axis). Flat BINOL is flagged `possible_axial_stereo`.
- Flat omeprazole `COc1ccc2[nH]c(S(=O)Cc3ncc(C)c(OC)c3C)nc2c1` needs a declaration for the sulfoxide, and flat oximes
  such as `CC(=NO)c1ccccc1` need an E/Z declaration. Both are expected.
- A batch of L-alanine with 90% ee is still L-alanine.
- **To verify in S021, before registration is built:**
  - the hash is unchanged by group renumbering (`&1` vs `&2`) and by the parity an AND or OR group is drawn in;
  - a single-centre OR group gives a different hash from ABS;
  - mixed ABS+AND groups, and the racemic test on atropine, including whether the tropane C3 is perceived;
  - meso-tartaric acid and cis-1,2-dimethylcyclohexane drawn as ABS, AND and OR; pseudoasymmetric centres such as
    2,3,4-pentanetriol;
  - how a flat drawing declared `racemic` becomes an AND group;
  - whether the pinned RDKit perceives axial stereo in BINOL `Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12` and the allene
    `CC=C=CC`;
  - how the pinned RDKit reads the V2000 chiral flag (it should be stored, not turned into stereo groups), and that
    Ketcher's V3000 output keeps ABS, AND and OR groups through the chem service;
  - that data S-groups stay out of the hash; whether the uncharger turns the betaine cation `C[N+](C)(C)CC(=O)O` into
    the zwitterion;
  - whether the tautomer layer drops isotopes, and whether it covers C-H shifts (nitroso and oxime, keto and enol).

  If any of these fails, S021 reports it and this ADR is revised.
- Known limits:
  - One `mixture` value per molecule can't say which double bond is mixed: in `CC=CC=CCO`, "bond 1 mixture, bond 2
    unknown" and the reverse are one compound.
  - The axial check misses C-N axes, axes inside a ring (colchicine), helical chirality (hexahelicene), planar
    chirality (substituted [2.2]paracyclophanes) and axially chiral alkylidene rings such as `CC1CCC(=CC(=O)O)CC1`.
    Their racemates and single isomers drawn flat are one compound.
  - Without RDKit perception, `racemic` on an axis uses the shared `mixture` value, and `not stereogenic` hashes the
    same as `unknown`.
  - One escape value per compound: a peak or single isomer that also has an E/Z mixture bond can't carry both
    `mixture` and its `peak` or `isomer` value. Such compounds are registered with `mixture` only.
  - The racemic test can't see an axis RDKit doesn't perceive: a single atropisomer with an AND centre in a side chain
    is shown as `racemic` though it is epimeric. This affects the category only.
