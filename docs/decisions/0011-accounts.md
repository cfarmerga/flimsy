# 0011: Accounts

- Status: proposed
- Date: 2026-12-22

## Context

People sign in with email and password or with Google. Access must be controlled without manual account creation.

## Decision

- **Open sign-up, admin approval.** Anyone can create an account. New accounts are `pending` and have no access, not
  even viewing, until an admin approves them and assigns roles.
- **Email verification:** local accounts must verify their email before signing in. In development, email goes to
  Mailpit.
- **Google linking:** a Google account is linked to an existing local account only when both emails are verified and
  identical. Otherwise it is a separate account, also `pending`.
- **First admin:** seeded on first start from an environment variable. There is no admin sign-up page.
- **Deactivation:** users are deactivated, never deleted, because history refers to them. Deactivation ends their
  sessions immediately.

## Alternatives considered

- **Allowlist of emails and domains**: no approval queue, but needs updating for every new person.
- **Invite only**: more work for admins and needs an invitation flow.

## Consequences

- A new user signs up, verifies their email and sees "waiting for approval" until an admin approves them.
- `chem@example.org` signs up locally and verifies, then signs in with Google as `chem@example.org`: one account, two
  sign-in methods.
- Signing in with Google as `chem@gmail.com` creates a separate pending account.
- A deactivated user's open tab fails on its next request.
