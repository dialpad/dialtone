---
name: review
description: Run a report-only local review of the current changes against Dialtone rules, optionally focused on one area. Use when the user invokes $review or /review (for example "/review accessibility" or "/review css"), or asks to "review my changes", "check this code" or "look for issues".
---

# Dialtone Review

## Goal

Find bugs, regressions, missing tests, public-repo risks, or workflow risks without editing files.

## Trigger

- `$review` or `/review`, optionally with a focus area: `$review accessibility`, `/review css`.
- "review my changes"
- "check this code"
- "look for issues"

## Required Context

- Changed files from staged, unstaged, and untracked sources.
- If no local changes, compare the current branch against upstream or `origin/staging`.
- `.agents/resources/rules/general.md`
- `.agents/resources/rule-map.md`
- Full file contents for every reviewed file.

## Constraints

- Report only. Do not edit, stage, commit, push, or reply publicly.
- Load only rules that match changed paths.
- Read the full file before judging a diff.
- Do not duplicate formatter, ESLint, or Stylelint findings unless they indicate broader risk.
- Say so when you are unsure a finding is a violation; do not state it as fact.

## Workflow

1. Collect changed files with `git diff --cached --name-only`, `git diff --name-only`, and `git ls-files --others --exclude-standard`. Deduplicate the union. The third command is the only one that lists brand-new files, so never skip it.
2. If the list is empty, diff against upstream or `origin/staging`:

   ```bash
   BASE=$(git rev-parse --abbrev-ref HEAD@{upstream} 2>/dev/null || echo origin/staging)
   git diff --name-only "$BASE"...HEAD
   ```

3. Load general rules and matched path-specific rules from `rule-map.md`. If the diff only touches `packages/dialtone-css/**`, load only the CSS rows; skip every other rule file.
4. Review each changed file with full context and diff context. When a focus area was given, report only findings in that area, but still load the general rules.
5. Report findings first, grouped by file and ordered by severity within a file. Give each its area tag (for example `[Reuse]`, `[Vue]`, `[CSS]`), the path, the line when possible, and the rule it breaks.
6. List the files with no findings. If there are none at all, say "No issues found. All changes pass the Dialtone review rules."
7. Include open questions and validation gaps after findings.

## Done When

- Every changed file is either reviewed or explicitly skipped with a reason.
- Findings are severity-ordered and actionable.
- No edits or public writes were made.

## Verification

- Use this skill in report-only mode.
- Run `node .agents/evals/run-skill-contract-evals.mjs` after changing the skill.

## References

- `.agents/resources/rule-map.md`
