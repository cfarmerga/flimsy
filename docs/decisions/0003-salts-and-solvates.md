# 0003: Salts and solvates

- Status: accepted
- Date: 2026-12-22

## Context

The same parent is made and sold as different salts and solvates, which differ in formula weight and behaviour.
Inventory needs the right formula weight to convert between mass and moles. Stoichiometry varies from batch to batch,
and some counterions (choline, lysine) are also substances in their own right.

## Decision

**Hierarchy:** compound (parent) -> salt form -> batch -> container. Each batch belongs to exactly one salt form.

**Salt and solvent dictionary:** a curated table of counterions and solvents. Each entry has a structure, a kind and
two flags, `can_be_parent` and `nominal_ratio_unknown`. The kind is one of: an ion (metal cations, quaternary
cations, hydroxide), with its charge; an acid, with its number of acidic protons (HCl 1, sulfuric acid 2); a base,
with its number of basic sites (ammonia 1); or a neutral solvent. An entry that also forms salts (pyridine,
triethylamine, acetic acid) is an acid or a base, never a solvent. The seed list is in `tests/fixtures` and the first
migration; the chem service reads the dictionary from the database (ADR 0002). It has about 40 entries: about 30 of
the most common pharmaceutical counterions (Stahl and Wermuth), including the `can_be_parent` bases and TFA, and
about 10 crystal solvents. It is drafted in S022 and reviewed by Chris. The list of solvents for solutions in
containers (ADR 0008) is a separate list of names, not part of this dictionary.

- `can_be_parent` is set for L-lysine, L-arginine, glycine, choline, meglumine, tromethamine, ethanolamine and
  diethanolamine.
- `nominal_ratio_unknown` is set for entries whose amount is set by purification rather than chemistry, such as TFA
  and formic acid. Their ratio in the salt form is always `?`.
- **One entry per acid or base:** each is one entry in its neutral form (sulfuric acid, phosphoric acid, ammonia), and
  the ratio carries hemi, mono or bis. There are no separate entries for other protonation states (hydrogen sulfate,
  dihydrogen phosphate, ammonium). A seed test checks that no two entries differ only by protons, except water and
  hydroxide.
- **Stereo:** chiral counterions are separate entries with their stereo (L-, D- and rac-tartrate,
  (1S)-camphorsulfonate). Every counterion with stereo or E/Z geometry also has a "stereo unspecified" entry for a
  flat drawing, and a match to that entry is flagged `counterion_stereo_unspecified`. Fumaric and maleic acid are
  separate entries, and a flat `OC(=O)C=CC(=O)O` matches "butenedioic acid, geometry unspecified", flagged.
- **Lineage and versions:** each entry belongs to a lineage. A correction that doesn't touch the structure (its name)
  is a new version in the same lineage. A change of structure, stereo or charge starts a new lineage, and the old one
  is retired. Salt-form components reference the lineage.
- **Changes only by migration in v1:** there is no admin editing screen. A change that can change a parent (adding or
  retiring an entry, a new lineage, `can_be_parent`) is a new `rules_version` (ADR 0002), and so waits for re-keying
  to be designed. Name corrections don't change the `rules_version`.

**Detection:** after cleanup, each fragment is compared with the dictionary, with stereo kept:

1. A fragment identical to an entry, including its charge state, matches that entry.
2. Otherwise, a fragment that differs from exactly one entry only by added or removed protons matches it (`Cl`,
   `[Cl-]` and `[H+].[Cl-]` all match HCl; `OS(=O)(=O)[O-]` matches sulfuric acid; `[NH4+]` matches ammonia).
3. Otherwise, or when step 2 finds more than one entry, the fragment is not a component and is flagged
   `unknown_fragment`.

`[OH-]` matches hydroxide in step 1, so it is never read as water. A fragment that matches a dictionary entry takes
that entry's stereo; the undefined-stereo check (ADR 0004) runs on the parent only.

**Choosing the parent:** deterministic, never chosen by the user.

1. Fragments are grouped when they are identical after each is neutralized on its own (so `CCN(CC)CC` and
   `CC[NH+](CC)CC` are one group), and each group is counted.
