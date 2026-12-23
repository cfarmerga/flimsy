// Flags pull request changes that need Chris's attention (backlog S003):
// any change under docs/specs/ or .claude/, and changes to acceptance tests that already exist.
// New acceptance tests are expected in slices, so added files under tests/acceptance/ are not flagged.
// Input is `git diff --name-status --no-renames`, so a rename is a delete plus an add.

export type Change = { status: string; path: string };

const isUnder = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

const isPlaceholder = (path: string): boolean => path.endsWith("/.gitkeep");

const isFlagged = ({ status, path }: Change): boolean =>
  !isPlaceholder(path) &&
  (isUnder(path, "docs/specs") ||
    isUnder(path, ".claude") ||
    (isUnder(path, "tests/acceptance") && status !== "A"));

export const parseNameStatus = (output: string): Change[] =>
  output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [status = "", path = ""] = line.split("\t");
      return { status, path };
    });

export const flaggedPaths = (changes: Change[]): string[] => changes.filter(isFlagged).map(({ path }) => path);
