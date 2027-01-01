---
type: workflow
category: workflows
keywords: [ci, github-actions, workflows, unit-tests, visual-tests, a11y, percy, deploy, bundle-size, lint, nx, gcp, storybook]
ai_summary: All GitHub Actions workflows in Dialtone — what each does, what triggers it, required checks before merge, and the tools used at each step.
last_updated: 2027-01-01
related_packages: [dialtone-vue, dialtone-documentation, dialtone-query-core, dialtone-cli, dialtone-mcp-server, dialtone-docs]
---

# CI Pipeline

Dialtone uses GitHub Actions for all CI. Workflows live in `.github/workflows/`.
The shared composite action at `.github/actions/setup-environment/` installs pnpm
and Node.js and runs `pnpm install`. The separate `visual_percy_parity.yml` and `visual_percy_diagnostic.yml` workflows
use source-specific setup so their approved source and capture harness can remain
in sibling checkouts.

## Environment Versions

Shared setup and the reference workflows read these from their selected source checkout:

| Tool    | Version | Source                                |
| ------- | ------- | ------------------------------------- |
| Node.js | 24      | `.nvmrc`                              |
| pnpm    | 11.9.0  | `packageManager` in root `package.json` |
| NX      | 19.8.0  | `nx.json`                             |

All workflows set `HUSKY: 0` to disable git hooks in CI.

## Required Checks (Must Pass Before Merge to `staging`)

Workflow triggers, path filters and job-level conditions determine which checks run. Branch protection determines which checks must pass before merge.

| Check | Workflow | Command |
|-------|---------|---------|
| Lint PR Title | `lint-pr.yml` | `pnpm commitlint` against PR title |
| Unit Tests | `unit_tests.yml` | Path-filtered test jobs; see `unit_tests.yml` below |
| Accessibility Tests | `a11y_tests.yml` | `pnpm nx run dialtone-vue:test:a11y` |
| Bundle Size Check | `bundle-size-check.yml` | `pnpm pack` + size comparison |
| Visual Tests | `visual_tests.yml` | `pnpm nx run dialtone-vue:test:visual` (required only with `visual-test-ready` label) |

---

## Workflow Reference

### `unit_tests.yml`

**Trigger:** Push to `staging` and pull requests touching Vue, CSS, tokens, icons, Combinator, query-core, CLI, MCP, documentation content/generators, generator tests, ESLint, the language server, shared retrieval fixtures, root `nx.json`/`package.json`/`pnpm-lock.yaml`/`pnpm-workspace.yaml`/`.nvmrc`, the setup-environment action, agent skills and rules, or the lookup workflow itself. Exact paths are listed in `unit_tests.yml`.

**What it does:** A `changes` job (`dorny/paths-filter`) decides which test jobs run. Each job sets up the environment, then runs its commands:

