# Visual testing pilot

This opt-in harness evaluates a replacement for the existing visual service.
The existing `dialtone-vue:test:visual` target and workflow remain authoritative.
This pilot does not change required checks or integration credentials.
See [initial evidence and remaining gates](EVIDENCE.md) for measured local results.

## Maintainer setup

Use the repository's Node version and pnpm 11.9.0. Docker must be running.
The harness has an independent workspace and lockfile; ordinary root installs
do not install its private dependencies.

Configure GitHub Packages read access in your user configuration or environment.
Do not put credentials in repository files. The harness's scoped registry entry
applies only here. Then, from the repository root:

```sh
pnpm --dir tools/visual-tests install --frozen-lockfile
pnpm --dir tools/visual-tests assets:fetch
pnpm nx run dialtone-vue:visual-pilot
```

The Nx target builds Storybook and records its source fingerprint. Direct
harness commands require that build and fail if its recorded sources changed:

```sh
pnpm --dir tools/visual-tests inventory
pnpm --dir tools/visual-tests visual
pnpm --dir tools/visual-tests visual:update
pnpm --dir tools/visual-tests report
```

## Coverage decisions

`coverage.json` records the complete resolved Storybook inventory at its source
revision. `pilot` identifies the selected captures, `pending` means migration
has not happened, and `excluded` preserves an existing exclusion or skip.
Pending stories are visible work, not replacement coverage.

The inventory resolves inherited story parameters and checks the existing
exclusion expressions. It rejects unsupported screenshot metadata. Compare
with `inventory`; deliberately regenerate with
`inventory --update-inventory` and review added, changed and removed entries.
Keep `pilot.json` state assertions in sync with the resolved screenshot args.
Never change args just to make a failing capture pass.

The pilot reads the existing `parameters.percy.args` during coexistence and
passes them through the Storybook URL helper and verifies the live resolved
args. When Storybook drops an arg absent from inferred arg types, a small preview
API adapter applies it after the initial render. Matching initial state is left
alone to preserve native dialogs. Every capture also asserts its visible state.
Unsupported URL argument values fail explicitly.
Keep those parameters and the existing exclusions until their replacement is
reviewed. Runtime metadata collection uses the current Storybook preview API;
a Storybook upgrade must pass the inventory and pilot before adoption.

## Renderer and baseline review

The default renderer is the version-matched Playwright 1.64.1 Docker image,
Linux AMD64, Chromium, 1280 by 720, with full-page captures for long stories
and portaled overlays. Browser updates require a deliberate rebaseline.
Do not generate canonical baselines with a host browser or another architecture.

Canonical PNGs belong beside `e2e/pilot.visual.spec.ts`. Stable story IDs name
them. Compare never updates an existing baseline; CI fails on missing baselines.
The launcher blocks inventory, fixture and baseline update modes when `CI` is set.

The pilot starts with per-pixel threshold 0.2 and zero differing pixels allowed.
These are provisional settings, not equivalence with the existing AI review.
Review real text, icons, images, overlays and long variants in every initial PNG.
Change thresholds only with repeatability evidence and deliberate-regression tests.

Some ARM laptops cannot run the AMD64 browser under emulation. Use
`--diagnostic-arm64` explicitly for investigation. Diagnostic baselines and
reports live under ignored `test-output/arm64/`, separate from canonical PNGs:

```sh
pnpm --dir tools/visual-tests visual:update --diagnostic-arm64
pnpm --dir tools/visual-tests visual --diagnostic-arm64
pnpm --dir tools/visual-tests inventory --diagnostic-arm64
pnpm --dir tools/visual-tests exec playwright show-report test-output/arm64/visual/reports
```

ARM64 success does not establish parity with AMD64 CI. Until that gate passes,
the pilot is experimental and cannot replace the existing visual check.

## Fonts and images

Fonts and avatars are served from the Storybook build. External image fixtures
use the actual referenced content and a committed SHA-256 integrity manifest.
Run `assets:fetch` to prepare the ignored binary cache; image binaries are not
redistributed in this repository.
Capture rejects unknown external requests, broken images and failed fonts.
No screenshot masks or blank image replacements are used. Only bundled Season
Sans and Season Mix fonts are required; the unused Windows-only fallback is optional.

Interactive overlay and combobox stories use native timers: they have no wall-clock UI,
and clock instrumentation stalled their lifecycle in local diagnostics. The
remaining cases pin time. Emoji Picker explicitly clicks its open button because
the current template does not consume its legacy `showPopover` argument. Review
this intended open-state difference before extending coverage or cutting over.

To refresh fixtures deliberately, run `visual --record-assets` locally, inspect
the source URLs and binary changes, then compare again without recording.
Asset recording permits only the explicitly listed public asset hosts.
Do not add private content or assets without redistribution rights.

## Public and fork contributions

Maintainers run this pilot for public/fork PRs for now. Contributors can use the
ordinary repository install, tests and Storybook without package-registry access.

A maintainer reviews the code and exact commit first, runs it in a disposable
environment without credentials, and installs the harness using an approved
read credential only during dependency setup. Remove that credential from the
environment and disposable filesystem before executing contributor code. Do not expose private package
contents or tokens in artifacts, and do not use an elevated
`pull_request_target` checkout of contributor code.

Record the tested source revision, renderer, comparison result and report
location in the review. Baseline changes require image review. This local slice
does not introduce a CI workflow; artifact publication and CI authentication
remain follow-up work.

## Validation and cutover gates

Run focused helper tests and type checking:

```sh
pnpm --dir tools/visual-tests test
pnpm --dir tools/visual-tests typecheck
```

Before expanding or replacing coverage: review initial canonical PNGs; prove
three same-revision local and CI comparisons; demonstrate a visible regression
fails with expected/actual/diff images; verify intentional updates restore a pass;
and reconcile all pending stories. Keep runtime, storage and review-effort
measurements with the evidence. CI integration, required-check coordination,
removal of the old service and credential retirement are separate later work.
