# Initial pilot evidence

Initially recorded on December 17, 2026; this summary was reconciled on December 28.
The 69-capture pilot passed [three native comparisons](#expanded-69-capture-native-repeatability)
(207/207) on merged source `9711160e8ffb3ba40b954d76c153dbe2da73515b` (PR #1965).
The [native regression/update/restore validation](#69-case-native-regression-update-and-restore)
detected one deliberate Tooltip regression, passed its disposable baseline update
and confirmation, then passed all 69 restored comparisons. Only that single
Tooltip case received the deliberate regression and update tests.
Current `coverage.json` records 41 pilot stories, 247 pending and nine excluded.
Those later inventory entries are not validated by the historical 69-case runs.
All earlier results below remain scoped to their recorded sources and suite sizes.
This remains an opt-in pilot; full replacement coverage, review/update delivery
and cutover are open. The [delivery and cleanup plan](README.md#replacement-delivery-and-cleanup)
distinguishes permanent capture requirements from temporary Percy diagnostics.

## Approved Percy export and separate capture preparation

On December 23, 2026, the complete Auto Approved build #2270 (build ID 56451580)
was exported as 287 original PNGs under `percy-reference/`. The manifest binds
story names/IDs, source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`, snapshot
IDs, dimensions, image asset IDs and SHA-256 hashes. This records an approved
build's complete image set; it is not a claim that every image had human approval.
The export also preserves the blank Datepicker Default and incomplete Datepicker
With Popover images, recording them as reference-quality gaps without approving
them as healthy captures. The previous build selected as #2270's comparison
baseline is #2269; the archive
intentionally preserves #2270's approved head images as the migration reference.

A separate `percy:capture` command and `visual_percy_parity.yml` manual workflow
prepare all 287 URL-driven story captures. They use a 1280×1024 viewport, normal
motion, native time, the existing Percy progress CSS and viewport-width clipping.
They preserve composite Tooltip content and the observed closed Popover/EmojiPicker
states without pilot-specific interactions. Typed Date URL arguments are retained.
The workflow checks out trusted capture code separately from merged Storybook
source, so the complete new harness can run against the original approved commit.
Rendering-source and story-index drift fail before capture. Expected references
are copied only into ignored output; update/config override flags are rejected.

Preparation checks passed: all 287 PNGs decoded successfully (12,763,352 bytes),
64 harness helper tests, TypeScript checking, 236 documentation tests, and discovery
of all 287 capture cases. Workflow YAML and all ten embedded shell blocks parsed.
Eight local macOS ARM64 smoke cases verified seven working viewport/motion/story
states and the known blank Datepicker negative case. These are functional diagnostics,
not Linux AMD64 pixel comparisons. Export hashes and all 69 existing pilot PNGs
remain unchanged. Changed Markdown/JavaScript checks passed; the public workflow
guide introduced no additional Markdown findings.

This change prepares the parity run; it does not report a passing native 287-case
comparison. The pinned Playwright browser is Chromium 156, while the export used
Chrome 155; font/rasterization, native time, GIFs, fixture gaps and other remaining
state differences need native evidence. The [capture guide](PERCY-PARITY.md)
records commands and the remaining gates. The existing 69 pilot references,
accepted coverage, Percy workflow/config and historical proof are unchanged.

### Review fixes and focused validation

Code review reproduced viewport-height truncation in the separate capture path.
The capture now combines `fullPage: true` with the existing 1280px-wide document
clip and asserts the resulting PNG height. Four macOS ARM64 browser diagnostics
reproduced 1024px-high images before the fix and retained the full clip afterward:
Avatar Variants 1280×1858, Box Variants 1280×1083, Text Variants 1280×3134 and
Prose Default 1280×4011. The viewport stayed 1280×1024. These checks validate
framing and assets, not native AMD64 pixel parity with the approved references.
The earlier eight smoke cases checked states but did not catch tall-image framing.

Prose's exact `https://placehold.co/600x300` request returned a direct HTTP 200 SVG
(3,608 bytes), initially pinned in the shared fixture manifest as SHA-256
`ef3fd2798b522091f360d97fbf8c6c8db57056de815579273f6065107f9b5a51`.
The binary remains in the ignored cache. All 1,924 fixtures verified; the Prose
browser capture had no broken-image, font or external-request failures. Existing
fixture entries, story source, pilot selection and reference images are unchanged.

The separate build/capture now requires the exact approved source revision
`9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. A later source-equivalent commit
is rejected because the existing source fingerprint does not cover every shared
build input. Reusing an older build stamp from a different checked-out revision
also fails. This restriction applies only to Percy reference capture.

Focused validation passed: 66/66 helper tests, TypeScript checking, fixture/archive
integrity, 287-case discovery and a pre-build rejection probe on a non-approved
revision. Native 287-case comparison and the known Datepicker reference gaps remain
open; neither the 287 archived originals nor the 69 existing pilot PNGs changed.

### Follow-up isolation and source validation

On December 24, the Prose placeholder moved to the parity-only
`fixtures/percy-external-assets.json`. `percy:assets` prepares 1,924 verified assets;
default `assets:fetch` retains the original 1,923 entries byte-for-byte. Both replay
and preparation select the extra manifest explicitly for Percy. It cannot replace
an existing pilot asset, and parity capture does not record unknown requests.
A cold-cache failure-injection test confirms that a placeholder-provider outage
fails the parity preparation while the unchanged default preparation succeeds.
The provider remains outside the default pilot recording allowlist.

The manual workflow now reads the approved SHA from the trusted harness manifest
before any source-local setup or private installation. A gate test executes both
accepted/rejected cases and verifies its position before those steps. Parity build
and capture also reject any staged, unstaged or deleted tracked source input,
including shared token helpers and Nx configuration outside the pilot fingerprint.
Ignored build/dependency files are permitted. A rebuild rejected after producing
output loses its stamp, preventing reuse after a modified input is restored.
These stricter checks apply only to the separate parity path.

Validation passed: 76/76 helper tests, TypeScript checking, both asset profiles,
287-case discovery, archive integrity and 236/236 documentation tests. Four host
ARM64 browser diagnostics retained full-height Avatar, Box, Text and Prose captures
with the parity-only fixture profile. These are functional diagnostics, not native
AMD64 pixel-parity evidence.

The public workflow guide now identifies native capture/review as Prose's remaining
pilot deferral gate. The approved Datepicker gaps and native 287-case comparison
remain open; no new baseline acceptance or native parity pass is claimed.

### Nx project-graph build isolation

After the candidate expectation fix merged, native run 51629875461 on approved
source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3` passed all 76 helper tests,
typechecking and the native AMD64 renderer probe. Storybook then failed at Nx
project-graph construction; zero of the 287 story comparisons ran. The saved
artifact contained renderer diagnostics only. Unchanged-input and private
dependency cleanup checks passed.

A disposable checkout of that exact source reproduced the failure on macOS ARM64:
the source alone yielded 24 projects; placing the complete trusted harness inside
it produced `MultipleProjectsWithSameNameError` (including two `dialtone-vue`
projects). Moving only the disposable harness outside the source restored the
same 24-project set. No approved source or project configuration was edited.

The manual workflow now checks out source and harness as siblings. Approved-source
metadata explicitly controls pnpm, Node and lockfile-cache setup, installation and
merged-source checks run inside the source checkout, and capture/provenance still
use the approved source root. The parity helper rejects equal or nested real paths
before Nx runs, including symlink aliases. Verbose Nx diagnostics are enabled only
for the separate parity build. Existing Percy and pilot workflows are unchanged.

Author validation then installed the approved source's frozen public dependencies
in the disposable, non-nested checkout and completed the full uncached Storybook
build with all five prerequisites. The approved source fingerprint and Storybook
index hash matched the export manifest, and the tracked source remained clean.
This build ran on macOS ARM64; it is build/provenance evidence, not native AMD64
screenshot parity. No existing baseline or archived original changed.

Validation passed: 78/78 helper tests, TypeScript checking, changed JavaScript and
Markdown lint, actionlint and 236/236 documentation tests. Regression coverage
checks sibling checkout/setup paths, exact-source gate ordering and equal/nested
or symlink-alias rejection. The native workflow and 287 comparisons still need
a post-merge run of this corrected layout.

### First complete native capture and readiness corrections

After PR #1988 merged as `46adaeefa081e288d61d71510d59056b97eb640f`,
[native run 51637389866](https://github.com/dialpad/dialtone/actions/runs/51637389866)
on approved source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3` passed the
78 helper tests, typechecking, native AMD64 renderer, full Storybook build and
source/index provenance. All 287 actual PNGs and capture-state attachments were
saved. The artifact ZIP's SHA-256 was verified before inspection.

All 287 tests failed with no skips or retries. Primary failures were 266 font
checks, 16 empty-root checks, three broken-image checks and two pixel mismatches.
Only Codeblock Default (12 differing pixels) and Tabs Tab Panel (one pixel)
reached pixel comparison. Thirteen cases additionally reported console/runtime
errors, overlapping the primary categories. This is capture evidence, not a
passing parity result. Protected-input verification, artifact upload and private
dependency cleanup all passed; the 69 pilot PNGs and 287 archived PNGs retained
their original hashes.

The font check incorrectly rejected the Windows-local `Segoe UI Adjusted`
fallback, and the text-oriented empty-root assertion rejected rendered media.
The Percy-only path now distinguishes that verified local fallback from failed
webfonts and checks rendered geometry/text instead. It retains optional-font,
root and HTTP/request diagnostics; required-font, broken-image and runtime guards
stay active. Missing/unreadable font declarations cannot silently qualify for
the exemption. Candidate images remain attached before readiness assertions.

Four exact large JoyPixels SVG requests were missing from the Percy profile.
Each returned HTTP 200 `image/svg+xml`; their unmodified response bytes are pinned
by SHA-256 in that profile and stored only in the ignored cache. Percy preparation
now verifies 1,928 entries; the default 1,923-entry manifest is byte-for-byte
unchanged. No PNG, approved export metadata, component/story source, shared pilot
capture/update helper or workflow was changed.

A 21-story macOS ARM64 browser diagnostic on the same approved source exercised
all 16 previous empty-root cases, the three emoji cases previously stopped at
broken-image checks, Datepicker With Popover and Banner Default. Seventeen stories
had rendered content without broken assets, failed fonts, unknown external requests
or runtime errors, including all four SVG-dependent stories. The remaining four
were Banner Default, Custom Emoji and the two Datepicker stories. The known blank
Datepicker Default still failed the root check. Fifteen independent browser probes
passed for media/text-only roots, empty/hidden/zero-sized negative cases, the local
fallback and failed-webfont negative cases. These are host ARM64 functional
checks, not native AMD64 screenshot parity.

The source investigation reproduced Banner's `url(null)` request, Custom Emoji's
unregistered `:shipit:` resolving to `/invalid`, and Datepicker's typed-Date URL
producing an empty-object effective date under UTC. The latter reproduces the
invalid-date/recursion errors and blank/incomplete reference states. These remain
explicit source/state gaps, with strict failures and unchanged archived images;
no silent error allowances or source-state substitutions were introduced.

Validation passed: 93/93 helper tests, typechecking, both fixture profiles,
287-image archive integrity, 287-case discovery and changed-file lint/format checks.
Native pixel
comparison must be rerun after merge; the two observed small diffs and remaining
source/runtime gaps still need review. Contributor policy and public component
APIs are unchanged; the owning capture guide and README describe the new checks.

### Native mismatch triage and diagnostic preparation

Native run [51661753040](https://github.com/dialpad/dialtone/actions/runs/51661753040)
used harness merge `e66776bf48f94b51297bd9cc608fe994a57ddd3a` and the unchanged
approved source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. The 93 helper tests,
typecheck, renderer, build and provenance passed. All 287 actual PNGs/states were
saved: 14 tests passed, 273 failed, with no skips/retries. Of 285 pixel comparisons,
271 differed; Datepicker Default and Custom Emoji stopped earlier. Font failures
and unknown external requests were zero. Nine cases retained overlapping known
Banner, Datepicker or Custom Emoji console/runtime failures. Protected-input,
upload and private-dependency cleanup checks passed.

Offline analysis verified all 271 saved diff masks against the installed
Playwright comparator's reported counts, using unchanged thresholds. A symptom
classifier found 209 cases with at least 99% of their changed pixels adjacent to
existing edges in both images; 233 included gray-reference to colored-actual
changes. These indicate renderer/font investigation, not a proven single cause.
Comparing stored candidates with the previous native run yielded 282 matches;
four differences followed the SVG fixture fix and one had changing page height.
Those runs used different harness revisions, so this is diagnostic evidence,
not a same-harness repeatability certification.

The Image Viewer GIF reference crop matches decoded frame 0; the native crop
has a later eye-blink frame and differs by 161 pixels. Three host ARM64 probes
observed a 300 ms collapsible height transition in Focus Group Recipes; waiting
for finite animation completion converged to the same host height. The new
reference-only preparation addresses these two findings and retains in-memory
GIF provenance and settling diagnostics. It does not change original media or PNGs.

A new manual native diagnostic prepares six profiles, ten stories per profile,
and separately records Docker font-flag controls and a host Chrome 155/156 pair.
The two official browser archives were downloaded for integrity hashing; their
exact URLs/versions/SHA-256s are committed in `diagnostic-browsers.json`. Their
binaries are never committed or included in evidence uploads. A browser preflight
runs the GIF/transition/font-node contracts in each manual workflow.

Author validation passed: 105/105 Node helper tests, typechecking, nine host
browser contracts, all 287 normal reference cases discovered and exactly ten
cases discovered in each of the six diagnostic profiles. Both fixture profiles
verified without downloads (1,923 default / 1,928 reference assets), and all 287
archive PNGs verified unchanged. JavaScript/JSON lint, formatting, both manual
workflow actionlint checks, 236/236 documentation tests and contributor-instruction
contract checks passed. Documentation artifact generation also passed after
refreshing stale ignored Vue/Combinator intermediates. The three pilot/capture
Markdown files have no lint findings; the public workflow guide adds none to its
46 existing findings.

A full host capture of Image Viewer Variants passed against the exported PNG
after first-frame preparation, with the normal asset/request guards active. Four
host loopback protocol probes confirmed the requested Docker-profile font flags
and actual platform-font telemetry. Each deliberately remained failed because
the Mac browser patch (156.0.8078.4) differs from the required Linux patch
(156.0.8078.80); the version guard was not relaxed. These checks do not establish
native AMD64 pixel parity. The local Docker daemon is unavailable.

Native execution of these changes requires a post-merge dispatch. Host browser
contract tests and protocol probes are author functional evidence only. The
remaining focus/timer differences, source errors and legacy reference-quality
gaps are not fixed or waived here. The 69 pilot PNGs and 287 archived originals,
Percy service workflow/config, default fixtures and existing pilot/regression
capture/update logic remain unchanged.

### Review follow-up: capture and diagnostic guards

Review identified four valid issues in the preparation change. Finite animation
readiness now includes body-level Tippy wrappers, and a browser regression waits
for an actual opacity fade. The arbitrary-browser-URL test separately verifies
that its fetch mock was never called, so a rejected unexpected fetch cannot
satisfy URL validation. Every diagnostic profile rejects extra, duplicate or
conflicting controlled LCD/hinting flags as well as missing requested flags.

Diagnostic cleanup now asks Docker to confirm that the uniquely named container
is absent. Already auto-removed containers are accepted only after that query;
a surviving container, daemon failure or timeout remains an explicit, retryable
failure. The final summary records cleanup status, and an unconfirmed cleanup
makes the diagnostic exit nonzero. Startup errors preserve cleanup errors, and
the exit handler retains a final retry after an unsuccessful cleanup.

Follow-up validation passed: 111/111 helper tests, 10/10 host browser contracts
and typechecking. The native AMD64 execution gate remains post-merge. Percy,
all 69 pilot PNGs and all 287 archived exports remain unchanged.

### Native renderer results and font A/B preparation

Native run [51866528949](https://github.com/dialpad/dialtone/actions/runs/51866528949)
used merged harness `69bfb2b635a143c39fcda0697d2f5fb4042131ed` and approved source
`9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. Helpers (111), typechecking, ten native
browser contracts, renderer, source build/provenance and fixture checks passed.
All 60 actual PNGs and capture states were saved. All 60 comparisons failed on
pixels; Text Variants also retained a one-pixel height difference. No font, asset,
external-request or runtime failures were recorded in these ten-story controls.
All expected copies matched the archived exports. Protected-input checks, upload,
container removal and private-dependency cleanup passed.

The control had 206,491 differing pixels; disabling LCD text reduced this to
81,312 (60.62%). Disabling hinting made no PNG difference to its corresponding
control: default/hinting matched in all ten cases, as did no-LCD/combined.
Host Chrome 155/156 PNGs also matched pairwise in all ten cases, with 200,690
differing pixels per profile. None of these controls established exact parity.

Offline inspection grouped the remaining no-LCD differences into text
positioning/metrics, generic monospace selection and modal focus symptoms.
Root Layout alone had 44,928 edge-adjacent differences; Text Variants had 7,569
and a one-pixel height gap. Four small glyph cases added 74. Three generic-code
cases added 22,460; Docker resolved generic monospace to WenQuanYi Zen Hei Mono,
while the host used DejaVu Sans Mono. Explicit Codeblock used Liberation Mono in
both. Modal retained 6,281 differences, including a blue focus-visible ring absent
from the exported reference. These observations do not prove Percy's font choice
or establish that every remaining pixel has the same cause.

The opt-in `font-ab` batch prepares a four-way no-LCD factorial for default versus
non-subpixel font positioning and default versus Liberation Mono generic
monospace. It adds focused/blurred Modal Default probes, for 42 captures total.
The alias is limited to its own temporary container with fixed font configuration,
font-file hashes and actual glyph-font audits. Modal focus changes must preserve
open state, text and geometry. Fractional document and text geometry is recorded
without forcing the expected screenshot height. Default renderer controls and
normal capture behavior remain unchanged.

Author checks passed: 119/119 helper tests, typechecking and 14/14 host browser
contracts, including both modal focus policies and missing/unexpected-state
failures. The font tests execute the actual container scripts with OS commands
stubbed and verify ignored-alias, environment, font-query and unexpected-path
failures. Both policies also passed against the approved source's actual
Modal Default story on macOS ARM64, preserving open state, text and geometry
without asset or runtime errors. Discovery retained 287 normal cases and 60 default diagnostic
cases, and selected exactly 42 font A/B cases. Workflow actionlint, JavaScript
lint, 236 documentation tests, documentation artifact generation and contributor
contract checks passed. The three harness guides add no Markdown lint findings;
the public workflow guide adds no new findings. These are functional checks;
native font A/B execution is still required after push/merge. Percy, all 69
canonical pilot PNGs and all 287 exports remain unchanged. No workflow was
dispatched or branch pushed for this preparation.

### Native font A/B results and post-blur settling

Native run [52045012197](https://github.com/dialpad/dialtone/actions/runs/52045012197)
used merged harness `6d1f1ee2a02f410ac2cd2c26512607d78f2a5833` and the same approved
source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. All 42 actual PNGs and capture
states were retained; all 42 comparisons failed on pixels, without nonpixel
failures, retries, skips or flakes. All expected copies matched the immutable
exports. Helpers (119), typecheck, 14 native browser contracts, renderer,
source build/provenance and verified fixtures passed. Font, asset, external,
HTTP and request failure counts were zero. Protected-input checks, artifact
upload, verified removal of both containers and private-dependency cleanup passed.

| Profile | Cases | Reported differing pixels |
| --- | ---: | ---: |
| No-LCD control | 10 | 81,312 |
| Disable font subpixel positioning | 10 | 491,284 |
| Liberation Mono generic monospace | 10 | 62,729 |
| Both font controls | 10 | 478,731 |
| Modal focused | 1 | 6,281 |
| Modal blurred | 1 | 6,101 |

All ten control PNGs byte-match the previous native no-LCD captures. The monospace
alias changed exactly Mode Island With Custom Element, Focus Group Events and
Resizable Keyboard: their differences fell from 22,460 to 3,877 (82.74%), or
22.85% across the ten-story batch. The other seven alias/control images were
byte-identical. Installed font, actual sampled glyph and unrelated-font checks
passed. This identifies a useful font-selection control, not Percy's proven font
binary or an accepted capture policy. The positioning flag substantially worsened
the aggregate result and stays diagnostic-only.

The native focused/blurred modal images differ only within the close button:
256 raw pixels; the blurred close-button region matches the reference exactly
in this run. Focus, text, open state and geometry checks passed. However the
post-blur metadata still contained an intermediate 0.803278px inset shadow:
the existing button transitions `box-shadow`, and two animation frames do not
ensure completion. The probe now reuses finite-animation/geometry settling after
its focus action and records the after-state only when settled. It retains a
10-second default deadline, rejects invalid deadlines before changing focus,
and still rejects altered modal layout, visibility, text, open state or focus.
Normal capture focus and component code are unchanged.

#### Remaining font investigation

Offline analysis counted the saved comparison masks with the existing threshold
(0.2 / zero permitted pixels); no image or threshold was modified. After the
monospace alias, Root Layout and Text Variants account for 52,497 of the remaining
62,729 differing pixels (83.69%). Their changed pixels are almost entirely next
to existing edges in both images: 100% and 99.54%, respectively, using a one-pixel
neighborhood and a channel contrast over 40. Root Layout has 16,797 small connected
regions, with at most 13 pixels per region. These are glyph-edge/metrics symptoms,
not proof of a particular renderer cause.

| Story | Differences before alias | After alias | After-alias pixels next to edges in both images |
| --- | ---: | ---: | ---: |
| Mode Island With Custom Element | 6,663 | 468 | 93.38% |
| Focus Group Events | 10,912 | 1,491 | 89.87% |
| Resizable Keyboard | 4,885 | 1,918 | 95.20% |
| Root Layout Sticky Header | 44,928 | 44,928 | 100% |
| Text Variants | 7,569 | 7,569 | 99.54% |

The actual glyph telemetry identifies installed Liberation Sans regular/bold
for sampled proportional Latin text and Liberation Mono for the explicit
Codeblock stack. The original generic monospace used WenQuanYi Zen Hei Mono;
the alias switched actual glyphs to Liberation Mono regular/bold and changed
inline width/height and subsequent flow. For example, the sampled 19-character
Focus Group code spans 152px before and 182.4375px after, and its root height
changes from 619.875px to 649.46875px. This confirms a font-metric contribution
to those three stories. It does not identify the font used to produce the PNGs.

The original file audit's generic `sans-serif` resolves WenQuanYi Zen Hei, so
that query does not establish the file identity of the sampled Liberation Sans
glyphs. The diagnostic now also records regular/bold Liberation Sans file paths,
styles and SHA-256 hashes, fails if that family is unavailable, and requires those
controls to match between the default and monospace containers. This extends
metadata only; those additional queries do not change font selection, browser
flags or installed files. The new file metadata is pending native execution.

Text Variants remains 1280x3133 versus the reference's 1280x3134 with normal
positioning, even after the monospace alias. Disabling subpixel positioning makes
height match while increasing its differences from 7,569 to 9,825 and greatly
worsening Root Layout. Padding/clipping to the reference height or promoting the
positioning flag would conceal evidence rather than establish parity.

[BrowserStack's rendering-environment documentation](https://www.browserstack.com/docs/percy/project-settings/cross-browser)
describes a managed Linux font environment for Chrome, while its
[stabilization documentation](https://www.browserstack.com/docs/percy/stabilize-screenshots/animations)
also describes server-side font/antialiasing stabilization. The exported PNGs do
not identify those historical font binaries or settings. Missing downloaded fonts
are not evidenced by these ten controls; remaining family/version, font metrics
and rasterization differences are still hypotheses. Next, collect the actual
Liberation Sans hashes with the settled focus probe, then compare font identity
and effective rendering settings before adding a narrowly controlled font or
rasterization experiment. No normalization or threshold relaxation is approved.

Author verification of this fix passed 119 helper tests, typechecking and 18 host
browser contracts, including the transition, timeout and state-change regressions.
An old-helper control reproduced a running shadow transition; the fixed helper
returned no running transition and a fully settled shadow. Both policies also
passed against the approved source's actual Modal Default story on macOS ARM64.
These are functional checks, not a new native parity result. A new native run is
required after merge. Percy, all 69 pilot PNGs, all 287 exported originals, normal
pilot/regression logic, fixture manifests and dependencies remain unchanged.

### Native settled-focus validation and targeted raster preparation

Native run [52306669199](https://github.com/dialpad/dialtone/actions/runs/52306669199)
used merged harness `5cedc62d520616d136f086a0a61f160c31792232` and approved source
`9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. All 42 PNGs/states were saved and
all 42 actual images byte-match the previous font A/B run. Comparisons remain
0/42 exact passes, with no nonpixel failures, retries, skips or flakes. Helpers
(119), typecheck, 18 native browser contracts, native renderer, source provenance
and fixtures passed. Font/asset/external/HTTP/request failures were zero. Expected
copies matched the immutable exports; input guards, upload, verified container
removal and private-dependency cleanup passed.

The blurred native modal now records `boxShadow: none`, one observed finite
animation, nine settling frames and three stable frames. Preserved focus records
the full focus shadow and three stable frames. Both retain open state, visibility,
text and geometry. This validates the settling fix natively without introducing
a new pixel difference. Font A/B totals remain 81,312 (control), 491,284 (positioning
disabled), 62,729 (monospace alias) and 478,731 (both); modal totals remain 6,281
focused and 6,101 blurred.

The new native audits identify these exact installed files:

| Face | SHA-256 |
| --- | --- |
| Liberation Sans regular | `4659bc0c58c5028dd488ec928d41d9265db43d9b669fc14ca8b0832daca7b144` |
| Liberation Sans bold | `3973aa5054fb467dd5627245d3dc82e37bf16fe075756156a570455871351582` |
| Liberation Mono regular | `395fa5ab8d40c8eba390ced528744ea75a7f69aabf3e68b6f925ca0e39a27370` |

Regular/bold Sans families, styles, paths and hashes match between both native
containers. The remaining proportional-text problem is therefore stable within
these controls; changing generic monospace does not alter those font bytes.

A read-only author investigation compared these hashes with the regular/bold Sans
files in the official Debian archive's `fonts-liberation_1.07.4-11_all.deb` and
`fonts-liberation_2.1.5-3_all.deb`. Neither pair is byte-identical to the audited
native pair. Their name tables identify versions 1.07.4 and 2.1.5 respectively.
This does not identify the native release or prove different glyph outlines:
whole-file hashes also include build and naming metadata. The package path alone
is not evidence for a font version. These research downloads were not installed
or committed and are not inputs to the new native diagnostic. Source:
[official Debian font archive](https://deb.debian.org/debian/pool/main/f/fonts-liberation/).

The next fixed batch is `font-raster`: five profiles over four stories, for 20
captures. It holds the audited font bytes and browser flags fixed while comparing
system defaults, no hinting, slight hinting, full hinting and slight autohinting
on Liberation Sans only. Badge, Text Variants and Root Layout target glyph edges
and the remaining height/metric discrepancy; explicit Liberation Mono Codeblock
is the unchanged-font negative control. It does not add the monospace alias or
the rejected subpixel-positioning flag.

The new audits pin the native file hashes above, collect version strings and
per-table hashes from bounded TrueType inspection, and require font/table identity
across all five temporary containers. Fontconfig queries at 12/16/26 pixels for
both weights must confirm each requested variant policy without selecting new
files. Package version inventory is retained with explicit failure status if
unavailable. No font binaries, host font configuration or credentials are copied
into these containers or evidence uploads.

[Chromium's Linux font parameter implementation](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/ui/gfx/font_render_params_linux.cc)
uses Fontconfig results and can constrain hinting relative to antialiasing and
positioning. That upstream source is background, not proof of the historical
Percy environment or the exact pinned browser's final settings. The new audit
reports Fontconfig-level properties; only the controlled native images establish
the observed rendering effect. An unchanged image can mean that a policy is
ineffective at the browser layer. No change is adopted as a capture fix here.

The existing 60-case renderer and 42-case font A/B defaults, 287-case reference
capture, normal pilot, thresholds, source/fixture manifests and image inputs stay
in place. Native raster execution was pending at preparation; the subsequent
[result and investigation closeout](#native-font-raster-results-and-investigation-closeout)
are recorded below. Percy, all 69 pilot PNGs and all 287 exported originals remain
unchanged.

Author validation passed 128 helper tests, typechecking, 18 host browser
contracts, workflow actionlint, JavaScript lint, formatting and contributor
contract checks. Discovery selected five groups of four raster cases while
retaining 60 default renderer, 42 font A/B and 287 normal reference cases.
All 287 immutable exports verified unchanged. The portable font-table inspector
also read the regular/bold fonts from both official research packages, returning
their expected version strings and 19 tables per face without installing fonts.
The updated public workflow guide passed 236 documentation tests and content
artifact generation using prepared ignored intermediates. New native raster
controls are not validated by these author checks; no workflow was dispatched.

## Native font raster results and investigation closeout

On December 28, 2026, [run 52330915581](https://github.com/dialpad/dialtone/actions/runs/52330915581)
used merged harness `3d5cccf6f4e151f581c72a83a7c0784ab49449bd` and approved source
`9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`. All 20 PNGs and capture-state
records were saved. All 20 comparisons failed only on differing pixels against
the historical Percy exports; there were no nonpixel failures, retries, skips or
flakes. Native AMD64 Chromium was `156.0.8078.80`. Helpers (128), typecheck,
18 native browser contracts, source/build provenance, verified fixtures and
renderer preflight passed. Font, asset, external, HTTP and request failures were
zero. Disposable expected copies matched the exports. Input guards, evidence
upload, verified removal of all five containers and private-dependency cleanup
passed. All 365 protected input hashes remained unchanged.

| Profile | Differing pixels across four stories | PNGs byte-identical to control |
| --- | --- | --- |
| Control | 52,544 | 4/4 |
| No hinting | 100,751 | 1/4 |
| Slight hinting | 52,544 | 4/4 |
| Full hinting | 940,052 | 1/4 |
| Slight autohinting | 52,544 | 4/4 |

The control's four PNGs also byte-match the previous font A/B control. Codeblock's
explicit Mono negative control is byte-identical across all five policies and
retains seven differing pixels against Percy. No hinting improves Badge from 40
to 23 differing pixels but worsens Root Layout from 44,928 to 89,558 and Text
Variants from 7,569 to 11,163. Full hinting worsens all three Sans cases. Text
Variants remains 1280×3133 under the control versus the 1280×3134 historical
reference; do not pad or crop it to manufacture agreement.

All three audited font faces report `Version 2.1.5`; file identities and complete
recorded table fingerprints match across containers. The package audit succeeded:
`fonts-liberation 1:2.1.5-3`, `fontconfig 2.15.0-1.1ubuntu2`,
`libfreetype6 2.13.2+dfsg-1ubuntu0.2` and `libharfbuzz0b 8.3.0-2build2`.
Six regular/bold size queries in every variant reported the requested settings.
This establishes the Fontconfig policy, not that Blink/Skia honors every property;
unchanged slight/autohint images do not identify the historical rasterizer.

The bounded hinting/autohint investigation is closed: none of the variants improves
the representative set overall, and no new font policy is promoted. These results
do not claim complete calibration, complete coverage or equivalent change
detection. Continue with reviewed Playwright baselines in a pinned environment,
full-suite repeatability/regression validation and a [side-by-side validation period](README.md#side-by-side-validation-evidence)
that retains Percy and Playwright expected/actual/diff outputs on matched source
pairs and story states. Resolve missed changes and unexplained additional failures
before cutover. Percy remains authoritative, and neither its workflow nor any
canonical/reference PNG was changed by this run or evidence update.

## Current-source benchmark preparation

The separate manual `visual_current_capture.yml` route prepares current-source
candidate evidence without changing Percy, existing PNGs or exported originals.
It accepts reviewed merged source revisions rather than requiring the historical
export commit. One uncached build and live inventory feed two or three repetitions
of fixed 1/2/4-worker runs. Each keeps candidates, observed state, source/renderer
metadata and timings. The report requires complete healthy captures with byte/
state stability before presenting capture-scaling ratios; source/error/cleanup
failures remain blocking. There is no canonical comparison, baseline update or
paired Percy detection claim.

Author checks passed 141 helper tests, typecheck, workflow actionlint, script lint,
formatting and instruction contracts. Host browser contracts (18) passed. A host
functional inventory of approved source `9aa6e9eb4` reconciled 296 entries and 287
selected IDs, matching the archived source selection. Six representative stories
passed twice at each worker count (36/36 captures); their PNGs and observed states
were stable across the six host runs. This subset includes a GIF, closed Popover,
composite Tooltips and a tall layout. A known broken Datepicker negative case
failed while retaining its PNG/state and suppressing speedup values. Source-drift,
missing/retried/failed capture, wrong-worker, output-symlink and report-escaping
negative tests passed. No host timings are presented as native scaling evidence.

Native execution of this new workflow remains a post-merge gate. Host functional
checks and helper tests validate preparation logic only; they cannot establish
native AMD64 image repeatability or a production speed improvement. The historical
Percy-reference and 69-case pilot evidence retains its original source/policy scope.

## Source and coverage

The Storybook source revision is
`85b5aebbef5230344e44658f0bb6d1a7bb5e0e5b`.
`coverage.json` also records the source fingerprint and built-index hash.

Runtime preview extraction and the built index agree on 285 stories.
The initial inventory incorrectly applied 62 configured exclusions that were
inactive in the running integration. An existing successful run confirms 278
captures and seven effective story-level skips. The corrected inventory contains
11 pilot captures, 267 pending migrations, and seven skips. The observation came
from [run 50117275507](https://github.com/dialpad/dialtone/actions/runs/50117275507)
on `9576da3cf210e866fdbaa0e6b46f67ac99f21834`; the service reported the configured
`storybook` exclusions and legacy `globalShow` as unknown. The three intervening
staging commits did not change that story-name set. `selection-policy.json`
retains the observed names, run and configuration hash. These are historical
counts, not the current inventory.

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
At this initial December 17 checkpoint, AMD64 Chromium crashed under QEMU on
the ARM64 host before loading a page; no canonical PNGs had been accepted.
A browser-only control without repository mounts, Storybook, test-goblin or
fixtures failed with exit 134 even on `about:blank`. Maximum-emulated-CPU and
single-process/no-zygote/GPU-disabled probes also failed with SIGSEGV and a QEMU
RCU assertion; the native ARM64 control rendered successfully. This localized
the failure below the application. Later native AMD64 results elsewhere in this
file supersede the original unrun-workflow gate. The redundant historical
`GATE-INVESTIGATION.md` was consolidated here on December 28; it is not an active
runner blocker. Architecture preflight still rejects ARM64 for canonical captures.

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

## Native candidate review

The [candidate-retention run](https://github.com/dialpad/dialtone/actions/runs/50374156316)
used merged source `f46ad570b57cbcef408afa9193dca3a4d5cec0dd`. Setup, renderer,
build, fixtures and coverage passed. All 11 cases saved a full-page candidate
and attached identical PNG bytes to their reports, then failed only for absent
baselines. Evidence upload and private dependency cleanup succeeded.

All 11 original AMD64 PNGs were inspected. Nine are selected as initial pilot
references: Avatar, Button, both Combobox captures, Emoji Picker, Icon, Modal,
Progress Bar and Progress Circle. Their bytes are copied without alteration;
[the review record](baseline-review.json) pins each candidate hash, source,
renderer, dimensions, visible state and decision.

Popover variants remain held because forced-open overlays obscure other
examples. Tooltip variants remain held because overlapping overlays obscure
examples and not all configured open states are visible. Neither has a baseline
file, and all 11 tests remain selected. Do not reduce selection or change
comparison tolerance to make these cases green. The Emoji Picker's explicit
open interaction remains the previously documented intentional difference.

These references prepare the first canonical comparisons; they do not prove
native repeatability or visual equivalence with the existing service. Resolve
and review the held captures, then collect native comparisons and deliberate
regression evidence before expanding or replacing coverage. No existing visual
workflow, service configuration, credentials or required checks change.

## Overlay capture follow-up

The Popover and Tooltip all-open sheets were not accepted as baselines. The
pilot now captures their variant states individually: nine Popover panels,
the nested Dropdown and nested Tooltip, plus 19 Tooltip states covering all
12 placements, circle and link anchors, arrowless, click-open, custom theme,
inverted and external-anchor examples. The same 11 stories now produce 39 visual
tests. Nine original native PNGs are retained byte-for-byte as initial references;
all 30 new overlay baseline paths remain empty pending native capture and review.

Each test gets a fresh page and preserves the story's source args. Sibling
popups are dismissed using Tippy's public instance methods, without CSS masks
or component/story changes. The selected popup must already be requested open;
only the click-open example may need its existing button clicked. Headless
Popover DOM cleanup uses `unmount()` after `hide()`. Nested Dropdown resolution
uses the Tippy reference when its legacy anchor omits `aria-controls`.

After sibling cleanup and layout settling, the active anchor is centered and
all selected popup bounds must fit in the screenshot viewport. Nested states
retain and check their parent. This fixes the earlier offscreen inverted tooltip
and avoids accepting a clipped nested popup after asynchronous repositioning.
The missing-baseline candidate path and comparison failure remain in place.
Native AMD64 confirmation and image review of these revised states are pending.

Local validation of the revised captures used the separate ARM64 diagnostic
renderer. With `CI=true` and the new baseline paths absent, all nine unchanged
comparisons passed; all 30 revised states passed their state, asset and framing
checks, saved candidates, and failed only for missing baselines. Preparing the
30 diagnostic baselines left all 11 previous diagnostic PNG hashes unchanged.

A temporary red outline on the inverted tooltip was detected and produced
expected/actual/diff evidence. After the original capture CSS was restored,
`visual --diagnostic-arm64 --repeat-each=3 --retries=0` passed 117 of 117
comparisons (three complete 39-capture passes), with no retries, flakes or
baseline writes. The comparisons took 262.691 seconds in total. All nine native
baseline hashes remained unchanged. Helper tests (18), type checking, JSON and
Markdown lint, and skill contract checks also passed.

These results validate local fixture behavior and stability, not native AMD64
image parity. No ARM64 image was copied to a canonical baseline path. After this
change is merged, the manual native run should compare the nine existing
references and save 30 new overlay candidates for image review; missing baselines
must continue to fail until those images are reviewed. The owning pilot guide
was updated; validation commands and general contributor policies remain valid.

## Revised native baseline acceptance

The [revised native run](https://github.com/dialpad/dialtone/actions/runs/50410177366)
captured merged source `a4c41028ed8bf634b0541f0d6c1c7e95afcfa183` on native AMD64
with Playwright 1.64.1, Chromium 156.0.8078.80 and the pinned Noble image. Setup,
helper tests, type checking, renderer, build, fixtures and coverage passed.
The nine original baseline comparisons passed. All 30 overlay states passed
their state, asset and framing checks, saved candidates and failed only for
missing baselines. The visual phase took 95.612 seconds. Evidence upload and
private dependency cleanup succeeded.

All 30 native images were inspected individually against their source states.
The 11 Popover images show the selected panel or nested child with its retained
parent, including header, close, footer and unpadded variants. The 19 Tooltip
images show all 12 placements and the circle, link, arrowless, click-controlled,
purple, inverted and external-anchor states. Text and relevant icons render;
selected popup frames fit the viewport without obstruction by sibling popups.

Popover body text and Dropdown items preserve their source-defined max-height
scroll regions. Some text or list items are therefore clipped within the
component, rather than by the screenshot viewport. The images document those
initial scroll positions, not every possible scrolling state. Other anchors
can be partially outside the viewport or behind the selected popup; the selected
anchor and popup remain visible.

The 30 PNGs are copied without changes into the canonical snapshot directory.
Each file's SHA-256 matches its saved candidate, report attachment and HTML
report image. All nine original baseline hashes remain unchanged. The
[review record](baseline-review.json) retains the original capture provenance,
adds the revised run provenance and records a decision and hash for every new
snapshot. All 11 stories remain selected, with 39 initial canonical baselines.

This accepts initial reference content only. A complete native comparison
against all 39 baselines, three same-revision native passes and a deliberate
native regression/update cycle remain pending after merge. Local ARM64
diagnostics do not establish canonical parity. Percy, source stories, capture
logic, workflows, dependencies, credentials, required checks and comparison
thresholds are unchanged.

Local acceptance checks passed: all 18 helper tests, type checking, JSON and
Markdown lint, skill contract checks and the ARM64 renderer control. With
`CI=true`, the unchanged diagnostic fixture comparisons passed 39 of 39 without
retries or baseline updates. A separate integrity check verified the exact
39 expected canonical filenames, PNG dimensions and recorded hashes, including
the 30 artifact hashes and all nine unchanged original records. These local
checks do not replace the pending native comparison.

## Native AMD64 repeatability

On December 21, 2026, the complete pilot passed three times against the 39
reviewed canonical references on the same merged source,
`a318df3c031fca002fb3a1508c23482b977020c1`.

| Native run | Passed | Failed / skipped / retries / flakes | Visual phase |
| ---------- | ------ | ----------------------------------- | ------------ |
| [50820850187](https://github.com/dialpad/dialtone/actions/runs/50820850187) | 39 / 39 | 0 / 0 / 0 / 0 | 101.068 s |
| [50829460539](https://github.com/dialpad/dialtone/actions/runs/50829460539) | 39 / 39 | 0 / 0 / 0 / 0 | 122.607 s |
| [50829476878](https://github.com/dialpad/dialtone/actions/runs/50829476878) | 39 / 39 | 0 / 0 / 0 / 0 | 121.122 s |

All 117 individual comparison results were checked against the same expected
39 capture names. Each test had one passing attempt. The reports confirm native
AMD64, Docker 28.0.4, Playwright 1.64.1, the pinned Noble image and Chromium
156.0.8078.80 at 1280 by 720. Source fingerprints and Storybook index hashes
match across all three runs. Each fresh build has its own recorded output hash;
this proves screenshot comparison repeatability, not byte-identical build output.

Helper tests, type checking, renderer preflight, Storybook build, verified image
fixtures and coverage reconciliation passed in each run. Evidence upload and
private dependency cleanup also passed in every run. Snapshot updates remained
`none`; no review-candidate fallback was needed. The comparison threshold
remained 0.2 with zero differing pixels allowed. The machine-readable
[review record](baseline-review.json) preserves the three run links, timings and
build provenance separately from the earlier baseline capture provenance.

The initial native baseline comparison and repeatability gates are complete for
this 11-story, 39-capture slice. The separate native deliberate regression/update/
restore cycle is [complete below](#successful-native-regression-update-and-restore).
The original manual pilot still runs comparisons only and blocks baseline
updates in CI. Its comparison successes remain separate from deliberate failure
and disposable-update evidence. Earlier ARM64 regression experiments remain
diagnostic evidence only.

No component fixtures, canonical images, capture code, workflows, comparison
thresholds, Percy configuration, credentials or required checks changed while
collecting these repeatability results. Broader visual-state coverage and the
273 pending migrations must still be reconciled before cutover.

## Prepared manual native regression validation

`.github/workflows/visual_goblin_regression.yml` prepares a separate manual
validation on trusted, merged source selected through the `staging` workflow
ref. It reuses the native renderer, build, fixture and inventory gates. The
original comparison workflow and its update guard are unchanged.

The self-test compares the inverted Tooltip, requires a deliberate red-outline
mismatch, explicitly updates only a disposable baseline copy, compares that
updated copy without updates, then restores the copied inputs and compares all
39 original references. It rejects unrelated failures, missing expected/actual/
diff evidence, unexpected copied-baseline changes, retries and skipped cases.
It retains the mismatch images, temporary updated image, HTML/JSON reports and
a summary while removing the disposable workspace on success or failure.
Original fixtures and canonical baseline hashes must remain unchanged.

Both native executions are recorded below: the first identified the EmojiPicker
readiness gap; the second passed all five phases, including the restored 39
comparisons. The three completed repeatability runs above remain valid
independently.

Preparation checks passed: 34 helper tests, harness type checking, JavaScript/
JSON lint, pilot Markdown lint, workflow actionlint and skill contract checks.
A configuration-only Playwright listing with a nonconnecting mock endpoint
confirmed 1/1/1/1/39 selected cases, zero retries and updates enabled only for the
disposable update phase while `CI=true`. No browser or native comparison was
run by that listing. The native launcher correctly refused unavailable Docker.
The documentation corpus build passed after regenerating its existing inputs;
the edited CI guide has no additional Markdown lint findings relative to HEAD.
All 39 canonical image hashes and original fixture/capture inputs remain unchanged.

## Native regression attempt and lazy-image readiness

On December 21, 2026, manual native AMD64
[run 50864885321](https://github.com/dialpad/dialtone/actions/runs/50864885321)
tested merged source `d8913fd8b0e2c7299eb6f29691e78f2ebdebc5fa`.
The control passed, the deliberate Tooltip outline produced the required
expected/actual/diff images, the disposable baseline update passed, and its
subsequent comparison passed without updating. The saved temporary baseline
matched the changed capture exactly.

The restored phase passed 38 of 39 comparisons with no retries, skips or flakes.
EmojiPicker timed out while decoding images in `assertAssets`, before reaching
its baseline assertion. Upstream PR #1932 introduced native lazy loading for
emoji images; offscreen requests can remain deferred while the pilot and SDK
settling both wait for every image. This run therefore does not close the native
regression/update gate.

Original fixture and canonical baseline hashes stayed unchanged, and the
disposable workspace was removed. The workflow's original-input diff check,
evidence upload and private dependency cleanup succeeded. The three earlier
same-source repeatability passes remain separate, valid evidence.

The pilot now starts native lazy image requests eagerly in its test page before
decoding them. It keeps the existing fixture integrity, unknown-request,
broken-image and font checks, and leaves component code, image URLs, layout,
canonical baselines, capture selection, thresholds and Percy unchanged.

Local validation passed all 37 helper tests and harness type checking. Three
additional functional checks in host ARM64 Chromium verified offscreen, hidden
and broken lazy images with the actual SDK settling helper. They confirmed that
loading finishes without changing URLs or element bounds and that failed images
are still reported. These checks took no screenshots and do not establish
canonical AMD64 parity. The successful native confirmation after PR #1947
merged is recorded next.

## Successful native regression, update and restore

On December 21, 2026,
[run 50873934881](https://github.com/dialpad/dialtone/actions/runs/50873934881)
completed the manual native AMD64 cycle on merged source
`0688226b178ddb83e5539fab9c4ed257de3a2f4d` (PR #1947). The merged tree
matched the reviewed readiness fix exactly.

| Phase | Result | Visual duration |
| ----- | ------ | --------------- |
| Control | Original inverted Tooltip comparison passed | 3.649 s |
| Deliberate regression | Required screenshot mismatch with expected/actual/diff evidence | 3.860 s |
| Disposable update | Updated only the copied Tooltip baseline and passed | 3.555 s |
| Confirm update | Passed against the updated copy with updates disabled | 3.508 s |
| Restore originals | All 39 comparisons passed, including EmojiPicker | 114.344 s |

Every selected case had one attempt, with zero retries, skipped cases or flakes.
The deliberate mismatch was required negative evidence, not an unexpected
failure. The normal comparison phases used `updateSnapshots: none`; only the
dedicated disposable update phase used `all`. Threshold 0.2 and zero allowed
differing pixels were unchanged.

The reports confirm native AMD64, Docker 28.0.4, Playwright 1.64.1, the pinned
Noble image and Chromium 156.0.8078.80 at 1280 by 720. The run recorded source
fingerprint `fa055558bfbe54145e3408ba83bff47e5c28f2e7326e670f0736a55daa2760c4`,
index hash `c0d42c3876b760284efcd67356ced4849419bb5c1fb8281a21c50f449b6758ed`
and output hash `1cb8854e9469fdfe7dc584ab6b7e45c1b827ab787e734b2982935daa47b56352`.
These identify this run; the earlier three same-revision repeatability runs
remain separate evidence on their recorded source.

The saved expected, actual and diff images were visually inspected. The actual
capture adds the deliberate red Tooltip outline, and the diff isolates that
outline. The saved temporary updated baseline has the same SHA-256 as the
changed capture. The [machine-readable record](baseline-review.json) preserves
all three evidence hashes, the updated-image hash, phase results and provenance
separately from the original per-image acceptance records.

Original fixture and canonical baseline hashes stayed unchanged throughout.
The runner restored its copied stylesheet and all copied baselines, then removed
the disposable workspace. The workflow's original-input diff check, evidence
upload and private dependency cleanup all passed. Helper tests (37), type
checking, renderer preflight, Storybook build, verified fixtures and coverage
reconciliation also passed.

The job took about 7 minutes 36 seconds. Artifact `17469632705`, named
`test-goblin-regression-0688226b178ddb83e5539fab9c4ed257de3a2f4d-1`,
contains the phase reports/logs, mismatch images, temporary updated image,
renderer metadata and summary. Its compressed size was 1,792,025 bytes with
seven-day retention; the hashes and result provenance are retained here.

The native regression/update/restore gate is complete for this pilot slice.
This does not establish full-service image parity or approve cutover. Broader
visual-state coverage and the 273 pending migrations still need reconciliation.
Percy, canonical PNGs and per-image review records, fixture contents, production
components, capture behavior, workflows, thresholds, required checks and
credentials are unchanged by this evidence update.

## Avatar Group initial baseline acceptance

On December 21, 2026, the six reviewed native Avatar Group candidates from
[run 50887187762](https://github.com/dialpad/dialtone/actions/runs/50887187762)
were accepted as initial canonical references. Source and capture commit were
`327a55063ae18933c12e0ff11c8dfa198664136a` (PR #1950). The run selected only
the six Avatar Group stories; it did not rerun the original 39-case pilot.

All six cases passed their source-arg, visible-group, asset and readiness checks,
saved candidate PNGs, and then failed only because their references were missing.
Each case had one attempt with no retries, skips or flakes. These expected
missing-baseline failures are capture evidence, not passing comparisons.
The capture phase took 16.249 seconds. Helper tests (43), type checking, native
renderer preflight, Storybook build, verified fixtures and inventory reconciliation
passed. Evidence upload and private dependency cleanup succeeded.

| Story | Accepted content | Dimensions |
| ----- | ---------------- | ---------- |
| Custom Avatar | Portraits, seeded initials, deactivated final contact and +5 tile | 1280 by 720 |
| Default | Initial overlapping photo/initial group and +134 tile | 1280 by 720 |
| Device Icon | Photo, deskphone icon and seeded initials | 1280 by 720 |
| Expand | Two initial collapsed groups with captions and +9 tiles | 1280 by 720 |
| Live | Join/Leave/Shuffle controls and the initial three-person group | 1280 by 720 |
| Variants | All 23 groups across sizes, overlap, counts, interaction examples, backgrounds and RTL | 1280 by 1886 |

All six PNGs were visually inspected. Content and framing match the source's
initial layout, including intentional avatar overlap. Live controls remain
untouched, Expand stays collapsed and the Variants overflow popup is closed.
The references do not claim coverage of join/leave/shuffle, hover/focus expansion
or popup content; those states need separate decisions.

The files are copied without resizing, cropping, masking or re-encoding. Each
SHA-256 matches its saved candidate, raw screenshot and JSON/HTML report
attachment. All 39 original canonical PNGs and their per-image acceptance records
remain unchanged. The [review record](baseline-review.json) stores a new
`avatar_group_review` provenance block and the six decisions/hashes, preserving
all earlier capture, repeatability and regression results separately.

Renderer evidence confirms native AMD64, Docker 28.0.4, Playwright 1.64.1 Noble
and Chromium 156.0.8078.80 at a 1280 by 720 viewport. Source fingerprint was
`fa055558bfbe54145e3408ba83bff47e5c28f2e7326e670f0736a55daa2760c4`,
index hash `c0d42c3876b760284efcd67356ced4849419bb5c1fb8281a21c50f449b6758ed`
and output hash `e53b94a97e4fdf54b2ab0793f99918ae390610ae87486bfb92d871d44234a356`.
Artifact `17475651973` contains the reports and candidates, is 1,205,493 compressed
bytes and has seven-day retention. Its hashes and source provenance are retained
in the committed review record.

Only the six Avatar Group coverage decisions change from pending to pilot;
resolved story metadata, screenshot args/globals, exclusions and the observed
selection policy stay unchanged. The complete 293-story inventory now contains
17 pilot stories, 267 pending and nine excluded. Those 17 stories produce 45
reviewed capture states. The focused Avatar Group batch compares the same six
references included in the complete default pilot.

The regression self-test's reviewed count and helper checks now require all 45
references while retaining the same deliberate Tooltip target, disposable update
path and original-input/cleanup guards. At acceptance, expanded native comparison,
repeatability and regression/update/restore validation were pending. Those gates
subsequently passed on the merged source, as recorded below. The original
39-case native validation remains valid for its recorded slice.
Percy, production stories/components, image fixtures, capture preparation,
comparison thresholds, workflows, required checks and credentials are unchanged.

## Expanded 45-capture native repeatability

On December 21, 2026, all 45 reviewed captures across 17 stories passed three
complete native AMD64 runs on merged source
`c8bad2bab144a47f154f18805555df71a34e4d0d` (PR #1953). Each used the trusted
`staging` workflow ref and the complete `pilot` selection, including the six
Avatar Group initial states. Existing same-source concurrency serialized runs.

| Native run | Passed | Failed / skipped / retries / flakes | Visual phase |
| ---------- | ------ | ---------------------------------- | ------------ |
| [50900153397](https://github.com/dialpad/dialtone/actions/runs/50900153397) | 45 | 0 / 0 / 0 / 0 | 133.202 s |
| [50902730853](https://github.com/dialpad/dialtone/actions/runs/50902730853) | 45 | 0 / 0 / 0 / 0 | 102.094 s |
| [50902779147](https://github.com/dialpad/dialtone/actions/runs/50902779147) | 45 | 0 / 0 / 0 / 0 | 131.192 s |

All 135 comparison results matched the exact committed 45-capture manifest.
Every selected case had one passing attempt, with no runner-level errors or
missing-reference candidates. Snapshot updates stayed disabled. Native AMD64,
Docker 28.0.4, Playwright 1.64.1 Noble and Chromium 156.0.8078.80 at 1280 by 720
were verified. Threshold 0.2 and zero allowed differing pixels were unchanged.

Source and capture commits matched the requested SHA in each run. Source
fingerprint and built-index hash matched across runs; each complete built output
has its own recorded hash. Helper tests (43), type checking, renderer preflight,
Storybook build, verified fixtures and inventory reconciliation passed. Evidence
upload and private dependency cleanup succeeded every time. Native job times
were 8 minutes 17 seconds, 5 minutes 36 seconds and 7 minutes 33 seconds.

Seven-day artifacts were 563,582, 561,407 and 562,621 compressed bytes. Their IDs,
expiration dates and per-run build provenance are retained under
`expanded_suite_validation.repeatability` in the [review record](baseline-review.json).
The original 39-case repeatability results and all per-image acceptance records
are preserved separately.

## Expanded native regression, update and restore

[Run 50912823038](https://github.com/dialpad/dialtone/actions/runs/50912823038)
completed all five native phases on December 21, 2026, with the same tested
source `c8bad2bab144a47f154f18805555df71a34e4d0d`. Its trusted `staging` workflow
ref was `90c17782afb736656a1089fdf0600712b6c3b0d5`; the selected workflow
was verified byte-identical to the reviewed definition before dispatch. That
workflow ref and its explicitly checked-out test source are separate revisions.
All five report Git commit hashes and the source/capture provenance identify the
tested `c8bad2bab` revision. This evidence does not validate later source changes.

| Phase | Result | Visual duration |
| ----- | ------ | --------------- |
| Control | Original inverted Tooltip comparison passed | 3.060 s |
| Deliberate regression | Required mismatch with expected/actual/diff images | 3.357 s |
| Disposable update | Changed only the copied Tooltip baseline and passed | 3.163 s |
| Confirm update | Passed against the updated copy with updates disabled | 3.074 s |
| Restore originals | All 45 comparisons passed | 112.377 s |

Each selected case had one attempt, with zero retries, skips or flakes. The
single deliberate mismatch is required negative evidence, not an unexpected
workflow failure. Only the disposable update phase used `updateSnapshots: all`;
all comparison phases used `none`. Renderer, viewport and comparison policy
were unchanged, and source fingerprint/index hash match the repeatability runs.

Actual and diff PNGs were visually inspected: the actual adds the deliberate
red Tooltip outline and the diff isolates it. Expected matches the original
canonical reference; the temporary updated PNG matches actual. Evidence hashes,
phase results and full build provenance are retained under
`expanded_suite_validation.regression_update_cycle` in the review record.

All 45 canonical PNG hashes matched their acceptance records and original-input
hashes. Original fixture/style/source inputs remained unchanged. Copied baselines
were restored and the disposable workspace was removed. Original-input workflow
verification, evidence upload and private dependency cleanup succeeded. The job
took 6 minutes 52 seconds. Artifact `17486279153`, named
`test-goblin-regression-c8bad2bab144a47f154f18805555df71a34e4d0d-1`, was
1,804,073 compressed bytes with seven-day retention.

Expanded native comparison, repeatability and regression/update/restore gates
are complete for the recorded 17-story, 45-capture slice. The 267 pending story
migrations, broader visual states and existing-service parity remain open before
cutover. This evidence update changes no canonical PNG, per-image acceptance,
fixture, component, capture behavior, comparison policy, workflow, Percy setting,
required check or credential.

## Badge candidate batch preparation

Prepared on December 21, 2026, after PR #1955 merged as
`f4bbe3c56d8d31d69664a3cc0f11337d67fa14ad`. That merge changed exactly the four
reviewed evidence/documentation files; their bytes matched the reviewed head.
The merge did not change canonical PNGs or Percy. Its recorded native results
remain scoped to tested source `c8bad2bab`, not later component changes.

The next bounded migration batch selects the four pending Badge stories:
Count, Default, Examples and Variants. Reviewed the stories, templates, component
markup and constants. Captures keep the existing defaults and resolved screenshot
args/globals. Assertions require one Badge in each ordinary story, 24 in Examples
(19 labels and five counts) and 35 in Variants (seven label types, six non-AI count
types and 22 decorations). Existing bundled icon content is retained. The normal
frozen-time, full-page capture, asset/readiness and missing-reference guards apply.

The manual `badge` selection is allowlisted alongside the existing pilot/subset.
Its concurrency key and artifact name gain `-badge`; existing pilot and Avatar
Group keys/names remain unchanged. Older merged sources without Badge support
fail before isolated private installation. Regression validation continues to
require the complete 45-case pilot and rejects the candidate batch.

Native candidate capture and visual review remain pending until this support
is merged and dispatched on a reviewed merged SHA. Missing references must fail
and preserve all four candidates; no baseline is accepted automatically. All four
coverage decisions remain pending. The 17-story, 45-reference default pilot,
coverage inventory, selection policy, canonical PNGs/per-image records, fixtures,
comparison thresholds, production components/stories, Percy, required checks and
credentials remain unchanged. The new batch adds no automatic PR/push trigger.

## Badge initial baseline acceptance

On December 21, 2026, all four reviewed native candidates from
[run 50939605956](https://github.com/dialpad/dialtone/actions/runs/50939605956)
were accepted as initial references. Source and capture commit were
`4edef2b0d8e58a76c7cec280e50025a036082948` (PR #1956). Only the four Badge
stories ran; the original 45-case pilot was not selected or rerun.

Each case passed source-arg, badge-count, asset and readiness checks, saved its
candidate and failed only for its missing reference. Each had one attempt, with
no retries, skips, flakes or runner-level errors. These missing-baseline failures
are capture evidence, not passing comparisons. The capture phase took 9.473 seconds
and the job took 4 minutes 41 seconds. Helpers (44), typecheck, renderer preflight,
Storybook build, verified fixtures and inventory reconciliation passed; evidence
upload and private dependency cleanup succeeded.

| Story | Accepted content | Dimensions |
| ----- | ---------------- | ---------- |
| Count | Single circular count badge displaying 1 | 1280 by 720 |
| Default | Single default label badge displaying Badge | 1280 by 720 |
| Examples | Both headings, all 19 labels and five counts, including existing icon slots | 1280 by 720 |
| Variants | All seven label types, six non-AI count types and 22 decorations | 1280 by 720 |

All four exact images were visually inspected against their source templates and
constants. Labels, count shapes, icons, AI gradients and decorations are readable
and uncut; Variants retains all wrapped rows through Magenta 400. The wide blank
area in ordinary stories is the unchanged full-page framing. No crop, resize,
mask or re-encoding was applied. This acceptance covers existing source-defined
states, not additional prop combinations or interaction coverage.

Every PNG SHA-256 matches its raw screenshot and JSON/HTML report attachment.
All 45 earlier PNGs and their per-image records remain unchanged. The review JSON
adds four decisions and a `badge_review` block while preserving all earlier
capture provenance and 39/45-case native results. `current_suite_validation`
records the subsequent 49-case native validation separately, as detailed below.

Renderer metadata confirms native AMD64, Docker 28.0.4, Playwright 1.64.1 Noble,
Chromium 156.0.8078.80 and a 1280 by 720 viewport. Source fingerprint was
`b2be97a82f89c81ed2307b19acebce25dea21ffd8905252bb68393b31da196cc`,
index hash `c0d42c3876b760284efcd67356ced4849419bb5c1fb8281a21c50f449b6758ed`
and output hash `29ffc4b4b05c050f29abd140210848a9d6246e2e94dd90418a4de504087d5559`.
Artifact `17496079157` is 642,740 compressed bytes with seven-day retention;
its source, identity, expiration and per-image hashes are retained in the record.

Exactly four inventory decisions change from pending to pilot. All resolved
metadata, screenshot args/globals, exclusions and observed selection policy are
unchanged. The complete inventory remains 293 stories: 21 pilot, 263 pending and
nine excluded. Those 21 stories produce 49 reviewed states. The focused Badge
batch compares the same four references included in the full pilot.

The regression reviewed-count guard and helper assertions now require all 49
references, retaining the same disposable update, Tooltip target, original-input
and cleanup protections. At acceptance, complete 49-case native comparison,
repeatability and regression/update/restore were pending. Those gates subsequently
passed on the merged source, as recorded below. Earlier 45-case proof remains
historical evidence.
Percy, fixtures, production components/stories, capture preparation, comparison
thresholds, workflows, required checks and credentials are unchanged.

## Expanded 49-capture native repeatability

On December 22, 2026, all 49 reviewed captures across 21 stories passed three
complete native AMD64 runs on merged source
`5a5edb45ea0dbca87446428acfacd636b9f23b84` (PR #1959). The tested source and
trusted `staging` workflow ref were the same SHA in all three runs. Each selected
the complete `pilot`, including all six Avatar Group and four Badge references.
Existing same-source concurrency serialized the runs.

| Native run | Passed | Failed / skipped / retries / flakes | Visual phase |
| ---------- | ------ | ---------------------------------- | ------------ |
| [51097004770](https://github.com/dialpad/dialtone/actions/runs/51097004770) | 49 | 0 / 0 / 0 / 0 | 143.880 s |
| [51099425160](https://github.com/dialpad/dialtone/actions/runs/51099425160) | 49 | 0 / 0 / 0 / 0 | 111.301 s |
| [51099432907](https://github.com/dialpad/dialtone/actions/runs/51099432907) | 49 | 0 / 0 / 0 / 0 | 137.942 s |

All 147 comparison results matched the exact committed 49-capture manifest.
Every selected case had one passing attempt, with no runner-level errors or
missing-reference candidates. Snapshot updates stayed disabled. Native AMD64,
Docker 28.0.4, Playwright 1.64.1 Noble and Chromium 156.0.8078.80 at 1280 by 720
were verified. Threshold 0.2 and zero allowed differing pixels were unchanged.

Source and capture commits matched the requested SHA in every run. Source
fingerprint and built-index hash matched across runs; each complete built output
has its own recorded hash. Helper tests (44), type checking, renderer preflight,
Storybook build, verified fixtures and inventory reconciliation passed. Evidence
upload and private dependency cleanup succeeded every time. The reconciled
inventory was 293 stories: 21 pilot, 263 pending and nine excluded.

Seven-day artifacts were 571,244, 570,229 and 571,867 compressed bytes. IDs,
expiration dates and per-run build provenance are retained under
`current_suite_validation.repeatability` in the [review record](baseline-review.json).
All earlier 39/45-case validation, candidate provenance and per-image acceptance
records are preserved separately.

## 49-case native regression, update and restore

[Run 51104314574](https://github.com/dialpad/dialtone/actions/runs/51104314574)
completed all five native phases on December 22, 2026, on tested source
`5a5edb45ea0dbca87446428acfacd636b9f23b84`. Its trusted `staging` workflow ref
was the same SHA; the workflow definition was verified before dispatch. All five
report Git commit hashes and source/capture provenance identify that revision.
This evidence does not validate later source changes.

| Phase | Result | Visual duration |
| ----- | ------ | --------------- |
| Control | Original inverted Tooltip comparison passed | 3.117 s |
| Deliberate regression | Required mismatch with expected/actual/diff images | 3.412 s |
| Disposable update | Changed only the copied Tooltip baseline and passed | 3.355 s |
| Confirm update | Passed against the updated copy with updates disabled | 2.943 s |
| Restore originals | All 49 comparisons passed | 119.135 s |

Every selected case had one attempt, with zero retries, skips or flakes. The
single deliberate mismatch is required negative evidence, not an unexpected
workflow failure. Only the disposable update phase used `updateSnapshots: all`;
all comparison phases used `none`. Renderer, viewport and comparison policy
were unchanged. Source fingerprint and index hash match the repeatability runs.

Actual and diff PNGs were visually inspected: actual adds the deliberate red
Tooltip outline and the diff isolates it. Expected matches the original canonical
reference; the temporary updated PNG matches actual. Image hashes, phase results
and build provenance are retained under
`current_suite_validation.regression_update_cycle` in the review record.

All 49 canonical PNG hashes matched their acceptance records and run input hashes.
All 1,970 original fixture/style/manifest/baseline input hashes matched; original
inputs stayed unchanged throughout. Copied baselines and stylesheet were restored
and the disposable workspace was removed. Original-input workflow verification,
evidence upload and private dependency cleanup succeeded. The job took 7 minutes
1 second. Artifact `17568185887`, named
`test-goblin-regression-5a5edb45ea0dbca87446428acfacd636b9f23b84-1`, was
1,811,775 compressed bytes with seven-day retention. Its identity and expiration
are recorded alongside the retained hashes.

Native comparison, repeatability and regression/update/restore gates are complete
for this recorded 21-story, 49-capture slice. Broader visual states, the 263 pending
story migrations and existing-service image/content parity remain open. CI review
and contributor integration, required-check coordination and cutover remain later
work. This evidence update changes no canonical PNG, per-image acceptance,
coverage decision, fixture, production component, capture behavior, comparison
policy, workflow, Percy setting, required check or credential.

The README and public CI guide reflect this validation. Existing contributor
commands, validation routes and paired story rules remain accurate: no new
workflow, command, public API or client-specific policy is introduced.

## Core components candidate batch preparation

Prepared on December 22, 2026, after PR #1960 merged as
`a4eecb92f415aa5563f989da991a61eb44cdcc49`. That merge matched the reviewed
four-file evidence update exactly. The successful 49-case native regression and
147/147 repeatability results remain scoped to tested source `5a5edb45e`.

This larger candidate batch selects 20 pending stories without changing the
complete 49-reference pilot:

| Component | Pending stories selected |
| --------- | ------------------------ |
| Banner | Seven: Critical, Custom Background, Default, Info, Pinned, Positive, Warning |
| Button | Six: Default and five icon-slot examples |
| Breadcrumbs | Four: Breadcrumb Item, Default, Router Destinations, Variants |
| Link | Two: Default and Variants |
| Icon | One: Default |

All 20 entries preserve resolved screenshot args/globals and story defaults.
Banners retain `show: true`; Icon retains `showSkeleton: false`. Additional
readiness assertions require the source-defined Banner message/title/icon states,
Button labels and SVG counts, Breadcrumb item lists and selected-page counts,
all nine Link examples including unstyled, and one rendered Icon. The router
example must show `/settings` and zero cancelled clicks. Breadcrumbs retain
native lifecycle timers; other candidates keep ordinary frozen time. These are
initial states, not additional interaction or navigation coverage. Full-page
framing and normal font/image asset checks remain enabled.

The new `core-components` dispatch choice has its own `-core-components`
artifact suffix and per-source queue key. Existing pilot, Avatar Group and Badge
keys/names remain unchanged. Older merged sources without batch support fail
preflight before private installation. The regression self-test rejects every
focused/candidate batch and continues to require all 49 reviewed references.

Native candidate capture and visual review remain pending until this support
is merged and dispatched on a reviewed merged SHA. Missing references must fail
while retaining all 20 candidates; no PNG is accepted automatically. Coverage
remains 21 pilot stories, 263 pending and nine excluded. Accepting all 20 later
would yield 41 pilot stories / 69 captures and 243 pending stories, followed by
expanded native comparison, repeatability and regression/update/restore validation.

Existing 49 canonical PNGs, per-image review records, coverage inventory, selection
policy, production components/stories, fixtures, comparison thresholds, Percy,
required checks and credentials are unchanged. No automatic PR/push trigger is
added. The README and public CI guide describe the new manual option; the guide's
`last_updated` date is aligned with this update. Existing validation routes and
paired story rules remain accurate because the trust/coexistence policy and
contributor commands are retained.

## Banner candidate visibility readiness

The first complete Core Components request,
[run 51120301892](https://github.com/dialpad/dialtone/actions/runs/51120301892),
used merged source `833f6f43926c52aef5cc91bc0a2eba7e926ba17e` (PR #1962) on
December 22, 2026. All setup, build, fixture and inventory gates passed. Thirteen
candidates were saved: six Button, four Breadcrumbs, two Link and one Icon. Their
content/count/route/asset checks passed, and each comparison failed only for its
missing reference. Raw PNGs matched their JSON and HTML attachments.

All seven Banner cases instead timed out at the visible-state check. The Banner
root existed but stayed hidden; page contexts showed the existing **Click to show!**
button. Resolved `show: true` had passed the adapter's argument assertion and was
reflected by the story's `d-ps-sticky` class. The story copies `$attrs.show` once
into `displayBanner`; updating args after creation does not update that local
state. No Banner candidate was saved. The requested 20-image capture was not met.

Every selected case had one attempt, with zero retries, skips, flakes or
runner-level errors. The visual phase took 166.236 seconds. Native AMD64,
Docker 28.0.4, Playwright 1.64.1 Noble and Chromium 156.0.8078.80 at 1280 by 720
were verified. Evidence upload and private dependency cleanup succeeded.
Artifact `17575260762`, named
`test-goblin-pilot-833f6f43926c52aef5cc91bc0a2eba7e926ba17e-1-core-components`,
is 763,840 compressed bytes, with seven-day retention and expiration
`2026-12-29T17:23:29Z`. Reports retain all seven Banner failure contexts and the
13 saved PNGs. The run did not select or rerun the existing 49 comparisons.

The pilot now opts only the seven Banner entries into `revealButton`. After
source args are applied, the helper checks the configured content's visibility.
If hidden, it activates the existing **Click to show!** story button; if already
visible, it leaves the state alone. The normal visibility/count/content, font/image,
request and missing-reference guards then run unchanged. Button/probe failures
remain failures; there is no forced CSS, direct component-state mutation, fixed
wait, arg override or guard relaxation. Other candidates and every existing
pilot/subset entry do not opt in, so this helper makes no page calls for them.

Focused helper checks cover the hidden late-arg state, already visible state,
button/probe failure propagation and seven-entry opt-in boundary. Local Vue
validation also reproduced the hidden late-arg state in all seven actual Banner
stories, then used this helper and verified their exact manifest content/count
guards. Those seven integration probes and 12 existing Banner component tests
passed. These are jsdom checks, not native screenshots. Native confirmation
remains pending a trusted post-merge rerun of all 20 candidates.
This fix accepts no baseline image, promotes no coverage and claims no passing
20-candidate run or expanded 69-case suite.

Percy, all 49 canonical PNGs/per-image records, source components/stories,
fixtures, capture stylesheet, screenshot args/globals, comparison thresholds,
default pilot selection, coverage, workflows, queue/artifact names, required
checks and credentials remain unchanged. The README and public CI guide explain
the preparation step; contributor commands, trust policy and existing validation
routes remain accurate.

## Banner background HTTP 404 investigation

After PR #1963 merged, native
[run 51130694574](https://github.com/dialpad/dialtone/actions/runs/51130694574)
on `42b964d6bc867654537e50f379a457cec252a386` saved all 20 candidates, including
all seven Banners. The visibility fix worked. Every selected case had one attempt,
with zero retries, skips, flakes or runner-level errors; all reached the expected
missing-reference assertion. Fourteen cases failed only for missing references,
while six standard Banner cases also reported a console HTTP 404. The Custom
Background Banner had no extra error. Upload and private dependency cleanup passed.
The visual phase took 62.967 seconds. Artifact `17577702855` is 929,400 compressed
bytes and expires `2026-12-29T18:09:11Z`. All 20 PNGs were verified against raw,
JSON and HTML attachments; no candidate was accepted as canonical.

A separate local browser/network diagnostic identified the missing URL as `/null`,
requested as an image when the standard Banners become visible. Their ordinary
`backgroundImage` arg defaults to `null`; the component treats only the empty
string as no image and otherwise constructs `background-image: url(value)`.
That produces `url(null)`. The custom story supplies an actual bundled PNG URL
and therefore does not make the bad request. The existing image-element/font
check did not identify this CSS background failure; the console guard retained it.

Only the six standard Banner candidate entries now opt into
`normalizeBackgroundImage`. Before opening the screenshot state, the pilot reads
the original resolved ordinary arg and requires it to still be `null`. It then
prepares `backgroundImage: ''`, the component's existing no-image value. A non-Banner
opt-in, unexpected source value or screenshot-controlled background is rejected.
The Custom Background story, other candidates and all existing pilot/subset
captures bypass normalization. Existing `parameters.percy` args/globals are still
verified unchanged before preparation. This intentional ordinary render-arg
normalization does not edit source stories, components or Percy metadata.

The local network diagnostic reproduced `/null` HTTP 404s on all six affected
stories before the fix. After the fix, all seven Banners passed configured
visibility/count/content and font/image/request checks with zero HTTP failures,
console errors or page errors. The six standard backgrounds computed to `none`;
the custom PNG still loaded with HTTP 200. The diagnostic used local Chromium
156.0.8078.4 on macOS ARM64 against freshly built source, without taking screenshots
or invoking canonical capture. It is functional/network evidence, not native
AMD64 screenshot or baseline validation. Native confirmation remains pending a
trusted post-merge rerun of the full 20-story batch.

Focused tests cover the null-to-empty conversion, input immutability, changed or
real image source rejection, screenshot-controlled argument rejection, invalid
component opt-in and the six-entry boundary. No console/request guard is weakened,
no invalid URL is fulfilled or allowlisted, and no visibility/style assertion is
removed. The earlier guarded Banner reveal step remains intact.

Percy, all 49 canonical PNGs and acceptance records, default pilot selection,
coverage, fixtures, stylesheet, workflows, queue/artifact names, required checks,
credentials and dependencies are unchanged. The README and public CI guide
document the intentional normalization and remaining native gate. Existing
contributor commands and trust/coexistence policy remain accurate.

## Core components initial baseline acceptance

The trusted manual [run 51141599850](https://github.com/dialpad/dialtone/actions/runs/51141599850)
tested PR #1964 merge `9ae845a4bca1ac9b3b2a2138d013226855272ef5` on the same
trusted workflow-ref SHA. All seven reviewed files landed byte-identically to
the PR head; there were no inherited upstream changes. The native AMD64 renderer
used Docker 28.0.4, Playwright 1.64.1 Noble and Chromium 156.0.8078.80 at 1280 by
720. The fresh Storybook/provenance build, verified fixtures, inventory, 55 harness
helper tests and typecheck passed before capture.

All 20 candidates were saved: seven Banner, six Button, four Breadcrumbs, two
Link and one Icon. Every case reached only its expected missing-reference error,
with one attempt and no retries, skips, flakes or runner-level errors. All seven
Banners had zero additional HTTP 404, console, request or asset errors, confirming
the explicit ordinary background-argument normalization on native AMD64. The
visual phase took 65.223 seconds. Upload and private dependency cleanup passed.
Artifact `17582814038` is 948,811 compressed bytes and expires
`2026-12-29T19:00:05Z`. Its name is
`test-goblin-pilot-9ae845a4bca1ac9b3b2a2138d013226855272ef5-1-core-components`.
The workflow was red only for missing references; no image was auto-accepted.

On December 22, 2026, all 20 exact native PNGs were visually inspected:

| Component | Review result |
| --------- | ------------- |
| Banner | Seven complete banners with source titles/messages, actions, close controls and expected semantic icons/colors. Custom Background retains its real, contain-sized repeating gradient and white message. Pinned matches Default at the initial scroll position. |
| Button | All six labels and complete button bounds; send/arrow/phone icons appear at the expected inline or block positions without clipping. |
| Breadcrumbs | Single item, five-item default, both variant rows and the router example are complete. Router starts at `/settings` with zero cancelled clicks and the Back control visible. |
| Link | Default plus all nine variant examples, including mention, unstyled and no-underline, are visible. |
| Icon | Complete accessibility icon with the skeleton disabled. |

All 20 images are accepted as initial references and copied byte-for-byte into
`e2e/pilot.visual.spec.ts-snapshots`, without cropping, resizing, masking or
re-encoding. Every canonical hash matches the raw candidate and JSON/HTML report
attachments. Per-image reasons, dimensions and SHA-256 values are recorded in
`baseline-review.json`, with source/renderer metadata in `core_components_review`.
All original 49 canonical PNGs and per-image acceptance records remain unchanged.
The previous 49-case native validation is preserved without modification in
`previous_49_suite_validation`; `current_suite_validation` records the pending
69-case expansion. Historical 39/45-case evidence remains intact.

The 20 selected coverage decisions change from `pending` to `pilot`; all other
inventory fields and screenshot metadata remain unchanged. The complete pilot
appends the exact focused-batch entries and now selects 41 stories / 69 captures.
Coverage is 41 pilot, 243 pending and nine excluded out of 293 inventory entries.
The Core Components batch remains a 20-reference focused subset. The regression
helper's explicit count and existing tests now require all 69 restored cases;
focused batches remain rejected and the temporary update stays disposable.

These references cover prepared initial states. Existing screenshot args/globals
remain verified unchanged; six standard Banners retain their explicit null-to-empty
ordinary argument normalization and guarded use of the existing show button.
Custom Background keeps its real image, Breadcrumbs keep native router timers,
and all other entries keep ordinary frozen time/full-page framing. No broader
hover/focus, scrolling, navigation or interaction coverage is claimed. Matching
Pinned/Default pixels here do not establish pinned behavior during scrolling.

Full 69-case native comparison, three same-source comparison runs and the expanded
regression/update/restore cycle remain post-merge gates. The previous 49-reference
147/147 repeatability and native regression results validate only their recorded
`5a5edb45e` source, not these new captures. Percy configuration/selection/workflows,
source components/stories, fixtures, capture styles, thresholds, normal update
guards, credentials and required checks are unchanged. No new automatic trigger
or workflow change is introduced. The README and public CI guide describe the
expanded suite and its pending validation; contributor trust/coexistence rules
and existing validation commands remain accurate.

Local acceptance validation passed 55 harness tests, typecheck, changed
JavaScript/JSON lint, pilot Markdownlint, the public-guide zero-new-findings
comparison, documentation build and 236 documentation tests. Configuration-only
checks list 69 / 6 / 4 / 20 cases for pilot / Avatar Group / Badge / Core Components,
with ordinary updates disabled. Regression lists 1 / 1 / 1 / 1 / 69 and rejects all
focused batches. Reclassifying the 293 native extracted stories produces no
inventory differences beyond the 20 reviewed decision changes. All 61 preserved
theme/keyword inputs remain unchanged. Docker is unavailable locally; these
checks do not replace the pending native 69-case validation.

### Integration with new Input coverage

While the Core Components acceptance PR was open, `staging` added the Input
Auto Grow and With Description Below stories as explicit pending includes.
The integration preserves those two additions and the 20 accepted Core Components
promotions. The current inventory therefore has 295 entries: 41 pilot, 245 pending
and nine excluded; the pilot still compares 69 references. The 293-entry native
extraction and 243 pending count recorded above describe the original candidate
source, not this later integrated inventory.

All 69 accepted PNG bytes and per-image review records remain unchanged. The
upstream selection policy and its tests are retained as merged; Percy is untouched.
Independent upstream component and EmojiPicker changes are also retained without
regenerating any accepted image. Native comparison, repeatability and regression
validation must use the integrated merged source; historical passes do not validate
these later upstream changes.

## Expanded 69-capture native repeatability

PR #1965 merged as `9711160e8ffb3ba40b954d76c153dbe2da73515b`. Its 30
changed files matched reviewed head `0202255c6a8fd4227536288eb5288c57785b6c9e`
byte-for-byte, including all 20 new PNGs. All 69 canonical hashes matched their
per-image acceptance records before validation. The three complete native AMD64
runs used that same source and trusted workflow ref, with ordinary snapshot
updates disabled:

| Run | Passed comparisons | Visual duration (seconds) |
| --- | --- | --- |
| [51213221070](https://github.com/dialpad/dialtone/actions/runs/51213221070) | 69/69 | 191.604 |
| [51220043697](https://github.com/dialpad/dialtone/actions/runs/51220043697) | 69/69 | 192.310 |
| [51220103266](https://github.com/dialpad/dialtone/actions/runs/51220103266) | 69/69 | 140.161 |

Total: **207/207 comparisons passed**, with zero failures, retries, skips, flakes
or runner-level errors. Exact comparison names, source fingerprints, Storybook
index hashes and renderer/browser metadata match across all three runs. The
renderer was native AMD64, Docker 28.0.4, Playwright 1.64.1 Noble and Chromium
156.0.8078.80 at 1280 by 720. Each run passed the 55 harness helper tests,
typecheck, renderer verification, fresh build/provenance, fixtures and inventory
before comparison. Upload and private dependency cleanup passed each time.
There were no additional Banner HTTP 404 or console/request/asset errors.

The tested inventory contained 295 entries: 41 pilot, 245 pending and nine
excluded. At the subsequent inventory checkpoint, the Tabs overflow arrows story
brought that count to 296 entries and 246 pending. The later Textarea Scrollbar
story brings the current inventory to 297 entries: 41 pilot, 247 pending and nine
excluded. Neither addition nor other subsequent component changes are covered by
these runs. The current pilot still has 69 references across the same 41 selected
stories. These are inventory clarifications, not coverage decision changes or new
native validation.

Artifact identities and expiry (UTC):

| Run | Artifact ID | Compressed bytes | Expires |
| --- | --- | --- | --- |
| 51213221070 | 17612538683 | 629,148 | `2026-12-30T01:04:41Z` |
| 51220043697 | 17616201548 | 629,361 | `2026-12-30T01:45:44Z` |
| 51220103266 | 17616617683 | 627,318 | `2026-12-30T01:52:32Z` |

Every artifact is named `test-goblin-pilot-<full-source-sha>-1`. All 2,067 protected
local file hashes and all 69 canonical acceptance hashes were unchanged after
each run. Percy was untouched. Historical 39/45/49-case validation and all
per-image acceptance records are preserved separately. These passes establish
repeatability only for the recorded source and capture states, not broader
interaction coverage, existing-service parity or cutover readiness.

## 69-case native regression, update and restore

The separate manual [run 51232602583](https://github.com/dialpad/dialtone/actions/runs/51232602583)
validated the same source `9711160e8ffb3ba40b954d76c153dbe2da73515b`.
Its trusted workflow ref was `ba64d9fefae9aa2de96e4b35e5671082e18e44b6`;
the workflow definition was verified unchanged from the reviewed source before
dispatch. Source/index fingerprints and native renderer/browser metadata match
the repeatability runs. All prerequisite gates passed, including the 55 helper
tests, typecheck and exact 295-entry inventory reconciliation.

| Phase | Accepted result | Visual duration (seconds) | Snapshot updates |
| --- | --- | --- | --- |
| control | 1 comparison passed | 2.890 | `none` |
| regression | 1 deliberate screenshot mismatch | 3.126 | `none` |
| update | 1 disposable update passed | 2.954 | `all` |
| confirm-update | 1 comparison passed | 2.851 | `none` |
| restored | 69/69 comparisons passed | 148.126 | `none` |

Every selected comparison had one attempt and zero retries, skips or flakes.
The negative phase failed only for its intended screenshot mismatch; there were
no additional browser, console or asset errors. Visual inspection of the
expected/actual/diff PNGs confirms that actual adds only the deliberate red
outline around the inverted Tooltip and the diff isolates it. Expected matches
the accepted original hash, and the temporary updated baseline matches actual.
Confirmation passed with updates disabled. Restoration then passed all 69
comparisons under the unchanged threshold 0.2 / zero differing-pixel policy.

All 1,990 original native fixture/baseline/style/selection hashes matched their
originals, including all 69 canonical acceptance hashes. All 2,067 protected
local file hashes were unchanged. Original-input verification, disposable
workspace removal, evidence upload and private dependency cleanup passed; no
workspace files remain in the artifact. Canonical images, fixtures and the normal
CI update guard were not changed. Only the disposable update phase enabled
snapshot updates.

Artifact `17620777880` is named
`test-goblin-regression-9711160e8ffb3ba40b954d76c153dbe2da73515b-1`, contains
1,871,180 compressed bytes and expires `2026-12-30T03:02:16Z`. It retains phase
JSON/HTML reports and logs, the expected/actual/diff PNGs, temporary updated PNG,
renderer metadata and cycle summary. The disposable workspace is excluded.

`current_suite_validation` now records the successful 69-case proof on this
source. Historical 39/45/49-case evidence, image hashes and acceptance provenance
remain unchanged. Later revisions require validation at their own source; the
newer working-tree inventory is not evidence of a new native run. Broader story
and state migration, Percy parity, contributor CI, required-check coordination,
cutover and credential retirement remain separate gates. Percy, all canonical
baselines, comparison policy, runtime code and workflows are unchanged by this
evidence update.

## Forms and content candidate batch preparation

PR #1979 merged as `0c011fe0f64578257ac3241e789c4b2165057db5`.
Its four expected evidence/documentation files match the reviewed head
byte-for-byte, including the 69-case native regression and 207/207 repeatability
record. All 69 accepted PNG hashes remain unchanged. That historical native
proof remains scoped to `9711160e8`; this merge verification is not another
native comparison run.

The next opt-in `forms-and-content` batch selects **94 pending initial-state
stories across 30 component families**. The family/count breakdown is in the
[batch guide](README.md#capture-batches). It covers layout/composition (20),
selection controls (17), inputs/validation (22), text/lists (14) and
feedback/content (21). The default pilot still selects 69 reviewed capture
states across 41 stories. Coverage decisions remain 41 pilot / 246 pending /
9 excluded; preparing candidates does not promote coverage.

Source review and a fresh uncached Storybook build were followed by a local
macOS ARM64 Chromium `156.0.8078.4` functional preflight at 1280x720. All 94
selected stories passed their source screenshot args/globals, visible component
counts, content assertions, font/image readiness and request/console/asset checks.
The raw-text Box default was checked directly against its source template.
No screenshots or canonical images were generated by this diagnostic. Complete
resolved metadata also reconciled all 296 inventory entries under UTC with no
coverage changes, preserving the observed-service selection policy.

The initial 100-story assessment found six asset-blocked stories, which remain
pending outside this batch:

- Emoji Custom Emoji requests the invalid local `/invalid` image URL.
- Emoji Default/Variants and Emoji Text Wrapper Default/Variants require
  unrecorded JoyPixels SVG assets.
- Prose Default requests an unfixtured external placeholder image.

No fixture, source story, external-host allowlist or error guard was changed to
hide those failures. Text Slide, the interactive Validation Messages form and
other complex/live interaction states remain outside this initial-state batch.
The Custom List Item uses its source-owned custom-content selector because that
story intentionally bypasses the ordinary row wrapper.

The new manual option has its own `-forms-and-content` artifact/concurrency
suffix. Existing pilot/subset keys, default selection, permissions, triggers,
cleanup and required checks are unchanged. Configuration-only validation lists
69 / 6 / 4 / 20 / 94 cases for Pilot / Avatar Group / Badge / Core Components /
Forms and Content, with snapshot updates disabled. The regression entry points
reject the new batch. The 56 helper tests, harness typecheck, JavaScript/JSON
lint and manual-workflow actionlint checks passed. The public documentation
build and all 236 documentation tests passed; pilot Markdown lint passed, and
the public workflow guide added no findings to its 43 existing lint findings.
Contributor-instruction contract checks also passed.

Native candidate capture is still pending a reviewed trusted merge. Its first
run is expected to fail on 94 missing references while saving 94 candidate PNGs.
Verify the source, native renderer, all attachments and clean guards before
image review and a separate baseline-acceptance change. Local functional results
are not native repeatability or baseline-acceptance evidence. Percy, all 69
canonical images, acceptance records and existing fixture hashes are unchanged.

## Native current-source capture readiness

PR #1995 merged as `104c7b3487f406ec3e83edcbbbe29d550e0472c9`. Manual native
AMD64 run [52525310892](https://github.com/dialpad/dialtone/actions/runs/52525310892)
used that exact source and harness. Its 298-story inventory selected 288 and
retained ten explicit story skips. All six 1/2/4-worker runs completed and saved
1,728 PNG/state pairs. Each run passed 278 stories and failed the same ten: six
Banners requesting `/null`, two Datepickers with runtime/date-state failures,
Custom Emoji's unregistered-code fallback requesting `/invalid`, and Motion Text
Modes' continuous loop. Eleven stories had PNG differences, with effective
args/globals matching in all runs; 268 stories were both healthy and stable.

Observed capture-run medians were 550.53 / 341.44 / 294.38 seconds for 1/2/4
workers. The complete campaign job took 45m02s. These timings exclude shared
preparation from the individual capture runs, and the failed quality gate
correctly suppressed scaling ratios. They are not a validated production speedup.
Protected source checks, artifact upload and container/private dependency cleanup
passed. Downloaded PNG/state/report evidence was independently recomputed.

Policy version 2 addresses first-mount state, static motion, animation-driven
framing and consecutive-paint readiness in the isolated current-source route.
Custom Emoji remains a clearly reported source issue with an exact fallback/error
contract; its missing shortcode is not replaced with invented data. Historical
reference captures, Percy, the 69 canonical baselines and 287 exports are unchanged.
Native AMD64 repeatability and timings under this revised policy remain a
post-merge validation gate.

Author validation uses an exclusive host build of the same `104c7b348` source.
The union of the ten failing and eleven unstable stories is twenty distinct
stories. After the final state/compositing fixes, all twenty passed twice at
1/2/4 workers: **120/120 captures**, with identical PNG bytes and effective
args/globals for every story across all six runs. The offline evidence
reader independently revalidated every PNG/state file and health contract.
Focusgroup Recipes now seeds only its initial unseeded avatar colors, and the
Custom Avatar/Hovercard avatar layers retain their source filter, mask and
geometry with a consistent compositing hint. No pixel tolerances or screenshot
masks were added. These are host functional/repeatability results, not native
AMD64 performance evidence or baseline approvals.

The final full-selection host smoke also passed **288/288 stories**. All twenty
fixed stories matched the targeted matrix in both PNG bytes and effective state
when captured among the complete selection. Helper tests passed **143/143**,
browser contracts **30/30**, documentation tests **236/236**, with TypeScript,
JavaScript lint, formatting, Markdown (no new guide findings), content generation,
instruction contracts and the 287-export integrity check passing. The source
build and PNG/state/provenance reader were independently
validated; host timings are not native benchmark claims. After merge, repeat the
manual native campaign on the same `104c7b348` source with the updated harness.

PR #1998 merged as `a312fe4857f5c7ae2c0a88bb3754a8a11e40e618`. Native AMD64
run [52598043597](https://github.com/dialpad/dialtone/actions/runs/52598043597)
kept source `104c7b3487f406ec3e83edcbbbe29d550e0472c9` fixed and used the
merged harness. All six runs passed **288/288 capture checks**, retaining all
**1,728 PNG/state pairs**, with the same 298-story inventory and ten explicit
skips. All previous capture failures were resolved under the configured checks;
Custom Emoji still asserts its known invalid-code fallback rather than a working
custom asset. Effective args/globals matched across runs. **286/288 stories**
had identical PNGs throughout; Emoji Text Wrapper Variants and Tabs Overflow Menu
Clipped still differed, so the aggregate gate correctly failed and suppressed
speedup ratios. Offline verification recomputed every PNG/state/report result.

Decoded differences were localized to six pixels at the critical rounded button's
edge and 12–27 pixels at the Tabs chevrons, with maximum channel differences of
18 and 6 respectively. These were actual pixel differences, not PNG metadata;
framing and declared/effective state matched. Raw capture-run medians were
657.51 / 413.89 / 365.24 seconds at 1/2/4 workers; the six-run job took 53m49s.
Those unqualified capture timings exclude shared setup/build work and are not a
validated speed improvement or a like-for-like Percy comparison. Protected-input
checks, artifact upload and container/private dependency cleanup all passed.

Capture policy version 3 keeps the critical button and the three Tabs chevrons
on consistent compositor layers with targeted `will-change: transform` hints.
Guards require the expected counts, chevron identities and closed-menu state,
then assert unchanged styles, target/descendant geometry, content and focus.
Existing avatar filter/mask hints remain in place. The harness does not replace
source transforms, alter colors or geometry, add masks/tolerances, or waive pixel
comparisons. Browser contracts cover preserved state and reject changed targets,
styles, hint-dependent layout changes and unexpectedly open menus.

An asset-fixtured host A/B probe captured each story sixteen times per variant.
Emoji Text Wrapper reproduced two PNG versions without a hint and one with the
hint. Tabs was stable in both host variants, so its observed native variation
still requires native confirmation. Host evidence does not establish native
AMD64 repeatability, performance, Percy parity or baseline acceptance. After a
reviewed merge, rerun the manual 1/2/4-worker campaign on the same `104c7b348`
source. Percy, the 69 canonical baselines and all 287 exports remain unchanged.

Author validation of policy version 3 passed **96/96 real-story host captures**:
eight captures of each fixed story per run, repeated twice at 1/2/4 workers.
Each story had one PNG hash and matching effective args/globals across all 48
observations. The full host smoke passed **288/288 selected stories**, preserving
the same ten explicit skips; both fixed stories matched the targeted matrix.
Offline verification recomputed PNG hashes, state health and source provenance.
The two success contracts failed before the hints were added. With the fix,
**40/40 browser contracts**, **143/143 helper tests** and **236/236 documentation
tests** passed, alongside TypeScript, JavaScript lint, formatting, content
generation, instruction contracts and the 287-export integrity check. Markdown
introduced no new findings. All 365 protected files remained unchanged. These
host checks do not replace the pending native AMD64 campaign after merge.

PR #2006 merged as `a62b681910a2d705226009c58519d6b6ff3fa286`. Native AMD64
run [52794840869](https://github.com/dialpad/dialtone/actions/runs/52794840869)
used that harness with the same `104c7b3487f406ec3e83edcbbbe29d550e0472c9`
source, renderer and browser version as the preceding campaign. All six runs
passed **288/288 capture checks** and retained **1,728 PNG/state pairs**. The
Emoji Text Wrapper Variants and Tabs Overflow Menu Clipped fixes were identical
across all six runs. **287/288 stories** were repeatable; Hovercard Default had
one outlier in the first two-worker run. Its other five images matched the
preceding campaign's six Hovercard Default images.

Decoding localized that outlier to three pixels in the avatar/presence corner
within coordinates `[33,33]`–`[42,42]`, with maximum channel difference 36.
Effective args/globals and framing matched. The strict aggregate gate failed
and suppressed speedup ratios. Raw 1/2/4-worker capture medians were
645.20 / 415.92 / 356.59 seconds; the six-run job took 53m49s. These are not
qualified speedup or matched-Percy timing claims. All 40 native browser contracts,
protected-input checks, artifact upload and browser/private dependency cleanup
passed. Downloaded PNG/state/report data was independently recomputed.

Capture policy version 4 applies the existing guarded avatar filter-layer hint
to **Hovercard Default** as well as Hovercard With Input. Exactly one source-root
avatar with an existing canvas mask is required. The helper retains the source
mask, filter, colors, target/descendant geometry, content and focus; it does not
change the presence indicator, open the card, replace assets or affect other
stories. Exact PNG comparison, full selection and the quality gate remain in
place. No masks, tolerances, retries or renderer/font flags were added.

An asset-fixtured host A/B probe captured Hovercard Default 32 times per variant.
The original path produced two PNG versions; the filter-layer hint produced one.
The new success contract failed before the fix. Added contracts verify mask,
presence, geometry, focus and closed-anchor preservation, reject missing masks
and changed counts, and leave unrelated Hovercard stories untouched. Native
AMD64 confirmation remains a post-merge requirement; host results cannot qualify
native performance, Percy parity or baseline acceptance. Percy, all 69 canonical
baselines and the 287 exports remain unchanged.

Author validation of policy version 4 passed **240/240 host captures** across all
five compositor-guarded stories: eight captures each, twice at 1/2/4 workers.
Every story had one PNG hash and matching effective args/globals across its 48
observations. The full fixed-source host smoke passed **288/288 stories**, with
the same ten explicit skips, and all five guarded stories matched the matrix.
Offline verification recomputed PNG/state health, hashes and source provenance.
**43/43 browser contracts**, **143/143 helper tests** and **236/236 documentation
tests** passed, alongside TypeScript, JavaScript lint, formatting, content
generation, instruction contracts and export verification. The stale ignored
preset intermediate was refreshed with its owning generator; the full Nx
dependency build was not rerun. Markdown added no findings and all 365 protected
files were unchanged. Host results do not replace the post-merge native campaign.

## Native current-source repeatability confirmed

PR #2012 merged as `545607370c625e21ee459893e3bca2babbfb13db`. Native AMD64
run [52812083686](https://github.com/dialpad/dialtone/actions/runs/52812083686)
used that harness and capture policy 4 with fixed source
`104c7b3487f406ec3e83edcbbbe29d550e0472c9`. Its 298-story inventory selected
288 and retained the same ten explicit skips. All six interleaved 1/2/4-worker
runs passed **288/288 capture checks** and saved all **1,728 PNG/state pairs**.
Every selected story had identical PNG bytes and effective args/globals across
the six runs. There were no capture failures or unstable stories; the aggregate
quality gate passed. This confirms the Hovercard Default fix as well as the
previous avatar, Emoji Text Wrapper and Tabs compositor fixes for this source.

Independent offline verification recomputed every candidate's PNG hash, dimensions,
state/health contract, single-attempt Playwright result, source provenance and the
aggregate comparison. The renderer was native AMD64 with Playwright 1.64.1,
`mcr.microsoft.com/playwright:v1.64.1-noble`, Chrome `156.0.8078.80` and four
available CPUs. All **43 native browser contracts** passed without skipped,
flaky or unexpected cases. Source/protected-input checks, artifact upload,
browser-container cleanup and private dependency removal all passed.
All 365 protected file hashes matched, including Percy, the 69 canonical pilot
PNGs and the 287 exported originals plus their manifest. No baseline was accepted
or updated. Custom Emoji continues to assert its documented invalid-code fallback;
the successful run does not validate a functioning custom emoji asset.

| Workers | Runs | Capture median | Capture range | Scaling vs. one worker |
| --- | --- | --- | --- | --- |
| 1 | 2 | 637.51 s | 632.36–642.66 s | 1.00× |
| 2 | 2 | 391.06 s | 389.42–392.70 s | 1.63× |
| 4 | 2 | 325.31 s | 324.77–325.84 s | 1.96× |

Per-run timing includes browser startup, capture and reporting. The shared
uncached source build took **176.39 s**; inventory took **6.49 s** and is included
in the **2,717.09 s** benchmark phase. The complete six-run job took **51m03s**,
excluding queue time and including setup/build, evidence upload and cleanup.
The compressed artifact was **212,229,146 bytes**. This was one four-CPU runner
job with shared preparation and a warmed renderer image, not six independent
cold CI runs or a completed expected/actual comparison workflow. The measured
1.96× is capture scaling within this campaign, not speedup over Percy. No matched
end-to-end Percy comparison or substantial overall speed improvement is proven.

The successful candidates remain review inputs. Before replacement sign-off,
review their content/states and implement the current-source expected/actual/diff
and selective approval/update route, including deliberate regression/update/restore
with disposable copies. The existing 69-reference pilot regression evidence is
separate from those 288-story operations. Native repeatability does not prove
baseline acceptance, correct detection of every possible future change, or
agreement with Percy on real changes.

A read-only pairing audit found that the 287-image Percy archive belongs to
source `9aa6e9eb4a34a65a07fbc95af8b7a82f3b2d1bf3`, not the native control's
`104c7b348` source. All 287 archive IDs are present in the native selection;
`components-input--textarea-scrollbar` is the additional native case. The fixed
source and harness commits have no Percy-related GitHub status/check-run result,
consistent with the unchanged Visual Tests workflow's path filters. An older
archive and a later native control are not a matched detection comparison.
Use the actual baseline/head pair from an existing Percy UI-change comparison,
retain source/state mappings and both systems' outputs, then evaluate unchanged
controls, real changes and deliberate regressions. Candidate-only capture, canonical
comparison/update and paired detection reporting must remain distinct claims.

CI artifacts have seven-day retention. Retain the downloaded PNG/state/report
and provenance bundle before expiry when using this campaign for image review
or later comparisons. Required-check changes, Percy retirement and credential
removal remain outside this work and need separate explicit authorization.

## Current-source comparison and selective-update implementation

The separate manual `current:compare` / `current:update` route consumes complete
native capture bundles and writes only ignored review data. It reconciles all
291 currently selected story IDs and ten explicit exclusions, including the
three stories absent from the earlier 288-story source. It independently
recomputes capture health/repeatability from all campaign PNG/state/results files
before preparing one run for comparison. The older 288-story bundle is not a
qualified input for the new full-coverage route.

The browserless comparison delegates PNG assertions to the same Playwright
matcher exposed by test-goblin, and uses its shared report configuration with
HTML/JSON output. One aggregate test contains a named step/outcome for every
story, avoiding worker restarts for each expected mismatch. Threshold is zero
and no differing pixels are allowed. Missing references and state/parameter
changes fail; expected, actual, diff and source/state provenance are retained.
Only explicit reviewed IDs can update the separate set. Approvals retain
reviewer/reason/time and source/build/report hashes, reject stale reports and
changed evidence, serialize concurrent authors and atomically publish the new
manifest while preserving unselected entries.

The integration fixture uses 291 generated PNGs and all ten explicit exclusions;
it does not render Dialtone or promote native candidates. It exercises the real
matcher/reporter through initial selective approval, unchanged comparisons, a
single-pixel regression, selective update, restoration and a state-only change.
The restored comparison checks all 291 images, and original image hashes are
restored. Additional guards cover tampered evidence, stale/concurrent approval,
invalid IDs, symlinks and renderer/coverage drift. These host integration results
are not a native 291-story rendering result or evidence of Percy agreement.

The capture and Percy workflows, existing 69 pilot PNGs and 287 exported images
plus their manifest are unchanged. No production baseline is accepted, required
check changed or native workflow dispatched by this implementation. Next collect
a complete native campaign from the reviewed merged 291-story source, review
content and states, validate this route on the real artifacts and then evaluate
matched Percy baseline/head detection and end-to-end performance.

Local checks passed: 147 helper tests, the separate complete 291-image integration
cycle, TypeScript and ESLint. The longer integration cycle remains an explicit
`current:review:validate` command and adds no stage to existing workflows. A
read-only smoke check against the retained real 288-story bundle failed at the
coverage gate before creating any review set, as intended. Export verification
still validates all 287 originals. Markdown adds no findings; instruction
contracts and protected-file checks remain part of the commit validation.

## Current-source review feedback fixes

Review of PR #2025 identified two valid CodeRabbit findings and one related
Codex finding. The initial threshold-zero snapshot matcher could exempt
anti-aliased edge pixels; it is replaced in the offline review route by exact
decoded RGBA equality and explicit diff PNGs. A pinned decoder is added only to
the isolated harness. Playwright/test-goblin still supply the assertion and
HTML/JSON reporting infrastructure. Equivalent PNG encodings do not count as
pixel differences; changed edge pixels, alpha and dimensions do. The capture
policy and rendered image inputs remain unchanged. Earlier review reports must
be regenerated under the exact-pixel comparison policy before approval.

Approval now registers exclusive ownership of a new image before writing bytes,
closes its descriptor even on failure and removes incomplete files during
rollback. Retrying the same review can succeed after storage recovery. Diff
attachment identity is checked relative to the recorded artifact root, allowing
intact workspaces to be restored under a different checkout without rewriting
input or result hashes. The regression tests exercise partial-write failure,
descriptor closure, unchanged manifest/lock cleanup, retry and relocated approval
alongside the complete 291-image comparison/update/restore cycle.

These fixes do not approve real candidates or establish native 291-story/Percy
agreement. Percy, its configuration/workflows, the 69 pilot PNGs and all 287
exports plus their manifest remain unchanged. No required check, root dependency
or capture workflow is changed; the longer lifecycle validation remains manual.

Local validation passed 150 helper tests and the complete 291-image lifecycle,
including the anti-aliased one-pixel case, failed-write recovery and approval from
a relocated checkout. The legacy matcher was separately reproduced passing that
same changed edge pixel at threshold zero. Exact comparison instead reports one
differing pixel; encoding-only PNG changes still pass. TypeScript, ESLint,
Markdown, instruction contracts and all 287 immutable export checks passed.
All 365 protected inputs matched the pre-fix commit. These are host review-flow
checks; no native capture was dispatched or production image approved.

## Offline capture provenance preflight

The native 291-story campaign on `df5c332cc` completed successfully in
[run 53035454439](https://github.com/dialpad/dialtone/actions/runs/53035454439),
with 1,746 healthy saved PNG/state pairs across two repetitions at 1/2/4 workers.
The first offline preflight rejected its real metadata: build stamps have five
provenance fields, while runtime capture provenance adds `captureCommit`.

Preflight now compares every stamped field exactly after separating only that
capture-only field. The capture commit must still match the source commit.
Regression fixtures use the actual producer shape; missing, extra or mismatched
build fields and missing/mismatched capture commits remain rejected. The
existing native bundle passes complete read-only coverage, source, health and
repeatability validation without a new capture or an image update. Real candidate
review and approval remain separate from accepting valid provenance.

Validation passed 151 helper tests, type checking, ESLint and the complete
291-image comparison/selective-update/restore integration cycle with the
corrected metadata shape. The real native artifact also passes preflight and
reaches the comparison command: its first report has 291 missing references,
as expected for an empty unapproved review set, and no comparator errors.
No images were approved. Percy, the 69 pilot baselines and all 287 exports
remain unchanged; no native workflow was retriggered.

## Five held current-source views: capture-only repairs

The saved [291-story native campaign](https://github.com/dialpad/dialtone/actions/runs/53035454439)
on `df5c332cc39c36a61fb624de12c92ffa57a8d021` retained all 1,746 images/state pairs.
Visual review inspected every representative story plus detailed tall/dense views.
Five views were held: Box Variants and Text Variants clipped horizontal examples,
Resizable RTL squeezed panel labels, Custom Emoji showed the known invalid image,
and the Tooltip Variants composite obscured sibling examples. Stability alone did
not qualify those images as healthy canonical references. No image was approved.

The repairs are scoped to the manual current-source harness under **policy 5**.
Box's presentation rows and Text's headline row wrap, without changing descendant
styles/content. Resizable RTL receives a column argument on its story root; its
internal row/column examples retain their explicit directions. The original
source direction and applied argument are recorded and panel/label bounds checked.
Custom Emoji uses the already registered `:blinkingguy:` entry with an authored,
hash-pinned SVG served only for that entry's exact source URL. The original
`:shipit:` source remains recorded as a source gap. The old invalid-image HTTP
and console exceptions are removed; this is not production custom-artwork parity.

Tooltip Variants records all 19 isolated states in a single story sheet. Each
state must originally be requested open, remain fully visible after sibling
cleanup and produce consecutive identical viewport paints. Crops include the
complete active anchor and tooltip; concatenation preserves decoded native RGBA
pixels, with no resize or drawn labels. Named segment offsets, crops, hashes and
stability evidence are saved and checked when loading offline comparison evidence.
This preserves 291-story accounting while preventing an overlapping composite
from standing in for 19 readable states. The existing 69-reference pilot and its
isolated-overlay helper/configuration are unchanged.

Local browser diagnostics reuse the prepared Storybook build from `104c7b348`
and exercise the five views twice. These macOS ARM64 checks are functional
capture diagnostics, not new native AMD64 qualification or current-staging
rendering evidence. The capture-policy changes require a new fixed-source native
campaign, candidate review and matched Percy detection validation before approval.
The earlier policy 4 repeatability remains scoped to its recorded sources.

The changes affect neither shared component/story source nor normal CI, required
checks, credentials, Percy configuration/workflow, the 69 pilot PNGs, the 287
exports or their manifest. No baseline import/update occurs. Contributor workflow
and public component guidance need no change; this harness guide documents the
new fixture semantics and the remaining gates.

Validation passed 154 helper tests, all 49 browser contracts, TypeScript and the
complete synthetic 291-story comparison/selective-update/restore lifecycle.
The five real Storybook diagnostics passed twice (10/10), with byte-identical
PNGs per story; all 19 Tooltip views were inspected. ESLint had no errors
(three complexity warnings), Markdown lint, workflow actionlint, instruction
contracts and diff checks passed. Whole-document Prettier findings also exist
in the base README/evidence; the new fixture sections pass without reformatting
historical tables. All 365 protected input hashes matched. The local renderer
preflight could not run because Docker was unavailable; native AMD64 evidence
remains a post-merge gate.

## Policy 5: native 291-story repeatability

PR [#2035](https://github.com/dialpad/dialtone/pull/2035) merged as
`afee29fc750b9b6fa8b2e194b27654ca0eaaf8e4`. Native AMD64
[run 53179223366](https://github.com/dialpad/dialtone/actions/runs/53179223366)
used that same commit for the trusted `staging` harness and fixed capture source,
with capture policy 5. Its 301-story inventory selected **291 stories** and
retained the **ten explicit exclusions**. All six interleaved 1/2/4-worker runs
passed **291/291 capture checks** and saved all **1,746 PNG/state pairs**.

Every selected story had identical PNG bytes and effective args/globals across
all six runs. There were zero capture failures, unstable stories, retries,
skipped selected cases or flakes; the aggregate health/repeatability gate passed.
This qualifies policy 5's capture health and repeatability for the recorded source.
It does not qualify later source revisions or approve canonical references.

Independent offline preflight reread the complete retained bundle and recomputed
PNG hashes/dimensions, source/build provenance, state/health contracts,
single-attempt Playwright results and aggregate repeatability. Tooltip segment
order, crop bounds, repeated-paint evidence and native RGBA segment hashes also
passed. All **49 native browser contracts** passed without skipped, flaky or
unexpected cases. The renderer was native AMD64 with Playwright **1.64.1**,
`mcr.microsoft.com/playwright:v1.64.1-noble`, Chrome **156.0.8078.80** and four
available CPUs.

The five repaired native views were visually spot-checked: Box's examples wrap
and remain visible, Text's headline variants fit while intentional truncation and
nowrap demos remain, both RTL examples have readable panel labels, and Custom
Emoji renders the registered local SVG fixture without the invalid-image fallback.
Tooltip Variants contains all **19 isolated states** with their selected anchors
and tooltips fully visible in the native-pixel sheet. The fixture metadata is
retained. This spot-check covers the five repairs, not a new full-suite human
baseline approval or proof of production custom-emoji artwork parity.

| Workers | Runs | Capture median | Capture range   | Scaling vs. one worker |
| ------- | ---- | -------------- | --------------- | ---------------------- |
| 1       | 2    | 497.47 s       | 497.19–497.75 s | 1.00×                  |
| 2       | 2    | 306.08 s       | 299.04–313.13 s | 1.63×                  |
| 4       | 2    | 239.98 s       | 230.22–249.74 s | 2.07×                  |

Per-run timing includes browser startup, capture and reporting. The shared
uncached source build took **110.73 s** and inventory took **5.07 s**; the complete
benchmark phase took **2,094.93 s**. The six-run job took **39m50s**, excluding
queue time and including setup/build, evidence upload and cleanup. The four-worker
median is approximately four minutes for one capture run; the 2.07× ratio measures
scaling within this campaign. Matched end-to-end speed improvement over Percy
remains unproven.

Artifact **18419117436**, named
`visual-current-afee29fc750b9b6fa8b2e194b27654ca0eaaf8e4-1`, retained the
candidate/report, native renderer and browser-contract evidence. Its compressed
size was **217,504,796 bytes**; the bundle was downloaded for independent review.
Source/protected-input checks, artifact upload, browser-container cleanup and
private dependency cleanup all passed. All **365 protected input hashes** matched,
including Percy configuration/workflow, the **69 canonical pilot PNGs**, all
**287 exported originals** and their manifest.

No baseline was imported, accepted or updated. Shared stories, Percy screenshots,
normal CI, required checks and credentials remain unchanged. This evidence update
updates only this evidence and the harness guide's status link; contributor
instructions, public component guidance and harness commands need no changes. Next review the current-source candidate
set and complete matched Percy baseline/head detection, full-route
regression/update/restore with disposable copies and end-to-end timing before
replacement sign-off. The existing 69-reference pilot validation and the earlier
synthetic 291-story lifecycle remain separate evidence.

## Paired-source validation preparation

A read-only inspection of existing Percy build #2296 (ID 56596576) identified
its actual baseline as #2295 (ID 56589306): source
`eb75bd7db3c478f50c427f058829371811af0489` to
`5be0da19ac34de9f9e58fcc52fff5f1b9779bf3e`. The service lists 291 snapshots,
two changed (Focusgroup Recipes and Tabs Overflow Menu), 289 unchanged and Auto
Approved status with AI Review enabled. These are observed service outcomes, not
yet matched Playwright detections. The head's legacy Button icon state is absent
from the dedicated block-slot examples; commit titles do not prove that the
changed behavior was exercised. The state/fixture gaps are recorded in the
[paired-source guide](PERCY-PAIRED.md).

The separate manual paired-source workflow prepares two complete four-worker
repetitions for each exact merged source, using unchanged policy 5 and the same
health/provenance guards. Both roles use isolated runners/builds/artifacts,
merged-only source/harness checks and bounded inputs. The default six/nine-run
benchmark and all Percy workflows remain unchanged. The two-run campaign is
explicitly identified and validated; it makes no 1/2/4-worker scaling claim.

This is capture preparation, not completed paired validation. Dispatch requires
this harness/workflow to be merged into staging. No paired run has been triggered,
no new baseline approved and no Percy image changed. Matched per-state expected,
actual and diff review, positive-case coverage, regression/update/restore and
end-to-end timing remain gates. The successful 291-story/1,746-capture policy-5
control above remains unchanged and applies only to its recorded source.
