# Agent Tooling Parity

Codex tooling is a first-class Dialtone agent harness alongside Claude tooling. Shared contributor policy lives in neutral resources; client entrypoints retain their own loading and workflows. Neither client requires the other client's runtime configuration.

## Client Loading Baseline

Checked October 20, 2026, against the repository configuration, Codex CLI 0.163.0,
Claude Code 2.1.304 and their official documentation. This is a source and loading
contract check, not a model-behavior evaluation or a claim about every client.

| Client/surface                 | Repository entrypoint                                       | Loading and limits                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex instructions             | Root `AGENTS.md`; `.agents/README.md` routes task resources | Codex loads the instruction chain from the repository root to its working directory. The README and routed resources are read when instructed; they are not automatically injected just because they exist.                                                                                                                                                           |
| Codex skills                   | `.agents/skills/<name>/SKILL.md`                            | Native skill metadata is discovered along the repository path; the body loads when the skill is selected. Selection depends on the task and model.                                                                                                                                                                                                                    |
| Claude Code instructions/rules | Root `CLAUDE.md`; `.claude/rules/*.md`                      | Claude loads `CLAUDE.md`, whose `@AGENTS.md` import includes the shared baseline. Rules without `paths` load at launch; scoped rules load for matching files. Package-local `CLAUDE.md` files import the shared Vue, CSS and token rules for their subtree; scoped adapters keep names. Ordinary links are not imports. Local or managed settings can affect loading. |
| Claude Code skills/commands    | `.claude/skills/<name>/SKILL.md`; `.claude/commands/*.md`   | Directory skills and legacy command files have native client support. A skill with a shared text uses a thin directory wrapper that only loads it. The remaining flat `.claude/skills/<name>.md` files are reference workflows: read them explicitly when a task points to them; do not assume native skill discovery.                                                |
| Cursor/Windsurf                | No repository-managed adapter in this baseline              | No loading or behavior claim. Add an adapter only for a named contributor need, after checking that client's current mechanism. Installation alone does not establish that need.                                                                                                                                                                                      |

The default Codex instruction budget is 32 KiB for the combined chain; global
instructions and overrides also matter. Neither client treats instruction prose
as an access-control mechanism. Keep approvals, trust and tool permissions in
their owning configuration. A correct path or passing contract check does not
prove that a particular session used or followed the guidance.

