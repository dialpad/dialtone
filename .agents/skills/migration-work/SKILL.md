---
name: migration-work
description: Change something public (a prop, value, default, class, token, event or slot) without breaking consumers, judge how a codemod must behave, and write, test, register and run a migration script. Use when a public change might break existing usage, when deprecating something, or when writing, reviewing or running a migration script.
---

# Dialtone Migration Work

## Goal

When something public changes, existing consumers keep working. If that is not possible, the break is labeled, documented and, where a script can do it safely, automated.

## Trigger

- A prop, allowed value, default, class, token, event or slot changes name, meaning or rendering.
- A deprecation, a removal or a `BREAKING CHANGE:` footer is on the table.
- A codemod or migration script is written, reviewed or run.

## Required Context

- `.agents/resources/validation.md`
- `.agents/resources/rules/logical-naming.md`: how deprecated slots, props and events are kept working.
- `.agents/resources/rules/vue-components.md`

## Constraints

### 1. Is it breaking?

It is breaking if consumers who changed nothing see a difference:

- an allowed value is removed;
- a prop, value, slot, class, token or event is renamed or removed;
- a default changes.

`.agents/skills/component-work/SKILL.md` says the same for removed values and changed defaults; this skill covers what to do next.

An intentional visual refresh (color, spacing, motion) with a compatible API is not breaking, even though consumers see a difference. Ship it as `feat` or `fix` and describe the visual change in the PR description. Name it in the PR title too: after the squash, the title is the commit subject, and the generated release notes show only that line.

### 2. Keep old usage working (the default choice)

