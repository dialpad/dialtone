# Percy reference capture

This separate capture path prepares the migration from Percy without changing
Percy or the existing pilot references. The export preserves the PNG originals;
Playwright writes actual images, comparison reports and disposable expected copies.

## Approved export

`percy-reference/manifest.json` records all 287 screenshots in Auto Approved
Percy build #2270 (ID 56451580), source
`9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. Build approval is the service's
recorded approval status, including automatic approval, not a new human review.
The archive uses that approved build's head images, rather than its older #2269
comparison baseline. No image was resized, regenerated or optimized during export.

Each row includes its Storybook ID/name, resolved Percy parameters, snapshot ID,
original image asset ID, dimensions and SHA-256 digest. The export includes pending
pilot stories and the animated Image Viewer Variants reference. It does not
promote them into the existing accepted pilot coverage.

```sh
pnpm --dir tools/visual-tests percy:verify
pnpm --dir tools/visual-tests percy:capture --list
```

Verification rejects incomplete sets, duplicate IDs, extra images, invalid paths,
symlinks, changed dimensions or changed image hashes. Listing discovers all 287
tests without starting Docker or rendering images.

The original Datepicker Default PNG is blank, and Datepicker With Popover shows
an incomplete calendar. These observed reference-quality gaps are recorded in
`knownReferenceGaps`; the original bytes remain intact. A matching blank image
is not an accepted healthy capture: empty roots and runtime errors fail the new
checks and require a separate source/state investigation.

## Separate capture settings

The capture uses the same pinned native AMD64 Playwright renderer as the pilot,
with its own configuration, test selection and ignored output directory:

| Setting            | Percy reference capture                                                             |
| ------------------ | ----------------------------------------------------------------------------------- |
| Viewport           | 1280×1024, scale factor 1                                                           |
| Motion             | `prefers-reduced-motion: no-preference`                                             |
| Time               | Native clock; no pilot time freeze                                                  |
| Screenshot width   | Clip horizontal overflow at 1280px                                                  |
| Screenshot height  | Full-page capture, at least 1024px and growing with document height                 |
| Navigation         | Fresh preview URL with Percy-style encoded args/globals                             |
| Interactions       | No pilot clicks, Banner normalization/reveal, remount fallback or overlay isolation |
| Progress animation | Existing Percy progress-bar/circle CSS only                                         |
| References         | Immutable exported PNGs, copied to ignored expected output                          |
| Updates            | No update command; update and config override flags are rejected                    |

The URL encoder preserves Date values as Storybook `!date(...)` expressions.
It fails on unsupported future argument shapes/options rather than guessing.
Actual capture metadata records declared parameters, effective args, motion,
fonts, viewport clipping and browser version. Explicit state guards require the
observed closed Popover Variants and EmojiPicker With Popover views and the
simultaneously open Tooltip Variants composite. They do not change component state.

Tall pages use `fullPage: true` together with the 1280px-wide document clip. Actual
PNG width and full clip height are asserted without changing the viewport.

The image fixture manifest and asset/console/request guards remain active. The
Prose Default placeholder at `https://placehold.co/600x300` and the four large
JoyPixels SVGs used by Emoji/Emoji Text Wrapper (`002a-20e3`, `1f603`, `1f604`,
`1f622`) are pinned as direct HTTP 200 SVG responses in
`fixtures/percy-external-assets.json`. Only `percy:assets` and the Percy capture
select this extra manifest (1,928 assets total). Default `assets:fetch`, pilot and
regression runs retain their original 1,923-asset set and recording hosts; a
placeholder-provider outage cannot block them. The extra profile cannot override
an existing pilot asset and never records live requests. Its bytes use the ignored
fixture cache; unknown requests and changed SHA-256 digests still fail.
Lazy image loading is preserved; non-lazy images and existing font loads are awaited
without forcing offscreen images eager. Deferred lazy images are recorded in metadata.
The root check requires visible descendant geometry or visible direct text, so
image/SVG/control-only stories can render without text. Missing, comment-only,
zero-sized and hidden content fails. Root diagnostics are retained in capture metadata.
Failed fonts remain blocking except `Segoe UI Adjusted` when readable stylesheet
rules confirm every declaration for that family uses only `local(Segoe UI)`.
This Windows-only fallback is recorded in `optionalLocalFonts`; a URL source,
unknown declaration or unreadable stylesheet keeps its failure blocking.
Required webfonts are not loaded or replaced artificially to satisfy this check.
Same-origin `/assets/*.gif` GET fetches used for first-frame decoding have a narrow
request allowance in this reference configuration; unknown API/external requests
retain their guards. HTTP error URLs/statuses and failed requests are also recorded without bypassing
the existing console, asset or request guards.