| Job               | Runs when these change                                                                                              | Command                                                                                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test`            | `packages/dialtone-vue/**`, `packages/dialtone-emojis/**`                                                           | `pnpm nx run dialtone-vue:test:coverage`                                                                                                                                                              |
| `test-tokens`     | `packages/dialtone-tokens/**`                                                                                       | `pnpm nx run dialtone-tokens:test`                                                                                                                                                                    |
| `test-emojis`     | `packages/dialtone-emojis/**`                                                                                       | `pnpm nx run dialtone-emojis:test`: builds the emoji data from emoji-toolkit, then tests the ESM and CommonJS builds                                                                                  |
| `test-claude-design` | `packages/dialtone-claude-design/**`, its guide page (`workflow-claude-design.md`), its release workflow (`.github/workflows/claude-design.yml`), `.lintstagedrc.js`, `eslint.config.js`, `pnpm-lock.yaml`, `unit_tests.yml` and the setup action | `pnpm nx run dialtone-claude-design:lint`, then `pnpm nx run dialtone-claude-design:test` (includes the scrub check over the package, the guide page and the release workflow) |
| `test-combinator` | `packages/combinator/**`                                                                                            | `pnpm nx run dialtone-combinator:test`                                                                                                                                                                |
| `test-icons` | `packages/dialtone-icons/**`, root `nx.json`/`package.json`/`pnpm-lock.yaml`/`pnpm-workspace.yaml`, `.nvmrc`, the setup-environment action and this workflow | `pnpm nx run dialtone-icons:test`, then `pnpm --dir packages/dialtone-icons exec gulp` (the icon build and its checks, run without the Nx cache so failures print as file annotations). Advisory, not a required check |
| `test-lint-plugins` | Lint packages, every migration script under `packages/dialtone-css/lib/build/js/**` and the source files its tests read (dialtone-css `package.json` and `postcss/constants.cjs`, DtText's `TextConstants.js`), `pnpm-lock.yaml`, canonical migration guidance, its generator and tests, the shared reference parser and its generated copies, the query-core command projection, the token source, hand-written copies of the pinned migration command (documentation guides, contributor docs and agent guidance) and this workflow | Guidance generation check (including the token deprecation records, the lint projections and the command projection), the token deprecation, generator and lint-projection tests, every migration script `node:test` suite (`pnpm --dir packages/dialtone-css test`: each `test.mjs` and `*.test.mjs` under `lib/build/js`), and Stylelint package tests |
| `test-language-server` | `packages/language-server/**`, `packages/dialtone-tokens/**`, `pnpm-lock.yaml` and this workflow | `pnpm nx run dialtone-language-server:test`: provider-level tests against a real Volar language service, after building `doc.json` |
| `test-cli`        | Lookup adapters, their source datasets/generators/tests, documentation pages, ESLint, and shared retrieval fixtures | Build CLI/MCP and their datasets; run query-core, CLI, AI docs and ESLint tests; run the component metadata generator suites, shared fixture/cache contracts, cross-adapter retrieval regressions, MCP query protocol contracts, the MCP skills and setup suites, MCP startup/shutdown and shared-core release selection, and existing documentation search scenarios; last, check Combinator controls and documented defaults against component props (`dialtone-combinator:check-controls`) |
| `qualify-lookup-candidate` | Lookup and release code (`lookup_release`) on PRs; the `test-cli` paths on staging pushes | Pack the umbrella runtime closure and both adapters from the PR, build every delivered example against those archives and probe the installed CLI/stdio MCP bundles (`qualify-release-examples.mjs --mode candidate`); uploads the receipt and reports |

The `test` job outputs a coverage report in JSON and HTML. Coverage thresholds enforced: 80% branches, 70% functions, 85% lines and statements. Build fails if thresholds are not met.

The lookup build runs `pnpm nx run-many -t build -p dialtone-cli dialtone-mcp-server`. It builds Vue as a dependency and runs its strict consumer declaration check. Changes to `pnpm-workspace.yaml` also route to this job so compiler overrides are checked. It generates the component, token, utility, icon, and documentation data the tests consume. Changes to source content also run these suites, so a component, icon, CSS rule, or docs-page change can expose retrieval regressions on the same PR.

Directive MDX sources (`packages/dialtone-vue/directives/**/*.mdx`) also feed the corpus and route to `test-cli`. They run `docs_tests.yml` as well, which builds the corpus before testing extraction.

The lookup job also checks generated utility metadata, recommendation strings, the built flex-basis rules, the built zero sizing rules and that the built stylesheets compile through Less, with `node --test scripts/tests/dialtone-recommendations.test.mjs packages/dialtone-css/postcss/dialtone-docs.test.cjs packages/dialtone-css/postcss/flex-basis.test.cjs packages/dialtone-css/postcss/zero-sizing.test.cjs packages/dialtone-css/postcss/less-compile.test.cjs`. A separate `test-lint-plugins` job checks generated migration guidance and the token deprecation records against the unchanged helper configs, runs the token deprecation and lint-projection tests and every migration script test, and runs Stylelint. The token deprecation test also checks that every hand-written copy of a migration command is the pinned form, so guide and guidance changes trigger the job. The lint-projection test checks the shared reference parser and checks the lint plugins' property routes against the real size-to-layout helper. ESLint runs once in `test-cli`.

Documentation-link inputs also include the shared component-name normalizer, site-reference, frontmatter and source-page helpers. MCP protocol contracts run with `pnpm nx run dialtone-mcp-server:test-protocol`, whose target depends on the MCP build; the documentation suite runs once and includes source-derived link checks.

The shared fenced-demo parser (`fenced-demo-shared.js`) also feeds example generation. Parser-only changes trigger the lookup job on pull requests and staging pushes.

Shared contracts run with `node --test scripts/retrieval/*.test.mjs`; `node scripts/retrieval/run.mjs` exercises query-core, CLI JSON and live MCP tool responses. The retrieval harness disables optional registry update-check I/O for deterministic lookup checks. Known retrieval failures carry a precise assertion, owning issue and removal condition; an unrelated failure or unexpected pass fails the job. These checks do not establish startup/network behavior or consumer build compatibility.

`qualify-lookup-candidate` runs on PRs that match the `lookup_release` filter and on staging pushes that match the `cli` filter (the `test-cli` paths). Other PRs skip it. The filter covers query-core, the CLI, the MCP server, the documentation dataset generators (`packages/dialtone-docs/src/generators/**`) and the helpers they import, the Vue metadata generator (`scripts/build-dialtone-vue-docs.mjs`) and its helpers, `scripts/lib/**`, the Combinator preset example generator, classifier, Vite config and shared `src/lib/**` code (not its variants), `scripts/retrieval/**`, `lookup-release.config.cjs`, `release.yml`, `publish-web.yml`, this workflow, `entry/**`, `gulpfile.cjs`, and root `package.json`, `pnpm-lock.yaml` and `nx.json`.

A component, CSS, token, icon or docs PR still runs `test-cli`, which builds the lookup datasets and runs the retrieval regressions. When a PR skips the job, a change that breaks only a delivered example's consumer build against the packed archives, or the installed packed CLI/MCP delivery, first fails on a staging push that runs it. (Renaming an example ID the probe looks up by name still fails in the PR: the `test-cli` suites assert those IDs too.) Unit Tests runs on staging share one cancel-in-progress group. A later staging push can cancel a qualification run, and if that push doesn't match the `cli` filter, nothing replaces it until the next matching push. The lookup adapters and their runtime closure never publish unqualified: `publish-web.yml` qualifies them in release mode before publishing them.

The MCP startup target (`pnpm nx run dialtone-mcp-server:test-startup`) also depends on its build, so startup and shutdown checks run against a built server. The release-path suite (`pnpm --dir packages/dialtone-mcp-server test:release-paths`) checks source selection, tool-versus-producer release severity and exclusion of release-bookkeeping notes for both adapters using the installed release implementation without publishing packages. The skills suite (`pnpm --dir packages/dialtone-mcp-server test:skills`) checks the assistant skills the MCP package ships: frontmatter, the MCP tools they name, packed files and the `install-skill` command (copies, version stamps, the overwrite safeguards, and the built server running it). The setup suite (`pnpm --dir packages/dialtone-mcp-server test:setup`) runs `setup` and `setup --check` against the built server in throwaway apps with stub packages, and the launcher it writes. Changes to their shared policy, `lookup-release.config.cjs`, route to this job on PRs and staging. The documentation app's manifest also routes here because it supplies the link generator's parser dependencies; both documentation manifests participate in the docs build hash.

---

### `agent-guidance.yml`

**Trigger:** Every pull request and every push to `staging`, with no path filter.

**What it does:** The `test-agent-guidance` job runs `node .agents/evals/run-skill-contract-evals.mjs`: skill structure, wrappers, rule parity, and no deprecated Dialtone names shown as current. It then runs `node --test .agents/evals/skill-activation/score.test.mjs`, which scores a right and a wrong answer for every case in `cases.json`. No dependency install.

---

### `dialtone-documentation-tests.yml`

**Trigger:** Push to `staging` and pull requests touching `apps/dialtone-documentation/**`, `.agents/evals/deprecated-names.mjs`, the Vue docs generator, `scripts/lib/**/*.mjs`, `scripts/tests/**`, `scripts/retrieval/profiles.mjs`, the imported common helper, `packages/dialtone-css/**`, `packages/dialtone-tokens/tokens/**`, this workflow, or `pnpm-lock.yaml`. The dialtone-css and token paths are there so a change that removes a class a docs class table names fails `class-tables.test.mjs` on its own PR.

**What it does:** Checks Markdown pages and Vue examples under `apps/dialtone-documentation/docs` and the site's `postcss.config.mjs` for deprecated pixel utility names and selector patterns. Migration guides, What's New posts, and test fixtures are exempt. The check fails if the scan finds no Markdown pages or Vue examples, or if the PostCSS config is missing. The frontmatter check validates `docs/_data/new-items.json` and rejects authored `new` statuses on pages and navigation. On pull requests, `lint-frontmatter.mjs --base HEAD^1` also requires added components to start at `ready` with a non-withdrawn entry in `new-items.json` or `beta` without one. A component promoted from `beta` to `ready` also needs a non-withdrawn entry. Every entry is validated, including those outside the first nine. Branch-sync PRs from a long-lived branch in this repository (`staging`, `next`, `alpha`, `beta`, `production`) skip both PR base checks. Then runs `pnpm nx run dialtone-documentation:test`, builds the documentation site (the build runs the same frontmatter check without the PR base checks) with `pnpm nx run dialtone-documentation:build`, and runs `verify-llms.mjs` on the built files. Both files must be nonempty. `llms.txt` needs a heading, a blockquote summary, a separate details paragraph, a count-free header and labeled links. `llms-full.txt` must have no empty page headings. The documentation test target also runs playground routing, page coverage, preset lifecycle smoke tests, and utility tests for presets and the table of contents. Generator/helper/test routing runs the existing documentation checks. The public-identity generator suite runs after the lookup build.

---

### `visual_tests.yml`

**Trigger:**
- Push to `staging` (CSS, token, Vue, story file paths)
- PR with `visual-test-ready` label (same paths)
- PR events: `unlabeled`, `labeled`, `synchronize`, `opened`

**What it does:**
1. If PR lacks both `visual-test-ready` and `no-visual-test` labels → posts a comment prompting for one
2. If `visual-test-ready` label is present → runs `pnpm nx run dialtone-vue:test:visual`

**Tool:** Percy (`PERCY_TOKEN` secret). Compares Storybook screenshots against the base branch.

`cancel-in-progress: false` — visual test runs are not cancelled when new commits push. This avoids wasting Percy snapshot quota on partial runs.

---

### `visual_goblin_pilot.yml`

**Trigger:** Maintainer-run `workflow_dispatch` using the trusted `staging` workflow ref and a separate full 40-character `source_sha` already merged into `staging`. Select `staging` in the Run workflow branch selector or use `--ref staging`. The selected workflow definition and the checked-out source are separate trust decisions; a valid source SHA does not validate an unreviewed workflow ref. The job verifies ancestry before executing repository-local setup or code. There are no automatic PR, fork or push triggers. GitHub requires the workflow to exist on the default branch before it can be dispatched.

**What it does:** Runs the isolated `tools/visual-tests` pilot on native AMD64 Ubuntu. It runs the harness helper tests and typecheck, verifies the renderer, builds and fingerprints Storybook, fetches verified image fixtures, reconciles story coverage and, by default, compares 69 reviewed pilot captures across 41 selected stories. The optional `capture_batch=avatar-group` input compares the six accepted Avatar Group initial-state references as a focused subset; the complete pilot includes those same references. The optional `capture_batch=badge` input compares the four accepted Badge references as a focused subset of the complete pilot. The optional `capture_batch=core-components` input compares 20 accepted Banner (seven), Button (six), Breadcrumbs (four), Link (two) and Icon (one) references as a focused subset of the complete pilot. These native initial-state images were reviewed and copied byte-for-byte from run 51141599850; all seven Banners captured without additional HTTP 404 or console/request/asset errors. All original 49 baselines and Percy remain unchanged. All 69 comparisons passed three times on tested source `9711160e8` (207/207), and the native regression/update/restore cycle passed with all 69 restored comparisons. These results validate only that source; later revisions require their own validation. It retains the existing screenshot args/globals, adds content/count readiness checks and requires the Breadcrumbs router initial state. Six standard Banner candidates explicitly normalize the ordinary `backgroundImage: null` source value to the component's empty-string no-image value before opening; this prevents `/null` requests without changing story files or `parameters.percy`. Changed source values or screenshot-controlled backgrounds fail rather than being overwritten; the real Custom Background image is preserved. Banner candidates whose copied initial visibility stays hidden use the existing story show button before the normal guards; already visible Banners are left in place. Missing references fail while retaining candidates for native review, without promoting coverage or accepting images. Unsupported batches fail preflight before isolated private installation. The normal readiness and asset checks apply; missing references fail while retaining candidate PNGs and are never accepted automatically. Focused Avatar Group, Badge and Core Components artifact names use `-avatar-group`, `-badge` and `-core-components` respectively; their per-source concurrency groups are isolated. Omitting the input selects the complete pilot and retains its default artifact name and concurrency key. The pilot build bypasses Nx cache and binds source state to the complete built output, without changing the existing Percy build target. Explicit registry authentication is supplied only to the isolated dependency install, but read-only package permission lasts for the entire job. Unmerged public/fork revisions keep existing checks and maintainer visual review. Do not install the private harness alongside contributor-controlled code; credential cleanup does not isolate installed package contents.

The optional `capture_batch=forms-and-content` input captures 94 pending initial-state stories across 30 component families as a separate candidate batch. It preserves resolved screenshot args/globals and the existing request, console, asset and comparison guards, with explicit content/count checks. The first native run is expected to fail on missing references while retaining all 94 candidate PNGs for review. It does not add accepted coverage or modify the default 69-case pilot. Five Emoji/Emoji Text Wrapper stories with SVG/custom-image fixture gaps remain deferred. Prose has a parity-only placeholder fixture and remains outside this pilot batch pending native capture and review. Text Slide, interactive validation and broader interaction states remain outside this batch. Its artifact/concurrency suffix is `-forms-and-content`; existing pilot/subset keys, triggers, permissions, required checks and Percy are unchanged. The regression workflow rejects this candidate batch. Native image review and baseline acceptance remain separate follow-up steps.

The workflow compares existing baselines and never updates them. Until reviewed native AMD64 PNGs are committed, the comparison fails and retains actual images as review candidates. Reports and renderer metadata are uploaded even on failure and retained for seven days. Private dependencies use an uncached temporary pnpm store; an always-run cleanup removes that store and the harness `node_modules` after upload. The default root pnpm cache is unchanged. Workflow logs follow the repository retention policy.

This is an optional pilot. Percy and the existing required checks remain in place. Private pilot validation of public/fork changes waits until those changes are trusted and merged into `staging`.

### `visual_percy_parity.yml`

**Trigger:** Separate maintainer-run `workflow_dispatch` from trusted `staging`,
with a full `source_sha` already merged into `staging`. The default source is the
approved Percy build #2270 commit, and the capture requires that exact revision;
later source-equivalent SHAs are rejected. There are no automatic PR, fork or push triggers.

**What it does:** Preserves 287 original approved Percy PNGs in a separate export
and captures their Storybook states at 1280×1024 with normal motion and the existing
Percy progress CSS. Source is checked out at the requested merged commit, while
capture code comes from the trusted workflow commit. The approved source and harness
are sibling checkouts (`.percy-parity-source` and `.percy-parity-harness`) so Nx sees
only the approved source's projects. Source-specific pnpm/Node setup reads that
checkout's package metadata, version file and lockfile; dependency installation
runs there. Equal/nested checkout paths are rejected before graph discovery, and
parity builds retain verbose Nx error details. The job rejects a source SHA differing from the trusted export before source-local
setup or private installation. It checks the full tracked source tree for staged
and unstaged edits before/after build and capture, in addition to source/index
fingerprints and image hashes. It runs the native AMD64 capture with full document height clipped to 1280px
width. A rejected rebuild loses its provenance stamp. The Prose placeholder is
pinned in a parity-only manifest selected by `percy:assets`; default pilot and
regression asset preparation keep their original provider set. Both profiles use
the integrity-checked ignored image cache. It retains actual/expected/diff reports and
state/renderer metadata for seven days, including failures. Snapshot updates are
unavailable; expected images are disposable copies of the immutable export.

This is optional parity preparation, not a required check or a claim of matching
all Percy pixels. Browser/font, clock, GIF and fixture differences remain validation
gates. The existing pilot references, coverage, Percy configuration and workflow
are unchanged. Private dependencies remain restricted to trusted maintainer runs;
public/fork revisions retain the existing checks and maintainer visual review.

### `visual_percy_diagnostic.yml`

**Trigger:** Separate maintainer-only `workflow_dispatch` from trusted `staging`
with the exact approved Percy source SHA. It has its own concurrency group and
no PR, fork or push trigger.

**What it does:** With the default `diagnostic_batch=renderer`, builds the approved
source once and runs ten representative stories in six sequential native AMD64 profiles. Four use the unchanged pinned
Docker renderer with default/LCD/hinting flag controls. Two use hash-pinned Chrome
for Testing 155.0.8059.84 and 156.0.8078.80 on the same Linux runner host, so browser
version is controlled independently of the Docker font environment. All profiles
record actual glyph-font names, computed styles, focus and observed browser flags.
Reports, candidate/expected/diff PNGs and a combined summary are kept separately
for seven days; browser archives/binaries are excluded and temporary installs are
cleaned. Comparison/readiness failures remain failures while every profile is
attempted. This is diagnostic evidence, not baseline approval or a required check.

The optional `diagnostic_batch=font-ab` uses the same pinned Docker browser and
no-LCD setting for 42 captures: four ten-story controls for subpixel positioning
and a generic-monospace Liberation Mono alias, plus two Modal Default controls
that preserve or blur the initially focused close button. The alias is confined
to a separate temporary container; installed font hashes and actual glyph fonts
are audited. Both containers require verified removal. Modal probes assert that
focus changes preserve dialog geometry, text and open state. Font/geometry/focus
metadata and reports use separate `percy-font-ab` output and a `-font-ab` artifact
and concurrency suffix. Host browser downloads are skipped for this batch.
These are hypotheses under investigation; they do not accept a new capture policy.

The optional `diagnostic_batch=font-raster` isolates Liberation Sans raster settings
in 20 captures: system-default, none, slight, full and slight-autohint policies,
each over Badge Default, Codeblock Default, Text Variants and Root Layout Sticky
Header. All use the same no-LCD Docker browser and exact audited native font bytes.
Codeblock's explicit Mono font is the negative control. Four fixed presets affect
only Sans font patterns in separate temporary containers; no fonts are installed
or replaced. Audits record requested Fontconfig settings, version/table hashes and
package versions, and require unchanged font identities across controls. These
are Fontconfig results, not a guarantee of final browser rendering settings.
Reports and metadata use `percy-font-raster` output and a `-font-raster` artifact
and concurrency suffix, with no host browser downloads and verified container
cleanup. Native run 52330915581 saved all 20 images; comparisons failed only on
historical pixel differences. Slight/autohint matched the control, while none/full
hinting worsened the overall result. No variant is adopted; the bounded font
experiment is closed. Existing batch defaults and ordinary CI behavior remain
unchanged.

These workflows are temporary migration diagnostics. Exact historical Percy pixel
equality is not a replacement acceptance requirement: the planned replacement
needs complete reviewed story/state coverage, healthy captures, Playwright
baselines generated with the selected pinned renderer, repeatability and a
review/selective-update route. A substantial speed improvement without losing
quality is also a migration objective: benchmark capture and complete CI time
with the same timing boundaries, source/state coverage and quality guards. No
speedup is established by these diagnostic runs. Before cutover, retain Percy
and Playwright outputs
for matched base/head sources and story states, compare which changes each flags,
and resolve missed changes or unexplained extra failures. Percy remains
authoritative during that side-by-side validation period. The exact-source
reference workflow is not the current-source PR route. Retire the diagnostic workflow and its profile/browser/
font tooling after recording the final policy decision; retire historical capture
after migration review and replacement coverage. Consolidate useful pilot states
and regression checks before removing their entry points. The executable paths
remain unchanged here. See `tools/visual-tests/README.md` for the cleanup gates;
Percy removal, required checks and credentials remain separately authorized work.

Both reference workflows run native browser contracts for first-frame GIF capture,
finite-transition/geometry readiness, font telemetry and modal focus. The capture
retains source/fixture hashes and guards. Only the explicit `modal-blurred`
diagnostic control changes initial focus; normal captures preserve it. Existing
Percy, 69 pilot baselines and 287 exported originals remain unchanged. See
`tools/visual-tests/PERCY-PARITY.md` for commands, limitations and remaining gates.

### `visual_current_capture.yml`

**Trigger:** Maintainer-only `workflow_dispatch` from trusted `staging`, with a
full source SHA already merged into `staging` and two or three repetitions. The
source and capture harness use separate sibling checkouts. There are no PR, fork
or push triggers, new required checks or changes to Percy.

**What it does:** Builds/fingerprints the selected source once, verifies native
AMD64 rendering and existing browser contracts, prepares integrity-checked public
fixtures, then reconciles the live Storybook index/metadata. Explicit story-level
Percy skips are retained as exclusions; legacy configured exclusions remain
inactive. It captures every other story with Percy-style initial URL states in
separate runs at 1, 2 and 4 workers, interleaved over the requested repetitions.

Candidates use the pinned test-goblin renderer with 1280×1024 framing, normal-motion
media preference, native time and first-frame GIF handling. Policy version 5 loads
metadata without mounting the target story, records guarded Datepicker Date and
Banner null-background repairs, seeds Focusgroup Recipes' initial avatar colors,
settles looping Motion Text at its public resting state, and waits for Jumpy
Upload's completed sequence. Screenshot preparation
finishes finite CSS motion, resets infinite CSS motion to its first frame, and
requires consecutive identical paints with a remeasured full-height clip and
renewed asset readiness. Custom Avatar, Hovercard Default and Hovercard With Input keep their
existing avatar filter/mask on consistent compositor layers with assertions for
filter, mask and geometry. Emoji Text Wrapper Variants' critical rounded button
and Tabs Overflow Menu Clipped's three chevrons use guarded compositor hints;
target counts, styles, content, descendant geometry, closed menus and focus must
remain unchanged. Byte comparisons stay exact.

Policy 5 wraps Box/Text presentation galleries, applies a guarded column argument
to the RTL story root, and captures Tooltip Variants as 19 isolated native-pixel
views in one story sheet. Shared stories and Percy screenshots remain unchanged.
Custom Emoji's unregistered source shortcode is recorded; this manual view uses
registered `:blinkingguy:` with a hash-pinned local SVG. The former invalid-image
404 exception is removed. All asset, console and runtime failures remain blocking;
the fixture tests custom-image rendering, not production artwork parity.
Declared/effective args, state and PNG hashes, per-story
stage timings, per-run wall timings and separate build/inventory timing are
retained in HTML/JSON reports. Missing, failed, skipped or retried captures,
observed-state drift and byte instability fail the benchmark and suppress speedup
claims. An unstable last image remains failure evidence. No candidates are
approved as baselines by this workflow.

Per-run timing includes browser startup/capture/reporting and excludes shared
preparation and source audits. Use completed GitHub job timing for complete CI
duration. This is a six- or nine-run warm-session benchmark, not the runtime of a
future single visual check. It does not compare/update canonical snapshots or
prove paired Percy change detection. Report quality/stability is only one gate;
source/protected-input and cleanup steps must also pass.

The isolated private installation uses an uncached temporary store. Always-run
steps verify tracked source/harness inputs, detect/remove surviving job browser
containers, upload only selected ignored report directories with seven-day
retention, and remove private dependencies. The workflow has its own concurrency
group and never cancels or blocks Percy. See `tools/visual-tests/README.md` for
commands, report contents and the remaining acceptance gates.

### `visual_paired_capture.yml`

**Trigger:** Maintainer-only `workflow_dispatch` from trusted `staging`, with the
actual Percy comparison's full `base_source_sha` and `head_source_sha`. Both
sources must already be merged into `staging`; the trusted harness is checked out
separately. No Percy token, automatic PR/push trigger or required check is added.

**What it does:** Runs at most two isolated native AMD64 jobs, one per source,
with separate source builds, temporary dependency stores and named artifacts.
Each captures the full reviewed selection twice at four workers under unchanged
policy 5. Explicit `paired-source` metadata and its exact two-run plan distinguish
this from the six/nine-run scaling benchmark. The same health, provenance,
coverage and PNG/state checks apply; worker-scaling ratios are not reported.

Final artifact preflight validates all retained evidence and writes role/source,
harness and run identity. Always-run checks protect tracked sources, detect
surviving containers, upload evidence for seven days and remove private dependencies.
Its concurrency group is separate from Percy and the existing benchmark. See
`tools/visual-tests/PERCY-PAIRED.md` for the recorded source pair and usage.
Successful capture alone does not prove matched detection: Percy images, state
mapping, per-state diff review and deliberate-regression evidence remain gates.

### `visual_goblin_regression.yml`

**Trigger:** Separate maintainer-run `workflow_dispatch`, restricted to the
trusted `staging` workflow ref, with a full `source_sha` already merged into
`staging`. The job checks ancestry before repository-local setup or code.
There are no automatic PR, fork or push triggers.

**What it does:** Uses native AMD64 and the isolated pilot's setup, renderer,
build, fixture and inventory gates. A self-test uses disposable copies to prove
that a visible Tooltip regression fails with expected/actual/diff evidence,
an explicit temporary baseline update restores a pass, and restoring the original
copies requires a passing 69-capture comparison. It requires zero retries and
rejects skipped cases or unexpected original-input changes.

The dedicated self-test config permits updates only during its temporary update
phase. The ordinary pilot's CI update guard remains enabled. Original component
fixtures, canonical images, Percy and required checks are unchanged. Phase
reports, images, renderer metadata and a summary are retained for seven days;
workspace copies are excluded. Always-run cleanup removes disposable copies and
the isolated private dependency directory/store. The 69-case native cycle
[passed all five phases](https://github.com/dialpad/dialtone/actions/runs/51232602583),
including all 69 restored comparisons, on tested source
`9711160e8ffb3ba40b954d76c153dbe2da73515b`. The deliberate Tooltip outline
mismatch was detected; its disposable update and confirmation passed. Three
ordinary native runs on that same source passed 207/207 comparisons:
[51213221070](https://github.com/dialpad/dialtone/actions/runs/51213221070),
[51220043697](https://github.com/dialpad/dialtone/actions/runs/51220043697) and
[51220103266](https://github.com/dialpad/dialtone/actions/runs/51220103266).
There were zero retries, skips or flakes. All 69 canonical acceptance hashes
and 1,990 original input hashes were unchanged; disposable restoration, workspace
removal, upload and cleanup passed. The regression workflow ref was
`ba64d9fefae9aa2de96e4b35e5671082e18e44b6`, separate from the tested source.
These results do not validate later revisions or approve cutover.

The previous 49-case native cycle
[passed all five phases](https://github.com/dialpad/dialtone/actions/runs/51104314574),
including all 49 restored comparisons, on tested source
`5a5edb45ea0dbca87446428acfacd636b9f23b84`. Three ordinary native pilot runs on
that same source passed 147/147 comparisons with zero retries, skips or flakes:
[51097004770](https://github.com/dialpad/dialtone/actions/runs/51097004770),
[51099425160](https://github.com/dialpad/dialtone/actions/runs/51099425160) and
[51099432907](https://github.com/dialpad/dialtone/actions/runs/51099432907).
Original inputs and canonical PNGs stayed unchanged; restoration, evidence upload
and cleanup succeeded. Historical 39/45-case results are retained separately in
the pilot evidence. These runs validate only their recorded source. Broader coverage,
existing-service parity and cutover remain separate gates.

---

### `a11y_tests.yml`

**Trigger:** Push to `staging` or `production`, and pull requests opened or synchronized. Both triggers use path filters for `packages/dialtone-vue/**`, root `package.json`/`pnpm-lock.yaml`/`pnpm-workspace.yaml`, `.nvmrc`, the shared setup action or this workflow.

**What it does:**
1. Set up the environment and report the runner OS and browser-tool versions.
2. `pnpm exec playwright install --with-deps` installs the browsers matching the locked Playwright version.
3. `pnpm nx run dialtone-vue:test:a11y` runs the existing Storybook accessibility suite and returns its exit status; the temporary server is stopped on exit.

Uses Playwright to run accessibility checks in a browser. Component stories retain their behavior and accessibility checks. Kitchen Sink assembles those demos for browsing and is excluded from the automated run with the `!test` tag. This removes automatic gallery assembly, loading/rendering and navigation checks; individual story coverage is unchanged. The runner waits for the parent story's completion and status before checking iframe stories; play assertion errors propagate as failures. Test failures keep their nonzero exit status. Branch protection determines which checks are required.

---

### `lint-pr.yml`

**Trigger:** PR to `staging` opened, edited, reopened, or synchronized

**What it does:**
1. Setup environment
2. Validates PR title against the conventional commit format:
   ```bash
   pnpm commitlint --verbose << EOF
   ${{ github.event.pull_request.title }}
   EOF
   ```

PR title must match: `type(scope): JIRA subject`. The PR title becomes the squash-merge commit message, so this validation directly controls the changelog and version bump.

---

### `bundle-size-check.yml`

**Trigger:** PR to `staging` opened, synchronized, reopened, labeled, unlabeled — unless `skip-bundle-size-check` label is present

**What it does:**
1. **`base-bundle-size` job** — Checks out the base branch, runs `pnpm pack`, measures tarball size in bytes
2. **`pr-bundle-size` job** — Checks out the PR branch, runs `pnpm pack`, measures tarball size
3. **`check-bundle-size-diff` job** — Compares the two sizes. If the PR branch is more than 5% larger, the check fails and a comment is posted on the PR with the size comparison

The 5% threshold is set via `INCREASE_THRESHOLD` environment variable.

---

### `deploy.yml`

**Trigger:**
- `workflow_dispatch` (manual)
- Push to `alpha`, `beta`, `production`, `staging`, `next` (filtered by CSS, icon, token, Vue, and docs file paths)
- PR (same path filter)

**What it does:**
1. `filter-actions` job — Uses `dorny/paths-filter` to determine whether documentation or Storybook changed
2. `check-dialpad-member` job — Verifies the actor is a Dialpad org member (push events only)
3. `deploy` job (matrix: documentation + storybook) — For each changed package:
   - Sets `BASE_URL` based on context:
     - PR: `deploy-previews/pr-{number}/`
     - Branch: `{branch_name}/`
     - Production: empty (root)
   - Builds: `pnpm nx run dialtone-documentation:build` or `pnpm nx run dialtone-vue:build-storybook`
   - Authenticates with GCP using Workload Identity (`DIALTONE_GCP_WIP`, `DIALTONE_GCP_SA`)
   - Cleans old GCS files (preserving `alpha/`, `beta/`, `deploy-previews/`, `staging/`, `next/`, `vue/` paths)
   - Uploads to `gs://dialtone.dialpad.com/`
   - Posts preview URLs as a PR comment

**Destinations:**
- Documentation: `gs://dialtone.dialpad.com/{context}/`
- Storybook: `gs://dialtone.dialpad.com/vue/{context}/`

---

### `release.yml`

**Trigger:**
- `schedule` — Cron `0 10 * * 2` (Tuesday 10 AM UTC)
- `workflow_dispatch` — Manual with package selector (all, or one specific package)

**Allowed branches:** `staging`, `alpha`, `beta`, `next`

**What it does:**
1. `get-branch-name` job — Detects current branch
2. `release` job — For each selected package, runs `pnpm nx run {packageName}:release`. Sets `RELEASE_TAG=latest` when on `staging`, otherwise uses branch name.
3. `update-production` job — Only runs when branch is `staging`. Fast-forward merges staging into production: `git merge --ff-only origin/staging && git push`

---

### `publish-web.yml`

**Trigger:**
- `workflow_dispatch` with package selector
- Push to `production` when `package.json` files change
- Automated dispatch from `release.yml` after successful prerelease version preparation (`alpha`, `beta`, `next`)

**What it does:**
Publishes each changed package to two registries: npm (public) and GitHub Packages (`@dialpad` scope). Prerelease dispatches pass the final prepared commit and the full preparation range, so adapters and their runtime qualify together. Every package job uses that pinned commit; intermediate prerelease pushes do not publish. A failed preparation blocks the handoff and an unchanged batch publishes nothing. Dispatch success does not establish publication success; check the separate Publish Web run.

1. `filter-actions` — Detects which packages have changed `package.json` (indicating a new version from semantic-release) and selects the qualified lookup packages: the umbrella, icons, emojis, tokens, CLI and MCP server
2. `qualify` — When a qualified package is selected, packs those packages once (reusing any version a registry already holds), generates CLI/MCP examples for the exact versions, builds every delivered example against the archives and probes the installed CLI/MCP bundles. Publication waits for it; its archives and reports are uploaded as `release-qualification`
3. For each package × registry combination (matrix):
   - Sets `NODE_AUTH_TOKEN` and registry URL
   - Qualified packages: publishes the qualified archive (`release-archives.mjs publish`); an existing version is skipped only when its integrity matches (tags are left unchanged), otherwise the job fails. If qualification failed, these legs fail without publishing; other packages still publish
   - Other packages: attaches a local release branch at the pinned commit, then runs `pnpm nx run {package}:publish --publish-branch={branch} --tag={tag}`. This satisfies pnpm’s branch check without fetching a moving branch tip
4. A 15-second delay is added before publishing `dialtone-vue` due to npm rate limiting
5. `verify-release` — Confirms within one shared, bounded wait that both registries hold the qualified bytes and, for versions of that channel, the channel tag (a prerelease version must not be `latest`, and a prerelease of another channel is rejected), then runs installed CLI/MCP lookup and example smoke checks. The normal availability wait also applies when an unrelated package fails to publish; that failure still keeps the workflow red. The workflow succeeds only when this passes; nothing is unpublished or rolled back.

**RELEASE_TAG:** `latest` on `production`, branch name on `alpha`/`beta`/`next`.

---

### `publish-ios.yml`

**Trigger:** `workflow_dispatch`, Push to `production` when `packages/dialtone-tokens/dist_ios/**` changes

**What it does:**
1. `pnpm nx run dialtone-tokens:build:ios`
2. Pushes the generated Swift output to the `dialpad/dialtone-tokens-swift` external repo

---

### `publish-android.yml`

**Trigger:** `workflow_dispatch`, Push to `production` when `gradle.properties` files change

**What it does:**
1. `pnpm nx run {package}:build:android`
2. `./gradlew publish` from the Android build directory

Requires Java 17 (Temurin, installed via `actions/setup-java@v4` with Gradle cache enabled).

---

### `push-translations.yml`

**Trigger:** Push to `staging` when `packages/dialtone-vue/localization/en-US.ftl` changes, or `workflow_dispatch`

**What it does:**
Uploads the English FTL translation file to the Smartling translation management service.

Secrets required: `SMARTLING_API_USER`, `SMARTLING_API_SECRET`, `SMARTLING_PROJECT_ID`.

---

### `pull-translations.yml`

**Trigger:** `workflow_dispatch`, schedule — `0 20 * * *` (daily at 8 PM UTC)

**What it does:**
1. Checks whether new translations are available from Smartling
2. If yes, pulls translated FTL files
3. Creates a branch `translation-sync-{timestamp}`
4. Deduplicates (checks for already-open translation PRs before creating a new one)
5. Opens a PR to `staging` titled `ci: [Automated] Sync Translations`

---

### `sync-figma-to-tokens.yml` / `sync-variables-to-figma.yml`

`sync-figma-to-tokens.yml` is manual-only (`workflow_dispatch`), pulling Figma variables back into the repo. `sync-variables-to-figma.yml` is the other direction — code to Figma — triggered by a push to `staging` touching `packages/dialtone-tokens/tokens/**` or `packages/dialtone-tokens/sync-scripts/**`, or a `/sync-tokens` comment on a pull request. See `workflow-figma-sync.md` for full documentation.

---

### `clean-preview.yml`

**Trigger:** PR closed (same-repository PRs only, any branch), a weekly schedule (Mondays 06:00 UTC), and manual `workflow_dispatch`

**What it does:**
Deletes GCS objects for both the documentation and Storybook preview deployments when a PR is closed:
```
gcloud storage rm --recursive gs://dialtone.dialpad.com/deploy-previews/pr-{number}/
gcloud storage rm --recursive gs://dialtone.dialpad.com/vue/deploy-previews/pr-{number}/
```

It uses `pull_request` rather than `pull_request_target`, which GitHub blocks by default on public repositories. Fork PRs are skipped because they get no secrets and no deployed preview. GitHub does not run `pull_request` workflows while a PR has a merge conflict, so a weekly sweep lists the `pr-{number}/` folders in both locations and deletes those whose PR GitHub reports as closed. Open PRs, lookup failures and any other folder are left alone. A manual run defaults to a dry run that only lists what it would delete.

---

### `upload-test-coverage.yml`

**Trigger:** `workflow_dispatch`, schedule — `0 0 1 * *` (1st of every month, midnight UTC)

**What it does:**
Runs test coverage, extracts stats via `scripts/extract-coverage.sh`, and uploads a JSON snapshot to `gs://dialtone-adoption-data/test-coverage/test-coverage-{timestamp}.json` for historical tracking.

---

### `claude-design.yml`

**Trigger:** `workflow_run` after every completed Publish Web run on `production`, whatever its conclusion; `workflow_dispatch` with a `tag`, which builds and checks but never attaches

**What it does:**
- `find-release` (`actions: read`): builds only when that run's `publish (dialtone, npm)` job passed (any other run stops with one line); takes the release from the root `package.json` version at the published commit and finds its tag, requires that run's qualification receipt, and waits for the version on npm
- `build` (read-only, no secrets): renders the Claude Design system twice from the published packages and the repo at the tag, fails on any byte difference in the files or the archive, runs every check and the scrub (`packages/dialtone-claude-design/release.mjs`), and requires the render to have used the receipt's umbrella; doesn't rebuild Dialtone
- `attach` (`contents: write`, `id-token: write`, `attestations: write`; `workflow_run` on `staging` only; actions pinned by commit): checks the tag still names the built commit, creates a GitHub build attestation for the asset and uploads whichever of `claude-design.tar.gz` and `claude-design-manifest.json` the release lacks, the manifest last; never replaces a different file already attached

See the [Claude Design workflow](./workflow-claude-design.md).

---

## Secrets Reference

| Secret | Used By | Purpose |
|--------|---------|---------|
| `DIALTONE_CI_TOKEN` | release, deploy | GitHub token for cross-repo operations |
| `DIALTONE_GCP_WIP` | deploy, coverage upload | GCP Workload Identity Provider |
| `DIALTONE_GCP_SA` | deploy, coverage upload | GCP Service Account |
| `PERCY_TOKEN` | visual_tests | Percy visual regression service auth |
| `GH_ACTION_VARIABLES_SYNC_FIGMA_TOKEN` | figma sync | Figma personal access token |
| `SMARTLING_API_USER` | translations | Smartling API auth |
| `SMARTLING_API_SECRET` | translations | Smartling API auth |
| `NODE_AUTH_TOKEN` | publish-web | npm registry authentication |
| `GITHUB_TOKEN` | most workflows | Auto-provided by GitHub Actions |
