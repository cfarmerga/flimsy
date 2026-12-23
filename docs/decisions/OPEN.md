# Open decisions

The decisions so far are ADRs 0001-0012. ADRs 0001-0005, 0007, 0010 and 0011 are accepted; accept or revise the rest
before S010. Decided in ADRs since the last review: the cartridge image (0001), the seed lists (0003, 0008), moving
batches and merging compounds (0012), and deferring re-keying with a single rules version (0002).

Still open:

1. **RDKit behaviour the identity model relies on** (ADRs 0002, 0004): enhanced stereo canonicalization (group
   numbering, AND and OR parity, single-centre OR vs ABS, mixed ABS+AND, meso drawn with groups, pseudoasymmetric
   centres), the racemic test on atropine, how a flat drawing declared `racemic` becomes an AND group, axial stereo
   perception, the V2000 chiral flag, data S-groups in the hash, the uncharger on betaine, and whether the tautomer
   layer drops isotopes and covers C-H shifts. Verified in S021; the full list is in ADR 0004. ADR 0004 was accepted
   before S021: if a check fails, S021 reports it and a new ADR revises 0004 before registration is built.
2. **Re-keying under a new rules version** (ADRs 0002, 0003, 0012): deferred until the first change is needed (an
   RDKit upgrade, a dictionary change that can change a parent, or a standardization rules change). The design needs
   version states and a cutover, keying existing compounds under the new version, recording collisions and failures,
   comparing against first submissions, and resolving collisions by merging (ADR 0012). v1 runs on one rules version.

## Minor issues left for later

Found in the final review of ADRs 0002-0007 and accepted as minor for a demonstration system. Settle each in the spec
of the slice that builds it, or in a later ADR.

- **Idempotency** (0002, 0005): store only final results and final rejections under an idempotency key, never a
  prompt; the client sends a new key after the user edits a submission.
- **Bulk commit** (0007): name `valid with flags` and decided `needs decision` rows as committed, and treat an
  undecided or skipped `row:n` target as failed for `depends_on_row_failed`.
- **New salt form of an existing compound** (0005): say whether a certain compound match with a new salt form prompts.
- **Lock timing** (0004): take the `isomer` sequence number and make the second chem service call before the
  transaction, so the matching lock isn't held across an HTTP call.
- **Candidate cards** (0002, 0004): show where each candidate's batches came from (vendor, separation and peak). A peak
  whose first batch was added to a plain OR compound has no `peak` value there, so its later batches are asked again.
- **Salt declaration friction** (0003): prefill drawn components into the declaration; point a declared "TFA, 2" to
  batch stoichiometry instead of quietly using `?`; say how Karl Fischer water applies to an anhydrous salt form (a
  solvent in batch stoichiometry, or a batch formula weight); flag declared counts that make no sense on an uncharged
  parent (benzoic acid "Na, 3").
- **HCl drawn neutral beside a charged amine** (0003): `[NH3+]CCc1ccccc1.Cl` is either `charge_imbalance` or
  `counterion_missing`; say which. Visible either way.
- **Separation conflicts** (0004): an OR drawing with a separation and peak whose structure differs from the existing
  `peak` compound hits `UNIQUE (separation_id, ordinal)` as a hard error; give it a readable reason.
- **Possible cuts for a demo** (0003): dictionary versions within a lineage; the prompt when a new salt form differs
  from an existing one only in ratio. (The rules version states were cut in ADR 0002.)
- **Consequences to add** (0003, 0004): a single deuterium that creates a stereocentre (CH2 to CHD) needs a stereo
  declaration; NaCl registers as HCl with "Na, 1" (reagents are out of scope).
