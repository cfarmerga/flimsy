# 0004: Stereochemistry

- Status: proposed
- Date: 2026-12-22

## Context

The same drawn constitution can be a single enantiomer, a racemate, a single isomer of unknown absolute configuration,
or simply unknown. These are different substances. A structure drawn without wedges is ambiguous.

## Decision

**Distinct compounds:** absolute (R), absolute (S), racemic, relative-only (one isomer, absolute configuration unknown)
and unknown are five different compounds.

**Source of truth:** enhanced stereo groups in the structure (ABS, OR, AND) from a V3000 molfile or CXSMILES. They are
part of the canonical CXSMILES and so of the RegistrationHash. Plain SMILES can't carry them.

**Stereo category:** derived from the structure, never typed in: `achiral`, `absolute`, `relative`, `racemic`,
`mixture`, `unknown`. Used for display and filtering, not for identity.

**Undefined stereo:** a potential stereocentre or stereo double bond that is unassigned and not in any stereo group
needs an explicit declaration, for the whole molecule or per element: `unknown`, `racemic` or `single isomer, unknown
configuration`. Without one, the submission is rejected with reason `undefined_stereo`. In bulk files, the declaration
is a column. Undefined E/Z geometry follows the same rule.

**Isomers that can't be drawn apart:** peaks from a chiral separation with unknown absolute configuration, atropisomers
and similar cases use the RegistrationHash escape layer with a required label (for example `enantiomer 1`).

**Enantiomeric excess and diastereomeric ratio** are batch properties, not identity.

**Redundant stereo:** if canonicalization removes stereo that doesn't matter (a meso compound, a non-stereogenic
centre), the submitted drawing is kept and the submission is flagged `stereo_simplified`.

## Alternatives considered

- **Treat unwedged centres as racemic**: common convention, but silently guesses.
- **Stereo as a separate field next to the structure**: easy to enter, but can disagree with the drawing.
- **Ignore stereo in identity, record it on the batch**: hides real differences between substances.

## Consequences

- `C[C@H](N)C(=O)O` (L-alanine), `C[C@@H](N)C(=O)O` (D-alanine), `C[C@H](N)C(=O)O |&1:1|` (racemic) and
  `C[C@H](N)C(=O)O |o1:1|` (one enantiomer, unknown which) are four compounds.
- `CC(N)C(=O)O` with no declaration is rejected; with declaration `unknown` it is a fifth compound.
- Peak 1 and peak 2 of a chiral separation, both drawn `|o1:1|`, are two compounds with escape labels
  `enantiomer 1` and `enantiomer 2`.
- A batch of L-alanine with 90% ee is still L-alanine.
- **To verify in S021:** that both parities of an all-centre AND group give the same hash, and how a flat drawing
  declared `racemic` is converted to an AND group. If RDKit can't make this canonical, S021 reports it and this ADR is
  revised before registration is built.