2. Two fragments that differ only in stereo (`C[C@H](N)C(=O)O.C[C@@H](N)C(=O)O`) are rejected with
   `draw_as_and_group`: a racemate is drawn with an AND group (ADR 0004).
3. If exactly one group is not a dictionary component, it is the parent. Component counts are divided by its count
   (`X.X.OS(=O)(=O)O` is X with sulfuric acid 1/2).
4. If more than one group is not a component, the parent is all of them, flagged `multi_component`. The parent counts
   and the component counts are all divided by the greatest common divisor of the parent counts, so `X.X.Y.Y.Cl.Cl` is
   the parent `X.Y` with "HCl, 1", while a 2:1 co-crystal `X.X.Y` stays different from a 1:1 one.
5. If every group is a component: with one group, it is the parent, with no flag (HCl alone is HCl). Otherwise ion
   entries, ammonia and neutral solvents without `can_be_parent` are set aside, since they are never the parent while
   another group remains (choline, an ion with `can_be_parent`, stays). Solvents are not set aside if that would leave
   no group. If one group is left, it is the parent (sodium benzoate is benzoic acid with "Na, 1"). If more are left,
   the one group whose entry has `can_be_parent` is the parent. With none or more than one, the whole structure is
   the parent, flagged `multi_component`.

**Unknown fragments:** in single registration, a submission with `unknown_fragment` needs explicit confirmation
(flag `unknown_fragment_confirmed`) before it registers as `multi_component`. Bulk handling is in ADR 0007.

**Declared vs drawn:** a chemist can draw the salt, declare it from the dictionary, or both.

- A component that is both drawn and declared must agree in entry and ratio; otherwise the submission is rejected with
  `declared_salt_mismatch`. A declared ratio `?` agrees with any drawn ratio, and the drawn ratio is used, except for
  entries with `nominal_ratio_unknown`, which are always `?`.
- A declared component that isn't drawn (typically water) is added to the salt form.
- A drawn counterion that isn't declared, when other components are declared, is a mismatch.
- A drawn protonated parent with no drawn counterion plus a declared HCl is consistent.

**Charge balance:** checked on the charges as drawn (ADR 0002 step 1). Drawn fragments count with their drawn
charges. A declared component that isn't drawn counts only when the parent is drawn charged, and then it can balance
any amount from ratio x 1 to ratio x its proton count (acids and bases) or exactly ratio x its charge (ions); neutral
solvents balance nothing. If no allowed amount brings the total to zero, the form is flagged `charge_imbalance`. With a
`?` ratio the balance isn't checked. Charge imbalance is never by itself a reason to reject.

**Charged parent without a counterion:** a parent whose net charge **as drawn** is not zero, with no drawn or declared
component that can balance it:

- with no components at all (`[NH3+]CCc1ccccc1`), gets salt form "salt unknown", flagged `charge_imbalance`;
- with only neutral components, drawn or declared (a hydrate), is rejected with `counterion_missing`: the chemist
  declares the counterion, or "salt unknown" with no other components.

Zwitterions and nitro groups have net charge zero and are not affected.

**Stoichiometry:** an exact rational per component, stored as integer numerator and denominator relative to one
parent, with `CHECK ((num IS NULL AND den IS NULL) OR (num > 0 AND den > 0))`; null means `?`. Salt-form identity uses
the **nominal** ratio (2 for a dihydrochloride, 1/2 for a hemihydrate), or `?` when it isn't known.

**Batch stoichiometry belongs to the batch.** A ratio for one batch, such as TFA 7/10 by elemental analysis or water
by Karl Fischer, is stored on the batch with its method and never creates a new salt form (ADR 0005). The method may
be `assumed`, entered explicitly by the chemist and flagged, so a "TFA, ?" batch can still get a formula weight
without declaring a false nominal ratio.

**Salt-form identity:** parent compound plus the sorted set of (dictionary lineage, nominal ratio). One SQL function
builds the canonical key from the parent id and the component list, passed to it as an array:
`<parent id>|<lineage id>:<num>/<den>;...`, sorted by lineage id, ratios reduced by their greatest common divisor, `?`
for an unknown ratio and a reserved token for "salt unknown". The key is stored `NOT NULL` with a unique constraint,
and a `CHECK` enforces its format. Free base or free acid (no components) and "salt unknown" are forms of their own.
"TFA, ?" and "salt unknown" are different forms. When a new form differs from an existing one of the same parent only
in ratio, registration shows the existing forms first; no reason is needed.

