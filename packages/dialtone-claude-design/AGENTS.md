# Claude Design generator

This package generates the Dialtone Product Design System for Claude Design. Updating it after a Dialtone change is
work for a coding agent.

- To update the system, or when a build fails, follow
  [README.md, "When Dialtone changes: what the coding agent does"](README.md#when-dialtone-changes-what-the-coding-agent-does):
  the steps for each release, each build error with what to do, the rule for mounting a component, and the decisions
  that go to a person, with how to ask.
- A build error ending with `→ packages/dialtone-claude-design/README.md, "When Dialtone changes": <row>` names its
  row in that section's table. For any other error, read the README's "If it breaks".
- Build and check with `pnpm nx run dialtone-claude-design:check`. Never edit `out/`, never loosen or skip a check, and
  never publish without the go-ahead of the person you report to.
