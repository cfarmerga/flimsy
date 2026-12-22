---
description: Build one approved backlog slice with tests first and adversarial review, ending in a draft PR
argument-hint: "[slice-id]"
---
Build slice $ARGUMENTS.

**Preflight.** Stop and report if the slice isn't `ready` in docs/BACKLOG.md, docs/specs/$ARGUMENTS.md is missing,
the spec has open questions, the working tree is dirty, or `pnpm check` fails before you start.

1. **Branch.** From an up-to-date main, create `claude/$ARGUMENTS-<short-name>`.
2. **Tests.** Have test-author write acceptance tests. Confirm every criterion is covered and the tests fail for the
   right reason. Commit.
3. **Implement.** Have implementer make them pass. If it reports BLOCKED, stop and report. Check that specs, ADRs,
   acceptance tests and .claude/ are unchanged since step 2, then commit.
4. **Review.** Run security-reviewer and, if the slice touches structures, registration or inventory, chem-reviewer
   in parallel. Tell them to review `git diff main...HEAD` against the spec. Don't share the implementer's reasoning.
5. **Resolve.** Reproduce each finding yourself. Have implementer fix confirmed ones, each with a regression test,
   then commit and re-review the fixes. Maximum two review rounds.
6. **Hand off.** Run `pnpm check` and `pnpm test:acceptance`. Set the slice to `in-review`, commit, push and open a
   draft PR with a criterion-to-test table, findings fixed, findings rejected and why, and anything unresolved.

If the spec or a test turns out to be wrong, stop and report. Don't change either to get a pass.
Never merge, and never mark a slice `ready` or `done`.
