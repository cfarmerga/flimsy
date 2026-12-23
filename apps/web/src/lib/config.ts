// Server configuration from the environment. Outside production every value has a development default that matches
// compose.yaml; in production the URL, secret and database must be set.
export type Config = {
  baseUrl: string;
  secret: string;
  databaseUrl: string;
  smtp: { host: string; port: number };
  mailFrom: string;
  verifyTtlSeconds: number;
};

type Env = Record<string, string | undefined>;

// Not a secret: it only signs cookies on a developer's machine, and production refuses to start without its own.
const DEVELOPMENT_SECRET = "flimsy-development-only-not-a-secret";

const required = (env: Env, name: string, developmentDefault: string): string => {
  const value = env[name];
  if (value) return value;
  if (env.NODE_ENV === "production") throw new Error(`${name} must be set in production.`);
  return developmentDefault;
};

const positiveInteger = (env: Env, name: string, fallback: number): number => {
  const value = env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${name} must be a positive whole number.`);
  return parsed;
};

export const readConfig = (env: Env = process.env): Config => ({
  baseUrl: new URL(required(env, "BETTER_AUTH_URL", "http://localhost:3000")).origin,
  secret: required(env, "BETTER_AUTH_SECRET", DEVELOPMENT_SECRET),
  databaseUrl: required(env, "DATABASE_URL", "postgres://flimsy:flimsy-dev@localhost:5432/flimsy"),
  smtp: { host: env.SMTP_HOST || "localhost", port: positiveInteger(env, "SMTP_PORT", 1025) },
  mailFrom: env.FLIMSY_MAIL_FROM || "Flimsy <no-reply@flimsy.localhost>",
  verifyTtlSeconds: positiveInteger(env, "FLIMSY_VERIFY_TTL_SECONDS", 86_400),
});
