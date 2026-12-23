// Flimsy's own verification links, instead of Better Auth's stateless ones: each works once, stops working when the
// account is verified, and carries (server-side) the password hash of the sign-up that sent it.
import { createHash, randomBytes } from "node:crypto";
import { sql } from "kysely";
import { readConfig } from "./config";
import { getDb } from "./db";
import { sendVerificationMail } from "./mail";

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

export const sendVerificationLink = async (user: { id: string; email: string }): Promise<void> => {
  const { baseUrl, verifyTtlSeconds } = readConfig();
  const db = getDb();
  const { password } = await db
    .selectFrom("account")
    .select("password")
    .where("user_id", "=", user.id)
    .where("provider_id", "=", "credential")
    .executeTakeFirstOrThrow();
  if (!password) throw new Error("The account has no password.");

  const token = randomBytes(32).toString("base64url");
  await db
    .insertInto("email_verification_token")
    .values({
      token_hash: hashToken(token),
      user_id: user.id,
      password_hash: password,
      expires_at: sql<Date>`now() + make_interval(secs => ${verifyTtlSeconds})`,
    })
    .execute();

  await sendVerificationMail(user.email, `${baseUrl}/api/auth/verify-email?token=${token}`);
};

// True if this call verified the account. Of concurrent calls for one account, the row lock taken by the update lets
// exactly one through; the others then see email_verified and change nothing.
export const consumeVerificationToken = (token: string): Promise<boolean> =>
  getDb()
    .transaction()
    .execute(async (trx) => {
      const link = await trx
        .selectFrom("email_verification_token")
        .select(["user_id", "password_hash"])
        .where("token_hash", "=", hashToken(token))
        .where("expires_at", ">", sql<Date>`now()`)
        .executeTakeFirst();
      if (!link) return false;

      const verified = await trx
        .updateTable("user")
        .set({ email_verified: true, updated_at: new Date() })
        .where("id", "=", link.user_id)
        .where("email_verified", "=", false)
        .returning("id")
        .executeTakeFirst();
      if (!verified) return false;

      await trx
        .updateTable("account")
        .set({ password: link.password_hash, updated_at: new Date() })
        .where("user_id", "=", link.user_id)
        .where("provider_id", "=", "credential")
        .execute();
      await trx.deleteFrom("email_verification_token").where("user_id", "=", link.user_id).execute();
      return true;
    });
