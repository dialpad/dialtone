# PR Watch: Dialtone

Repository sidecar for the dialpad plugin's `pr-watch`. It sets only the values that differ from the plugin's defaults. `pr-comments.local.md` and `pr-create.local.md` in this folder apply to the rounds it runs.

In a watch round, small fixes to real defects are committed, pushed and replied to without asking; Major or larger items go to a human first.

## Settings

- `validation`: the checks `.agents/resources/validation.md` maps to the files the round changed. Run `pnpm` with `pnpm_config_verify_deps_before_run=false` and check `git status` and `pnpm-lock.yaml` afterwards. Skip a check whose writes column is not `no` or `output`, and say so.

## Commits

The commit message convention is `.github/COMMIT_CONVENTION.md`: `<type>(<scope>): <jira> <subject>`, with the ticket the PR already uses. Stage explicit files only, never `git add .` or `git add -A`, and add no `Co-Authored-By` line. Source: `AGENTS.md`.
