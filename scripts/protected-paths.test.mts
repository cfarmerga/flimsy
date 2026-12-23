import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { flaggedPaths, parseNameStatus } from "./protected-paths.mts";

const flag = (output: string): string[] => flaggedPaths(parseNameStatus(output));

describe("flaggedPaths", () => {
  it("flags any change to specs or .claude", () => {
    assert.deepEqual(flag("A\tdocs/specs/S010.md\nM\t.claude/settings.json\nD\t.claude/agents/x.md"), [
      "docs/specs/S010.md",
      ".claude/settings.json",
      ".claude/agents/x.md",
    ]);
  });

  it("flags modified and deleted acceptance tests but not new ones", () => {
    assert.deepEqual(
      flag("A\ttests/acceptance/new.spec.ts\nM\ttests/acceptance/home.spec.ts\nD\ttests/acceptance/old.spec.ts"),
      ["tests/acceptance/home.spec.ts", "tests/acceptance/old.spec.ts"],
    );
  });

  it("ignores .gitkeep placeholders", () => {
    assert.deepEqual(flag("D\ttests/acceptance/.gitkeep\nA\tdocs/specs/.gitkeep"), []);
  });

  it("ignores everything else, including look-alike names", () => {
    assert.deepEqual(flag("M\tapps/web/src/app/page.tsx\nA\tdocs/specs-old.md\nM\t.claudeignore\nM\tdocs/BACKLOG.md"), []);
  });
});
