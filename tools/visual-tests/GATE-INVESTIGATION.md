# Renderer gate and coverage investigation

Recorded December 17, 2026, on top of pilot commit
`6fa9acd04d0f31c0522eed026530bcb9d06ac92a`.
No native AMD64 execution has been completed in this environment.

## Browser-only isolation

The control used the cached official
`mcr.microsoft.com/playwright:v1.64.1-noble` image with no repository mount,
Storybook, private test library, fonts, image fixtures or snapshot comparison.
The browser was asked to dump `about:blank`.

| Case                                          | Result                | Elapsed |
| --------------------------------------------- | --------------------- | ------- |
| AMD64 default                                 | Exit 134; no HTML     | 1.89 s  |
| ARM64 native control                          | Exit 0; HTML rendered | 0.44 s  |
| AMD64 with maximum emulated CPU               | Exit 134; no HTML     | 1.17 s  |
| AMD64 single process, no zygote, GPU disabled | Exit 134; no HTML     | 1.14 s  |

The AMD64 logs show SIGSEGV followed by a QEMU RCU assertion. This isolates the
observed failure below the application and test harness. It does not establish
that the AMD64 image passes on a native runner; that remains the gate to prove.
No browser flags, Playwright version, thresholds or Docker settings were changed
to accept this failure.

The published test-goblin launcher was then exercised through the new
`renderer:check --diagnostic-arm64` command: the control passed, produced a
1280-by-720 PNG, and reported Chromium 156.0.8078.80 with Playwright 1.64.1.
The Docker engine reports ARM64 and version 29.5.2. Canonical preflight now
rejects this engine before starting a browser, with a native-AMD64 requirement.

Local probe logs and machine-readable results are under
`test-output/renderer-investigation/`. Preflight metadata and its HTML report
are under `test-output/renderer-check/arm64/`. Those artifacts are ignored.

