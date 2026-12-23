# 0011: Accounts

- Status: accepted
- Date: 2026-12-22

## Context

People sign in with email and password or with Google. Access must be controlled without manual account creation.

## Decision

- **Open sign-up, admin approval.** Anyone can create an account. New accounts are `pending` and have no access, not
  even viewing, until an admin approves them.
- **Account states:** `pending`, `active`, `rejected`, `deactivated`. Only `active` accounts have access.
- **Approval** requires choosing at least one role. Viewer is pre-selected as a suggestion. Admins see a pending-count
  badge in the navigation and an approval queue. No email is sent to admins or to the user.
- **Rejection:** an admin can reject a pending account. A rejected account cannot sign in, and its email cannot sign up
  again until an admin reverses the rejection, which returns the account to `pending`.
- **Email verification:** local accounts must verify their email before signing in. In development, email goes to
  Mailpit.
- **Google linking:** a Google account is linked to an existing local account only when both emails are verified and
  identical. Otherwise it is a separate account, also `pending`.
- **Existing email:** local sign-up with an email that already has an account, local or Google, is refused without
  saying so on screen. The page shows the usual "check your email" message, and the email tells the owner the account
  exists and how to sign in. Google-only accounts never get a password.
- **First admin:** set `FLIMSY_ADMIN_EMAIL`. While no active admin exists, the account that verifies that email (by
  local verification or by Google's verified email) is approved with the admin role. Once an active admin exists, the
  variable has no effect. There is no admin sign-up page, and no password is ever stored in configuration.
- **Password reset is admin-only.** There is no self-service "forgot password". An admin sets a temporary password
  for a local account. This ends the user's sessions, and the user must choose a new password at their next sign-in
  before doing anything else.
- **Passwords:** at least 12 characters, no composition rules (NIST SP 800-63B). Sign-in is rate-limited per IP and
  per email. Sign-up and resending the verification email are also rate-limited per IP and per address, so the app
  can't be used to flood someone's inbox. Thresholds are in the S010b spec.
- **Sessions** last 7 days and are extended on use. Signing out ends only the current session.
- **Deactivation:** users are deactivated, never deleted, because history refers to them. Deactivation ends their
  sessions immediately. An admin can reactivate a user, who keeps their previous roles.
- **Last admin:** removing the admin role from the last active admin, or deactivating them, is refused with
  `last_admin`. The check and the change happen in one transaction.

## Alternatives considered

- **Allowlist of emails and domains**: no approval queue, but needs updating for every new person.
- **Invite only**: more work for admins and needs an invitation flow.
- **Seeding the admin's email and password from the environment**: works without email, but leaves a password in
  `.env` that may never be changed.
- **Self-service password reset by email**: less admin work, but a reset link is another way into an account.
- **Telling the user an email is already registered**: friendlier, but reveals which emails have accounts.

## Consequences

- A new user signs up, verifies their email and sees "waiting for approval" until an admin approves them.
- `chem@example.org` signs up locally and verifies, then signs in with Google as `chem@example.org`: one account, two
  sign-in methods.
- Signing in with Google as `chem@gmail.com` creates a separate pending account.
- Someone who signed in with Google as `chem@example.org` and then tries local sign-up with that email sees "check your
  email". The email tells them to sign in with Google.
- With `FLIMSY_ADMIN_EMAIL=admin@example.org` and an empty database, the first person to verify `admin@example.org`
  becomes admin. A second person who later sets the same variable on the same database gains nothing.
- A chemist forgets their password and asks an admin, who sets a temporary one. The chemist signs in and must change
  it first.
- The only admin tries to deactivate themselves and gets `last_admin`.
- A deactivated user's open tab fails on its next request.
