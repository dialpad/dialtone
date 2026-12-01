# PR Create: Dialtone

Repository sidecar for the dialpad plugin's `pr-create`. It adds only what the plugin's own sections need. The Dialtone workflow is `.agents/skills/pr-create/SKILL.md` (constraints, ticket mode, public-write boundary) with `.agents/resources/pr-template.md`; when this file and that skill differ, the skill wins.

## Base Branch

The base is `staging` unless the user or an existing PR names another (breaking-change work targets `next`). The plugin reads `base` from here for the create call. Its first diff and log commands are fixed to `origin/main` or `origin/master`; neither exists here, so both fail. When they do, rerun them against `origin/<base>` instead of stopping on an empty diff. Source: `AGENTS.md`, `.agents/skills/pr-create/SKILL.md`.

## Title Rules

The title is the squash commit subject. Source: `.github/COMMIT_CONVENTION.md`, enforced by `commitlint.config.cjs` and `.github/workflows/lint-pr.yml`.

```text
<type>(<scope>): <jira> <subject>
```

- Types: `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`. Use `chore` for agent tooling changes.
- Scope is optional, lowercase and kebab-case, as `.github/COMMIT_CONVENTION.md` shows; check recent `git log` subjects for the scope a package uses.
- `<jira>` is required: the plain ticket key (`DLT-123`), several keys separated by spaces, or `NO-JIRA`. Take it from the branch or the task, never from unrelated commit history. If neither gives a ticket mode, stop and ask.
- Subject: imperative, present tense, lowercase first letter, no trailing period. The whole header is at most 120 characters.
- A breaking change keeps a normal type (`feat` or `fix`); `feat!:` does not parse. Follow `.agents/skills/migration-work/SKILL.md` for the `BREAKING CHANGE:` footer.
- Check the title with `printf '%s' "$TITLE" | pnpm exec commitlint`, with `pnpm_config_verify_deps_before_run=false` exported.

## Body

Use `.github/pull_request_template.md` and its H2 sections in order, as the plugin does. Follow `.agents/resources/pr-template.md`: remove sections that do not apply, keep the public-repo checklist visible and check an item only when it is true, and add cross-package impact and documentation status when relevant. The Jira Ticket section holds the plain key or `NO-JIRA`, never a tracker link.

## GIF Policy

A GIF is required: the template's "Obligatory GIF" section must hold a real image, never `path/to/gif`. Select it as the plugin's `references/gif-selection.md` describes and use the direct `https://media.giphy.com/media/<id>/giphy.gif` link.

## Public Repo

Dialtone is public. Put no private Dialpad links, private screenshots, customer data, secrets or internal-only context in the PR body, including Jira epic names, ticket titles and slice lists. Do not add the epic progress block from the plugin's `references/jira-effort-context.md`. Source: `AGENTS.md`, `.github/pull_request_template.md`.

## No Attribution

No `Co-Authored-By` line and no mention of AI assistance in the title or body. Source: `AGENTS.md`.

## Before The First PR Write

Run the readiness gate in `.agents/skills/pr-prep/SKILL.md`, section "Verdict record", before the first create or edit. A stale or missing verdict means run `pr-prep` first. Source: `.agents/skills/pr-create/SKILL.md`.

## Tickets

Dialtone never moves a ticket as a side effect of opening a PR: Jira creation and transitions are separate explicit actions, and `pr-create` never creates a ticket. This file has no `## Jira` section on purpose: without one, the plugin skips both its Jira transition and its Jira effort-context lookup. Source: `AGENTS.md`, `.agents/skills/pr-create/SKILL.md`, `.agents/skills/pr-complete/SKILL.md`.
