import { mkdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const shortTtlPort = 3101;
const noSmtpPort = 3102;
const logDir = "tests/.server-logs";

// The no-SMTP server writes its output here, and its test reads it.
mkdirSync(logDir, { recursive: true });

// The three servers serve one production build (`pnpm test:acceptance` builds first): several `next dev` processes
// can't share an app directory.
const server = (serverPort: number, env: Record<string, string> = {}, redirect = "") => ({
  command: `pnpm --filter web exec next start --port ${serverPort}${redirect}`,
  url: `http://localhost:${serverPort}`,
  reuseExistingServer: false,
  timeout: 120_000,
  env: {
    BETTER_AUTH_URL: `http://localhost:${serverPort}`,
    // A test value, not a secret.
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "flimsy-acceptance-tests-not-a-secret",
    DATABASE_URL: process.env.DATABASE_URL ?? "postgres://flimsy:flimsy-dev@localhost:5432/flimsy",
    SMTP_HOST: "localhost",
    SMTP_PORT: "1025",
    FLIMSY_VERIFY_TTL_SECONDS: "86400",
    ...env,
  },
});

export default defineConfig({
  testDir: "tests/acceptance",
  // Every test empties the shared database and inbox.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    server(port),
    server(shortTtlPort, { FLIMSY_VERIFY_TTL_SECONDS: "2" }),
    // Port 1 has no SMTP server.
    server(noSmtpPort, { SMTP_PORT: "1" }, ` > ${logDir}/no-smtp.log 2>&1`),
  ],
});
