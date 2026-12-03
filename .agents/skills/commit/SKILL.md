---
name: commit
description: Safely stage and commit Dialtone changes with an explicit ticket choice and a type and scope that match the change. Use when the user invokes $commit or /commit, or asks to stage, commit, "ready to commit", or prepare committed work.
---

# Dialtone Commit Workflow

## Goal

Stage only intended files and create a Dialtone-convention commit without Jira side effects.

## Trigger

- `$commit` or `/commit`
- "stage these changes"
- "commit"
- "ready to commit"
- "commit local changes"

## Required Context

- `git status --short --branch`
- Staged and unstaged diffs for intended files.
- Ticket mode from branch name, user request, or project-start.
- `.github/COMMIT_CONVENTION.md`
- `.agents/resources/pr-template.md`

## Constraints

- Stage explicit files only. Never use `git add -A` or `git add .`.
- Never stage secrets, `.env`, `node_modules/`, generated caches, or unrelated user changes.
- Never create Jira tickets.
- Preserve `NO-JIRA` when project-start or the branch chose `NO-JIRA`.
- Never include `Co-Authored-By` lines.
- Never use `--no-verify` unless the user explicitly asks and accepts the risk.

## Workflow

1. Inspect branch and worktree state. Read `git diff --cached` when files are staged, otherwise `git diff`.
2. Identify intended files and unrelated changes.
3. Resolve commit type, optional scope, ticket token, and imperative subject. The convention owns the format; use the table below only to pick a likely type, and let the actual change decide.

   | Changed files                                                       | Likely type                                   |
   | ------------------------------------------------------------------- | --------------------------------------------- |
   | Component or CSS source, new behavior                               | `feat`                                        |
   | The same files, correcting existing behavior                        | `fix`                                         |
   | Tests only                                                          | `test`                                        |
   | Agent guidance: `.agents/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`    | `chore`                                       |
   | Markdown, `packages/dialtone-docs/`, `apps/dialtone-documentation/` | `docs`                                        |
   | Build and package configuration                                     | `build`                                       |
   | `.github/workflows/` and other CI configuration                     | `ci`                                          |
   | Version bumps, changelog, formatting                                | `chore` (`style` for whitespace-only changes) |
   | Performance-focused change                                          | `perf`                                        |
   | Restructuring with no behavior change                               | `refactor`                                    |

   For the scope, use a kebab-case component name for a component change, the package name for a package-level change (check recent `git log` subjects for the spelling in use), a comma-separated list across several, and no scope for a broad or repo-wide change.

4. Stop if ticket mode is unresolved and ask for the project-start or Jira decision. Take the ticket from the branch or the task. If the two disagree, or neither sets a ticket mode, ask before staging. Do not infer one from unrelated recent commits.
5. Run focused validation when practical or record why it was skipped.
6. Stage explicit intended files.
7. Commit with `<type>(<scope>): <jira> <subject>`. A heredoc keeps quoting safe:

   ```bash
   git commit -m "$(cat <<'EOF'
   feat(tooltip): DLT-123 add arrow positioning support
   EOF
   )"
   ```

## Client Notes

- Claude Code: the `.claude/hooks/commit-format.sh` hook checks the header format on `git commit` commands and blocks `Co-Authored-By`. Other clients get no such check, so apply the format and the rules above by hand.

## Done When

- Only intended files are staged.
- Commit message follows Dialtone convention.
- Validation status is known or intentionally skipped.
- No Jira mutation or unrelated staging occurred.

## Verification

- `git status --short --branch`
- `git diff --cached --name-only`
- Relevant validation from `.agents/resources/validation.md`

## References

- `.agents/resources/pr-template.md`
- `.agents/resources/validation.md`
