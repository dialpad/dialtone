# Matched Percy source-pair capture

The manual `visual_paired_capture.yml` workflow prepares native Playwright evidence
for an existing Percy comparison's **actual** baseline/head source pair. It reads neither
Percy credentials nor service settings and never uploads to Percy or updates a
baseline. Matching source commits is preparation for detection validation, not a
claim that the renderers agree.

## Recorded initial comparison

Percy's read-only build metadata and changed-snapshot list were inspected on
January 1, 2027 with AI Review enabled:

| Role     | Percy build         | Source commit                              |
| -------- | ------------------- | ------------------------------------------ |
| Baseline | #2295 / ID 56589306 | `eb75bd7db3c478f50c427f058829371811af0489` |
| Head     | #2296 / ID 56596576 | `5be0da19ac34de9f9e58fcc52fff5f1b9779bf3e` |

Build #2296 explicitly identifies #2295 as its baseline. Its metadata records
291 snapshots, two changed and 289 unchanged, Chrome 155.0, a 1280px comparison
width and Auto Approved status. Approval is separate from change detection.
The two displayed changed snapshots are **Directives/Focusgroup: Recipes** and
**Components/Tabs: Overflow Menu**. The service's build time was 6m31s, including
6m22s attributed to CI and eight seconds to Percy; these boundaries are not yet a
matched Playwright end-to-end measurement.

Do not infer affected snapshots from the commit title. The head's Button fix
changes legacy `#icon` handling for logical block positions; existing block-icon
stories use the newer dedicated slots. That leaves a positive-case coverage gap
for that fix. Focusgroup's randomized avatar colors and the Tabs menu's open state
also need state/content review against the corresponding Percy images. Policy 5
seeds the Focusgroup avatars, so those colors must not be declared an equivalent
Percy state without reviewing the fixture difference. The observed two changes
are investigation inputs, not two proven functional regressions or alignment.

## Manual native capture

After this workflow/harness change is merged into `staging`, dispatch it with the
reviewed source SHAs from the service metadata:

```sh
gh workflow run visual_paired_capture.yml --repo dialpad/dialtone --ref staging \
  -f base_source_sha=eb75bd7db3c478f50c427f058829371811af0489 \
  -f head_source_sha=5be0da19ac34de9f9e58fcc52fff5f1b9779bf3e
```

Both sources must already be ancestors of `staging`. Each role has its own runner,
source checkout, trusted merged harness, build, temporary dependency store and
artifact. At most two jobs run in parallel. A separate concurrency group never
cancels or joins Percy or the current-source benchmark jobs. There are no push/PR
triggers or new required checks.

Each source captures the **entire live selection twice at four workers** under
unchanged capture policy 5. A 291-story source produces 582 PNG/state pairs; both
roles together produce 1,164. The explicit `paired-source` campaign field and
exact two-run plan are validated independently when loading evidence. Missing,
unstable, unhealthy, tampered or coverage-incomplete inputs remain errors. Existing
six/nine-run benchmark artifacts remain supported, and the default 1/2/4-worker
campaign is unchanged. Paired-source reports show no worker-scaling ratio.

The workflow uses the same native renderer/contracts, fixtures, screenshot
readiness and source fingerprints as the current-source route. `pair.json`
records role, both input SHAs, harness commit and Actions run/attempt beside each
role's `current-capture/` evidence. Artifacts are named
`visual-paired-<role>-<source-sha>-<attempt>` and retained for seven days. Download
them before expiry. Every cleanup and protected-source check runs even on failure.

For a read-only local schedule check:

```sh
pnpm --dir tools/visual-tests current:pair-source --list
```

`current:pair-source` itself requires a prepared separate source and native Linux
AMD64, just like `current:benchmark`; it writes ignored candidate output only.
It cannot run an unmerged harness through this workflow or silently reduce coverage.

## Detection validation after capture

Retain both complete native artifacts and the corresponding Percy baseline/head
images, diffs, snapshot links and outcomes. Verify source, viewport, args/globals,
interaction state and fixture mapping for each reviewed story. The original
287-image archive belongs to an older source and cannot replace these pair inputs.

Use ignored disposable review copies and the existing exact-RGBA comparator to
produce Playwright expected/actual/diff evidence. Keep per-state outcomes as both
unchanged, both changed, Percy-only, Playwright-only or capture/coverage gap.
Uncollected Percy results and unreviewed state mappings remain gaps, never inferred
agreements from aggregate counts. Review renderer noise separately from real
missed changes and intentional fixture differences.

Complete unchanged controls, real visible changes and deliberate-regression,
selective-update and restoration checks before cutover. A successful source-pair
capture job alone does not prove matched detection, approve current-source
references or establish speedup over Percy. This preparation has not dispatched
a new native paired run or changed Percy, the 69 baselines or the 287 exports.
