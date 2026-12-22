# 0003: Salts and solvates

- Status: proposed
- Date: 2026-12-22

## Context

The same parent is made and sold as different salts and solvates, which differ in formula weight and behaviour.
Inventory needs the right formula weight to convert between mass and moles.

## Decision

**Hierarchy:** compound (parent) -> salt form -> batch -> container. Each batch belongs to exactly one salt form.

**Salt and solvent dictionary:** a curated table of counterions and solvents (HCl, TFA, mesylate, Na, H2O, ...), each
with a structure, formula weight and charge. Admins edit it. The seed list is in `tests/fixtures` and the first
migration.

**Detection:** after cleanup, each fragment that exactly matches a dictionary entry is a salt or solvent component. Its
count gives the stoichiometry. Fragments that are not in the dictionary are **not** stripped: they stay in the parent,
and the submission is flagged `unknown_fragment`.

**Declared vs drawn:** a chemist can draw the salt, declare it from the dictionary, or both. If both are given and they
disagree, the submission is rejected with a reason. Nothing is guessed.

**Choosing the parent:** if more than one fragment is left after stripping, the parent is all of them, flagged
`multi_component`. The user may explicitly choose which fragment is the parent, for example when the "salt" is the
substance of interest. The choice is stored and flagged `parent_chosen_by_user`.

**Stoichiometry:** an exact rational per component, stored as integer numerator and denominator, relative to one
parent. Examples: 2 (dihydrochloride), 1/2 (hemihydrate, hemisulfate), 7/10 (TFA by elemental analysis). A ratio may be
unknown; the form is then flagged `stoichiometry_unknown`.

**Salt-form identity:** parent compound plus the sorted set of (dictionary entry, ratio). A unique constraint on a
canonical key built from these enforces it. Free base or free acid (no components) and "salt unknown" are forms of
their own.

**Formula weight:** parent MW + sum of ratio x component MW. Null when any ratio is unknown or the salt is unknown;
molar amounts are then blocked for that form.

**Charge balance:** if the total charge of parent and components is not zero, the form is flagged `charge_imbalance`.
It is not rejected.

## Alternatives considered

- **Largest-fragment parent**: RDKit's default; guesses wrong for equal-sized fragments and for salts of interest.
- **Salt as part of compound identity**: every salt would be a separate compound, and their relationship would be lost.
- **Decimal stoichiometry**: can't represent 1/3 exactly.

## Consequences

- `[O-]C(=O)c1ccccc1.[Na+]` and `OC(=O)c1ccccc1` are the same compound (benzoic acid) with salt forms "Na, 1" and
  "free acid".
- Drawn `NCCN.Cl.Cl` with "HCl" declared: drawn and declared agree; ethylenediamine, salt form "HCl, 2".
- Drawn `NCCN.Cl` with "mesylate" declared: rejected, `declared_salt_mismatch`.
- `X.Cl.O` and `X.Cl` are different salt forms (hydrate vs anhydrate).
- A fragment like an unusual counterion not yet in the dictionary stays in the parent until an admin adds it; batches
  already registered are not reprocessed (ADR 0002).
