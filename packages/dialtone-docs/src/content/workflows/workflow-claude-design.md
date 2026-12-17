---
type: workflow
category: workflows
keywords: [claude-design, design-system, generator, tokens, dialtone-css, component-cards, role-check, scrub, release-asset, attestation]
ai_summary: How the Claude Design system is built from each published release, the release asset it attaches, and the checks that keep it right and private.
last_updated: 2026-12-17
related_packages: [dialtone-claude-design, dialtone-tokens, dialtone-css, dialtone-vue, dialtone-icons, combinator]
---

# Claude Design Workflow

The **Dialtone Product Design System** is a Claude Design system built from Dialtone: what an agent needs to draw product UI with Dialtone's own tokens, CSS and components. **Code is the source of truth**: each build regenerates the system from this repo, so make changes here, not on its Claude Design page.

The generator is `packages/dialtone-claude-design`, a private workspace package that's never published to npm. Its README (`packages/dialtone-claude-design/README.md`) has the details for changing it.

## What it builds

It doesn't build Dialtone. It takes what a release published, plus the repo at that release's commit, with nothing hand-copied:

| Part | Source |
|------|--------|
| `tokens.json`, the editor's pickers | The published `@dialpad/dialtone`'s token CSS, Light and Dark, with descriptions and deprecations from `packages/dialtone-tokens/tokens/` |
| `components/bundle.css` | Every token per theme, one class per text style, and the published no-layers dialtone.css |
| A card and a README per component | The docs pages' `vue demo` examples and the Combinator's presets, rendered in a headless browser with the published `@dialpad/dialtone`; API tables, class maps and grids from the Combinator's own code |
| `components/bundle.js` and `components/index.d.ts` | The icons of the published `@dialpad/dialtone-icons`, and 38 mounted components (Box, Stack, Text, Button, EmptyState, Badge, Link, Skeleton, ButtonGroup, Loader, Input, ListItem, ListItemGroup, Checkbox, Toggle, Chip, Notice, Banner, Card, Toast, Avatar, RadioGroup, Radio, CheckboxGroup, Breadcrumbs, BreadcrumbItem, TextList, TextListItem, ProgressBar, Presence, Prose, ItemLayout, SplitButton, SegmentedControl, SegmentedControlItem, TabGroup, Tab and TabPanel) as React components that draw Dialtone's markup from their props, read from Dialtone's own renders |
| `README.md` | The overview Claude reads every time: usage rules quoted from the use-dialtone skill and the color docs, at the same commit, and an index of the section files |
| Section files (`charts.md`, `component-tokens.md`, `components.md`, `compose.md`, `frames.md`, `utilities.md`) | The reference parts, read when a design needs them: chart palettes, each component's tokens from its stylesheet, the component index, two hand-written guides from the package's `templates/`, and placing open layers in a screen |

## Running it

```bash
pnpm --filter @dialpad/dialtone-claude-design exec playwright install chromium-headless-shell
pnpm nx run dialtone-claude-design:check
```

It needs the network (it fetches the published packages from npm) and Playwright's headless Chromium, which the first command installs. `check` generates the system into `packages/dialtone-claude-design/out/`, then runs every check headless: sampled token values against the source JSON, every card loading in both themes, a theme check (a dark container in a light page and the reverse), a check that mounted components style the same inside the canvas's host wrapper, the role check on the cards and its fixtures, the scrub, tests of the generated Tabs, item labels and indeterminate ProgressBar, a test of the render harness in its browser, a coverage floor, and a coverage gate that fails when a docs example, a state pair or a card's combinations grid the system had is gone. Any failure exits non-zero. `generate` stops after generating.

The generator reads its sources through git at `HEAD` and fetches the published `@dialpad/dialtone` at `HEAD`'s version from npm, with the `@dialpad/dialtone-icons` and `@dialpad/dialtone-emojis` versions it pins, each checked against the registry's integrity. On the same runner image, the same commit gives the same files: the cards' layout is measured in the browser, so it depends on the image's fonts, and `ubuntu-24.04` is a label whose image GitHub updates. At a release tag those are the packages the release shipped.

## On each release

`.github/workflows/claude-design.yml` runs after every completed Publish Web run on `production`, whatever its conclusion: a release run can publish every package and still fail a later step (`verify-release`). It builds only when that run's `publish (dialtone, npm)` job passed. A version publishes once, so the run that published it is the only one that builds it. Its jobs:

