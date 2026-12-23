-- migrate:up
-- Better Auth's tables (ADR 0001), with snake_case columns mapped in apps/web/src/lib/auth.ts.

CREATE TABLE "user" (
  id             text        PRIMARY KEY,
  name           text        NOT NULL,
  email          text        NOT NULL UNIQUE CHECK (email = lower(email)),
  email_verified boolean     NOT NULL DEFAULT false,
  image          text,
  status         text        NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'active', 'rejected', 'deactivated')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE session (
  id         text        PRIMARY KEY,
  user_id    text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  token      text        NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX session_user_id_idx ON session (user_id);

CREATE TABLE account (
  id                       text        PRIMARY KEY,
  user_id                  text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  account_id               text        NOT NULL,
  provider_id              text        NOT NULL,
  access_token             text,
  refresh_token            text,
  id_token                 text,
  access_token_expires_at  timestamptz,
  refresh_token_expires_at timestamptz,
  scope                    text,
  password                 text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, account_id)
);

CREATE INDEX account_user_id_idx ON account (user_id);

-- Better Auth's key-value table for short-lived values. S010a writes nothing here (email links use the table below), but
-- Better Auth checks at startup that it exists.
CREATE TABLE verification (
  id         text        PRIMARY KEY,
  identifier text        NOT NULL,
  value      text        NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX verification_identifier_idx ON verification (identifier);

-- One row per outstanding verification link. Only a hash of the token is stored.
CREATE TABLE email_verification_token (
  token_hash    text        PRIMARY KEY,
  user_id       text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  password_hash text        NOT NULL,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_verification_token_user_id_idx ON email_verification_token (user_id);

-- migrate:down
-- Forward-only (CLAUDE.md): no down migration.