Sources: [Codex instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md),
[Codex skills](https://learn.chatgpt.com/docs/build-skills),
[Claude memory/rules](https://code.claude.com/docs/en/memory) and
[Claude skills](https://code.claude.com/docs/en/skills).

## Contributor Coverage

These seven areas reuse the maintained sources below; they are not a second copy
of package commands or component APIs.

| Requirement                                 | Owning source                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package layout and downstream relationships | [Package map](package-map.md); root `CLAUDE.md` monorepo overview                                                                                                |
| Build, test and lint selection              | [Validation map](validation.md); root `CLAUDE.md` build table and package `project.json` targets                                                                 |
| Commit convention and ticket choice         | [Commit convention](../../.github/COMMIT_CONVENTION.md); shared [commit workflow](../skills/commit/SKILL.md), loaded by Claude through a thin wrapper            |
| Vue conventions                             | [Shared Vue conventions and artifact pipeline](rules/vue-components.md); Codex rule map and Claude path-scoped adapters; actual source/constants and lookup data |
| pnpm and lockfile policy                    | Root `AGENTS.md` (imported by `CLAUDE.md`); repository `package.json` package-manager declaration                                                                |
| Branch, staging and user-work safeguards    | Root `AGENTS.md` (imported by `CLAUDE.md`); the owning project-start/commit workflows                                                                            |
| Key references and task routing             | [Codex routing table](../README.md); root `CLAUDE.md` key-file references and path-scoped rules                                                                  |

## Shared Policy and Client Adapters

| Topic                                                             | Maintained policy                                                        | How each client reaches it                                                                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch, Git, tickets, pnpm, public safety and instruction impacts | Root [AGENTS.md](../../AGENTS.md)                                        | Codex's native instruction chain; Claude's documented `@AGENTS.md` import in root `CLAUDE.md`.                                                                        |
| Vue API, slot classes, sizes and component artifacts              | [Shared Vue resource](rules/vue-components.md)                           | Codex's rule map and component-work resources; Claude's component-local `CLAUDE.md` imports it when working in that subtree. Scoped rule adapters retain their names. |
| CSS utilities and design tokens                                   | [CSS rule](rules/css-utilities.md), [token rule](rules/design-tokens.md) | Codex's rule map; Claude's package-local `CLAUDE.md` in `packages/dialtone-css` and `packages/dialtone-tokens` imports them. Scoped rule adapters retain their names. |
| Client workflows, settings, permissions and skill discovery       | Existing native client files                                             | Kept separate. Shared `.agents/resources` content is reference policy, not Codex runtime configuration.                                                               |

Only these topics are consolidated here. Other rules, package/build summaries
and native/legacy skill workflows retain their existing ownership. Detailed
navigation and CSS-specificity coverage remains deferred in the table below.
Root and nested CLAUDE imports are documented client behavior. Codex task-resource
reads still depend on the assistant following instructions. Structural checks establish the
routes, not observed model compliance. No symlinks or generated copies are used.

## Instruction Maintenance

At planning and PR readiness, check whether the change affects contributor
commands, authoring, validation, generation, lookup, release or workflow advice.
Update the owning rules/resources and required peers in the same PR. Record
**updated**, **no change needed** with a reason, or **deferred** with an issue,
owner and delivery gate. Reassess after material review or integration changes.
Do not defer ordinary feature-owned updates to a permanent maintenance ticket.

Maintain shared policy in its owning resource and keep client-specific workflows
in their existing trees. Update each required entrypoint when changing a route;
a shared resource does not require a second copy of its policy. Other paired
rules remain independent unless their scope explicitly selects consolidation. This obligation does not require edits to every instruction file,
new hooks, a scheduled audit or copied API inventories. Consumer setup guidance
is a separate surface and needs its own impact assessment.

## Workflow Parity

| Existing agent/tooling surface                                      | Codex harness shape                                           | Decision                                | Rationale                                                                                                                                                                        | Validation                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `CLAUDE.md`                                                         | `AGENTS.md` plus focused `.agents/resources/**` files         | Peer equivalent                         | Both clients share the short AGENTS baseline; Claude imports it and retains native workflow context. Codex keeps lazy task routing.                                              | Contract eval checks routing/resources. |
| Claude review skill                                                 | `.agents/skills/review/SKILL.md`                              | Shared skill, thin Claude wrapper       | One text via `.claude/skills/review/SKILL.md`; rules route by `rule-map.md`. Deferred `css-specificity.md` is not routed but still loads as a Claude path rule on dialtone-css.  | Contract eval (wrapper check).          |
| Claude commit workflow and hooks                                    | `.agents/skills/commit/SKILL.md`                              | Shared skill, thin Claude wrapper       | One text through `.claude/skills/commit/SKILL.md`. The `commit-format.sh` hook stays Claude-only and is named in the skill as a client note.                                     | Contract eval (wrapper check).          |
| Claude review-comment workflow                                      | `.agents/skills/pr-comments/SKILL.md`                         | Shared skill, thin Claude wrapper       | One text through `.claude/skills/pr-comments/SKILL.md`. Inline comments and IDs are critical. Reference file `.claude/skills/address-review.md` remains, pending a decision.     | Mocked fixture; wrapper check.          |
| Claude PR fill command                                              | `.agents/skills/pr-create/SKILL.md` and `pr-template.md`      | Shared skill, thin Claude wrapper       | One text through `.claude/skills/pr-create/SKILL.md`; it keeps ticket mode and never creates Jira. The `/pr-fill` command is still present, pending a decision.                  | Template fixture; wrapper check.        |
| Claude routes for project start, PR closeout and validation         | `project-start`, `pr-complete`, `validate` skills             | Shared skill, thin Claude wrapper       | Claude had no route to these. Each is now one text loaded through `.claude/skills/<name>/SKILL.md`.                                                                              | Contract eval (wrapper check).          |
| Claude component workflow and Combinator variant authoring          | `.agents/skills/component-work/SKILL.md`                      | Shared skill, thin Claude wrapper       | One text for both clients through `.claude/skills/component-work/SKILL.md`. Variant authoring is a reference file of this skill.                                                 | Contract eval (wrapper check).          |
| Claude icon add and update pipeline                                 | `.agents/skills/icon-work/SKILL.md`                           | Shared skill, thin Claude wrapper       | One text for both clients through `.claude/skills/icon-work/SKILL.md`. Links the pr-prep icons specialist instead of copying it.                                                 | Contract eval (wrapper check).          |
| Claude rule files                                                   | `.agents/resources/rules/*.md` plus `rule-map.md`             | Shared Vue, CSS, token policy           | Package-local CLAUDE imports load shared Vue, CSS and token policy; other topics keep their peers. Codex needs no Claude runtime files. Logical naming has a routed resource.    | Contract eval verifies mapped files.    |
| Claude branch and PR guard hooks                                    | `project-start`, `commit`, `pr-prep`, and branch safety rules | Replace with explicit Codex skills      | Codex should surface safety decisions in the workflow instead of relying on hidden hook behavior.                                                                                | Project-start fixture.                  |
| Claude staging-to-next merge skill                                  | `.agents/skills/merge-next/SKILL.md`                          | Temporary shared skill, thin wrapper    | One text through `.claude/skills/merge-next/SKILL.md` until `next` merges back into `staging`; it carries the merge-history, artifact freshness, approval and push gates.        | Behavior fixture; wrapper check.        |
| Claude documentation review | `doc-sync-check` and shared `doc-sync.md` | Shared advisory map/workflow; client adapters | Both clients use explicit Git boundaries and current semantic decisions; Claude supplies context without permission decisions. Existing task authorization governs edits. | Doc-sync fixtures and temporary-Git/adapter tests. |
| Dialtone design-system lookup tools                                 | `.codex/config.toml` plus `dialtone-lookup` skill             | Add Codex-native runtime support        | Codex should use local Dialtone MCP/CLI lookup before guessing about docs, APIs, tokens, utilities, or icons.                                                                    | Contract eval plus CLI smoke.           |
| Claude PR prep coordinator                                          | `.agents/skills/pr-prep/SKILL.md`                             | Shared skill, thin Claude wrapper       | PR readiness is one direct skill loaded by both clients through `.claude/skills/pr-prep/SKILL.md`. The old coordinator agent is removed.                                         | Contract eval (wrapper check).          |
| Claude cleanup/janitor workflow                                     | Future cleanup skill or `pr-complete` note                    | Defer                                   | Useful before merge, but not needed for this first core loop.                                                                                                                    | None yet.                               |
| Claude utility and token skills                                     | `.agents/skills/style-work/SKILL.md`                          | Shared skill, thin Claude wrapper       | One text for both clients through `.claude/skills/style-work/SKILL.md`. It replaces the two flat Claude files for utilities and tokens.                                          | Contract eval (wrapper check).          |
| Compatible public changes, codemod behavior and migration scripts   | `.agents/skills/migration-work/SKILL.md`                      | Shared skill, thin Claude wrapper       | One text for both clients through `.claude/skills/migration-work/SKILL.md`. Links the pr-prep codemods specialist; also covers migration scripts (replaces `dt-migrate`).        | Contract eval (wrapper check).          |
| Claude shaping and breadboarding workflows                          | Future planning skills if repeated                            | Defer                                   | High context cost; add only if repeated Codex use proves the need.                                                                                                               | None yet.                               |

## Plugin PR Sidecars

The user-installed dialpad plugin's `pr-create`, `pr-comments`, `pr-complete` and `pr-watch` skills read `.claude/skills/pr-<name>.local.md` by path. Dialtone provides all four, and they state only Dialtone's rules: the PR base (`staging`, or `next` for breaking-change work), the commit-convention title (`## Title Rules`), the required GIF, public-repo limits, Jira (no ticket is created or moved as a side effect of opening or updating a PR, and no epic or slice progress goes into the PR body), and pointers to `.agents/resources/validation.md` and the shared skills. They are plugin config, not skills: flat files in `.claude/skills/` are not discovered natively, Codex does not read them, and each links the shared skill or `AGENTS.md` for every rule instead of copying it. The contract eval and the deprecated-names scan cover them only as files under `.claude`; nothing checks that the plugin reads them.

## Rule parity obligation

When a `.claude/rules/*.md` file is added or renamed, add the matching
`.agents/resources/rules/*.md` peer in the same branch. If Codex should not get
an exact-name peer yet, record a Defer or Skip decision below and keep the eval
allowlist in `.agents/evals/run-skill-contract-evals.mjs` in sync with this
table.

| Claude rule                                   | Codex peer or status                    | Decision               | Rationale                                                                                                                                                                                        |
| --------------------------------------------- | --------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.claude/rules/claude-config.md`              | No Codex peer                           | Skip                   | Claude runtime configuration does not apply to Codex runtime rules.                                                                                                                              |
| `.claude/rules/css-specificity.md`            | No exact Codex peer yet                 | Defer                  | Codex CSS review currently routes through `css-utilities` and `design-tokens`; add a peer when specificity review becomes a repeated Codex need.                                                 |
| `.claude/rules/dialtone-query-core.md`        | `.agents/resources/rules/query-core.md` | Skip exact-name parity | Codex already has the shorter query-core peer, so an exact duplicate file would add routing noise.                                                                                               |
| `.claude/rules/general-rules.md`              | `.agents/resources/rules/general.md`    | Skip exact-name parity | Codex uses a shorter general rule name in its rule map.                                                                                                                                          |
| `.claude/rules/link-and-button-navigation.md` | No exact Codex peer yet                 | Defer                  | Fold into a future accessibility/navigation peer when Codex review needs it.                                                                                                                     |
| `.claude/rules/slot-class-props.md`           | Shared `rules/vue-components.md`        | Skip exact-name parity | Full slot-class policy is in the shared Vue resource. Claude imports it through component-local instructions; the old rule file remains a scoped adapter. Codex already routes to that resource. |

## Agent rule parity obligation

When an `.agents/resources/rules/*.md` file is added or renamed, add the
matching `.claude/rules/*.md` peer in the same branch. If Claude should not get
an exact-name peer, record a Codex-only or Skip decision below and keep the eval
allowlist in `.agents/evals/run-skill-contract-evals.mjs` in sync with this
table.

| Codex rule                                 | Claude peer or status                  | Decision               | Rationale                                                                                  |
| ------------------------------------------ | -------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| `.agents/resources/rules/codex-tooling.md` | No Claude peer                         | Codex-only             | Codex runtime and skill guidance does not apply to Claude runtime rules.                   |
| `.agents/resources/rules/general.md`       | `.claude/rules/general-rules.md`       | Skip exact-name parity | Codex uses a shorter general rule name in its rule map.                                    |
| `.agents/resources/rules/query-core.md`    | `.claude/rules/dialtone-query-core.md` | Skip exact-name parity | Codex uses the shorter query-core name while Claude keeps the package-qualified rule name. |
