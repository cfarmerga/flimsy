// Stop / SubagentStop hook: Claude can't finish while checks fail.
// Does nothing until package.json defines the script. "--acceptance" also runs acceptance tests.
// A reply whose last line starts with "BLOCKED:" is let through.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const acceptance = process.argv.includes("--acceptance");
const input = JSON.parse(readFileSync(0, "utf8"));

const lastLine = String(input.last_assistant_message ?? "").trim().split("\n").at(-1) ?? "";
if (/^[*`]*BLOCKED:/.test(lastLine)) process.exit(0);

const packageFile = join(root, "package.json");
const scripts: Record<string, string> = existsSync(packageFile)
  ? (JSON.parse(readFileSync(packageFile, "utf8")).scripts ?? {})
  : {};

const run = (command: string): string =>
  execSync(command, { cwd: root, encoding: "utf8", stdio: "pipe", maxBuffer: 50 * 1024 * 1024 });

const isCode = (path: string): boolean => !/^"?(docs\/|\.claude\/)|\.md"?$/.test(path);
const hasCodeChanges = (): boolean =>
  run("git status --porcelain")
    .split("\n")
    .filter(Boolean)
    .some((line) => isCode(line.slice(3)));

// The implementer is always checked; the main session only when code is uncommitted.
if (!acceptance && !hasCodeChanges()) process.exit(0);

const wanted = acceptance ? ["check", "test:acceptance"] : ["check"];
for (const script of wanted.filter((name) => name in scripts)) {
  try {
    run(`pnpm run ${script}`);
  } catch (error) {
    const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
    console.error(`pnpm ${script} failed. Fix the cause, not the test.\n${`${stdout}\n${stderr}`.slice(-4000)}`);
    process.exit(2);
  }
}
