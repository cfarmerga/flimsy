---
description: Draft the spec for one backlog slice and stop for approval
argument-hint: "[slice-id]"
disable-model-invocation: true
---
Draft a spec for slice $ARGUMENTS.

1. Read its entry in docs/BACKLOG.md. Stop if it doesn't exist or its status isn't `draft`.
2. Have the spec-writer agent write docs/specs/$ARGUMENTS.md.
3. Check that every criterion is testable and none contradicts an accepted ADR.
4. Ask Chris the open questions and update the spec with his answers.
5. Stop. Remind him to mark the slice `ready` and commit the spec and backlog himself. Write no code or tests.