Before capture, loaded same-origin `<img>` GIFs are decoded explicitly at frame 0
and replaced in the test page with an in-memory PNG of the same intrinsic size.
The original URL and SHA-256 are retained in capture metadata. Source/fixture bytes
and archived images are never rewritten. Visible lazy GIFs may finish their native
load; offscreen deferred images keep native lazy loading. Cross-origin/picture
GIFs, unavailable decoders, changed dimensions and fetch/decode failures remain
explicit failures pending a reviewed policy.

The capture waits for finite story/portal transitions, including body-level Tippy
wrapper fades, and three consecutive stable geometry frames. It does not cancel infinite animations, pause timers or change
focus. A timeout is a capture failure. Candidate images are still attached after
preparation errors when the page is capturable. Typography metadata now selects
visible story/portal nodes rather than hidden Storybook addon `<code>` elements.

Missing fixtures or unexpected errors fail the test. Candidate PNGs are attached
before asset/state assertion failures where the page is still capturable; failures
are not accepted or converted into skips. Timer-driven content and animated GIFs
may differ and remain review findings.

## Native manual validation

After this workflow is merged and available on the default branch, run
`visual_percy_parity.yml` from trusted `staging` with the default full source SHA.
The workflow verifies staging ancestry and reads the approved SHA from the trusted
harness checkout before source-local setup or private dependency installation. It
checks out capture code from the trusted workflow commit separately from Storybook
source. The checkouts are sibling directories: `.percy-parity-source` holds the
approved source and `.percy-parity-harness` holds capture code. Source-specific
pnpm/Node setup reads the approved checkout's package metadata, `.nvmrc` and lockfile;
dependency installation and Nx execution use that source directory. A nested full
harness checkout makes Nx discover duplicate copies of the monorepo's projects.
The separate command rejects equal/nested real paths, including symlink aliases,
before discovery. The complete new test selection can therefore capture the old
approved source without changing its component/story files. Nx graph/plugin error
details are retained in parity build logs.

The build is uncached and requires the exact approved export commit, including the
checked-out capture source when reusing a build stamp. Later commits are rejected
even when the source/index fingerprints match, because those fingerprints do not
cover every Nx/shared build input. Both fingerprints must also match the export.
Before and after building and before/after capture, all tracked source files must
be clean, including staged changes and shared/Nx inputs outside the fingerprint.
Ignored dependencies and build output are allowed. A rebuild that fails its final
source or provenance checks loses its stamp, so restoring a changed input cannot
make a rejected build reusable.
The full built-output hash is also recorded, but different build-output hashes
are not treated as proof of source changes or image equivalence.

The artifact `percy-reference-<source_sha>-<attempt>` retains actual/expected/diff
reports, capture states and renderer provenance for seven days. The upload includes
hidden paths only inside the explicitly selected report directories. Private
package contents and its temporary dependency store are removed after the run.
There are no automatic PR/fork triggers, changes to required checks or Percy tokens.

For a dedicated local source checkout at the approved commit, with dependencies
installed and trusted capture code in a separate, non-nested checkout:

```sh
export PERCY_PARITY_SOURCE_ROOT=/absolute/path/to/approved-source-checkout
pnpm --dir tools/visual-tests percy:build
pnpm --dir tools/visual-tests percy:assets
pnpm --dir tools/visual-tests percy:capture
pnpm --dir tools/visual-tests percy:capture --grep components-modal--with-footer
```

Start with a clean source checkout and keep it exclusive for the whole
build/capture interval. As with the pilot, the uncached Storybook dependency build
can regenerate icon/theme outputs;
preserve unrelated work or use a disposable checkout. `PERCY_PARITY_SOURCE_ROOT`
selects a separately checked-out, dependency-installed source directory; it does
not change the trusted capture code or archived PNGs. That source is also where
the dedicated Storybook server reads its built output.