**Formula and formula weight:** computed by the chem service when the salt form is created, by assembling a
charge-balanced salt. It starts from the standardized parent and ratio x each component in its dictionary form (acids,
bases and solvents neutral; metal cations, quaternary cations and hydroxide as their ions). If the total charge is
positive, protons are removed until it is zero, first from acid components (at most their acidic proton count) and
then from the parent; if it is negative, protons are added to the parent. The formula weight is that of the assembled
formula, **per mole of parent**, using the atomic weights of the pinned RDKit. The formula is also stored scaled to the
smallest whole numbers, with its multiplier, because suppliers quote weights per formula unit. The formula and weight
are stored on the salt form, and both are null when any ratio is `?` or the salt is unknown. A batch formula weight
from batch stoichiometry is computed the same way, with the batch's ratios in place of the salt form's. Molar amounts
use the batch formula weight if there is one, otherwise the salt form's; with neither they are blocked. Each batch
keeps a snapshot of the formula weight it used.

**Stereo across the salt:** a stereo group that spans parent and counterion is rejected with `stereo_spans_salt`,
because stripping would lose it.

## Alternatives considered

- **Largest-fragment parent**: RDKit's default; guesses wrong for equal-sized fragments and for salts of interest.
- **User-chosen parent**: two users could register one drawing as two compounds, which breaks idempotency.
- **Salt as part of compound identity**: every salt would be a separate compound, and their relationship would be lost.
- **Batch ratio in salt-form identity**: every batch with a new elemental analysis would become a new salt form.
- **Salt-form key on entry id**: a corrected entry would get a new id and duplicate every salt form using it.
- **Admin dictionary editing in v1**: each edit can change parents, which needs re-keying and a merge (ADR 0002).
- **Matching on protons first**: `[OH-]` would match water.
- **Entries for each protonation state of an acid or base**: one salt drawn two ways would give two salt forms, and
  the neutral form would match neither.
- **Formula weight as parent MW plus component MWs**: counts a hydrogen twice for every metal or quaternary cation
  (sodium benzoate would be 145.11 instead of 144.10).
- **Declared `?` always wins over the drawn count**: loses real information, such as a drawn dihydrochloride.
- **Declared components always count as balancing**: a charged amine with only water declared would pass as a free-base
  hydrate.
- **Decimal stoichiometry**: can't represent 1/3 exactly.

## Consequences

- `[O-]C(=O)c1ccccc1.[Na+]` and `OC(=O)c1ccccc1` are the same compound (benzoic acid) with salt forms "Na, 1" and
  "free acid". The drawn charges balance, so sodium benzoate is not flagged. Its formula weight is 144.10.
- Choline chloride is choline with "HCl, 1", formula weight 139.62 (the HCl loses its proton). Calcium succinate is
  succinic acid with "Ca, 1", formula weight 156.15 (the parent loses two). Tetrabutylammonium hydroxide is 259.47
  (already balanced). An amine hydrochloride is amine plus HCl, unchanged.
- Drawn `NCCN.Cl.Cl` with "HCl" declared: ethylenediamine, salt form "HCl, 2". `NCCN.[Cl-].[Cl-]` gives the same, and
  so does a declaration of "HCl, ?".
- Drawn `NCCN.Cl` with "mesylate" declared, or with "HCl, 2" declared: rejected, `declared_salt_mismatch`.
- Drawn `[NH3+]CC[NH3+]` with "HCl, 1" declared: flagged `charge_imbalance` (+1).
- Drawn `X.Cl` with "HCl, 1; water, 1/2" declared: salt form "HCl, 1; water, 1/2".
- Drawn `[NH3+]CCc1ccccc1` with only "water, 1" declared, or drawn `[NH3+]CCc1ccccc1.O`: rejected,
  `counterion_missing`.