- The old value still renders the same and still passes the validator. Validators live in `packages/dialtone-vue/common/validators/` (for example `ordinalSizeValidator`, which accepts deprecated aliases when the component's size map includes them) and in component constants, which mark the old entries `(deprecated)`.
- Deprecated slots, props and events follow `.agents/resources/rules/logical-naming.md`; do not invent a second pattern. Accessible-name props are the exception: they follow the alias recipe in `.agents/resources/rules/vue-components.md` (Props), where the new name wins.
- Mark the old API: `@deprecated Use <replacement>` in the prop or slot JSDoc, as `Button.vue` and `Avatar.vue` do.
- When an old prop becomes an alias of a new one, say which wins when both are set, keep the old effective default and validator, and test old-only, new-only, both, neither and an explicit `0` or `false`. When a slot or event moves, keep its scoped bindings and fire both event names during the compatibility window, as SplitButton does.
- Renamed classes and tokens keep both names, the old one marked deprecated where tools can see it. A deprecated token keeps compiling and gets a generated deprecation record, never a hand-written one: `node scripts/generate-migration-guidance.mjs` writes `$extensions.dt.deprecation` (the migration id and one replacement per usage context) for the size, space and success tokens from the helper configs, and the `$deprecated` text for size and space, and CI runs it with `--check`. For another family, extend `computeDeprecations` in `scripts/lib/migration-guidance.mjs`, and add the paths to the inventory in `scripts/tests/token-deprecations.test.mjs`, the drift test, first. The record reaches `doc.json` (CLI, MCP, editor), the lint plugins' generated projections and the docs catalogue, which shows a Deprecated badge and the replacements but not the `$deprecated` text. The command gate is open: for a token the migration makes at least one swap for (lint: when the replacement it recommends for that use is automated), lint, CLI and MCP name `npx --package @dialpad/dialtone-css@9.10.0 dialtone-migrate --only <id> --dry-run`, pinned by `HELPER_VERSION` in `scripts/lib/migration-guidance.mjs`. Bump it only to an exact version that npm shows with `dialtone-migrate` and that passed dry-run and applied runs in projects with older installs. The contributor page `development-design-tokens.md` ("Deprecating a Token") has the details. To deprecate a class, put `// @deprecated Use .d-new-class` unindented on the line directly above its unindented Less rule, as `packages/dialtone-css/lib/build/less/components/input.less` does for `.d-input--error`; the docs build reads it into lookup metadata (rules in `.agents/resources/rules/css-utilities.md`). For a family of classes matched by a pattern, use `metadataRules` in `packages/dialtone-css/postcss/dialtone-docs.cjs` (or `migration-metadata.cjs` for legacy pixel names). Either way, check an exact MCP or CLI JSON lookup. For a component class, put the replacement in the component docs or migration guide, and add an `eslint-plugin-dialtone` rule where consumers should be warned.
- Warn at most once per message, in development only, naming the exact replacement. For a renamed prop, call `warnDeprecatedProp(componentName, vnodeProps, oldName, newName)` from `packages/dialtone-vue/common/deprecated_prop.js`, once, in `created()` (`this.$.vnode.props`) or at the top of `setup` (`getCurrentInstance().vnode.props`). It warns only when the consumer wrote the old name, in camelCase or kebab-case, once per component and prop per page, and never in production. Other runtime warnings follow the same rules: the `process.env.NODE_ENV === 'production'` guard, and a module-scope `Set` so it warns once per page, not once per instance (`warnGetValueTextOnce` in `Slider/Composables/UseSliderValue.js` keeps its flag in the composable, so it warns per instance). Don't warn from a computed value or render path: it runs again whenever its inputs change, and in every instance (`DtText` warns from a computed value).
- Cases review has raised:
  - Removing a motion mode was flagged as breaking.
  - An old spinner was kept as an option instead of being replaced.
  - A deprecated Badge value still rendered but failed the prop validator, so apps got a validator warning on top of the deprecation warning. Keep the old value in the validator until it is removed.
  - A rename wave missed old names. Before calling a rename done, grep the whole repo for every old name, including docs, stories, tests and Combinator variants.
  - Before removing or renaming a value, grep for Dialtone code that passes it to another component (other components' constants, codemods, ESLint autofixes), not only docs, stories, tests and Combinator variants. `CHIP_SIZES` in `ComboboxMultiSelectConstants.js` maps combobox sizes to chip sizes, for example.
- A deprecation that consumers should act on also gets a guide page (Constraints 3), registered with **Breaking?** set to `Deprecation`.
- For a compatible public deprecation meant to ship in a minor, use `feat(<scope>)` and check the affected package's release rules. Don't use `refactor` or `chore` for it.

### 3. If it must break

- Use `feat` or `fix` for a breaking change, with a `BREAKING CHANGE:` footer, and check the affected package's release rules. The footer does not override a custom release rule: `refactor` releases a patch in most packages, and icons, emojis and the language server also patch `build`, `chore`, `ci`, `docs`, `style` and `test`. The CLI and MCP server follow `lookup-release.config.cjs`, where a producer-only break is a patch by design. `feat!:` does not work either: the header pattern in `parser-preset.cjs` has no place for `!`.
- The footer must survive the merge, and only the person merging can keep it. The repo allows squash merges only; the squash keeps the PR title and starts with an empty body, and the PR-title lint reads only the title, so nothing catches a lost footer. The v10 major release first shipped as minor bumps this way (see the body of the v10 retry commit on staging).
- So: put the exact footer at the top of the PR description under "Paste into the squash commit body", and tell the user in chat. After the merge, run `git log -1 --format=%B <squash sha>`; if the footer is missing, tell the user before the next release run.
- Add a migration guide page under `apps/dialtone-documentation/docs/guides/migration/<slug>/index.md` that lists every visible change. Use the shape of `chip-interactive` and `theme-to-mode`: frontmatter (`title`, `description`, `keywords`), a `## TLDR` that opens with a `> [!CRITICAL]` or `> [!WARNING]` callout, a before/after table under `## What Changed`, then `## Migration` with the command and before/after snippets.
- Register the page: one row in the matching section (CSS and Design Tokens, Components or Framework) of the checklist in `apps/dialtone-documentation/docs/guides/migration/index.md`, with the `#` column renumbered, and an entry in `apps/dialtone-documentation/docs/_data/site-nav.json`. A guide that ships a script also lists its command in `index.md` (Constraints 5).
- Before you publish the guide, check its command against the package's `bin` map and `--help` (for example `npx dialtone-migrate --help`), and use the master tool's `--only <id>` form when the stage is registered there. Mention a dry run or other flags only if the runner supports them. Don't add a per-script bin: consumers run `dialtone-migrate --only <id>`, and `scripts/tests/token-deprecations.test.mjs` fails on an `npx` command no package publishes. Older `dialtone-migrate` versions ignore options they don't know, so a guide that documents a newly forwarded option says how to tell whether the installed one has it.

### 4. Codemod behavior

This section is the home for the rules; the pr-prep codemods lens points here.

- Keep rendered behavior, except where the migration guide documents an intentional change.
- Change only what the target component owns.
- Keep explicit values. The Badge codemod overwrote values the author had set on purpose.
- Insert a value only when sure. Otherwise leave the input as it is and report it.
- If ownership, a binding, a spread or competing authored values make a rewrite uncertain, keep that input unchanged through every pass and report its location, the reason and the manual step.
- Skip spreads and other bindings it cannot read.
- Match markup, not text: the Badge codemod renamed words inside quoted attribute values.
- A second run changes nothing in the files: they are byte-identical, there are no new edits, and the same unresolved cases are reported. Counts of converted and protected items can change, and a diagnostic's column can shift when an earlier edit on the same line shortened it.
- One test fixture per case, including each case it must leave alone.

### 5. Writing a migration script

Model to copy: `dialtone_migrate_text_variant/` in `packages/dialtone-css/lib/build/js/`.

**Choose the kind.**

- Config migration, for token and class renames a regex can do safely: one file in `packages/dialtone-css/lib/build/js/dialtone_migration_helper/configs/` default-exporting an object with `description`, `patterns`, `expressions` (`{ from, to }`), and optional `globbyConfig.ignore` and `singlePass`.
- Standalone script, for template changes that must read tags and attributes: a folder `packages/dialtone-css/lib/build/js/dialtone_migrate_<name>/`.

**Config rules.**

- Anchor every regex, with a comment on each boundary (`configs/success-to-positive.mjs`).
- A config that renames a slot, prop, value or event must only touch Dialtone's own: use the `to` builders in `dialtone_migrate/owned_replacements.mjs`, with a capture-free `from`. A function `to` gets the offset and whole file wherever files are rewritten; `dialtone-merge-migrate`'s report also calls it with a single line, so return the match when the text given can't show it is Dialtone's.
- A migration whose old and new values overlap (`color-stops`, `stack-gap-to-spacing`) sets `scale` and is planned by `dialtone_migrate/scale_plan.mjs`: nothing converts without `--from-9` (see "Running migrations" before adding it), converted folders are recorded in `.dialtone-migrations/`, and the run, dry run, health check and `dialtone-merge-migrate` read the same plan. The helper refuses it.
- The master tool replaces across the whole file and repeats until nothing changes. Each `from` must not match its own replacement, or the rename applies twice or never stops; otherwise set `singlePass: true` (`color-stops`).
- `runConfigMigration` reads `description` (it fails without one), `singlePass`, `from`, `to` and the `{ext,...}` part of `patterns`. It never applies `globbyConfig.ignore` or the folder part of `patterns`; it walks files itself, skipping its fixed `DEFAULT_IGNORE` folders, nested repositories and anything `git check-ignore` reports. Config-declared exclusions work only through `dialtone-migration-helper`. An expression with a `transform` (helper only) throws in the master tool, so a config that uses one cannot be registered as `type: 'config'`.
- It skips whole files with three or fewer line-break characters (`\n` or `\r`, so a CRLF counts twice) as minified, so such files are never migrated.

**Register it** in the `MIGRATIONS` array in `packages/dialtone-css/lib/build/js/dialtone_migrate/index.mjs`. Array order is the `--all` run order: a `required` entry goes where its order is right relative to the others, an `opt-in` entry in the opt-in group. Fields:

- `id` (what `--only` takes), `name`, `description`. `--help` prints id and `name`; `description` shows in the interactive list and `--health-check`.
- `category`: `'required'` (breaking; `--all` runs these) or `'opt-in'` (needs `--include-opt-in`, `--only` or a pick in the interactive list).
- `type`: `'config'` (with `configName`), `'standalone'` (with `scriptDir`) or `'manual'` (only prints that manual work is needed).
- `detectPatterns` (what the health check counts as pending; `text-variant` and `stack-wrap` have `[]`, and the check calls the `transformContent` of `text-variant` and `icon-components`, and `stack-wrap`'s `listCandidates`, which also checks the installed DtStack) and `fileExtensions`.
- Optional: `scale` (the two migrations planned by `scale_plan.mjs`; they run first), `after` (skipped while that scale migration leaves values), `supportsPackageArg` (only if it injects imports and accepts `--package`), `supportsLinkRenderingArgs` (link-rendering only), `reportOnly` (a standalone script that only lists changes, such as `stack-wrap`: the runner skips its confirmation when only such stages are selected and reports the run as manual work). `extraArgs` is typed but unused.

**Write the transform** (standalone).

- Export `transformContent(content, options)`. `text-variant` takes `{ vue }` and returns `{ transformed, count, protectedCount, diagnostics }`; a diagnostic is `{ line, column, reason, action }`, printed as `<file>:<line>:<column>: <reason>. <action>`. Older scripts return `warnings` strings.
- Skip comments, `<script>` and `<style>`. Read tags with `scanTags` from `dialtone_migrate/markup.mjs`, not with a regex over whole tags: it keeps attribute values apart from names and gives each tag its `owner`, so a nested component's slots aren't taken for Dialtone's. It also scans comments and script strings, so skip those yourself. A script that matches text wraps its `transformContent` in `leavingQuotedMarkup`. To add a component import, use `dialtone_migrate/import_path.mjs`: when `importsComponent` is false, take `importPath` from `planImport`, with no fallback path of your own; when it returns a `problem`, leave the file unchanged and report it. The rest is still copied: `maskInertContent` is copied, and differs, in the chip-interactive (shortest), link-rendering and typography scripts. `text-variant` uses its `openingTags` tokenizer, which also skips `{{ }}`, `v-pre` and raw-text elements; `stack-wrap` has its own copy. `flex-to-stack` and `stack-wrap` share the DtStack version and wrap-conflict checks in `dialtone_migrate/stack_wrap_support.mjs`.
- Guard `main()` with the `realpathSync(process.argv[1])` check newer scripts use, so tests and the master tool can import `transformContent`.
- The master tool runs the script as a child process with `--cwd`, `--dry-run`, `--yes` and `--no-import` when set, and `--package` with `supportsPackageArg`. With `supportsLinkRenderingArgs` it also passes `--include-markdown` and `--link-transforms <list>`, which it checks with link-rendering's exported `readLinkTransforms` before any migration runs; run directly, the script uses the same reader and refuses its removed `--only=<list>` spelling. The transform list isn't `--only`, which selects migration ids. Exit non-zero on failure.
- Behavior rules: Constraints 4.

**Test it** with `node:test`; cases and the second-run check follow Constraints 4. From `packages/dialtone-css/lib/build/js`, run a standalone script's tests with `node --test <folder>/test.mjs` (link-rendering instead has `link-nav`, `button-nav`, `underline` and `cli` files: `node --test dialtone_migrate_link_rendering/*.test.mjs`) and a config's with `node --test dialtone_migration_helper/tests/<config-name>.test.mjs`. CI runs every `test.mjs` and `*.test.mjs` under `lib/build/js` through `pnpm --dir packages/dialtone-css test`, so name the file one of those and use `node:test`, not Vitest.

- Standalone: `test.mjs` beside `index.mjs`; `text-variant/test.mjs` is the model, including the rerun check (`rerun.transformed`, `rerun.count`).
- Config: `dialtone_migration_helper/tests/<config-name>.test.mjs` using `applyConfig` from `tests/helpers.mjs`. Add a test that applies the config to its own output and gets no change. `applyConfig` mirrors the helper (one pass, replacing inside the matched text), not the master tool, so a regex with lookarounds also needs an applied run through `dialtone-migrate` on a scratch copy, diffed against the `applyConfig` output (`--dry-run` only lists files and replaces nothing).
- A test that reads a file outside `lib/build/js` (the typography test reads DtText's `TextConstants.js`) needs that path covered by the workflow's `paths` lists and its `lint_plugins` filter in `.github/workflows/unit_tests.yml`, and listed in the `migration script changes run every migration test` case in `scripts/retrieval/ci-routing.test.mjs`. Without it, CI skips the test when that file changes.
- Registering changes the counts pinned in `dialtone_migrate/test.mjs`: a `required` entry changes the required count and the total, an `opt-in` entry only the total.

**Wire it up.**

- Guide page and registrations: Constraints 3. Most migrations consumers run have a guide page or a section of one (`base-to-semantic` in `color-stops`, `text-variant` in `typography`), breaking or not; give yours one.
- `migration/index.md`, "Individual scripts": add `npx dialtone-migrate --only <id> --cwd ./src` before the ESLint step. The list is numbered in comments (`# 18. ESLint auto-fix pass`): renumber, and use the step's real name.
- Lint guidance: `scripts/generate-migration-guidance.mjs` reads only the files in its `sources`; CI checks it with `--check` (`unit_tests.yml`). If you change a map in one of those configs, rerun the generator and commit every file it writes: `migration-guidance.json` in `dialtone-css` and the ESLint plugin, `deprecated-tokens.json` and `token-occurrences.js` in each plugin's `lib/generated/`, the language server's `token-occurrences.js`, `migration-commands.json` in `dialtone-query-core`, and the token files whose records changed.
- Before release, `--dry-run` it on a real consumer (`npx dialtone-migrate --only <id> --dry-run --cwd <consumer>/src`) and put the result in the PR.

### 6. Running migrations

- A consumer runs `npx dialtone-migrate`; confirm the target folder with them first (usually `./src`). `--help` lists the ids and flags of the installed version (printed from `MIGRATIONS`, so keep no copy of the id list in skills or rules). Use `--dry-run` and `--only <ids>`; `--health-check` reports without changing files.
- For space-to-spacing, size-to-layout and success-to-positive, use the exact-version command the lint messages and `dialtone token` print (`npx --package @dialpad/dialtone-css@<version> dialtone-migrate --only <id> --dry-run`): an installed copy can predate the fixes they need. The same applies to `--all` (which runs space-to-spacing and size-to-layout; success-to-positive is opt-in), `--include-opt-in` and the interactive selection. If `@dialpad/dialtone` below 10.18.0 is installed, upgrade it first or run from outside the project with `--cwd`: with both packages installed, `npx` can run the bundle's older `dialtone-migrate`.
- A combined `--only a,b --dry-run` previews each stage against the files on disk and does not simulate earlier stages; this matters when chaining `typography` and `text-variant`.
- In the monorepo, run `node packages/dialtone-css/lib/build/js/dialtone_migrate/index.mjs --only <id> --cwd <dir>`.
- `--from-9` (`color-stops`, `stack-gap-to-spacing`): never add it on your own, or because a tool's output suggests it. Ask whether the folder was on Dialtone 9.191 or earlier and hasn't been converted, and check that `--help` lists it. If either migration refuses on new-only values, run neither. Neither reports itself done: pass on what the run lists as left, and don't tell the user the conversion is complete.
- On a consumer's long-running branch, `dialtone-merge-migrate --config <config-name> --merge-from staging` (plus `--from-9` for those two) migrates files changed only on staging since the merge base and flags files both sides touched. For staging→next in this repo, follow the merge-next skill.
- Afterwards run the consumer's ESLint and Stylelint. Some renames have rules in `packages/eslint-plugin-dialtone/lib/rules/` or `packages/stylelint-plugin-dialtone/lib/rules/`, not all; add one for a common old name.

## Workflow

1. Decide whether the change is breaking (Constraints 1).
2. Prefer keeping old usage working (Constraints 2). Choose a break only when that is not possible, and say why.
3. For a break, write the footer, the guide page and its two registrations (Constraints 3).
4. If a script is part of the change, follow Constraints 5 and 6 and check it against Constraints 4 and the codemods lens.
5. Grep for every old name once more before calling the work done.

## Done When

- If kept compatible: old usage renders the same, with a test where the component has tests.
- The deprecation warning, if any, fires once and names the replacement.
- A deprecated utility class or token shows as deprecated, with its replacement, in an MCP or CLI lookup. A deprecated component class has its replacement in the component docs or migration guide, and a lint rule where consumers should be warned.
- If breaking, a deprecation consumers should act on, or a migration consumers run: the guide page lists every visible change and is registered.
- If the change is breaking, the PR description carries the footer for the merger, and the squash commit was checked for it after the merge.
- A codemod's fixtures pass and a second run leaves the files unchanged. A new script is also registered, listed in the migration `index.md` and dry-run on a real consumer.

## Verification

- Focused component tests, and the commands from `.agents/resources/validation.md`.
- Migration scripts: the tests in the `validation.md` row for `packages/dialtone-css/**`. The `test-lint-plugins` job in `.github/workflows/unit_tests.yml` runs them through `pnpm --dir packages/dialtone-css test`; run that locally as well and report the result in the PR.
- `pnpm nx run dialtone-documentation:lint` and `pnpm nx run dialtone-documentation:test` for the guide page and `site-nav.json`, per `validation.md`.

## References

- `.agents/resources/validation.md`
- `.agents/resources/rules/logical-naming.md`
- `.agents/resources/rules/vue-components.md`
- `.agents/skills/pr-prep/references/specialists/codemods.md`: the reviewer lens for a codemod diff.
- `.github/COMMIT_CONVENTION.md`
- `packages/dialtone-docs/src/content/workflows/workflow-conventional-commits.md` (Breaking Changes)
- `packages/dialtone-css/lib/build/js/dialtone_migrate/index.mjs`: the `MIGRATIONS` registry and the CLI.
