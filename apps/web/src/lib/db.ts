import { Kysely, PostgresDialect } from "kysely";
import type { ColumnType, Generated } from "kysely";
import { Pool } from "pg";
import { readConfig } from "./config";

type Timestamp = ColumnType<Date, Date | undefined, Date>;

// Only the columns Flimsy's own queries use. The full tables are in db/migrations.
export type Database = {
  user: { id: string; email: string; email_verified: boolean; updated_at: Timestamp };
  account: { user_id: string; provider_id: string; password: string | null; updated_at: Timestamp };
  email_verification_token: {
    token_hash: string;
    user_id: string;
    password_hash: string;
    expires_at: Timestamp;
    created_at: Generated<Date>;
  };
};

let db: Kysely<Database> | undefined;

// Created on first use, so `next build` needs no configuration.
export const getDb = (): Kysely<Database> =>
  (db ??= new Kysely<Database>({
    dialect: new PostgresDialect({ pool: new Pool({ connectionString: readConfig().databaseUrl }) }),
  }));