1. **`find-release`** checks that the run's `publish (dialtone, npm)` job passed (any other run ends here with one line). It takes the release from the root `package.json` version at that run's commit and finds its `dialtone/vX.Y.Z` tag, which must be in the published history. It requires that run's `release-qualification` receipt: same commit, same version, and an archive for `@dialpad/dialtone`, `@dialpad/dialtone-icons` and `@dialpad/dialtone-emojis`. It waits, for up to 10 minutes, until npm shows that `@dialpad/dialtone` version, and fails if it never does.
2. **`build`** (read-only, no secrets) checks out the tag, confirms it's still the commit `find-release` found, and renders the system twice from empty work folders, each time from the published packages (checked against npm's integrity), and fails on any byte difference. Dialtone isn't rebuilt. It runs every check, the coverage floor and gate, and the scrub, then writes the release asset (`packages/dialtone-claude-design/release.mjs`). The render must have used the receipt's umbrella, and the same bytes for any package at the same version (icons or emojis can be newer in the receipt than the version the umbrella pins).
3. **`attach`** runs only after `build` passes, and only for a `workflow_run` on `staging`. It's the only job that can write to the repository, and it runs no repository code. As `github-actions[bot]` it waits for the GitHub release, checks the tag still names the built commit, creates a GitHub build attestation for the asset, and uploads whichever of the two files the release doesn't have yet, the manifest last. An attached file must match this build byte for byte, or the job fails and leaves it for a maintainer; an upload that never finished is deleted and uploaded again.

A failed build is recovered by rerunning that run's failed jobs: the event is the same, so the receipt is the same. Nothing here posts a notice when a run fails; whoever publishes to Claude Design alerts when a release is a day past npm with no asset, which catches every cause.

`workflow_dispatch` builds and checks a stable tag that contains the generator, and never attaches anything. `node packages/dialtone-claude-design/release.mjs` runs the same steps locally, on `HEAD`.

### The release asset

| File | What it is |
|------|------------|
| `claude-design.tar.gz` | `project/`, the system's files. Its tar bytes depend only on the files (sorted entries, fixed owner, mode and time), so both builds' archives must match too |
| `claude-design-manifest.json` | The release (tag, version, commit, date); the generator's git tree and the lockfile's blob at that commit; the published tarballs it rendered from, with their integrity; and every file's path, ownership class, size and sha256, with a payload digest over that list |

There are two ownership classes. `generated` means the generator writes the whole file. `merged` means the live copy keeps fields the generator doesn't write; only `design-system.json`, the system's index, is `merged`. The payload digest is the sha256 of one `<sha256>  <path>` line per file, in manifest order.

Publishing to Claude Design isn't done from this repo. Whoever publishes should verify both files' attestation and every file's hash before writing anything, and work out what to remove by comparing the manifest with what's live:

```sh
for file in claude-design.tar.gz claude-design-manifest.json; do
  gh attestation verify "$file" --repo dialpad/dialtone \
    --signer-workflow dialpad/dialtone/.github/workflows/claude-design.yml --source-ref refs/heads/staging
done
```

The attestation proves the files came from this workflow on `staging`. The release commit and tag inside the manifest are what that run says it built, checked by the run but not by the attestation.

## Pull request checks

A pull request that changes the package gets its lint and unit tests (the scrub included) in `unit_tests.yml`'s `test-claude-design` job. There's no render on pull requests: the fixtures, the render and every other check run in the release run, or locally with `check`.

## Keeping private details out

The system belongs to a private Claude Design account, but everything here is public. The package's scrub check (`scrub.mjs`) refuses local paths, `claude.ai` links, artifact and account identifiers, email addresses (other than the team's and reserved `example.com`, `.org` and `.net` ones, written plainly or encoded), private links and hosts, and credentials in the package, its release workflow, this page, the system the build writes (`out/project` and its `out/manifest.json`) and the release manifest. Email addresses in docs examples' sample data become `name@example.com` in the generated system. It runs:

- at commit, through lint-staged, on staged files in those paths;
- in CI, through the package's tests;
- on every build, as part of `check`.

A finding names the file, line and kind of detail, never the matched text.

## When a Dialtone change breaks it

The build fails rather than shipping a system that's wrong: a renamed docs heading, a token family over Claude Design's caps, a card that breaks a role rule, a layered component whose open frame no longer opens. The package README's "If it breaks" section maps each message to the file to change.