`--diagnostic-arm64` uses a native ARM64 Docker engine for diagnostic output only.
Its metadata is marked diagnostic; it is not native AMD64 parity evidence and
cannot update any exported or existing baseline. Reports from later runs can
replace ignored output, so retain artifacts before switching renderer modes.

## Remaining gates

The export is complete and the capture route is prepared. A successful native
287-case comparison has not yet been demonstrated. Native run
[51661753040](https://github.com/dialpad/dialtone/actions/runs/51661753040) saved
all 287 candidates: 14 tests passed and 273 failed. Of 285 pixel comparisons,
271 differed; Datepicker Default and Custom Emoji stopped at earlier checks.
Required-font failures and unknown external requests were zero. Nine cases also
retained known Banner, Datepicker or Custom Emoji console/runtime failures.
Later native representative diagnostics exercised the GIF/transition helpers
and font controls; the complete 287-case capture has not been revalidated with
all subsequent fixes. Detailed historical results and mismatch triage
remain in [the evidence](EVIDENCE.md#native-mismatch-triage-and-diagnostic-preparation).

Investigation against the unchanged approved source also reproduced six Banner
`/null` HTTP 404s (a null `backgroundImage` becomes `url(null)`), Custom Emoji's
`/invalid` request (`:shipit:` has no registered custom emoji), and Datepicker
runtime errors. With UTC and the existing typed Date URL, Datepicker's effective
`date` becomes a plain empty object; Default renders only a comment and With
Popover reports recursion/invalid-date errors. Their archived quality gaps remain
visible. These source/state errors stay blocking: the harness does not rewrite
args, install custom emoji, intercept local failures, remount or suppress errors
to reproduce a blank approved image.

The export used Chrome 155,
while the pinned Playwright browser is Chromium 156. Font rasterization, generic
font metrics, wall-clock content, animation frames and missing fixtures may still
produce differences even with matching viewport, motion and URL arguments.

Review those differences against this unchanged export. Do not bulk-update the
export or relax thresholds to manufacture a pass. Review any intended capture
state differences explicitly; the extra pilot open/isolated states remain useful
additional coverage. Exact historical pixel equality is not required for a
reviewed Playwright baseline migration. Complete story/state coverage, healthy
captures, reviewed visual differences, full-suite repeatability and the eventual
contributor review/selective-update workflow remain delivery gates. A subsequent
[side-by-side validation period](README.md#side-by-side-validation-evidence) must
retain both systems' outputs and compare detection on matched base/head sources
and story states before cutover. This historical image comparison alone does not
prove equivalent regression detection. See
[replacement delivery and cleanup](README.md#replacement-delivery-and-cleanup)
for diagnostic retirement. Required-check changes and credential retirement
remain separately authorized work. This reference-only command stays locked to
the approved historical source; it is not the eventual current-source PR workflow.

## Manual renderer and font diagnostic

`visual_percy_diagnostic.yml` is a separate maintainer-only `workflow_dispatch`
from trusted `staging`, pinned to the same exact approved source. It retains the
sibling checkout, ancestry, source cleanliness and private-install gates. It adds
no automatic trigger, required check or Percy service call. The default
`diagnostic_batch=renderer` builds the source once and runs six sequential profiles
over ten fixed representative stories:

| Profiles | Execution | Controlled difference |
| --- | --- | --- |
| `control`, `no-lcd`, `no-hinting`, `combined` | Existing pinned native AMD64 Docker image | Default; `--disable-lcd-text`; `--font-render-hinting=none`; both flags |
| `host-155`, `host-156` | Same native Linux AMD64 runner host | Pinned Chrome for Testing 155.0.8059.84 versus 156.0.8078.80 |

The host pair controls its OS/font environment independently of the Docker pair.
A host/container difference cannot be attributed solely to browser version.
The archive records only Chrome 155.0; this 155 patch is a diagnostic control,
not proof of the identical Percy binary. No diagnostic profile becomes canonical.
All profiles use `--enable-automation` only to audit the browser command line.
The Docker controls use a dedicated unprivileged server published on loopback
with an ephemeral endpoint path. It accepts launch options required by these
fixed profiles; the shared launcher, which filters such options, is unchanged.
The diagnostic removes its container on completion, errors and handled signals,
then asks Docker to confirm absence. Unconfirmed removal stays retryable, names
the container in the error, fails the diagnostic and is recorded in the final
summary; a failed Docker query is never treated as proof of removal.
Full browser versions and both the presence and absence of the controlled LCD,
hinting and subpixel-positioning options must match the named profile. Extra/conflicting controlled flags fail.

`diagnostic-browsers.json` pins the official Google download URLs and SHA-256s.
Preparation refuses redirects/corruption and installs only into a temporary or
ignored directory. Browser archives/binaries are excluded from uploaded evidence
and removed by workflow cleanup. The host controls do not change package versions
or the pilot's Docker/browser pin.

Each profile records visible node styles, actual CDP platform-font names/glyph
counts, focus, browser version and observed font arguments. Fractional document,
body and root geometry, bounded text range rectangles, kerning and ligatures
are retained without changing clipping or padding the page. Capture settings,
viewport and comparison thresholds match the reference path. Normal comparison
still discovers all 287 cases; the default diagnostic uses ten per profile.
The existing state, asset and console/runtime checks remain blocking.

```sh
pnpm --dir tools/visual-tests percy:diagnose --list
# Native Linux AMD64, with the exclusive approved source build prepared:
pnpm --dir tools/visual-tests percy:prepare-browsers
pnpm --dir tools/visual-tests percy:diagnose
```

Updates, config overrides and arbitrary selection flags are refused. Artifacts
live separately under `test-output/percy-diagnostic/profiles/<profile>/`, with a
combined `summary.json`. Every profile is attempted; any failed comparison,
missing/incomplete report, wrong binary or missing flag makes the diagnostic fail.
A red run can still contain a complete useful comparison matrix. Never interpret
a completed diagnostic as full-set parity or baseline approval.

### Optional font A/B and modal focus batch

Select `diagnostic_batch=font-ab` in the same manual workflow to prepare 42
comparisons against the unchanged approved exports. All profiles use the pinned
Docker browser with `--disable-lcd-text`; no host browser archives are downloaded.
The ten stories are the same fixed selection as the default renderer diagnostic.

| Profile | Stories | Additional control |
| --- | --- | --- |
| `ab-control` | 10 | Default font positioning and font configuration |
| `ab-positioning` | 10 | `--disable-font-subpixel-positioning` |
| `ab-monospace` | 10 | Generic monospace resolves to installed Liberation Mono |
| `ab-both` | 10 | Positioning flag and monospace alias together |
| `modal-focused` | Modal Default only | Assert and preserve the initial close-button focus |
| `modal-blurred` | Modal Default only | Assert initial focus, then blur only the close button |

The font controls use two separate temporary containers of the same pinned image.
Only the monospace container receives a fixed `FONTCONFIG_FILE` and the committed
alias preset, written through stdin. No host font configuration, mounts or tokens
are forwarded. Both containers audit `fc-match` family/style/path and SHA-256 for
sans-serif, regular/bold monospace, Liberation Mono and regular/bold Liberation
Sans. The latter is the installed family observed by CDP on sampled proportional
Latin text; the generic sans-serif query alone resolves a different family in the
pinned image. Missing fonts or ignored aliases fail, as do changed sans-serif,
explicit Liberation Mono or Liberation Sans controls between containers. Actual CDP glyph families must confirm the alias for sampled
generic code, kbd and samp text. `fontconfig.json` records this evidence, not font
binaries. Liberation Mono is a hypothesis to test; Percy's generic font is still
unproven. Existing explicit font stacks remain in place.

Both modal controls require the open initial dialog and a focus-visible close
button. They record focus and shadow before/after, and require unchanged dialog
and close-button geometry, text and open state. After applying the focus policy,
they await finite story/portal animations and three stable geometry frames before
sampling the final state and taking the screenshot. A bounded settling timeout
fails rather than accepting a partly faded shadow; the capture state includes
settling frame/animation counts. They do not change the component,
normal capture focus policy or exported images. A missing/unexpected initial
state remains a failure while the candidate is retained.

```sh
PERCY_DIAGNOSTIC_BATCH=font-ab pnpm --dir tools/visual-tests percy:diagnose --list
# Native Linux AMD64, with the exclusive approved source build prepared:
PERCY_DIAGNOSTIC_BATCH=font-ab pnpm --dir tools/visual-tests percy:diagnose
```

This batch writes only under `test-output/percy-font-ab/`, with separate profile
reports, a combined summary and font metadata. Its workflow artifact/concurrency
key adds `-font-ab`; default renderer names and output paths are preserved. Each
container must pass the same verified-removal cleanup. The [first native A/B results](EVIDENCE.md#native-font-ab-results-and-post-blur-settling)
retained all 42 candidates but established no exact matches. The subsequent
[post-blur native run](https://github.com/dialpad/dialtone/actions/runs/52306669199)
validated final focus-shadow settling. Its 42 actual PNGs byte-match the previous
Playwright A/B run's images, not the Percy exports: all 42 Percy comparisons still
failed on pixels, with no nonpixel failures. This does not adopt a control as a
production capture policy or establish full-suite parity.

### Targeted font raster batch

Select `diagnostic_batch=font-raster` for a fixed 20-comparison experiment: five
native Docker profiles over Badge Default, Codeblock Default, Text Variants and
Root Layout Sticky Header. All use the same pinned browser and
`--disable-lcd-text`, with the normal subpixel-positioning behavior. The three
proportional-text cases target remaining Liberation Sans differences. Codeblock
uses explicit Liberation Mono and is the negative control: review its actual PNG
for byte equality across profiles before attributing changes to the Sans policy.

| Profile | Liberation Sans hinting | Hint style | Autohint |
| --- | --- | --- | --- |
| `raster-control` | System default, recorded | System default, recorded | System default, recorded |
| `raster-none` | Off | None | Off |
| `raster-slight` | On | Slight | Off |
| `raster-full` | On | Full | Off |
| `raster-autohint` | On | Slight | On |

Each profile has its own temporary unprivileged container. Only the four variant
containers receive a fixed Fontconfig preset. The presets include the installed
system configuration and match only Liberation Sans font patterns. Every profile
must retain antialiasing enabled, so it cannot become an extra experimental axis. No font is installed, downloaded or replaced by
this batch. It keeps the original generic monospace choice; the font A/B alias is
not part of this experiment.

Preflight requires the exact Liberation Sans regular/bold and Liberation Mono
hashes audited in native run 52306669199, and requires all font identities and
font-table fingerprints to match the control. Missing/changed font bytes fail
instead of silently testing another font release. A bounded TrueType reader
records version strings and per-table hashes, including `glyf`, `hmtx`, `cmap`,
hint programs and metadata when present. Only metadata is uploaded, not fonts.

Fontconfig settings are queried for regular/bold Sans at 12, 16 and 26 pixels.
The variants must report the requested hinting/hint style/autohint and unchanged
font selection. The audit also records available Fontconfig/FreeType/HarfBuzz/font
package versions; inventory command failures remain explicit metadata. Actual
sampled glyphs must stay in Liberation Sans/Mono. These checks establish the
Fontconfig match result, not every effective Blink/Skia rendering parameter.
Browsers can clamp settings; identical pixels remain an inconclusive result,
not permission to claim a rendering fix.

```sh
PERCY_DIAGNOSTIC_BATCH=font-raster pnpm --dir tools/visual-tests percy:diagnose --list
# Native Linux AMD64 after preparing the exclusive approved source build:
PERCY_DIAGNOSTIC_BATCH=font-raster pnpm --dir tools/visual-tests percy:diagnose
```

Outputs live under `test-output/percy-font-raster/`, with a `fontconfig.json`,
per-profile reports and combined summary. Artifacts/concurrency add `-font-raster`;
host browser downloads are skipped. Every container uses verified-removal cleanup.
The default renderer still selects 60 cases and font A/B selects 42; normal
reference comparison still selects 287. This batch neither updates references
nor changes normal pilot/capture settings. [Native run 52330915581](EVIDENCE.md#native-font-raster-results-and-investigation-closeout)
saved all 20 images and failed only on historical pixel comparisons. Slight and
autohint settings byte-matched the control; none/full hinting worsened the overall
comparison. The bounded font experiment is closed without adopting a variant.
Full-suite capture/repeatability and matched-change detection remain open.

Both manual reference workflows run `percy:check-browser` before source build.
It checks first-frame conversion, lazy loading, failure cases, finite portal/story
settling, actual visible font-node selection and the modal focus/geometry probes
in the pinned native browser.
For author functional checks, `pnpm --dir tools/visual-tests exec playwright test
--config playwright.percy-helpers.config.ts` can run on the host; those results are
not native AMD64 parity evidence.
