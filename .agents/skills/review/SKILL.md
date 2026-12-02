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
- If no local changes, compare the current branch against its PR's base branch, or `origin/staging` when there is no PR yet.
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
2. If the list is empty, diff against the PR's base branch (`staging`, or `next` for breaking-change work), falling back to `origin/staging` when the branch has no PR yet. Do not use the upstream branch: once the branch is pushed it points at `HEAD` and the diff comes back empty.

   ```bash
   if OUT=$(gh pr view --json baseRefName --jq .baseRefName 2>&1); then
     BASE="origin/$OUT"
   elif printf '%s' "$OUT" | grep -q 'no pull requests found'; then
     BASE=origin/staging
   else
     BASE=""; printf 'PR base lookup failed: %s\n' "$OUT"
   fi
   [ -n "$BASE" ] && git fetch --quiet origin "${BASE#origin/}" && git diff --name-only "$BASE"...HEAD
   ```

   If the lookup failed (for example `gh` is signed out), stop and ask the user for the base instead of guessing: a branch for `next` reviewed against `staging` misses changes. Name the base you used in the report.

3. Load the general rules, then the `rule-map.md` rows that match the changed paths. With a focus area, load the general rules plus that area's files: `accessibility` loads `.agents/skills/pr-prep/references/specialists/keyboard-aria.md`; `css` loads `.agents/resources/rules/css-utilities.md` and `.agents/skills/pr-prep/references/specialists/css.md`. For any other area, use the rule-map rows for the changed paths and name the files you loaded in the report.
4. Review each changed file with full context and diff context. When a focus area was given, report only findings in that area.
5. Report findings first, grouped by file and ordered by severity within a file. Give each its area tag (for example `[Reuse]`, `[Vue]`, `[CSS]`), the path, the line when possible, and the rule it breaks.
6. List the files with no findings. If there are no findings, say "No issues found" and name the scope you checked: the focus area, or the Dialtone review rules for all changed files.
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
