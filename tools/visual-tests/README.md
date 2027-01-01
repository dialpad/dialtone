# Visual testing pilot

This opt-in harness evaluates a replacement for the existing visual service.
The existing `dialtone-vue:test:visual` target and workflow remain authoritative.
This pilot does not change required checks or integration credentials.
See [initial evidence and remaining gates](EVIDENCE.md) for measured local and native results.

## Percy reference capture

The separate [Percy parity capture](PERCY-PARITY.md) archives all 287 original
approved screenshots from build #2270 and prepares a URL-driven Playwright
capture at 1280×1024 with normal motion. It writes comparison artifacts and
disposable expected copies only; it does not update the existing pilot, coverage,
references or Percy. Full-set native capture and difference review remain pending;
exact equality with the historical export is a diagnostic result, not the
replacement's acceptance criterion.
The separate manual renderer diagnostic keeps its default 60 captures. Its optional
[`font-ab` batch](PERCY-PARITY.md#optional-font-ab-and-modal-focus-batch) adds 42
isolated font-positioning/monospace and modal-focus comparisons with font/geometry
audits. It writes disposable evidence only; [native results](EVIDENCE.md#native-font-ab-results-and-post-blur-settling)
remain scoped to the tested source and profiles.
The optional [`font-raster` batch](PERCY-PARITY.md#targeted-font-raster-batch) prepares
20 comparisons using fixed native font bytes and scoped Liberation Sans
hinting/autohint controls. [Native review](EVIDENCE.md#native-font-raster-results-and-investigation-closeout)
found no overall improvement from the variant policies; no new font policy is
adopted. Existing batch defaults and image inputs stay in place.

## Replacement delivery and cleanup

The delivery goal is to run Percy and Playwright alongside each other first,
compare their screenshots and change detections, then replace Percy only after
reviewed evidence shows equivalent useful coverage and evaluates a substantial
speed improvement without losing capture quality or regression sensitivity.
Playwright needs its own reviewed baseline set and selective updates for
intentional changes.
Historical Percy images remain migration references. Renderer-only differences
need review, but reproducing every historical Percy pixel is not required.
Missing content, wrong states, failed fonts/assets and runtime errors remain
capture failures; do not hide them with masks or looser thresholds.

The harness already delegates browser startup, screenshot assertions, visual
configuration and reports to test-goblin. Its pinned Docker renderer is useful
across repositories. The Percy font/browser experiments are temporary migration
work, not a setup requirement for future functional E2E or visual suites.

The final bounded font experiment is recorded in the [native raster results](EVIDENCE.md#native-font-raster-results-and-investigation-closeout).
Stop font experiments unless a concrete capture defect remains; four representative
stories cannot prove full-suite correctness or regression-detection alignment.
No experimental font policy is promoted into the normal capture path.

The remaining delivery sequence is:

1. Pin the selected native renderer and capture settings, generate candidates on
   a fixed reviewed source, and reconcile historical coverage plus later stories
   and intentional state differences. Review candidates against the Percy archive
   before accepting Playwright baselines. No current image is promoted by this plan.
2. Prove full-suite repeatability and deliberate regression/update/restore, then
   implement the contributor review/update route and measure runtime/storage.
3. Run a side-by-side validation period against the existing Percy outputs. Use
   matched base/head sources and story states to compare which changes each
   system flags. Investigate missed changes and unexplained additional failures
   before signing off the replacement. Keep Percy authoritative throughout.
4. Consolidate the harness and remove temporary tooling before replacement sign-off.
   Required-check changes, Percy removal and credential retirement remain separate
   explicitly authorized actions. Public/fork PRs retain maintainer visual review;
   private-package execution remains restricted to trusted code.

| Area | Disposition and removal gate |
| --- | --- |
| Source/build provenance, coverage, assets, state/readiness guards, reports and update protections | Keep in the final workflow; reuse test-goblin rather than duplicating its capabilities. |
| `visual_percy_diagnostic.yml`, diagnostic profiles/config, host browser downloads and font experiments | Remove together after recording the final diagnostic outcome and preserving any selected setting in the production capture path. Remove owning scripts, tests, package commands and documentation in the same change. |
| `visual_percy_parity.yml` and exact-source historical capture | Retire after full migration review and an equivalent current-source capture path exist. Keep shared readiness checks and their browser contracts. |
| Pilot batches, configs and regression entry points | Consolidate after the full replacement includes their useful states and passes equivalent regression/update/restore checks. |
| Percy archive, original 69 pilot PNGs and provenance | Preserve under the current scope. Any later relocation or removal needs its own reviewed decision. |

PR [#1982](https://github.com/dialpad/dialtone/pull/1982) proposes 93 more baselines
under the earlier pilot policy. Hold it while selecting the final capture policy;
reuse its image-review evidence and reassess whether to supersede it. It is not
required for the diagnostic or automatically part of the replacement baseline set.

### Current-source comparison and selective updates

The existing native capture workflow remains candidate-only. Download its complete
`current-capture` directory, including inventory, summary, all six or nine run
reports and their PNG/state files. The offline review command verifies native
AMD64 renderer provenance, health and repeatability from those files before
comparing one retained run. Build stamps contain the source commit and all
source/index/output hashes; capture metadata adds `captureCommit` later. Preflight
checks that capture commit separately against the source commit and requires an
exact match for every stamped provenance field. It never renders on the
reviewer’s machine, starts Docker or changes the capture/Percy workflows.

The full inventory must match the current coverage decisions: **291 selected
stories and ten explicit exclusions**. This includes Dropdown Menu Checkboxes,
Input With Step Buttons and Input With Split Step Buttons. The historical
288-story control is intentionally rejected as incomplete for this route.
The [native campaign on `df5c332cc`](https://github.com/dialpad/dialtone/actions/runs/53035454439)
now supplies the complete 291-story evidence: all six runs passed and all 1,746
PNG/state pairs were saved. Actual candidate content/state review and baseline
approval remain separate gates.

From the repository root, compare the downloaded bundle:

```sh
pnpm --dir tools/visual-tests current:compare \
  --capture /absolute/path/to/current-capture \
  --set reviewed --review first-review
```

By default the command compares the four-worker, first-repetition images.
`--workers 1|2|4` and `--repetition 1|2|3` select another run present in the verified
campaign. `--workspace <name>` isolates review campaigns; reuse that workspace on
both commands. Reports and reviewed images live only under the ignored directory
`tools/visual-tests/test-output/current-review/<workspace>/`, with workspace
`default` when omitted. Names accept lowercase letters, digits and hyphens.
Existing report names cannot be overwritten.

Open `reports/first-review/index.html` for outcomes, source/state provenance and
links to the Playwright HTML report. Image differences retain expected, actual
and diff PNGs. Missing baselines and effective state/parameter changes fail the
comparison; matching pixels alone cannot approve a changed state. Exact decoded
RGBA comparison counts **every differing pixel**, including anti-aliased edges,
alpha differences and changed dimensions. A pinned `pngjs` decoder is isolated
to this harness; Playwright/test-goblin still provide assertions and HTML/JSON
reports. The default snapshot matcher’s anti-aliasing exemption is not used. The
first comparison against an empty set reports all 291 as missing and imports
none automatically.
Policy, CSS or renderer changes require separate review; this command refuses
to mix them into an existing set. Removed approved story IDs also require a
separate coverage decision.

After reviewing the images and states, create a JSON array containing only the
story IDs to approve, for example:

```json
["components-dropdown--menu-checkboxes"]
```

Then explicitly update that selection:

```sh
pnpm --dir tools/visual-tests current:update \
  --review first-review --ids-file /absolute/path/to/approved-ids.json \
  --reviewer maintainer --reason "Reviewed expected appearance and state"
```

Only missing, pixel-changed or state-changed stories with complete evidence can
be approved. There is no wildcard or implicit approve-all option. Each selection
records reviewer, reason, timestamp, source/build hashes, capture harness and
report hashes. Other approved entries retain their bytes and provenance. A
concurrent update is locked out; an approval based on an older set is rejected,
so create a new comparison before approving another batch. Failed image writes
close their descriptors and remove partial files before retry. Changed evidence,
failed captures, skipped/retried tests and missing diff evidence cannot be
approved. Re-run `current:compare` with a fresh review name to verify the update.

Commands exit **0** for an unchanged comparison or successful explicit update,
**1** for missing/changed images or states, and **2** for invalid or incomplete
evidence. Reports created before the exact-pixel policy must be regenerated
before approval. Updates atomically publish a manifest referencing immutable
image files in `sets/<set>/`. Retain the set and complete reports outside ephemeral
CI artifacts before cleanup; reviewed sets are local review data, not newly
committed production baselines. They can be retained/restored as a complete
directory and are revalidated on each operation. Complete review workspaces
can also move between checkout paths without rewriting report hashes; attachment
identity is resolved relative to the retained artifact root. No production
baseline set is created by this implementation commit. The original 69 pilot PNGs and 287 Percy
exports remain separate, read-only inputs.

`pnpm --dir tools/visual-tests current:review:validate` exercises the actual
browserless pixel comparison and reporter with all 291 disposable fixture images:
initial selective approval,
unchanged control, an anti-aliased one-pixel regression, failed-write recovery,
relocated-report approval, selective update, restoration and a state-only change.
Run this separate validation when changing the review flow;
it is kept out of the fast helper suite and existing workflow steps. These are
integration tests of the review flow, not a native rendering campaign or matched
Percy validation. After the preflight fix merges, use the retained native
291-story campaign, review its content/states and exercise this flow on that
real evidence before accepting production baselines or judging Percy agreement.
A provenance-only preflight fix does not require recapturing unchanged images.

### Performance validation

A substantial speed improvement is a migration objective, not a property assumed
from using test-goblin. Benchmark it together with paired detection quality before
proposing cutover. Matched end-to-end speedup over Percy remains unproven.

The historical [287-case run](https://github.com/dialpad/dialtone/actions/runs/51661753040)
took 17m 16s end to end, including 12m 12s for capture/comparison and about five
minutes for the remaining steps. It used one worker and had 273 failed tests,
so it is a diagnostic reference, not the finished suite's performance claim.
Even ideal fourfold capture scaling would leave that job near eight minutes;
setup and build overhead must also improve for a much larger overall gain.

The fixed-source native 1/2/4-worker campaign now passes the complete capture
quality gate: [288 stories were identical across six runs](EVIDENCE.md#native-current-source-repeatability-confirmed).
Four workers measured 1.96× capture scaling relative to one worker, with setup and
build excluded. This does not measure Percy agreement or end-to-end speedup.
Profile repeated navigation/metadata work before removing duplication. Evaluate reuse
of a verified Storybook build for the exact same source and capture inputs, plus
integrity-checked public fixture caching. Preserve provenance validation and
private-package isolation; do not share private dependencies through caches.
These are experiments to implement, not changed settings in this plan.

For matched Percy and Playwright source pairs and story/state coverage, record
capture/comparison time and complete CI time separately, using identical timing
boundaries. Separate cold/warm setup, passing runs and mismatch-heavy runs;
report repeated-run median and range, artifact/storage cost, runner concurrency
and runner-minutes so extra hardware is visible. Establish which stages the
reported Percy review time includes before calculating a speedup.

Require the same useful coverage, approved states, resolution, readiness/error
guards, comparison sensitivity, retained diff evidence and deliberate-regression
detection. Do not claim speed gains by dropping stories, shortening readiness
waits, lowering image quality, loosening thresholds or hiding failures with
retries. Compare repeated same-source PNGs before and after concurrency changes;
review any difference before accepting the optimization. Record the achieved
speedup and any shortfall explicitly rather than promising an unmeasured target.

### Side-by-side validation evidence

Both outputs must remain available during the validation period. The current
historical `percy:capture` comparison is useful migration evidence; it does not
compare how Percy and Playwright detect the same new change.

The unchanged-source capture control is now complete for policy 4 on
`104c7b348`: 288/288 stories and 1,728/1,728 captures passed, with matching PNGs
and effective states across two runs each at 1/2/4 workers. Candidate content/state
review and Playwright baseline approval are still separate gates. The
[manual comparison/review route](#current-source-comparison-and-selective-updates)
now produces expected/actual pixel diffs and supports explicit selective updates
in a separate ignored review set. It does not approve candidates or change
committed baselines merely by running. The existing 69-reference pilot
regression/update/restore evidence does not qualify the full current-source route.
Policy 5's [native repeatability control](EVIDENCE.md#policy-5-native-291-story-repeatability)
passed **291/291 stories and 1,746/1,746 captures** on `afee29fc7`, including the
five manual-only fixtures below. Candidate review, paired detection and full-route
regression/update/restore with disposable copies remain gates.

The maintainer-only comparison/review route uses exact decoded RGBA equality
and test-goblin/Playwright assertions and reports without launching another browser. Bind
expected and actual images to reviewed source commits, capture policy and story/state coverage;
retain expected/actual/diff evidence and support explicit selective approval.
Use disposable copies to prove unchanged controls, deliberate regression
detection, intended updates and restoration before treating that route as ready.
Keep the 69 pilot PNGs and 287 exported originals read-only throughout.

The archive is source `9aa6e9eb4`, while the successful native control is source
`104c7b348`. All 287 archive story IDs are in the native selection, with Textarea
Scrollbar as one additional native story. Matching IDs are not proof of matching
source or rendered state. Select an actual existing Percy comparison, inspect
its real baseline/head source pair and map the states before collecting the
corresponding Playwright results. Missing baseline provenance remains a gap;
never assume Percy's baseline equals the GitHub PR base.

For each evaluated change, retain:

- The actual base and head source commits used by each renderer, Percy build and
  snapshot links, Playwright run/report links, and the selected capture policy.
  Read Percy's actual comparison baseline; do not assume it equals the PR target.
  A different source pair is a comparison gap until reconciled.
- A mapping of story, viewport, args/globals and interaction state. Keep additional
  pilot interaction states visible as extra coverage, not falsely matched cases.
- Each system's expected, actual and diff output, with per-state outcomes: both
  unchanged, both changed, Percy-only detection, Playwright-only detection, or
  capture/coverage error. Missing results, skipped states and runtime errors are
  gaps, never agreement. Approval of a change is separate from detecting it.
- Reviewer decisions for disagreements, distinguishing renderer noise, real
  missed changes and intentional extra coverage. Preserve the images and reasons;
  an aggregate passing count alone does not prove alignment.

Start with unchanged-source controls, then compare real UI changes and deliberate
regressions such as spacing, typography, color and overlay visibility. Both
systems must detect the relevant changes in matched states; repeated unchanged
runs must be stable. Any unresolved miss blocks cutover. Agreement is evidence
for the exercised cases, not a guarantee about every possible future defect.

Use the current Percy workflow's existing outputs without changing its triggers,
labels, credentials or approval behavior. Prepare Playwright in a separate
maintainer-run workflow with isolated build/output and concurrency; its failure
must not block or cancel Percy. Public/fork work retains maintainer visual review
under the existing trust policy. The manual current-source candidate/benchmark route is described below.
The [manual paired-source workflow](PERCY-PAIRED.md) prepares the actual Percy
baseline/head sources with two full-selection four-worker runs per source, on
separate native runners. It preserves capture policy 5 and reports no scaling
ratio; matched detection still requires the Percy images, state mapping and diff
review. The separate offline comparison/update route is described
[above](#current-source-comparison-and-selective-updates). Publishing its
reviewed set as production baselines and matched-pair Percy detection reporting
remain later gates.

Pinning means controlled upgrades, not permanent dependency versions or proof of
complete calibration. Browser/container/font changes need reviewed captures and
repeatability checks; ordinary component changes need visual review, and new
states may need readiness assertions. Future comparisons use the approved
Playwright renderer on both sides.

## Current-source capture and worker benchmarks

`visual_current_capture.yml` is a separate maintainer-only manual workflow. It
accepts any full source SHA already merged into `staging`, with trusted harness
code checked out separately. It never runs PR/fork code with the private harness,
changes Percy, compares/updates canonical baselines or promotes candidates.

After the workflow is merged and dispatchable:

```sh
gh workflow run visual_current_capture.yml --ref staging \
  -f source_sha=<merged-full-sha> -f repetitions=2
```

The source and harness checkouts are siblings. Source-specific package setup and
one uncached Storybook build precede discovery/capture. The build is bound to the
exact source commit, rendering fingerprint, index and complete output hash. All
tracked/untracked nonignored source edits are rejected before/after capture;
failed or source-dirty builds lose their reusable stamp. Changes to the pinned
source Percy config require selection/capture-policy review rather than silently
applying newly effective exclusions.

Discovery reconciles the built index with live resolved Storybook metadata.
Every story is inventoried; only explicit `percy.skip: true` stories are excluded,
with their names/IDs retained in the report. Legacy configured exclusions remain
inactive as observed. New stories are included automatically as candidates, with
unknown parameter options rejected. Declared and effective args/globals are
retained. Metadata is loaded with no selected story, so a throwaway render cannot
pollute the capture's error evidence. Ordinary URL coercion/dropped args and the
known closed Popover/EmojiPicker states remain asserted. Tooltip Variants first
asserts the source composite, then records isolated views as described below.
Two guarded repairs are recorded: Datepicker's declared Date is applied before
its first mount, and the six no-background Banners normalize the source's null
background to an empty string. Focusgroup Recipes seeds its three unseeded avatar
colors during first mount and restores normal randomness after rendering.
Unexpected source/parameter changes fail the repair.
These candidates still need human state/content review before baseline acceptance.

Capture policy version 5 uses the pinned native AMD64 test-goblin browser,
1280×1024 viewport, normal-motion media preference, native clock, full-height
framing, existing progress CSS, verified public fixtures and first-frame loaded
GIFs. Looping Motion Text demos use their public `skipToEnd()` method; finite
and manual/non-started examples retain their state. Jumpy Upload waits for its
complete declared sequence. Finite transitions settle before capture. Playwright
finishes finite CSS animations and captures infinite CSS motion at its first
frame, then the harness requires two consecutive byte-identical paints. The
full-height clip is remeasured after animation-driven layout changes; asset/GIF
readiness is rechecked between paints. Custom Avatar, Hovercard Default and Hovercard With Input
promote their existing avatar filter/mask to consistent compositor layers with
`will-change: filter`. Emoji Text Wrapper Variants promotes its critical rounded
button and Tabs Overflow Menu Clipped promotes its three chevrons with
`will-change: transform`. Guards assert the expected target counts and chevron
identities, existing styles, target/descendant geometry, content, closed-menu state
and focus. The hints do not replace source transforms, colors, filters or masks.
No masks, pixel tolerances or new font/renderer flags are introduced.
An unstable last PNG remains diagnostic evidence and cannot pass the quality gate.

Five reviewed presentation gaps have **manual-capture-only** fixtures. Shared
Storybook source, Percy screenshots/config/workflow, the 69 pilot PNGs and all
287 exports stay unchanged:

- Box Variants wraps its eight presentation rows; Text Variants wraps its headline
  row. Child content/styles are retained and the repaired rows must fit the viewport.
- Resizable RTL applies `direction: column` to its story root so the inherited
  Resizable `row` argument does not squeeze its two examples. Both internal
  Resizable directions remain explicit; panel widths and label bounds are checked.
- Custom Emoji's unregistered source `:shipit:` is replaced **only in this capture**
  with the already registered `:blinkingguy:` shortcode. Its exact source image URL
  is served an authored, hash-pinned local SVG. This tests registered custom-image
  rendering, not the production emoji artwork or the invalid-shortcode fallback.
  The source value, applied value and fixture hash are retained. `/invalid` is not
  intercepted; the previous HTTP/console 404 exception is removed.
- Tooltip Variants requires all 19 original requested-open states before sibling
  cleanup. The existing overlay helper isolates each state through Tippy's public
  API and checks full viewport visibility. Each 1280×1024 view must settle twice;
  vertical crops containing the full selected anchor and tooltip plus padding are
  concatenated at native pixel size into one 1280px-wide story PNG. No labels,
  scaling, masks or altered tooltip styles are drawn into it. `views` metadata
  records the fixed order, source crop, output offset, repeated-paint proof and
  RGBA hash. Offline preflight verifies every segment's pixels and completeness.

These are explicit differences from Percy's unchanged URL views. They improve
capture coverage without asserting that the shared stories were repaired.
Policy 4 repeatability evidence remains historical; its candidates must not be
silently approved under policy 5. Rerun native AMD64 repeatability and review the
new fixed-source output before any selective approval. All 291 selected stories
and ten explicit exclusions remain accounted for; Tooltip still has one story
PNG, containing 19 views. Failures retain diagnosis evidence and remain blocking.

Two repetitions are the default; three are optional. Worker counts are fixed at
1, 2 and 4 and interleaved by repetition, producing six or nine separate runs.
Every run has its own output directory and fresh test-goblin browser invocation.
The build, fixture preparation and inventory are shared unchanged inputs, not
repeated work within the capture timing. This is a benchmark campaign, so its
combined runtime is longer than a future single visual check. The 90-minute job
limit bounds it; no existing workflow, concurrency group or check is changed.

Download `visual-current-<source-sha>-<attempt>` and open
`current-capture/index.html`. The adjacent `summary.json`, inventory, Playwright
HTML/JSON reports and candidate PNG/JSON pairs retain source/harness provenance,
renderer/hardware metadata, per-story stage timings and per-run wall times.
The HTML report shows candidate images side by side. Missing/failed/retried/skipped
cases, observed-state differences or PNG byte differences across repetitions and
worker counts fail the benchmark and suppress speedup values. This validates
capture stability only: there are no expected/actual baseline comparisons, pixel
diff generation, Percy detection agreement or baseline approvals in this route.

Per-run wall time includes browser startup/capture/reporting. Build and inventory
have separate timings; source audits and report aggregation remain outside that
per-run number. Use GitHub's completed job timing for the complete CI duration,
including setup and cleanup, and keep queue time separate. The campaign reuses
prepared assets and a warmed renderer image; do not present it as a cold-cache
benchmark or compare its timing to a different Percy timing boundary.

On an exclusive maintainer native AMD64 host, after the isolated install and with
a clean dependency-installed source checkout outside the harness:

```sh
export VISUAL_CURRENT_SOURCE_ROOT=/absolute/path/to/reviewed-source
export VISUAL_CURRENT_SOURCE_SHA=<merged-full-sha>
pnpm --dir tools/visual-tests current:build
pnpm --dir tools/visual-tests percy:assets
pnpm --dir tools/visual-tests renderer:check
pnpm --dir tools/visual-tests percy:check-browser
pnpm --dir tools/visual-tests current:benchmark
```

`current:benchmark --list` prints the fixed run plan without launching browsers.
Update flags, config overrides and arbitrary worker/repetition counts are rejected.
Only ignored `test-output/current-capture/` holds candidates/reports. Private
packages use an uncached temporary store on CI; always-run checks verify tracked
inputs, remove surviving job browser containers, retain evidence for seven days
and remove private dependencies. A surviving container is removed and fails the
cleanup step. All workflow guards/cleanup must pass before trusting the evidence.

## Maintainer setup

Use the repository's Node version and pnpm 11.9.0. Docker must be running.
The harness has an independent workspace and lockfile; ordinary root installs
do not install its private dependencies.

Configure GitHub Packages read access in your user configuration or environment.
Do not put credentials in repository files. The harness's scoped registry entry
applies only here. Then, from the repository root:

```sh
pnpm --dir tools/visual-tests install --frozen-lockfile
pnpm --dir tools/visual-tests renderer:check
pnpm --dir tools/visual-tests assets:fetch
pnpm nx run dialtone-vue:visual-pilot
```

The pilot Nx target invokes the existing Storybook target with
`--skip-nx-cache`, captures source state before and after the producer, and records
hashes of the index and complete built output. A source edit during the build
or a failed build leaves no accepted stamp. Direct harness commands reject old
stamp formats, changed sources or changed bundles; rebuilding is the only way
to create new provenance. Existing Percy/build targets keep their cache settings.

Use a dedicated checkout exclusively from the start of the build until the
last inventory, comparison or baseline-update command exits. Do not switch
branches or run another Storybook build, watcher or Percy build in that checkout
during this interval. The launch-time hash check does not make the shared output
directory immutable. If another build overlaps or sources/output change during
capture, discard the affected reports and candidate PNGs, then rebuild and
recapture exclusively.

The uncached dependency chain also cleans untracked/ignored token theme files
and regenerates tracked icon keyword files. Preserve local work before running
the build, or use a disposable checkout. These build commands are not report-only
validation; see the validation map's write classifications.

Direct commands require that build:

```sh
pnpm --dir tools/visual-tests inventory
pnpm --dir tools/visual-tests visual
pnpm --dir tools/visual-tests visual:update
pnpm --dir tools/visual-tests report
```

## Coverage decisions

`coverage.json` records the complete resolved Storybook inventory at its source
revision. `pilot` identifies selected captures, `pending` means migration
has not happened, and `excluded` records effective skips.
Pending stories are visible work, not replacement coverage.

The inventory resolves inherited parameters and reconciles actual capture names.
`selection-policy.json` records a successful existing service run and pins the
current configuration hash. That run rejects `storybook` as an unknown config
property: its 62 configured exclusions are inactive, and only seven story-level
skips take effect. That observed run selected 278 stories. Six Avatar Group stories
added in PR #1746, the Input Auto Grow and Textarea Scrollbar stories, an Input
story added with `descriptionPosition`, two Input stories added with
`stepButtons`, the Tabs overflow arrows story and the Dropdown Menu Checkboxes
story are recorded as explicit includes in `intentionalDifferences`.
The current inventory therefore accounts for 291 selected stories: 41 pilot and
250 pending. Ten stories are excluded, including two Tabs overflow interaction
checks and the Popover Z Index story added after that run. Inactive configured patterns
remain visible on their affected entries rather than silently reducing coverage.

Before changing the observed selection, record a reviewed `include` or `exclude`
entry with a reason in `intentionalDifferences`, or refresh the evidence from an
existing successful run. Configuration changes require policy review. This pilot
does not repair or change the existing service configuration. It rejects unsupported screenshot metadata. Compare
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

## Capture batches

The default manual run selects 41 pilot stories and compares their 69 reviewed
capture states. The optional `capture_batch=avatar-group`, `capture_batch=badge`
and `capture_batch=core-components` selections compare six Avatar Group, four
Badge and 20 Core Components references as focused subsets of that same pilot.
Omitting the input or selecting `pilot` runs all 69 cases. Unknown names fail;
input values cannot select arbitrary files. A merged source that predates batch
support fails its non-pilot compatibility check before private installation.

The optional `capture_batch=forms-and-content` selection prepares **94 pending
initial-state stories across 30 component families**. It is candidate-only and
is not part of the default pilot or its 69 accepted references:

| Area | Stories | Families (story counts) |
| --- | --- | --- |
| Layout and composition | 20 | Box (6), Button Group (1), Card (5), Item Layout (1), Mode Island (3), Stack (4) |
| Selection controls | 17 | Checkbox (2), Checkbox Group (2), Choice Card (7), Radio (2), Radio Group (2), Toggle (2) |
| Inputs and validation | 22 | Input (17), Input Group (2), Validation Messages (3) |
| Text and lists | 14 | Description List (4), Keyboard Shortcut (2), List Item (3), List Item Group (1), Text (2), Text List (2) |
| Feedback and content | 21 | Chip (2), Collapsible (1), Empty State (2), Illustration (1), Image Viewer (2), Notice (7), Pagination (2), Presence (2), Skeleton (2) |

These captures preserve resolved screenshot args/globals, including the Chip
Variants seed, and assert source content and component counts. They capture the
stories' initial states: no new clicks, hover/focus, validation input, expanded
Image Viewer or other interaction coverage is implied. The existing Collapsible
initial state includes its expanded content. Textarea Scrollbar, Text Slide and
the interactive Validation Messages form remain deferred. Five Emoji/Emoji Text Wrapper stories
need reviewed SVG/custom-image fixtures. The separate Percy capture preparation
now pins a parity-only Prose placeholder fixture; Prose remains outside this
candidate batch pending native capture/review. Local preflight originally detected all six
asset gaps; their pilot selection remains unchanged.

After this option is merged, dispatch only on a reviewed merged source:

```sh
gh workflow run visual_goblin_pilot.yml --ref staging \
  -f source_sha=<merged-full-sha> -f capture_batch=forms-and-content
```

Its first native run should fail on the 94 missing references while saving
`*-candidate.png` attachments for review. Confirm all 94 files, native renderer,
source/provenance and clean request/console/asset results before any acceptance.
Coverage remains 41 pilot / 246 pending / 9 excluded until a separate reviewed
baseline promotion. The regression workflow rejects this candidate batch.

Pilot, Avatar Group, Badge, Core Components and Forms and Content requests use
separate concurrency groups for each source SHA, so one batch cannot replace
another batch's pending run. Existing pilot/subset keys remain unchanged. Active runs are not canceled.
The new batch adds only the `-forms-and-content` artifact/concurrency suffix;
omitting the input keeps the default pilot keys and artifact name.

The six Avatar Group initial states are Custom Avatar, Default, Device Icon,
Expand, Live and Variants. They use unchanged story defaults and resolved
screenshot args, bundled photos and seeded identities. Group-count assertions
expect one group per ordinary story, two in Expand and 23 across Variants.
Live controls, hover/focus expansion and the Variants overflow popover are not
exercised by these six captures; additional interaction coverage needs review.
Their [native initial references](EVIDENCE.md#avatar-group-initial-baseline-acceptance)
are accepted byte-for-byte from the reviewed batch.

The previous 49-case pilot [passed three native comparisons](EVIDENCE.md#expanded-49-capture-native-repeatability)
on the recorded PR #1959 merge. To repeat validation, run the default selection
on a reviewed merged SHA. A focused subset run is also available:

```sh
gh workflow run visual_goblin_pilot.yml --ref staging \
  -f source_sha=<merged-full-sha> -f capture_batch=avatar-group
```

On an exclusively prepared maintainer checkout:

```sh
VISUAL_CAPTURE_BATCH=avatar-group pnpm --dir tools/visual-tests visual
```

The normal build/provenance, fixture, inventory, asset and missing-baseline
checks still apply. Missing references fail and retain candidate PNGs for review;
they are never accepted automatically. The focused artifact name retains its
`-avatar-group` suffix. No snapshot updates are enabled in normal CI comparisons.
The regression/update/restore self-test accepts only the complete `pilot`
selection and restores all 69 reviewed references, not just a selected subset.

### Badge batch

`capture_batch=badge` selects Count, Default, Examples and Variants. Their
existing story defaults and resolved screenshot args are unchanged; no args or
globals are overridden. The ordinary frozen-time, font/image readiness and
full-page capture paths apply. Badge counts are asserted before capture:
one in Count, one in Default, 24 in Examples and 35 in Variants. The Variants
page contains seven label types, six count types (no AI count) and 22 decorations;
Examples contains 19 labels and five counts, including its existing icon slots.

All four [native initial references](EVIDENCE.md#badge-initial-baseline-acceptance)
are reviewed and accepted byte-for-byte. Their coverage decisions are now `pilot`
and the complete pilot includes those same entries. Percy selection, including
three inactive legacy Badge exclusions, remains unchanged. These references
cover only the existing source-defined states.

All 49 comparisons passed three times on the recorded PR #1959 merge, with
[147/147 repeatability passes](EVIDENCE.md#expanded-49-capture-native-repeatability).
The focused four-reference comparison remains available:

```sh
gh workflow run visual_goblin_pilot.yml --ref staging \
  -f source_sha=<merged-full-sha> -f capture_batch=badge
```

A merged source without Badge support fails the batch preflight before private
dependency installation. Missing references fail comparison while retaining
candidate PNGs for review; normal CI never accepts them automatically. The Badge
artifact name retains `-badge`; all existing queue keys and artifact names remain
unchanged. The complete pilot now compares 69 references, and the self-test still
rejects focused selections so its restore phase covers all 69.

### Core components batch

`capture_batch=core-components` selects 20 reviewed initial-state references
also included in the default pilot. Their [native acceptance](EVIDENCE.md#core-components-initial-baseline-acceptance)
promotes these stories to `pilot`; all original 49 images and review records stay
unchanged. No additional interaction coverage is claimed.

| Component | Reviewed stories |
| --------- | ----------------- |
| Banner | Critical, Custom Background, Default, Info, Pinned, Positive, Warning |
| Button | Default, With Block End Icon, With Block Start Icon, With Both Icons, With End Icon, With Start Icon |
| Breadcrumbs | Breadcrumb Item, Default, Router Destinations, Variants |
| Link | Default, Variants |
| Icon | Default |

Captures preserve existing screenshot args/globals. Six Banner entries explicitly
normalize the ordinary `backgroundImage: null` default as described below.
Banners retain `show: true`; Icon retains `showSkeleton: false`. Readiness checks
require Banner titles/messages/icons, Button labels and icon counts, every
Breadcrumb item, and all nine Link examples including the unstyled link. The
router example must show `/settings` and zero cancelled clicks. Breadcrumbs use
native timers for the memory-router lifecycle; other captures use the normal
frozen-time path. Font/image checks and full-page screenshots apply to all 20.
Banner stories copy `show` into local visibility state before the preview may
apply screenshot args. Each Banner entry therefore opts into `revealButton`:
when its content is still hidden, the pilot clicks the existing **Click to show!**
button, then runs the original visibility, content/count and asset checks. An
already visible Banner is left in place. Button/probe errors propagate. Existing
screenshot args/globals and all other captures retain their behavior.

The six standard Banners also opt into `normalizeBackgroundImage`. Their source
ordinary arg is `null`, which the component renders as `background-image: url(null)`
and requests as `/null` once visible. Before opening the screenshot state, the
pilot requires that source value to still be `null` and prepares the component's
empty-string no-image value. It refuses to change a screenshot-controlled
background or an unexpected source value. The Custom Background story and real
image URLs are left untouched. This is an explicit pilot render-arg normalization;
source components, story defaults and `parameters.percy` metadata stay unchanged.
No request interception or console allowance is added.

Capture coverage is the prepared initial state; interaction sequences, hover/focus
and navigation need separate coverage.

After baseline acceptance merges, compare on the reviewed merged SHA:

```sh
gh workflow run visual_goblin_pilot.yml --ref staging \
  -f source_sha=<merged-full-sha> -f capture_batch=core-components
```

On an exclusively prepared maintainer checkout:

```sh
VISUAL_CAPTURE_BATCH=core-components pnpm --dir tools/visual-tests visual
```

The artifact name and per-source concurrency key retain `-core-components`.
Existing batch names/keys remain unchanged. Sources without this batch fail
preflight before private installation. Missing references still fail comparison
and retain candidates; normal CI never updates baselines. All 20 exact native PNGs
from [run 51141599850](https://github.com/dialpad/dialtone/actions/runs/51141599850)
were visually reviewed and copied byte-for-byte. Every case reached only its
expected missing-reference error; all seven Banners had no additional console,
request or asset errors. The tiled Custom Background follows source `contain`
sizing; Pinned matches Default at the initial scroll position. These observations
do not validate scroll or navigation interactions.

The default pilot now includes all 69 references across 41 stories; coverage is
41 pilot, 250 pending and ten excluded. Regression validation rejects focused
batches and restores all 69 references. The complete suite
[passed three native comparisons](EVIDENCE.md#expanded-69-capture-native-repeatability)
(207/207) and the [69-case native regression/update/restore cycle](EVIDENCE.md#69-case-native-regression-update-and-restore)
on `9711160e8`. These results validate only that tested source; later revisions
and broader interaction coverage still require validation.

## Renderer and baseline review

The default renderer is the version-matched Playwright 1.64.1 Docker image,
Linux AMD64, Chromium, 1280 by 720, with full-page captures for long stories
and portaled overlays. Browser updates require a deliberate rebaseline.
Do not generate canonical baselines with a host browser or another architecture.

Canonical PNGs belong beside `e2e/pilot.visual.spec.ts`. Stable story IDs name
them. Compare never updates an existing baseline; CI fails on missing baselines.
The [visual review](baseline-review.json) records 69 native AMD64 references
for all 41 selected stories. Popover has 11 states and Tooltip has 19 states;
the other 39 selected stories retain one full-page capture each. The 30 overlay,
six Avatar Group, four Badge and 20 Core Components PNGs were inspected and copied
byte-for-byte from their recorded native candidate runs. The record preserves
each capture source and every image hash. The original 39 references
passed three complete native AMD64 comparisons on merged source
`a318df3c031fca002fb3a1508c23482b977020c1`: 117 passes, with no skips,
retries or flakes. See [native repeatability evidence](EVIDENCE.md#native-amd64-repeatability).
Those runs establish repeatability for the original 39 states under the recorded
comparison policy. The separate native regression/update/restore cycle also
[passed all five phases](EVIDENCE.md#successful-native-regression-update-and-restore),
including all 39 restored comparisons after the EmojiPicker readiness fix.
That evidence covers the original slice. The previous 45 references subsequently
[passed three native comparisons](EVIDENCE.md#expanded-45-capture-native-repeatability)
on merged source `c8bad2bab144a47f154f18805555df71a34e4d0d`: 135 passes, with
no skips, retries or flakes. The [expanded native regression/update/restore cycle](EVIDENCE.md#expanded-native-regression-update-and-restore)
also passed all five phases, including all 45 restored comparisons. These results
are scoped to that tested source. After Badge reference acceptance, all 49
references [passed three native comparisons](EVIDENCE.md#expanded-49-capture-native-repeatability)
on `5a5edb45ea0dbca87446428acfacd636b9f23b84`: 147 passes, with no skips,
retries or flakes. The [49-case native regression/update/restore cycle](EVIDENCE.md#49-case-native-regression-update-and-restore)
also passed all five phases, including 49 restored comparisons. Historical
39/45-case evidence remains separate. The expanded 69 references subsequently
[passed three native comparisons](EVIDENCE.md#expanded-69-capture-native-repeatability)
on `9711160e8ffb3ba40b954d76c153dbe2da73515b`: 207 passes with no retries,
skips or flakes. The [69-case regression/update/restore cycle](EVIDENCE.md#69-case-native-regression-update-and-restore)
also passed all five phases, including all 69 restored comparisons.
Existing-service parity, broader coverage and cutover remain separate gates;
these results do not validate later sources.

Selected popup frames and content are visible within the viewport. Scrollable
body text and dropdown items retain the source story's max-height limits; these
initial captures do not claim coverage of every scroll position.

Each overlay state reloads the unchanged story with its existing source args.
The pilot scrolls the selected anchor into view and dismisses sibling overlays
through Tippy v6's documented `hide()`/`unmount()` methods. It never forces the
selected overlay to show or changes component styles. A nested capture retains
its parent, and the click-open Tooltip is clicked only if it is not already open.
After layout settles, assertions require the selected overlay and its parent,
when present, to be nonempty, visible and fully within the 1280 by 720 viewport.
The number of visible popup roots must match the selected state. Viewport PNGs
include the anchor context; non-overlay captures remain full-page.

This deliberate isolation replaces the overlapping all-open sheets; it does not
claim image parity with the existing service. No CSS masks, source-story edits,
argument changes or relaxed comparison thresholds are used. The 30 revised canonical PNGs
come from the reviewed native AMD64 run, never ARM64 diagnostics. New or updated
references still require native capture and image review.
The launcher blocks inventory, fixture and baseline update modes in CI.
Unset, empty, `false` and `0` are local values; `true`, `1` and other nonempty
values retain update protection.

The pilot starts with per-pixel threshold 0.2 and zero differing pixels allowed.
These are provisional settings, not equivalence with the existing AI review.
Review real text, icons, images, overlays and long variants in every initial PNG.
Change thresholds only with repeatability evidence and deliberate-regression tests.

Canonical capture and preflight now require a matching AMD64 Docker engine.
The preflight needs no Storybook build: `renderer:check` starts the pinned browser,
renders a small control, and writes environment/browser metadata and a PNG to
`test-output/renderer-check/amd64/`. It creates no screenshot baselines.
The isolated container investigation reproduced an AMD64 QEMU crash even on an
empty page, while native ARM64 succeeded; see [historical renderer evidence](EVIDENCE.md#environment-and-results).

Some ARM laptops cannot run the AMD64 browser under emulation. Use
`--diagnostic-arm64` explicitly for investigation. Diagnostic baselines and
reports live under ignored `test-output/arm64/`, separate from canonical PNGs:

```sh
pnpm --dir tools/visual-tests renderer:check --diagnostic-arm64
pnpm --dir tools/visual-tests visual:update --diagnostic-arm64
pnpm --dir tools/visual-tests visual --diagnostic-arm64
pnpm --dir tools/visual-tests inventory --diagnostic-arm64
pnpm --dir tools/visual-tests exec playwright show-report test-output/arm64/visual/reports
```

ARM64 success does not establish parity with AMD64 CI. The historical native
runs validate their recorded sources only. The pilot remains experimental and
cannot replace the existing visual check before the full delivery gates pass.

## Fonts and images

Fonts and avatars are served from the Storybook build. External image fixtures
use the actual referenced content and a committed SHA-256 integrity manifest.
Run `assets:fetch` to prepare the ignored binary cache; image binaries are not
redistributed in this repository.
The separate Percy capture uses `percy:assets` to add its Prose placeholder and
four large emoji SVGs from `fixtures/percy-external-assets.json`. Default
pilot/regression preparation never selects these extra entries. Both profiles
retain SHA-256 and redirect checks.
Capture rejects unknown external requests, broken images and failed fonts.
No screenshot masks or blank image replacements are used. Only bundled Season
Sans and Season Mix fonts are required by the default pilot; the unused Windows-only
fallback is optional. The separate Percy path checks all failed font faces and only
exempts `Segoe UI Adjusted` after verifying its CSS uses exclusively `local(Segoe UI)`.
It records that exemption and rendered-root/request diagnostics; see [the parity
guide](PERCY-PARITY.md) for its stricter checks and known source errors.

Before decoding images, the pilot changes native lazy images to eager loading
in the test page, including offscreen and hidden images. This starts the requests
that both asset validation and screenshot settling wait for. Image URLs, content
and layout remain unchanged; fixture integrity, unknown-request, broken-image
and font checks still apply. This capture preparation does not change production
lazy loading or validate its performance.

Interactive overlay and combobox stories use native timers: they have no wall-clock UI,
and clock instrumentation stalled their lifecycle in local diagnostics. The
remaining cases pin time. Emoji Picker explicitly clicks its open button because
the current template does not consume its legacy `showPopover` argument. Review
this intended open-state difference before extending coverage or cutting over.

To refresh fixtures deliberately, run `visual --record-assets` locally, inspect
the source URLs and binary changes, then compare again without recording.
Asset recording permits only HTTPS on the listed public asset hosts and rejects redirects.
Do not add private content or assets without redistribution rights.

## Public and fork contributions

Public and fork PRs keep the existing repository checks and maintainer visual
review during this pilot. Contributors can use the ordinary repository install,
tests and Storybook without private package-registry access. Percy remains the
authoritative visual check under its existing workflow policy.

Do not install or run the private harness in an environment that executes
unmerged public/fork contributor code. Removing registry credentials does not
remove the installed private package, which that code could read or export.
Defer the private pilot for those revisions until the changes are reviewed,
merged into `staging` and trusted. Do not expose private package contents in
artifacts or use an elevated `pull_request_target` checkout of contributor code.

Record the tested source revision, renderer, comparison result and report
location in the review. Baseline changes require image review. This local slice
prepares an optional manually triggered workflow for native AMD64 evidence.
It has no automatic PR/push triggers and does not replace an existing check.

## Native AMD64 manual workflow

`.github/workflows/visual_goblin_pilot.yml` is an opt-in manual workflow.
It accepts a full SHA already merged into `staging`, verifies that ancestry
before executing any repository-local setup or code, and uses an AMD64
`ubuntu-24.04` runner. For squash merges, use the merged commit SHA rather than
the PR head SHA. It verifies the renderer before building, reconciles coverage,
and compares baselines. It preserves reports, actual/diff PNGs, build provenance
and renderer metadata as a seven-day artifact. It never updates baselines.

The workflow file must first reach the repository's default branch before
GitHub accepts `workflow_dispatch`; see
[GitHub's manual workflow documentation](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).
No publication or dispatch is performed by the local scripts.

Select `staging` in the Actions **Run workflow** branch selector, or pass
`--ref staging` to `gh workflow run`. This selects the trusted workflow definition;
the separate `source_sha` input selects the merged code it checks out. Verify
both before dispatch. Never select an unreviewed branch's workflow definition,
even when its `source_sha` points to trusted code. The SHA/ancestry checks run
inside the selected definition and cannot establish trust in that definition.
This pilot establishes no independent repository restriction on dispatch refs.
Before the first run, repository and package owners must confirm the access model:

- Who can edit workflow-bearing branches and dispatch workflows, including any
  bypass of branch protection or environment approval.
- Which repositories have Actions access to the private package, and whether
  repository writers or fork workflows could obtain that access.
- Whether that repository-wide package grant is acceptable, rather than assuming
  the selected-ref procedure is an enforced security boundary.

Until that confirmation is recorded, do not dispatch this pilot or expand package
access to make an install succeed. If repository-wide access is unacceptable, use
a separately approved maintainer AMD64 environment instead. GitHub's
[package access guidance](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility)
warns that granting a public repository private-package access may also expose
that access to fork workflows.

The job has read-only contents and package permissions for its entire lifetime.
Explicit registry authentication is supplied only to the isolated frozen install,
with lifecycle scripts disabled and the temporary user config removed afterward;
this cleanup does not revoke the job's package-read authority. Therefore this
workflow runs trusted, merged code only. Keep unmerged public/fork validation
on the existing public checks; do not install the private harness alongside
contributor-controlled code.

The private install uses a separate store under `RUNNER_TEMP`, outside the
default pnpm store cached by the shared setup action. Do not put private pilot
packages in the shared cache. An always-run cleanup removes the harness
`node_modules` and temporary store after evidence upload. Normal completion
cleans up the renderer container and loopback server; the GitHub-hosted runner
is disposable even if the job is interrupted.

Reports and images are retained as the explicitly configured seven-day artifact.
Workflow logs and ordinary root dependency caching follow existing repository
settings; this pilot does not promise zero retained data. It does not commit
files, update baselines, publish packages or upload to Percy.

The root registry configuration is unchanged. Cross-repository package read
access succeeded on the native pilot runner; any future 403 still needs
resolution by a package owner through normal access management.

Until canonical PNGs are reviewed and committed, the first comparison should
fail on missing baselines. Before that failure, each ready story saves and
attaches a `*-candidate.png` under ignored test output (full-page for ordinary
stories, viewport-sized for isolated overlays). Candidate
capture uses disabled animations and the pilot capture stylesheet, and never
writes a baseline. These images are review candidates, not accepted baselines.
Review the full source SHA, native renderer metadata, image content and coverage
before importing any PNG into `e2e/pilot.visual.spec.ts-snapshots/`. Do not copy
ARM64 diagnostic images into that directory. On a native AMD64 development host,
`visual:update` remains the explicit update command.

The workflow is not a required check. Public/fork PRs still require maintainer
review and validation; no elevated fork event runs were added. Do not retire the
existing integration until all cutover gates pass.

## Native AMD64 regression self-test

`.github/workflows/visual_goblin_regression.yml` is a separate manual-only
self-test. Select the trusted `staging` workflow ref and supply a full SHA already
merged into `staging`. Other workflow refs are skipped. The job checks ancestry
before repository code runs, uses native AMD64 and the same isolated private
dependency install, and runs the normal build, fixtures and coverage gates.
It adds no PR/push triggers or required checks and does not call Percy.

To repeat the validation, run the workflow with a reviewed merged commit SHA:

```sh
gh workflow run visual_goblin_regression.yml --ref staging -f source_sha=<merged-full-sha>
```

On a prepared native AMD64 maintainer checkout, the same cycle is available as
`pnpm --dir tools/visual-tests regression:validate`. Run `renderer:check`, the
exclusive pilot build, fixture preparation and inventory first. The command
accepts no arguments or ARM64 diagnostic mode.

The runner copies all 69 reviewed baselines and the capture stylesheet into
ignored `test-output/regression-validation/run-*/workspace/`. Its dedicated
Playwright config points screenshots and styles at these copies. Five phases
run with zero retries:

1. Compare the original inverted Tooltip against its copied reference.
2. Add a red outline to the copied stylesheet and require one screenshot
   mismatch, with expected/actual/diff PNGs and an HTML report.
3. Explicitly update the copied Tooltip baseline and require it to change.
4. Compare again with updates disabled and require a pass.
5. Restore the copied stylesheet and all copied baselines, then require all
   69 original comparisons to pass.

Only the dedicated self-test's `update` phase allows snapshot updates, and its
path is fixed inside the disposable workspace. `CI` stays enabled. The normal
launcher, comparison config and CI update guard are unchanged. No component,
source fixture or canonical baseline is edited. Hash checks cover original
fixtures, baselines and the source/build provenance throughout the cycle.

A phase failure, missing evidence, retry, skipped case or unexpected input
change fails the self-test. A finalizer removes the workspace on success or
failure, with additional always-run workflow cleanup. The seven-day artifact
keeps each phase's reports/logs, the mismatch PNGs, the temporary updated PNG,
renderer metadata and `summary.json`. Workspace files are excluded from upload.
The job also checks the original pilot inputs with `git diff` and removes its
private dependency directory and separate temporary store.

The [69-case native run](EVIDENCE.md#69-case-native-regression-update-and-restore)
passed all five phases on source `9711160e8ffb3ba40b954d76c153dbe2da73515b`,
including all 69 restored comparisons without retries, skips or flakes. The
intended Tooltip mismatch was visually verified; the temporary update matched
its actual image, confirmation passed, and disposable copies were restored.
All 1,990 original input hashes and all 69 canonical acceptance hashes matched;
workspace removal, evidence upload and private dependency cleanup passed. The
trusted workflow ref was `ba64d9fefae9aa2de96e4b35e5671082e18e44b6`, separate
from the tested source. This does not validate later revisions.

The previous [49-case native run](EVIDENCE.md#49-case-native-regression-update-and-restore)
passed all five phases on merged source `5a5edb45ea0dbca87446428acfacd636b9f23b84`,
including all 49 restored comparisons with no retries, skips or flakes.
All original canonical hashes matched their acceptance records. Original inputs
stayed unchanged; copied baselines were restored and workspace/private dependency
cleanup succeeded. Historical 39/45-case results are retained separately in the
evidence. Local helper/config checks remain separate from native results, and
completed native runs validate only their recorded source.

## Validation and cutover gates

Run focused helper tests and type checking:

```sh
pnpm --dir tools/visual-tests test
pnpm --dir tools/visual-tests typecheck
```

The 69-reference PNG review, [three native comparisons](EVIDENCE.md#expanded-69-capture-native-repeatability)
(207/207) and [native regression/update/restore](EVIDENCE.md#69-case-native-regression-update-and-restore)
are complete on tested source `9711160e8`. The deliberate mismatch was detected,
the disposable update and confirmation passed, and all 69 restored comparisons
passed without retries, skips or flakes. The tested inventory had 295 entries
(41 pilot / 245 pending / nine excluded); the current inventory also includes
the later pending Tabs overflow arrows and Textarea Scrollbar stories. These
runs do not validate those additions or other later component changes.

Historical PNG review and [three same-revision native CI comparisons](EVIDENCE.md#expanded-49-capture-native-repeatability)
are complete for all 49 reviewed references on `5a5edb45e`: 147 passes with no
skips, retries or flakes. The [49-case native regression/update/restore cycle](EVIDENCE.md#49-case-native-regression-update-and-restore)
also passed: the intended mismatch was detected, the temporary update passed,
and all 49 restored comparisons passed. Current and historical gates identify
their tested source; they do not validate later revisions. Reconcile pending stories,
broader visual states and existing-service image/content parity before cutover.
Keep runtime, storage and review-effort measurements with the evidence. CI integration, required-check coordination, removal of the old service
and credential retirement are separate later work.

## Reference renderer diagnostics

The separate manual `visual_percy_diagnostic.yml` workflow runs ten approved-source
stories across four Docker font profiles and a native host Chrome 155/156 control
pair. It does not change this pilot's 69 references, renderer or update path.
See [the reference capture diagnostic](PERCY-PARITY.md#manual-renderer-and-font-diagnostic)
for profile boundaries, temporary browser downloads, metadata and failure semantics.
Reference captures now freeze loaded GIFs at frame 0 and await finite story/portal
transitions and stable geometry. The owning browser contract checks also retain
lazy-loading and error cases. Focus/timer normalization and legacy reference-quality
repairs remain separate work; no cutover or successful full parity is implied.
