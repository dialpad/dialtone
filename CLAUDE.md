@AGENTS.md

# Dialtone Design System

Dialtone is Dialpad's design system — a monorepo providing tokens, CSS utilities, Vue components, documentation, and developer tooling for building consistent UIs across Dialpad products.

## Monorepo Structure

```text
packages/
  dialtone-tokens/       # Design tokens (color, space, typography, shadows) → JSON/CSS/iOS/Android
  dialtone-css/          # CSS utility classes built with gulp + Less
  dialtone-vue/          # Vue 3 component library (58+ components)
  dialtone-icons/        # SVG icons → Vue components (vue3/, android/)
  dialtone-emojis/       # Emoji assets
  dialtone-mcp-server/   # MCP server for Claude Code (component/utility/token search)
  language-server/       # LSP for IDE completions
  eslint-plugin-dialtone/    # ESLint rules for Dialtone usage
  stylelint-plugin-dialtone/ # Stylelint rules for Dialtone CSS
  postcss-responsive-variations/ # PostCSS plugin for responsive utility classes
  combinator/            # Visual regression testing tool
apps/
  dialtone-documentation/ # VuePress 2 documentation site
```

### Dependency Graph

```text
dialtone-tokens → dialtone-css → dialtone-vue → dialtone-documentation
                                              → dialtone-mcp-server
                                              → language-server
```

## Build Commands

All builds use Nx. Run from the repo root:

| Package | Build | Test | Lint |
| --------- | ------- | ------ | ------ |
| dialtone-tokens | `pnpm nx run dialtone-tokens:build` | — | — |
| dialtone-css | `pnpm nx run dialtone-css:build` | `pnpm nx run dialtone-css:test` (node --test, migration scripts) | `pnpm nx run dialtone-css:lint` |
| dialtone-vue | `pnpm nx run dialtone-vue:build` | `pnpm nx run dialtone-vue:test` | `pnpm nx run dialtone-vue:lint` |
| dialtone-documentation | `pnpm nx run dialtone-documentation:build` | — | `pnpm nx run dialtone-documentation:lint` |
| dialtone-mcp-server | `pnpm nx run dialtone-mcp-server:build` | — | — |
| language-server | `pnpm nx run language-server:build` | — | — |
| eslint-plugin-dialtone | — | `pnpm nx run eslint-plugin-dialtone:test` (Mocha) | — |
| stylelint-plugin-dialtone | — | `pnpm nx run stylelint-plugin-dialtone:test` (node --test) | — |
| postcss-responsive-variations | — | `pnpm nx run postcss-responsive-variations:test` (Jest) | — |
| All | `pnpm nx run dialtone:build` | `pnpm nx run dialtone:test:all` | `pnpm nx run dialtone:lint:all` |

## Commit Convention

Read [.github/COMMIT_CONVENTION.md](.github/COMMIT_CONVENTION.md) before preparing a commit or PR title. The imported contributor guide owns ticket selection and shared safeguards; the shared commit skill (`.agents/skills/commit/SKILL.md`, loaded through `.claude/skills/commit/SKILL.md`) supplies its workflow steps.

## PR Conventions

- PR title must follow the same commit convention format
- Use `/pr-fill` to auto-generate PR description from the template
- When changes span multiple packages, note cross-package impact in the PR description

## Jira

- Project: **DLT** (Dialtone)
- The Atlassian MCP server is not bundled with this project — it must be configured per-user in your Claude Code MCP settings
- Use the plain ticket key in public PR bodies; follow the shared public-repo and ticket-selection policy in `AGENTS.md`.

## Vue Conventions and Component Artifacts

Before component work, read the [shared Vue conventions and complete artifact pipeline](.agents/resources/rules/vue-components.md). The component-local `packages/dialtone-vue/components/CLAUDE.md` imports that resource when Claude reads, writes or edits component files; scoped rule adapters retain their existing names. API policy and the artifact list are maintained there, including Combinator variants, thumbnails and CLI/MCP lookup data.

## Release Process

- Semantic-release runs on Tuesdays
- Release branches: `staging` (production), `beta`, `alpha`, `next` (prerelease)
- Workflow: feature branch → PR to `staging` → semantic-release → `production` fast-forward
- Config: `release-ci.config.cjs` per package

## Doc Sync Tooling

Use the shared workflow in [.agents/resources/doc-sync.md](.agents/resources/doc-sync.md) and its single source-to-reference map. The read-only command compares explicit Git boundaries; `/doc-sync-enforcer` records semantic review decisions. The existing push/PR PreToolUse adapter supplies advisory context without denying permission or treating touched docs as reviewed.

Documentation review does not use a session cache, `missing-docs.txt`, or push/PR completion markers. `/doc-janitor` remains separately available under its own scope; the documentation adapter does not invoke cleanup.

### Standards freshness

**`.github/workflows/standards-freshness.yml`** runs on every PR that touches `packages/dialtone-docs/src/content/standards/**`. It checks whether any standard has `last_verified` missing or older than 90 days and posts a PR comment listing stale docs if found. Non-blocking — posts a comment, does not fail the check.

The 90-day cadence matches the three-month content-freshness window in `packages/dialtone-docs/src/content/standards/standard-geo-optimization.md` (section 8, Content Freshness). To clear a stale entry, re-read the standard, fix what's out of date, and bump its `last_verified` date in frontmatter. See `standard-ai-documentation.md` for the field spec.

Run locally: `pnpm nx run dialtone-docs:check-freshness`

## CodeRabbit Config

`.coderabbit.yaml` controls path filters, reviewer routing, and per-path review guidance.

Keep it in sync when:

- A new package is added → add a `path_instructions` entry and any `path_filters` exclusion for build output
- A `.claude/rules/*.md` file is added/renamed → update the `Follow the conventions in …` reference in the matching `path_instructions` entry, and add the peer `.agents/resources/rules/*.md` file or record an explicit Defer/Skip decision in `.agents/resources/agent-tooling-parity.md` and the `claudeRuleParityAllowlist` in `.agents/evals/run-skill-contract-evals.mjs` (that allowlist is the gate the parity eval enforces)
- Team member joins → add handle to `reviews.suggested_reviewers_instructions` and `.github/CODEOWNERS`
- Team member leaves → remove handle from both `reviews.suggested_reviewers_instructions` and `.github/CODEOWNERS`
- A new cross-repo relationship is established → add to `knowledge_base.linked_repositories`

## Key Files Reference

| File | Purpose |
| ------ | --------- |
| `commitlint.config.cjs` | Commit format rules |
| `parser-preset.cjs` | Commit message parser regex |
| `.github/COMMIT_CONVENTION.md` | Commit convention documentation |
| `.github/pull_request_template.md` | PR template |
| `common/components_list.js` | All 58+ component filenames |
| `scripts/build-dialtone-vue-docs.mjs` | Generates component-documentation.json |
| `packages/dialtone-css/gulpfile.cjs` | CSS build pipeline |
| `packages/dialtone-tokens/tokens/$metadata.json` | Token sets build order |
| `apps/dialtone-documentation/docs/_data/site-nav.json` | Sidebar navigation |
| `apps/dialtone-documentation/docs/.vuepress/plugins/markdown-it-fenced-demo.js` | Fenced ` ```vue demo ` → `<code-example>` transform |
| `apps/dialtone-documentation/docs/.vuepress/plugins/markdown-it-notice.js` | GFM `> [!KIND]` alerts → `<dt-notice>` transform |
| `scripts/migrate-code-examples.mjs` | Migration script: `<code-example>` → fenced demo syntax |
