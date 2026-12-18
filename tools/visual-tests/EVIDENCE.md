# Initial pilot evidence

Recorded on December 17, 2026. This is an opt-in foundation and pilot, not a cutover.

## Source and coverage

The Storybook source revision is
`85b5aebbef5230344e44658f0bb6d1a7bb5e0e5b`.
`coverage.json` also records the source fingerprint and built-index hash.

Runtime preview extraction and the built index agree on 285 stories.
The initial inventory incorrectly applied 62 configured exclusions that were
inactive in the running integration. An existing successful run confirms 278
captures and seven effective story-level skips. The corrected inventory contains
11 pilot captures, 267 pending migrations, and seven skips. See
[GATE-INVESTIGATION.md](GATE-INVESTIGATION.md) and `selection-policy.json`.

Configured patterns remain visible for review but do not silently drop captures.
Image/content parity and full-suite migration remain open.

The pilot checks ordinary and long variants, seeded avatars, bounded icon
variants, an open native Modal, ten visible Popovers including a nested one,
tooltips, both combobox forms, an explicitly opened Emoji Picker, and frozen CSS
progress animations. Actual component and story sources are unchanged.
The Emoji Picker open interaction is a documented intentional state difference.

## Environment and results

Local runtime: Node 24.21.0, pnpm 11.9.0, test-goblin 6.1.2,
Playwright 1.64.1, Storybook 10.3.0. Docker is required.

The canonical target is Linux AMD64 Chromium, 1280 by 720, device scale factor 1.
AMD64 Chromium crashed under QEMU on the ARM64 host before loading a page.
No canonical PNGs have been accepted or committed.

The following results use the explicitly separate Linux ARM64 diagnostic mode:

| Check                                          | Result                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------- |
| Full pilot comparisons, zero retries           | 11/11 passed on three consecutive runs                              |
| Wall-clock comparison times                    | 29.822 s, 32.479 s, 28.754 s                                        |
| Comparison baseline writes                     | None; all eleven baseline hashes unchanged                          |
| Deliberate red-outline button regression       | Failed, with expected/actual/diff PNGs and HTML report              |
| Explicit update for that deliberate change     | Passed and changed the diagnostic baseline                          |
| Restore original baseline                      | Original comparison passed                                          |
| Missing baseline with `CI=true`                | Failed without creating a baseline                                  |
| Update request with `CI=true`                  | Rejected before starting a renderer                                 |
| Direct host-browser config invocation          | Rejected by the pinned-renderer guard                               |
| Inventory reconciliation                       | Passed with no coverage changes                                     |
| Harness typecheck and helper tests             | Passed; five focused helper tests                                   |
| Instruction contract and documentation mapping | Passed; 15 skills and eight mapping/report tests                    |
| Changed JavaScript and guidance lint           | Passed                                                              |
| Frozen isolated install and peer validation    | Passed, with no missing peer dependencies                           |
| Asset integrity/preparation                    | 1,923 fixtures verified; a cold download reproduced its pinned hash |

`CI=true` above is a local policy probe, not a GitHub Actions run.
Threshold 0.2 and zero differing pixels above that threshold are provisional;
they do not establish equivalence with the existing AI review.

The eleven diagnostic PNGs total 943,649 bytes. Their widths are all 1280;
full-page heights range from 720 to 1858, retaining long variants and portaled
content. PNGs and reports remain ignored. External image binaries also remain
in an ignored cache; only their public source URLs and integrity hashes are
committed. Initial Emoji Picker and Popover images were inspected visually.

Local logs/reports are under `test-output/`: `stability.json`,
`stability-1.log` through `stability-3.log`, `failure-probes.json`,
`regression-evidence/report/`, and `inventory-verified.log`.
These local artifacts are not part of the repository.

## Guidance review

The pilot guide, root contributor README, validation map and paired story rules
were updated together. The source-to-guidance map includes the new tools area.

The mapped Vue API/style, accessibility, component workflow and unit-testing
references need no change: this slice changes no public component API, story
implementation, accessibility contract, component-generation output or Vitest
setup. Pilot commands live in their owning guide and validation map.

The instruction-maintenance and client-parity procedures remain accurate:
existing routes are retained and both story-rule entrypoints carry the same
coexistence policy. No new client workflow or approval policy was introduced.

## Remaining gates

Generate and review canonical PNGs on native AMD64, verify local/CI agreement
and contributor/CI package access, reconcile the complete selected suite, and
validate CI artifacts, event gating and cancellation before cutover.
The selected story names are now reconciled with an existing service run.
Runtime and storage comparisons still need full-suite migration and image/content
parity; the 11-case diagnostic run is not a full-suite performance comparison.

The existing visual target, Percy configuration/workflow and credentials remain
in place. Required checks are unchanged. A separate optional manual workflow is
now running manually on native AMD64; it does not retire any integration.

## Native AMD64 pilot runs

The [first manual run](https://github.com/dialpad/dialtone/actions/runs/50356913044)
used merged source `4b88af3bdf0fa97565f29ef5fbd3afc1ed6f54cf` and passed package
installation, helper tests, type checking, native renderer verification,
Storybook build and fixture preparation. Coverage reconciliation stopped on six
Avatar Group stories introduced after the original inventory observation.

After the coverage-only fix in #1929, the
[follow-up run](https://github.com/dialpad/dialtone/actions/runs/50365869743) used
merged source `65bd49f5f6520c0a5ba71924b6115231e2356e0b`. All setup, build,
fixture and coverage gates passed. The inventory reconciled 291 stories:
11 pilot, 273 pending and seven excluded. All 11 visual cases reached the
screenshot assertion after their visible-state, argument, font and asset checks.
Each failed only because its canonical baseline was absent. The visual phase
took 42.662 seconds; the job ran for 6 minutes 22 seconds. This is not a passing
baseline comparison or a full-suite performance measurement.

Both jobs uploaded evidence and completed private dependency cleanup. The
follow-up artifact contains native renderer metadata, reconciled inventory,
reports and error contexts, but no pilot capture PNGs: the comparison rejects a
missing baseline before taking its screenshot. The pilot now saves and attaches
explicit review candidates before making that assertion. Native confirmation
of this evidence fix remains pending its merge and manual rerun; it creates no
canonical baselines and does not change comparison thresholds or Percy.

Local ARM64 diagnostic verification of the candidate fallback used `CI=true`:
with the diagnostic baselines temporarily unavailable, all 11 cases saved a
candidate PNG and still failed only for the missing baseline. No baseline was
created. Existing diagnostic baselines were restored with identical hashes.
A separate Button comparison with its existing baseline passed, produced no
fallback candidate and left baseline hashes unchanged. All 18 helper tests and
harness type checking also passed. These are local diagnostics, not native AMD64
confirmation of the fallback or approval of any canonical PNG.
