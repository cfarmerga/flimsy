# 0009: Locations

- Status: proposed
- Date: 2026-12-22

## Context

Storage varies: some freezers have shelves and racks, some fridges don't. Boxes and plates have numbered positions.

## Decision

- **A generic tree** of typed nodes: `site`, `room`, `freezer`, `fridge`, `cabinet`, `shelf`, `rack`, `box`, `plate`.
  Any type can sit under any other, except that `plate` and `box` can't contain other locations.
- **Grid positions:** boxes and plates may have a grid (rows x columns, e.g. 8 x 12 gives A1-H12). At most one
  container per position, enforced by a unique constraint on current state.
- A location's **path** (e.g. `Site A / Lab 2 / Freezer 1 / Shelf 3 / Box 7`) is used in display, search and CSV import.
- Admins and inventory managers edit the tree. A location holding containers, directly or below it, can't be deleted;
  it can be marked inactive.
- Moving a location (for example a box to another shelf) moves its containers with it and records one event per
  container.

## Alternatives considered

- **Fixed hierarchy** (site, room, freezer, shelf, box, well): simpler queries, but breaks on the first fridge without
  shelves.

## Consequences

- `Site A / Lab 2 / Fridge 1 / Box 3` is valid without a shelf.
- Putting two containers in Box 3 position A1 fails with `position_occupied`.
- Moving Box 3 to Fridge 2 records a `moved` event for each of its 40 containers.
