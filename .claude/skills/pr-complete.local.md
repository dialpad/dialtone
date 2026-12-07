# PR Complete: Dialtone

Repository sidecar for the dialpad plugin's `pr-complete`. The Dialtone workflow is `.agents/skills/pr-complete/SKILL.md`; when this file and that skill differ, the skill wins. It supplements the plugin's safety gates and never loosens them.

## Branches

- The target is the PR's base: `staging`, or `next` for breaking-change work. It is fast-forwarded only, never merged or reset.
- Protected branches: `staging`, `next`, `production`, `alpha`, `beta`, `main`, `master`. Source: `AGENTS.md`, `.github/COMMIT_CONVENTION.md`, the `branches` list in `release-ci.config.cjs`.
- Pruning is off, so there is no `Prune merged branches` line. The shared skill offers deleting the local branch only; delete the remote branch only on the user's explicit request.

## Squash Footer

The repo allows squash merges only. If the PR description carries a `BREAKING CHANGE:` footer under "Paste into the squash commit body", run `git fetch origin <base>`, then `git log -1 --format=%B <squash sha>`, and tell the user before the next release run if the footer is missing. Source: `.agents/skills/pr-complete/SKILL.md` step 5, `.agents/skills/migration-work/SKILL.md`.

## Jira

There is no `Move merged tickets to` line, so no Jira call is made. A `NO-JIRA` PR skips Jira entirely; for a ticketed PR a transition is a separate explicit action the user asks for. Source: `AGENTS.md`, `.agents/skills/pr-complete/SKILL.md`.

## Notes

No closeout notes location is configured; report the note as skipped.
