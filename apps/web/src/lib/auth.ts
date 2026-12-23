import { betterAuth } from "better-auth";
import { readConfig } from "./config";
import { getDb } from "./db";
import { hashPassword, verifyPassword } from "./password";
import { sendVerificationLink } from "./verification";

const DAY_SECONDS = 24 * 60 * 60;

const timestamps = { createdAt: "created_at", updatedAt: "updated_at" };

const createAuth = () => {
  const { baseUrl, secret } = readConfig();
  return betterAuth({
    // Always from configuration, never from the Host header.
    baseURL: baseUrl,
    secret,
    database: { db: getDb(), type: "postgres" },
    user: {
      fields: { emailVerified: "email_verified", ...timestamps },
      additionalFields: { status: { type: "string", required: false, input: false, defaultValue: "pending" } },
    },
    session: {
      fields: {
        userId: "user_id",
        expiresAt: "expires_at",
        ipAddress: "ip_address",
        userAgent: "user_agent",
        ...timestamps,
      },
      expiresIn: 7 * DAY_SECONDS,
      updateAge: DAY_SECONDS,
      cookieCache: { enabled: false },
    },
    account: {
      fields: {
        userId: "user_id",
        accountId: "account_id",
        providerId: "provider_id",
        accessToken: "access_token",
        refreshToken: "refresh_token",
        idToken: "id_token",
        accessTokenExpiresAt: "access_token_expires_at",
        refreshTokenExpiresAt: "refresh_token_expires_at",
        ...timestamps,
      },
    },
    verification: { fields: { expiresAt: "expires_at", ...timestamps } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      // Better Auth counts UTF-16 units, so lib/input.ts applies the real sign-up limits in code points and these are
      // switched off. A maximum would also make sign-in answer PASSWORD_TOO_LONG instead of the usual 401.
      minPasswordLength: 1,
      maxPasswordLength: Number.MAX_SAFE_INTEGER,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      // Better Auth's own token and URL are ignored; see lib/verification.ts.
      sendVerificationEmail: async ({ user }) => {
        try {
          await sendVerificationLink(user);
        } catch (error) {
          // The account exists and sign-up still succeeds (S010a-AC30).
          console.error("Failed to send the verification email:", error instanceof Error ? error.message : error);
        }
      },
    },
    // Rate limiting is S010b. Better Auth would otherwise turn its own on in production.
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: baseUrl.startsWith("https:"),
      disableCSRFCheck: false,
      disableOriginCheck: false,
    },
    telemetry: { enabled: false },
  });
};

let auth: ReturnType<typeof createAuth> | undefined;

export const getAuth = () => (auth ??= createAuth());
