---
name: pr-complete
description: The Dialtone repo's workflow for closing out a merged pull request (verify the merge, return to staging, skip Jira for NO-JIRA work). Use in the Dialtone repo after a PR has merged, when closing out a local PR branch, or when the user invokes $pr-complete or /pr-complete.
---

# Dialtone PR Complete

## Goal

Verify merge state, return safely to the PR's base branch (`staging`, or `next` for breaking-change work), preserve user work, and handle `NO-JIRA` closeout without Jira mutation.

## Trigger

- `$pr-complete` or `/pr-complete`
- "PR merged"
- "close this out"
- "return to staging"

## Required Context

- PR number or current branch PR.
- GitHub merge state.
- `git status --short --branch`
- Current branch and target base.
- `.agents/resources/package-map.md`

## Constraints

- Do not proceed with branch hygiene if the worktree is dirty.
- For `NO-JIRA`, skip Jira entirely.
- For ticketed work, Jira transition is a separate explicit action unless the user requested it.
- Switch to the base branch and fast-forward pull only after merge is verified.
- Ask before deleting the local branch.

## Workflow

1. Identify PR and branch.
2. Verify PR is merged.
3. Confirm worktree cleanliness.
4. Record ticket mode and skipped actions.
5. If the PR description carries a `BREAKING CHANGE:` footer to paste into the squash, run `git fetch origin <base>` and then `git log -1 --format=%B <squash sha>`, and tell the user before the next release run if the footer is missing (`.agents/skills/migration-work/SKILL.md`, Constraints 3).
6. Switch to the base branch.
7. Pull `origin/<base>` with fast-forward only.
8. Offer local branch deletion as optional cleanup.

## Done When

- Merge state is verified.
- Local repo is on the updated base branch.
- Jira handling is explicit and skipped for `NO-JIRA`.
- Local branch cleanup is completed or left for user decision.

## Verification

- `git status --short --branch`
- `git rev-parse --abbrev-ref HEAD`
- GitHub PR merged state.

## References

- `.agents/resources/package-map.md`
