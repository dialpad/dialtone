# PR Comments: Dialtone

Repository sidecar for the dialpad plugin's `pr-comments`. The Dialtone workflow is `.agents/skills/pr-comments/SKILL.md`; when this file and that skill differ, the skill wins. It supplements the plugin's approval boundaries and never loosens them.

## Repository

The repository is `dialpad/dialtone` on `github.com`. Inline comments and their IDs come from `gh api --paginate repos/dialpad/dialtone/pulls/<PR>/comments` (without `--paginate` only the first 30 come back); do not rely on summary comments when inline ones exist. `address-review` is the older name for this workflow.

## Fixes

- Keep each fix narrow and scoped to the reviewer's finding.
- Pick the rule files for the changed paths from `.agents/resources/rule-map.md` and read them before editing.
- Validate with the checks `.agents/resources/validation.md` maps to the changed paths. Export `pnpm_config_verify_deps_before_run=false` before any `pnpm` command, and check `git status` and `pnpm-lock.yaml` afterwards.
- Stage explicit files only, never `git add .` or `git add -A`. The commit subject follows `.github/COMMIT_CONVENTION.md` (`<type>(<scope>): <jira> <subject>`), with the ticket the branch already uses.
- If a public write fails or looks risky, stop and ask before retrying.

## Replies

Post replies only after the fixes are pushed, unless the user asked for reply-only handling. Each reply says what changed, the commit SHA when there is one, and the validation. Put no private Dialpad links, customer data or internal-only context in a reply, and no `Co-Authored-By` line or mention of AI assistance. Dialtone is a public repo.

## Deferred Items

Do not create Jira tickets from this workflow. List each deferred item with its `file:line` and the reason; creating a ticket is a separate explicit action the user asks for. Source: `AGENTS.md`.
