# Dialtone Agent Resources

Use this as the routing table for repo-local skills. Codex finds them here; Claude loads the ones marked "Thin Claude wrapper" through `.claude/skills/<name>/SKILL.md`, which only loads the shared text. Shared contributor policy in `AGENTS.md` and the shared Vue, CSS and token rules (`resources/rules/vue-components.md`, `css-utilities.md`, `design-tokens.md`) also serve Claude; keep client-specific workflows separate. Keep default context small: load a skill only when its trigger matches the task, then load only the resources that skill references.

For repository authoring or maintenance questions, read the [Contributor tasks table](resources/rule-map.md#contributor-tasks) and then the selected reference and owning requirements. The table is a lookup route; linked files are not automatically loaded instructions.

## Skills

| Skill               | Trigger                                            | Purpose                                                                                                 | Key resources                                                      | Eval     |
| ------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------- |
| `project-start`     | `$project-start`, starting a task, branch setup    | Decide ticket mode, propose a Dialtone-style branch, record the work path. Thin Claude wrapper.         | `package-map.md`, `agent-tooling-parity.md`                        | behavior |
| `merge-next`        | `$merge-next`, merge or sync `staging` into `next` | Keep merge history, resolve conflicts, refresh artifacts, gate commit and push. Thin Claude wrapper.    | `package-map.md`, `agent-tooling-parity.md`                        | behavior |
| `dialtone-lookup`   | Dialtone API, docs, token, utility, or icon lookup | Ground design-system decisions in Dialtone MCP or CLI lookup tools before guessing.                     | `dialtone-lookup.md`                                               | contract |
| `review`            | `$review`, "review my changes", "check this code"  | Report-only local review with lazy rule loading, optional focus area. Thin Claude wrapper.              | `rule-map.md`                                                      | contract |
| `validate`          | `$validate`, "run checks", before commit/PR        | Map changed files to focused validation commands. Thin Claude wrapper.                                  | `validation.md`, `package-map.md`                                  | fixture  |
| `commit`            | "stage", "commit", "ready to commit"               | Stage explicit files and create Dialtone-convention commits. Thin Claude wrapper.                       | `pr-template.md`                                                   | contract |
| `pr-prep`           | before opening/updating a PR                       | Shared PR readiness check (report-only default; author, review); Claude loads it via a thin wrapper.    | `package-map.md`, `validation.md`, `doc-sync.md`, `pr-template.md` | contract |
| `pr-create`         | `$pr-create`, "open a PR", "fill PR body"          | Prepare and optionally create/update a PR after readiness is clear. Thin Claude wrapper.                | `pr-template.md`, `package-map.md`                                 | fixture  |
| `pr-comments`       | `$pr-comments`, `$address-review`, review feedback | Fetch real inline review comments, plan fixes, validate, reply safely. Thin Claude wrapper.             | `rule-map.md`                                                      | fixture  |
| `pr-complete`       | after PR merge, branch closeout                    | Verify merge state, return to `staging`, handle `NO-JIRA` closeout safely. Thin Claude wrapper.         | `package-map.md`                                                   | fixture  |
| `doc-sync-check`    | source changes that may affect contributor guidance             | Report review candidates and record current semantic decisions.                                      | `doc-sync.md`                                                      | fixture  |
| `component-work`    | component creation/update, component API changes   | Check what exists first; keep component, tests, stories, docs, variants in sync. Thin Claude wrapper.   | `package-map.md`, `rule-map.md`, `validation.md`, `doc-sync.md`    | contract |
| `icon-work`         | icon add/update, icon SVG or keyword changes       | Add or update one icon from its Figma source; four review checks, build and docs. Thin Claude wrapper.  | `validation.md`, `rules/icons.md`, `dialtone-lookup.md`            | contract |
| `migration-work`    | public API change that may break consumers         | Keep old usage working; label and document a break; codemod and script rules. Thin Claude wrapper.      | `validation.md`, `rules/*.md`                                      | contract |
| `style-work`        | style value, utility class or token add/change     | Check what exists first; build the class or token; check output, docs JSON, lookup. Thin Claude wrapper.| `validation.md`, `dialtone-lookup.md`, `rules/*.md`                | contract |

## Resources

- `resources/package-map.md`: package graph and affected-area mapping.
- `resources/dialtone-lookup.md`: Dialtone MCP and CLI lookup routing.
- `resources/validation.md`: changed-path to validation-command mapping.
- `resources/rule-map.md`: lazy loading map for Codex-owned rule resources.
- `resources/rules/*.md`: focused review rules loaded by `rule-map.md`.
- `resources/doc-sync.md`: shared source-review workflow and its single maintained map.
- `resources/pr-template.md`: PR title/body and public-safety expectations.
- `resources/agent-tooling-parity.md`: peer-harness decisions for Codex alongside existing agent tooling.
- `../.claude/skills/pr-{create,comments,complete,watch}.local.md`: repo sidecars the dialpad plugin's PR skills read (Claude only; they point at the shared skills above).

## Instruction Maintenance

Follow the root contributor guide and the [instruction-maintenance procedure](resources/agent-tooling-parity.md#instruction-maintenance) during planning, PR readiness and material review/integration changes. Update shared policy once and keep the required client routes valid.

### Writing skill and rule text

Agents copy what these files show, so:

- Both clients pick a skill by its description alone. Cover the phrasings people use for the task, including ones that never name the skill's nouns ("make the badge 20px tall"), and keep the wrapper's frontmatter identical. Quote a description that contains a colon followed by a space.
- Never show a deprecated name as an example or an option. Name it only to say it is deprecated.
- Order choices the way the repo's own source does: `packages/dialtone-mcp-server/client-rules.json` puts component, then primitive, then utility, then token.
- Check each claim against the code it describes. Point at the source instead of copying counts or lists that drift.
- Required Context lists only what every run needs; a step names any other file where it is used.
- A Done When bullet that applies to only some outcomes starts with "If".
- The contract eval checks structure, not policy. Try a few real task phrasings in each client before saying a skill triggers.
- This README's skills table, the parity table and the eval's skill map are edited by many PRs. Recheck them after a rebase.

## Eval Commands

- `node .agents/evals/run-skill-contract-evals.mjs`
- `node .agents/skills/project-start/evals/run-project-start-evals.mjs`
- `node .agents/skills/merge-next/evals/run-merge-next-evals.mjs`

All new or materially changed skills need eval coverage scaled to risk: static contract for low-risk skills, fixture behavior for workflows that can affect branches, commits, PRs, docs, or public replies.
