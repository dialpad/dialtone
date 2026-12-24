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
HTTP error URLs/statuses and failed requests are also recorded without bypassing
the existing console, asset or request guards.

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
[51637389866](https://github.com/dialpad/dialtone/actions/runs/51637389866) saved
all 287 candidates but failed all tests: 266 at the font check, 16 at the root
check, three at broken-image checks and two at pixel comparison. Only those last
two reached the pixel matcher; this is not evidence of 287 visual regressions.
The font/root corrections and missing SVG fixtures need a post-merge native rerun.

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
additional coverage. Full parity, repeatability, the eventual contributor review
and selective baseline-update workflow, required-check changes and credential
retirement remain separate delivery gates.
