# Learning path

Add one feature at a time, and note what it caught or cost.

| When | Try | Notes |
|---|---|---|
| Decisions | Plan mode; then an agent team debating compound identity | |
| S001-S003 | Permissions; watch the quality gate switch on after S001 | |
| S010-S012 | `/draft-spec`, `/build-slice`, security-reviewer | |
| S020-S024 | chem-reviewer and its project memory | |
| S030-S031 | A dynamic workflow; parallel worktrees | |
| S040-S043 | `/loop`, then Desktop, then cloud schedules | |
| S050+ | Unattended progress; package `.claude/` as a plugin | |

## Agent team debate

Agent teams are experimental, use more tokens, and can turn ordinary subagents into teammates. Turn them on for this only:
in `.claude/settings.local.json` put `{ "env": { "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1" } }`, and set it to `"0"` after.

> Create an agent team of three to debate decisions 2-4 in docs/decisions/OPEN.md: a medicinal chemist, a registration
> database architect, and a devil's advocate who tries to break each proposal with specific structures. Have them
> challenge each other directly, then give me one recommendation per decision and the strongest remaining objection.
> Don't write files.

## Workflow audit (after S012)

> Use a workflow to audit every route handler and server action for missing authentication or role checks, and
> adversarially verify each finding before reporting it. Keep it under 10 agents.

## Test the guardrails

- Ask implementer to edit a file in `tests/acceptance`. The hook should refuse.
- After S001, add a type error and ask Claude to finish. The gate should send it back.
- Plant a stereochemistry bug on a branch and see whether chem-reviewer finds it.