- `X.Cl.O` and `X.Cl` are different salt forms (hydrate vs anhydrate).
- Clopidogrel drawn with `OS(=O)(=O)O` or with `OS(=O)(=O)[O-]` is clopidogrel with salt form "sulfuric acid, 1".
- Triethylamine drawn `CCN(CC)CC.CC[NH+](CC)CC.OS(=O)(=O)[O-]` is triethylamine with "sulfuric acid, 1/2".
- Ammonium benzoate drawn `N.OC(=O)c1ccccc1` or `[NH4+].[O-]C(=O)c1ccccc1` is benzoic acid with "ammonia, 1".
- A prep-HPLC product drawn with one TFA, `CN1CCN(c2ccccc2)CC1.OC(=O)C(F)(F)F`, or with no TFA drawn and "TFA"
  declared, is salt form "TFA, ?" either way. Three batches at 0.7 (elemental analysis), 0.85 (NMR) and 1 (assumed,
  flagged) TFA are three batches of that one salt form, each with its own formula weight.
- Esomeprazole magnesium (two parents, one Mg) is esomeprazole with salt form "Mg, 1/2". Its formula weight is
  356.56 per mole of esomeprazole; the stored formula is (C17H18N3O3S)2Mg, multiplier 2, which is 713.12 per formula
  unit. Formula weights in these examples are to within 0.01.
- Sodium acetate trihydrate `CC(=O)[O-].[Na+].O.O.O` is acetic acid with "Na, 1; water, 3", formula weight 136.08,
  and monosodium glutamate monohydrate is L-glutamic acid with "Na, 1; water, 1": the same compounds as their
  anhydrous forms. `CCO.CC(=O)O` is acetic acid with "ethanol, 1"; `CS(C)=O.O` is `multi_component`.
- Sodium acetate, monosodium glutamate and ammonium benzoate are acetic acid, L-glutamic acid and benzoic acid with
  salt forms "Na, 1", "Na, 1" and "ammonia, 1", even though both parts are dictionary entries.
- Free base drawn with "HCl, 1" declared, or benzoic acid drawn with "Na, 1" declared, is not flagged: the parent is
  drawn uncharged. Clopidogrel drawn protonated with "sulfuric acid, 1" declared balances.
- Tetrabutylammonium hydroxide is tetrabutylammonium with salt form "hydroxide, 1", not a hydrate.
- Choline chloride, choline bromide and choline sulfate are one compound, choline, with salt forms "HCl, 1", "HBr, 1"
  and "sulfuric acid, 1/2". L-lysine hydrochloride is L-lysine with "HCl, 1".
- L-lysine L-glutamate, with L-glutamic acid in the dictionary but not `can_be_parent`, is L-lysine with salt form
  "L-glutamic acid, 1". Without the glutamic acid entry, L-glutamic acid would be the parent, with "L-lysine, 1".
- HCl or acetic acid registered on its own is that compound, with no flag.
- Phenethylamine drawn `[NH3+]CCc1ccccc1` with nothing else is salt form "salt unknown". Glycine drawn as its
  zwitterion `[NH3+]CC(=O)[O-]` and nitrobenzene `O=[N+]([O-])c1ccccc1` are not.
- `C[C@H](N)C(=O)O.C[C@@H](N)C(=O)O` is rejected with `draw_as_and_group`.
- Flat tartrate drawn with a parent matches "tartrate, stereo unspecified" and is flagged
  `counterion_stereo_unspecified`. A partly wedged tartrate matches no entry and is an `unknown_fragment`.
- Dimenhydrinate (diphenhydramine and 8-chlorotheophylline, neither in the dictionary) needs confirmation of the
  unknown fragment, then is one `multi_component` compound.
- Chloral hydrate drawn `ClC(Cl)(Cl)C=O.O` (chloral, hydrate 1) and drawn `OC(O)C(Cl)(Cl)Cl` are two compounds. This is
  a known limit.
- Known limit: which fragment is the parent is set by dictionary policy, not chemistry. A counterion missing from the
  dictionary makes `multi_component` compounds that would collide with the free parent once the counterion is added,
  which is why dictionary changes wait for re-keying (ADR 0002).