ARM64 images must not be relabeled as canonical AMD64 baselines.
[Playwright documents environment-dependent rendering](https://playwright.dev/docs/test-snapshots);
the same browser version alone is insufficient to prove pixel parity.

## Corrected effective coverage

A read-only examination of
[an existing successful staging visual run](https://github.com/dialpad/dialtone/actions/runs/50117275507)
at `9576da3cf210e866fdbaa0e6b46f67ac99f21834` found:

- A configuration warning: `storybook: unknown property`.
- 278 unique completed captures.
- Seven skipped stories, all using story-level `percy.skip`.
- All 62 stories matching the configured exclusion expressions were captured.
- The separate legacy `globalShow` parameter was also reported as unknown.

The observed capture names exactly match the original 285-story inventory after
removing only those seven effective skips. The three intervening staging commits
did not change this story-name set. No new Percy build or upload was started.

The first pilot inventory incorrectly treated configured exclusions as effective.
It is corrected to **11 pilot captures, 267 pending migrations and seven skips**.
The 62 inactive patterns remain annotated as `configuredExclusion` and
`exclusionStatus` on their stories; they do not silently reduce replacement
coverage. This includes previously assumed exclusions for timer-driven stories,
which now need explicit migration or an intentional reviewed coverage decision.

`selection-policy.json` preserves the observed capture names, source run, config
hash and explicit reviewed differences. Inventory reconciliation checks that
policy as well as the built index and resolved runtime metadata. A config change
requires renewed policy review. The current Percy command and configuration
remain untouched.

This resolves the story-count discrepancy for these source revisions.
Image equivalence, complete capture-state migration and baseline review remain
separate work.

## Prepared native validation path

`.github/workflows/visual_goblin_pilot.yml` is a manual-only, unrun workflow.
It uses an AMD64 Ubuntu runner and accepts a full commit SHA already merged
into `staging`. An ancestry check runs before repository-local setup or code.
It performs native renderer preflight, builds Storybook, verifies asset hashes
and coverage, and compares baselines. Explicit registry authentication is supplied
to the isolated install and its temporary config is removed afterward, but
package-read permission lasts for the job. Unmerged public/fork code keeps the
existing checks; private-package validation waits until the code is trusted
and merged into `staging`. Removing credentials does not isolate installed
private package contents from contributor-controlled execution.

The workflow never updates PNG baselines. If none are committed, its initial
comparison should fail and preserve actual images and reports as review
candidates. Review source revision, native renderer metadata and image content
before importing PNGs. Then prove passing comparisons on that same environment.
Cross-repository package access also needs an actual runner check.

GitHub requires a manual workflow to exist on the default branch before dispatch:
see [workflow dispatch requirements](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onworkflow_dispatch).
Consequently, the next execution requires normal reviewed publication of this
workflow, or access to an existing native AMD64 host. No push or remote dispatch
was performed in this session. Existing required checks and Percy remain in place.

## Validation

| Check                                           | Result                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| Renderer and selection policy tests             | 9 passed                                                            |
| Harness typecheck and changed JavaScript ESLint | Passed                                                              |
| Native ARM64 SDK renderer preflight             | Passed; 1280-by-720 PNG                                             |
| Canonical preflight on ARM64 engine             | Correctly refused before browser launch                             |
| Corrected inventory reconciliation              | Passed in 3.4 s                                                     |
| Existing 11-case ARM64 diagnostic comparison    | 11 passed in 24.9 s; no baseline update                             |
| Manual workflow actionlint                      | Passed using the cached linter                                      |
| Shared guidance contract evaluation             | Passed; 15 skills and fixtures                                      |
| Harness Markdown lint and guidance formatting   | Passed                                                              |
| Existing public CI guide Markdown lint          | 17 pre-existing findings; unchanged normalized findings versus HEAD |

These checks do not count as native AMD64 or GitHub Actions passes.
No canonical PNGs were accepted. No new Percy upload was started.

## Guidance review

The advisory comparison used worktree mode with untracked files included,
against the index at unchanged HEAD
`6fa9acd04d0f31c0522eed026530bcb9d06ac92a`.

- `visual-pilot`: reviewed the renderer and coverage changes against this guide,
  `README.md` and the isolated-pilot section of `.agents/resources/validation.md`.
  Commands, corrected coverage and the native renderer limitation are updated.
- `ci`: reviewed the manual workflow against the workflow-reference section of
  the public CI guide. Added its trigger, SHA requirement, retained artifacts,
  baseline-review behavior and optional status; existing required-check entries
  are unchanged.
- `docs-generation`: reviewed the CI guide against the documentation-site updates
  and validation map. This edit changes prose and its maintained date, with no
  navigation, VuePress component, API or generator contract change.
- `instructions`: reviewed shared validation guidance against documentation-review
  and client-parity procedures. Existing shared routes remain accurate and need
  no duplicated client adapter or procedure change.

The investigation did not push or dispatch remote workflows, change required
checks or retire credentials.

## Review follow-up

On December 18, 2026, review identified that the original post-build stamp could
accept stale cached bundles. The pilot producer now bypasses Nx cache, checks
source state across the build and hashes the complete output. The standalone
restamp command is removed. Historical diagnostic screenshots above predate this
binding and must be regenerated before any baseline promotion.

The manual job now accepts only source already merged into `staging`; its
job-wide package-read authority is documented explicitly. Local `CI=false`
works without weakening protection for `CI=1`. Fixture recording refuses
redirects and cleartext URLs. Existing Percy targets and cache settings remain
unchanged. Native AMD64 and real CI package-access validation remain pending.

Review-fix validation passed: 18 focused tests, typecheck, JavaScript lint,
workflow actionlint and shared guidance contracts. A fresh uncached Storybook
build, ARM64 inventory reconciliation and all 11 diagnostic comparisons passed.
The 11 diagnostic baseline hashes remained unchanged. These local results do
not establish native AMD64 or actual workflow authentication.
