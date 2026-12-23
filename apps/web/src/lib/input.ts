// Validates and normalizes the sign-up and sign-in bodies before Better Auth sees them. Only the listed fields are
// passed on, so a request can't set status, emailVerified, a role or anything else.
import { z } from "zod";

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
export const NAME_MAX = 100;

type Result<Body> = { ok: true; body: Body } | { ok: false; code: string; message: string };

const refuse = (code: string, message: string) => ({ ok: false, code, message }) as const;

const fields = (input: unknown): Record<string, unknown> =>
  typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};

const normalizeEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return z.email().safeParse(email).success ? email : null;
};

// Lengths are in Unicode code points, not UTF-16 units.
const codePoints = (value: string): number => [...value].length;

export const parseSignUp = (input: unknown): Result<{ name: string; email: string; password: string }> => {
  const { name, email, password } = fields(input);
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (trimmed === "" || codePoints(trimmed) > NAME_MAX) {
    return refuse("INVALID_NAME", `Enter a name of 1 to ${NAME_MAX} characters.`);
  }
  const normalized = normalizeEmail(email);
  if (!normalized) return refuse("INVALID_EMAIL", "Invalid email");
  if (typeof password !== "string" || codePoints(password) < PASSWORD_MIN) {
    return refuse("PASSWORD_TOO_SHORT", "Password too short");
  }
  if (codePoints(password) > PASSWORD_MAX) return refuse("PASSWORD_TOO_LONG", "Password too long");
  return { ok: true, body: { name: trimmed, email: normalized, password } };
};

export const parseSignIn = (input: unknown): Result<{ email: string; password: string }> => {
  const { email, password } = fields(input);
  const normalized = normalizeEmail(email);
  if (!normalized) return refuse("INVALID_EMAIL", "Invalid email");
  if (typeof password !== "string") return refuse("INVALID_EMAIL_OR_PASSWORD", "Invalid email or password");
  return { ok: true, body: { email: normalized, password } };
};
