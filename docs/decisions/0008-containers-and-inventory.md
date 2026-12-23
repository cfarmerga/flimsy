# 0008: Containers and inventory

- Status: proposed
- Date: 2026-12-22

## Context

Physical material sits in tubes, vials and plate wells, gets used, moved, split and thrown away. Amounts are
measured imperfectly. History must be complete and trustworthy.

## Decision

**A container** is one physical vessel holding material from exactly one batch. A plate is a location (ADR 0009); each
well is a container.

**Physical state and amounts:**

| State | Amount | Also required |
|---|---|---|
| Solid | mass | |
| Neat liquid | volume or mass | |
| Solution | volume | concentration, solvent |

- Units from a fixed list. Mass: µg, mg, g. Volume: µL, mL, L. Concentration: µM, mM, M, mg/mL.
- Each amount stores the value exactly as entered with its unit, and a value normalized to a base unit (g, L, mol/L)
  for calculations. Exact decimals (`numeric`), never floating point.
- Solvents come from a list of names (DMSO, water, ...) that admins edit in the app. It is separate from the salt
  and solvent dictionary (ADR 0003) and never affects identity.
- Molar conversions use the batch formula weight if there is one, otherwise the salt form's, and are blocked when
  there is neither (ADRs 0003, 0005).

**Events:** every change is an event, appended and never edited: `created`, `moved`, `checked_out`, `checked_in`,
`amount_adjusted` (with reason: used, spilled, recount, other), `aliquoted` (creates linked child containers, with an
event on parent and children), `batch_reassigned` (after a superseded or moved batch, ADRs 0005, 0012), `disposed`,
`corrected` (reverses an earlier event by reference). The event log is the source of truth. A current-state table is
updated in the same transaction as each event.

**Rules:**

- An adjustment may take an amount **below zero**, because measured volumes are noisy. The container then carries a
  `negative_amount` warning, shown wherever it appears, until a later event brings it to zero or above.
- Reaching zero does not dispose a container.
- Disposal is final. Disposed containers stay searchable behind a filter.
- A container can't be created or imported against a superseded batch: `batch_superseded`, naming the batch that
  replaced it.
- A `batch_reassigned` event can't be reversed with `corrected`; only another batch move by an admin changes it back
  (ADR 0012).
- Every change carries the version it was based on. A stale change is rejected and must be retried.

**Check-out:** to a person. While checked out, location shows "with <user>"; the last storage location is remembered for
check-in.

## Alternatives considered

- **Mutable amount column only**: loses history.
- **Event log without a current-state table**: correct, but every list and search would have to replay events.
- **Block negative amounts**: forces fake recounts when a pipetted volume is slightly off.

## Consequences

- A 1.000 mL DMSO solution at 10 mM, after using 1.050 mL, shows -0.050 mL with a `negative_amount` warning.
- Entering "5 mg" stores `5` `mg` and `0.005` g; it is displayed as 5 mg.
- Aliquoting 10 × 50 µL from a 1 mL tube creates 10 child containers, each pointing to the parent, and one event on
  each.
- Two people adjust the same tube at the same time; the second gets a conflict and sees the first one's change.
