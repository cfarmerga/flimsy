// CI step: lists protected changes between the base branch and HEAD.
// Usage: node scripts/flag-protected-paths.mts <base-ref>
// Prints GitHub warning annotations and writes the list to $GITHUB_OUTPUT as `flagged`. Never fails the build.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { flaggedPaths, parseNameStatus } from "./protected-paths.mts";

const base = process.argv[2];
if (!base) {
  console.error("Usage: node scripts/flag-protected-paths.mts <base-ref>");
  process.exit(1);
}

const diff = execFileSync("git", ["diff", "--name-status", "--no-renames", `${base}...HEAD`], { encoding: "utf8" });
const flagged = flaggedPaths(parseNameStatus(diff));

flagged.forEach((path) => console.log(`::warning title=Protected path::${path} changed; needs Chris's review`));
console.log(flagged.length === 0 ? "No protected paths changed." : `${flagged.length} protected path(s) changed.`);

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `flagged=${flagged.length > 0}\n`);
}
if (process.env.GITHUB_STEP_SUMMARY && flagged.length > 0) {
  const lines = ["### Protected paths changed", "", ...flagged.map((path) => `- \`${path}\``), ""];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
}
