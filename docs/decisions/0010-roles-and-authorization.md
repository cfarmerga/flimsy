# 0010: Roles and authorization

- Status: accepted
- Date: 2026-12-22

## Context

Different people register, manage inventory or administer the system. Every action must be checked on the server.

## Decision

A user may hold several roles. Admin includes every permission.

| Action | Viewer | Chemist | Inventory manager | Admin |
|---|---|---|---|---|
| Search and view everything | ✓ | ✓ | ✓ | ✓ |
| Register (single and bulk) | | ✓ | | ✓ |
| Edit batch metadata | | own | | any |
| Create containers | | own batches | any | any |
| Check out, check in, adjust amount | | ✓ | ✓ | ✓ |
| Move, dispose, import containers, correct events | | | ✓ | ✓ |
| Edit the location tree | | | ✓ | ✓ |
| Supersede and move batches, merge and reopen compounds (ADR 0012) | | | | ✓ |
| Edit the container solvent list (ADR 0008) | | | | ✓ |
| Approve and reject users, manage roles, deactivate and reactivate users, set temporary passwords (ADR 0011) | | | | ✓ |

- **Server-side only:** every server action and route handler checks authentication and the required permission
  before doing anything. Roles are read from the database on each request, never cached in the session, so a revoked
  role stops working on the next request.
- **No one edits the salt dictionary in the app.** It changes only by migration (ADR 0003).
- **Pending, rejected and deactivated accounts have no permissions** (ADR 0011). The permission check also
  checks that the account is `active`, and that no forced password change is outstanding.
- **Role changes are recorded** with the acting admin and time, and never overwritten.
- **Attribution:** every write records the acting user and time from the server-side session, never from the request
  body.
- One permission check helper is used everywhere, and a test enumerates all server actions and route handlers to
  ensure each calls it.

## Alternatives considered

- **Single role per user**: forces a combined "chemist + inventory" role.
- **Roles in the session token**: cheaper per request, but revocation is delayed until the token expires.

## Consequences

- A chemist can register a compound and create a container for their own batch, but not move someone else's container
  to another freezer.
- An admin removes the chemist role from a user; their next registration attempt fails with `forbidden`, even in a
  tab that was already open.
