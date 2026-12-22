// PreToolUse hook: limits which project paths an agent may Edit or Write.
//   guard-paths.mts --deny docs/specs tests/acceptance   blocks these folders
//   guard-paths.mts --only docs/specs                    blocks everything else
// Exit 2 blocks the call and shows stderr to Claude. It does not see Bash edits.
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const block = (message: string): never => {
  console.error(message);
  process.exit(2);
};

const [mode, ...folders] = process.argv.slice(2);
if (!["--deny", "--only"].includes(mode ?? "") || folders.length === 0) {
  block("guard-paths: expected --deny or --only followed by folders.");
}

const input = JSON.parse(readFileSync(0, "utf8"));
const target: unknown = input.tool_input?.file_path;
if (typeof target !== "string") block("guard-paths: no file_path in the hook input.");

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
// Lower-cased because Windows and macOS paths are usually case-insensitive.
const path = relative(root, resolve(root, target as string)).replaceAll("\\", "/").toLowerCase();
const isInside = (folder: string): boolean =>
  path === folder.toLowerCase() || path.startsWith(`${folder.toLowerCase()}/`);
const matches = folders.some(isInside);

if (mode === "--deny" && matches) {
  block(`${path} is read-only for this agent. If it looks wrong, stop and report why.`);
}
if (mode === "--only" && !matches) {
  block(`This agent may only write in: ${folders.join(", ")}.`);
}
