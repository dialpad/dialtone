# @dialpad/dialtone-claude-design

Generates the **Dialtone Product Design System** for Claude Design from this repo: Dialtone's product UI tokens,
dialtone-css's component and utility classes, component cards and READMEs rendered from the docs' own examples, and
the icons through one React component. Private to the monorepo: it's never published to npm.

The workflow, from a release to the system, is in
[Claude Design workflow](../dialtone-docs/src/content/workflows/workflow-claude-design.md). This README is for
whoever changes the generator.

## Run it

```bash
pnpm nx run dialtone-claude-design:check   # generates out/, then runs every check
pnpm nx run dialtone-claude-design:generate   # generates out/ only
```

The render and the checks open pages in Playwright's Chromium. Install it once with
`pnpm --filter @dialpad/dialtone-claude-design exec playwright install chromium-headless-shell`.

`generate` doesn't build Dialtone. It reads the sources (the docs pages and their examples, the Combinator's presets,
token metadata, the guidance it quotes) through git at `HEAD`, and fetches from the public npm registry the published
`@dialpad/dialtone` at `HEAD`'s version, plus the `@dialpad` packages its components import (icons, emojis) at the
versions it pins (`render/published.mjs`). Each tarball is checked against the registry's integrity, and
`report.json` `published` records what was used. Their components render the examples; their token CSS and no-layers
dialtone.css make `bundle.css`. At a release tag that is
exactly what the release shipped. Between releases, the sources can be newer than the published packages, so a docs
example that needs an unreleased component doesn't render. The published packages' own dependencies resolve from this
workspace's install, so run `pnpm install` first. Same commit and same runner image in, same files out: every date
comes from the source commit, and the renderer seeds the components' random ids. The cards' layout is measured in the
browser, so it depends on the machine's fonts; CI's `ubuntu-24.04` is a label whose image GitHub updates.

| Output | What it is |
|---|---|
| `out/project/` | The system: `tokens.json`, `components/` (`bundle.css`, `bundle.js`, a card and README per component), `README.md`, `design-system.json` and the cover |
| `out/manifest.json` | Every project file's path, size and sha256 |
| `out/report.json` | `counts`, `skipped` (deprecated tokens, gradients, negative spacing) and `errors`, which must be empty: the generator exits 1 otherwise |
| `out/role-data.json` | The role check's data for this build only |

`node release.mjs [--tag dialtone/vX.Y.Z]` is what CI runs after a release is published: two builds from empty work
folders (into `out` and `out-b`, which generate.mjs replaces only if they're earlier outputs), compared byte for byte, then every check, then the asset in `release/` (`claude-design.tar.gz` and
`claude-design-manifest.json`, with each file's ownership class from `lib/ownership.mjs`). The archive is written by
`lib/tar.mjs` with fixed metadata, so both builds' archives are compared too. With `--tag`, the tag must point at
`HEAD`, name the root package's version, and the package folder must have no uncommitted changes. Without `--tag` it's
a dry run on `HEAD`. The release workflow and the asset format are on the workflow page.

`--index <design-system.json>` carries a published system's `createdOnFiles` and `convertedFrom` into the new index.
`--out` is replaced on each run, so the generator refuses a folder that has files and no `.dialtone-claude-design-output`
marker (which every output gets).

## The checks

`node checks.mjs` runs all of them on `out/` and exits 1 on any failure.

- **Token values** (`check.mjs --run`): resolves 16 sample tokens × 2 themes straight from the source JSON and compares
  what `bundle.css` and a `tokens.css` compiled from `tokens.json` render in Chromium. A sampled token a page doesn't
  define fails like a wrong value; the only allowed absences are in `EXPECTED_ABSENT_BY_PAGE`, each with its reason.
- **Cards** (`check-cards.mjs --run`): builds `out/check/cards/<Name>-<theme>.html`, framed as Claude Design frames a
  card (`tokens.css`, `bundle.css`, React 18.3.1, `bundle.js`). Every page must load with no console error and show
  its card.
- **Theme scoping** (`theme-check.mjs`, after the cards): a dark container in a light page and the reverse; the
  checkbox, the switch and token text must follow their own `data-theme`, and the Modal card's dark dialog must carry
  the dark tokens. Receipt: `out/check/theme.json`. The system has no accessibility checks: it's for design
  exploration on a canvas, not production code.
- **Render harness** (`test/browser/render.test.mjs`): mounts a few templates in the render page and checks that a
  Dialtone warning passing its component doesn't stop the warnings after it from being caught. It runs here and not
  with the unit tests: it needs Playwright's Chromium and the published packages `generate.mjs` fetches.
- **Mounted bundle** (`test/browser/mounted.test.mjs`): renders the generated React components with the canvas's
  React version. It checks tab selection, panel visibility and focus order, item labels and indeterminate progress.
- **Canvas wrapper** (`host-check.mjs`, after the cards): the Design canvas draws each mounted component inside a host
  wrapper (`<div class="sc-host-x" style="display: contents">`). Groups with their items, components with their parts,
  and mounted items in markup lists are drawn twice, as written and wrapped, and every element and its `::before`,
  `::after` and `::marker` must compute the same styles. Receipt: `out/check/host.json`.
- **Role check** (`role-check.mjs`): the cards must pass, with Dialtone's known issues listed as upstream, and each
  fixture must still fail with exactly the findings it was written to produce (see Role check below).
- **Coverage** (`checks.mjs`, `lib/coverage.mjs`): a floor on what the build contains (`COVERAGE_FLOOR`: cards, docs
  examples that reach a README, presets, state frames, API tables, class maps, colors, text styles), and a gate on
  identities. `coverage.json` lists every docs example (`<page>: <heading>`) and state pair the system had, and every card
  with a combinations grid (by title); one that's gone fails the build, unless `exclusions` lists it with its reason (the
  floors for docs examples and state pairs are `coverage.json`'s counts less the excused ones). A grid goes from its card
  when its cells outgrow the card's size budget (`CARD_GRID_BYTES` in `lib/combos.mjs`) and feed only the README. New
  ones pass: add them to `coverage.json` (from `out/report.json`'s `emittedExamples`, `states.ids` and
  `step3.cardGrids`) in the change that brings them. Examples under a repeated heading are told apart
  by order (`slider: Marks (2)`), so swapping one of them for another under the same heading doesn't show as a loss. A
  state pair that's still configured but fails to render stops the generator itself, exclusions or not.

## When Dialtone changes: what the coding agent does

Written for the coding agent that updates this system; a person can read it too. The build reads Dialtone at one commit
and stops on anything it can't carry the way Dialtone renders it. Each build error this section covers ends with
`→ packages/dialtone-claude-design/README.md, "When Dialtone changes": <row>` (`lib/guide.mjs`), in `report.json`
`errors` and in the checks' failures. For any other error, read "If it breaks" below.

### Do this on every Dialtone release, or when asked to update the system

1. Run `pnpm nx run dialtone-claude-design:check` at the release commit (Run it, above). Then run
   `pnpm nx run dialtone-claude-design:generate` again and compare the two `out/manifest.json` files: every sha256
   must match.
2. Read `out/report.json` `errors` and the checks' failures. Settle each one with the table below. Never edit
   generated files, never loosen or skip a check, and never hand over a build with an error left.
3. Compare with the previous release's build (build the previous release tag the same way). In your report, list:
   - new, changed and removed components;
   - each mounted component's props and slots that appeared, disappeared or were left out (`report.json`
     `counts.mounted.props`).
4. For each new component (a card the previous build didn't have): don't add a `MOUNTED` line. Read its README's Vue
   API (props with their values, slots) and its docs page's examples (which slots they fill, and with what), apply the
   rule below, and ask (last part) with your verdict.
5. Publish only when the person you report to says to.

### Build errors and what to do

| The message starts or reads | It means | Do |
|---|---|---|
| `mounted: no API for <C>`, `mounted: no docs page <p> for <C>`, or `mounted: <C> takes from <G>, which isn't a mounted component` | A mounted component was renamed or removed | Renamed: update its `MOUNTED` line in `generate.mjs`, and each entry that takes from it (`from`). Removed: ask (a mounted component leaves the system). |
| `mounted: <C> has no prop <p> to leave out`, `… with the value <v> to leave out`, `… to render with others`, `… without values to sample`, `… without values to step`, `… to set`, `… to hand its items`, `… its initials depend on`, `… with values to pick`, `… has no string prop <p> that lists no values, to draw as text`, `… has no text prop <p> to match …`, `… has no text or slot prop <p> to pick unless`, `… has no <s> slot for its <P> part`, `… picks from <p>, which isn't one of its text props`, or `mounted: <C>'s choice names <x>, which is neither an optional text prop nor a slot prop` | Dialtone renamed or removed a prop a `MOUNTED` entry names | Update the entry to the new name. If the prop is gone, remove it from the entry and say so in your report. |
| `mounted: <C> <p>="<v>" isn't a value the API lists`, `… is missing from its union`, `… is neither mounted nor left out with a reason`, or `mounted: <C>'s <s> slot is neither a prop nor left out with a reason` | The data or `index.d.ts` disagrees with Dialtone's API: a generator bug | Fix `lib/mounted.mjs` with a red-first test in `test/mounted.test.mjs`. Don't hand-edit `index.d.ts`. |
| Any other `mounted: <C> …`: a render that failed, markup drawn differently, a slot the runtime can't draw, `runtime warned`, a docs instance not checked | The mounted one can't draw what Dialtone now draws | Ask. The options: leave that prop or slot out (a `leave` entry), extend the generator (with tests), or take the component back to markup (remove its `MOUNTED` line; its host-check cases as in the `<Name> isn't in the bundle` row). |
| `mounted: Dialtone's extractInitialsFromName changed …` | Dialtone changed how it computes initials | Copy the function from `packages/dialtone-vue/components/Avatar/Utils.js` at the ref into `INITIALS_SOURCE` in `lib/mounted.mjs`, as written (only that function), and rebuild: the initials renders check it against Dialtone's. If they fail, ask. |
| `host: <selector> walks into a mounted component's root in a way lib/host.mjs can't repeat through the canvas's wrapper` | A dialtone-css selector reaches a mounted component in a new way (`A + B` outside `:where()`, say) | Teach `hostSelector` in `lib/host.mjs` that form, red-first in `test/host.test.mjs`, so the rule holds through the canvas's host wrapper; then run `node host-check.mjs`. |
| `host-check.mjs exited 1` with `<Name> isn't in the bundle` | A component a host-check case mounts left the bundle: renamed, or taken back to markup | Renamed: update it in `CASES` in `host-check.mjs`. Taken back to markup: in each case that draws it, draw its markup as plain elements instead (Button sits inside the ButtonGroup, Card, Notice and Toast cases), drop a case only when it tested that component alone, and say so in your report. |
| `host-check.mjs exited 1` with `<case>: <n> differences …` or `… elements as written, … on a canvas` | A dialtone-css rule no longer reaches a mounted item through the canvas's wrapper, or a part draws twice or not at all | Read `out/check/host.json`. A rule: fix `hostSelector` in `lib/host.mjs`, red-first in `test/host.test.mjs`. A part: fix how `lib/mounted.mjs` draws it, red-first in `test/mounted.test.mjs`. |
| `README_UNRENDERED: the <page> example "<h>" renders now`, or `… page has no example "<h>"` | A docs example named as not rendered renders now, or its heading changed | Renders now: drop its entry in `lib/components.mjs` (it goes back in the README) and its `coverage.json` exclusion. Heading changed: update both. Gone: drop both and say so. |
| `no README opens with <C>'s "Mounted" line` | A mounted component's README lost its Mounted line | Its `page` in `MOUNTED` no longer has a card (renamed or excluded), or the README's opening changed: point `page` at the component's docs page, or fix where `generate.mjs` writes the line (`mountLinesByPage`). |
| `the mounted components' part of bundle.js is <n> stored, over its <budget> budget` | The mounted data outgrew `MOUNTED_BYTES` | Ask: raise the budget (the build caps `bundle.js` at 6 MB), or drop a component. |
| `README_LEAVE: the <page> page has no example "<h>" to leave out`, or `… "Left out by decision" line doesn't name …` | A left-out example's heading changed or went | Same example under a new heading: update `README_LEAVE` in `lib/components.mjs`. Gone: remove it and say so. |
| `<Name>'s class table lists <class> as its base: …` | Dialtone's class table names another component's class as this one's base | Check that `components.md` lists the component's own base (`pickBase` falls back). If it does, add the page to `KNOWN_TABLE_BASES` in `lib/components.mjs` and say so in your report. |
| `KNOWN_TABLE_BASES names <page>: <class>, which no longer fails` | Dialtone fixed that class table | Drop the entry. |
| `the <page> note names <class>, which bundle.css doesn't define` | dialtone-css dropped a class a component note names | Update the note in `COMPONENT_NOTES` to Dialtone's new class, or drop that sentence. |
| `EXCLUDED_DOCS_PAGES names <k>, which isn't a docs page at this ref` | An excluded page was renamed or removed | Renamed: use the new name. Removed: drop it. |
| `<file> names the <k> page's component or its d-<k> classes, which EXCLUDED_DOCS_PAGES leaves out` | A file mentions an excluded component | Drop the mention. |
| `coverage: the docs example "<id>" is gone`, `… the state pair "<id>" is gone`, or `… the combinations grid on the "<t>" card is gone` | Something the system had no longer reaches it | Find the cause. Ours (the cleanup, a filter, a grid's markup that grew): fix it. Dialtone removed or changed it: ask before adding it to `coverage.json` `exclusions` with the reason. |

### Fully, with limits, or markup: the rule

Go through the component's API (its README's Vue API) and its docs examples:

- **Props.**
  - Listed values, or a boolean: mounted.
  - A number Dialtone writes as given (a style variable or class): mounted, with `samples`.
  - A string Dialtone draws as written: mounted, with `text`.
  - An object or array, or text Dialtone transforms (initials, key names, page lists): left out.
- **Slots.**
  - The docs fill it with one icon: an icon prop.
  - The docs fill it only with plain text: a text prop.
  - The docs fill it with markup: the children, if it's the only such slot (`children: '<slot>'` when there's no
    default slot). Another markup slot is left out.

Then the verdict:

- **Fully:** nothing left out.
- **With limits:** something left out. The README's "Mounted" line and `report.json` name each part left out.
- **Markup:** no `MOUNTED` line when any of these holds:
  - it shows nothing without behavior (its README has closed and open frames: menus, popovers, modals, tooltips);
  - its content comes from an object or array prop (option lists, item rows);
  - Dialtone computes its markup in script (page lists, arcs, animated letters);
  - it needs a parent component around it, or generates ids, until the generator handles those;
  - it has no Vue component.

### What a person decides, and how to ask

The person you report to decides:

- mounting a component, and at which level;
- leaving out a prop or slot of a mounted one;
- taking a mounted one back to markup;
- excusing a coverage loss;
- raising the budget;
- publishing.

Fix everything else yourself: stale names, generator bugs, notes.

To ask, send one message per decision, standing on its own:

- what changed (component, prop or slot, Dialtone commit);
- the build's exact message;
- the options, with what each costs;
- your recommendation.

Don't build on a decision until it's answered. The published system stays on its last version until then.

**Designs already made** keep their own copy of the system until someone updates it on that canvas. After an update,
the role check flags a removed class (`unknown-class`) and a mounted component given a prop or value that's gone
(`mounted-props`). The mounted one draws without it, and logs a warning for a value it no longer takes.

## What the generator does

1. Fetches the published `@dialpad/dialtone`, `@dialpad/dialtone-icons` and `@dialpad/dialtone-emojis` into
   `.work/published/`, and `git archive`s
   `packages/dialtone-tokens` (its metadata and source JSON) at the commit into `.work/<sha>/`.
2. Takes the published token CSS for four themes (base light/dark and dp light/dark, `dist/tokens/css`) and removes
   their cascade layers with dialtone-tokens' own `layer-remover.cjs` (`lib/build-tokens.mjs`).
   - **Workaround until a release ships dialtone #1783 (DLT-3958):** the published non-layered tokens emit
     `--dt-avatar-anchor-hue` as `var(--dt-shell-base-color-accent)`, a color, where avatar.less needs a number of
     degrees in a `calc()`, so initials avatars would draw no background. The generator computes the number the way
     Dialtone's `dt/avatar/anchorHue` transform does (the accent's OKLCH hue, rounded to one decimal) and steps aside
     once the published value is a number. It fails if the hue isn't a number in either theme; `report.json`
     `counts.workarounds` shows what it did and the values.
3. Composes the two Claude Design themes, Light (base + dp) and Dark (base dark + dp dark). The system ships no high
   contrast themes.
4. Converts every `rem` to px at Dialtone's 10px root (dialtone-css sets `html, body { font-size: 10px }`; same as
   `postcss/rem-to-px.js`).
5. Writes:
   - `components/bundle.css` (cap 2 MB stored), in three parts: every token, in full, per theme, under
     `[data-theme="…"]`; one class per text style; dialtone-css (`lib/build-css.mjs`).
   - **How dialtone-css gets in:**
     - It's the published no-layers `dialtone.css`, minified as the no-layers build minifies (cssnano with
       `calc: false`) after the steps below. The dialtone-css source is also `git archive`d at the commit, for the
       deprecation and migration helpers the role check uses.
     - It's rescoped: `[data-dt-mode="dark"]` covers both dark themes, and `[data-dt-mode]` becomes `[data-theme]`.
       A rule for one theme's descendants (`[data-theme=dark] .d-checkbox:checked`, the checkbox and switch glyphs) goes
       in `@scope ([data-theme="dark"]) to ([data-theme="light"])`, so it stops at a nested container of the other theme:
       the nearest `data-theme` wins, as it does for the tokens.
     - The legacy `data-dt-theme` alias, brand-theme (`data-dt-brand`) rules and the Season `@font-face` rules are
       dropped, and rem becomes px.
   - `components/<Name>/preview.html` and `README.md` for each component docs page (`lib/components.mjs`). The pages
     left out are `EXCLUDED_DOCS_PAGES` in `lib/guidance.mjs`, each with its reason: the index, Icon, the two
     directives and the deprecated Input group, and eight components that don't show on a canvas (Lazy show, Rich text
     editor, Root layout, Scroller, Emoji, Emoji picker, Emoji text wrapper, Resizable). A new Dialtone component is in
     by default. The build fails if an entry names a page the commit doesn't have, or if the README, a section file or
     another card names an excluded component or its `d-` class. Their classes stay in `bundle.css`, and their bases
     stay Dialtone markup to the role check.
     - **Docs examples:** the page's `vue demo` blocks, run with the page's `<script setup>` data: its top-level names,
       at whatever indentation the page writes the script (`render/browser-setup.js`). Its imports bind from Vue, the
       icons, `@data` JSON and Dialtone under each package name the pages use. A script that throws, for example on a
       docs-only composable, fails each example that reads one of its names, with the cause and any warning the script
       raised first (an `inject` with no provider); an example that reads none of them renders. As on the docs site,
       only the part of a block above `<!-- @code -->` is the example; the part below is its code tab. An example that
       uses one of the docs site's own components (`<ExampleProfileCard />`) fails and stays out.
     - **Combinator presets:** `render/presets.mjs` `git archive`s `packages/combinator/src` at the same commit and runs
       the Combinator's own `buildVariantState()` and `serializeExampleTemplate()`, as its `generate-preset-examples.mjs`
       does for the Dialtone MCP. Components the Combinator marks unsupported are skipped. A preset is added to a README
       only when it renders something the docs examples don't, up to 8 per component.
     - **State frames:** closed and open, for the layered components (`lib/states.mjs`, below).
     - **API tables, class maps and grids:** from the Combinator's own code (`render/combos.mjs` and `lib/combos.mjs`,
       below).
     - **The render:** `render/browser-render.mjs` mounts each template in Playwright's Chromium, on a page that loads
       this system's `bundle.css`, with the published Dialtone (`render/published.mjs`), and reads the HTML
       after the components settle, so `mounted()` runs (a tab group shows its selected tab).
       - A warning fails the example, with two kept as warnings since the system does no accessibility work: an input
         group with no legend or aria-label, and a missing required `ariaLabel` (DtPagination, DtImageViewer), which
         leaves the attribute out and draws the rest the same.
       - The Date is fixed to the source commit's date and Math.random is seeded per template.
       - Ids are kept and renamed per example (`tabs-3-1`), so labels and panels still point at each other.
       - Classes `bundle.css` doesn't style are dropped. It does style `sr-only` and `base-button__button`, which are
         kept, and the hover and focus variants (`h:d-bgc-secondary`). It has no breakpoint variants (`md:d-w50p`),
         and those are dropped.
       - Dialtone's `v-dt-mode` directive runs as shipped, and its mode attribute (`data-dt-mode`, also from a
         `content-mode` prop) becomes `data-theme`; `data-dt-contrast` and `data-dt-material` go (`render/clean.mjs`).
       - An indeterminate checkbox gets Dialtone's `d-checkbox--indeterminate` modifier, since HTML can't carry the DOM
         property.
     - **Copyable markup** (`copyable()` in `lib/components.mjs`, applied to every render): base background utilities that
       mark a layout's regions become `d-bgc-secondary`, a dashed demo outline
       on a button group goes, and a card's title becomes an `<h3>` (with `d-m-0`). `report.json` `counts.fixPass.copyable`
       counts each. The generator fails if a class it adds (`COPYABLE_CLASSES`) is unknown or deprecated, since an
       example carrying a deprecated class is dropped as legacy.
     - **Incomplete examples:** an example that points `for` or an `aria-*` reference at an id it doesn't include (a tab
       strip without its panels) stays off the card when the page has a complete one. `counts.fixPass.incompleteExamples`
       lists them.
     - Left out: examples that fail to render (most need a component the docs page defines for itself), examples that
       load an image that isn't inline (the docs site, a CDN), examples that use a deprecated or legacy class, and
       examples whose markup still holds a template placeholder in a class (`d-motion-text--{mode}`: a docs code sample
       that leaves the value to the reader, or a demo that needs the docs page's own script data).
       `counts.components.unfilledExamplesLeftOut` lists those.
     - A docs example that fails on a Dialtone warning is named with its reason in a closing line of its README
       (`README_UNRENDERED` in `lib/components.mjs`), and the build fails if one renders again or isn't on its page
       once. Before rendering, a radio or checkbox group with no name whose controls share one gets that name, and
       TextList's `start` written as a string is bound as a number; an example that links with `to` renders with the
       stand-in RouterLink (`linksWithTo`).
   - `components/bundle.js`, `components/index.d.ts` and `components/Icon/*` (`lib/icons.mjs`): the icons of the
     published `@dialpad/dialtone-icons`, as `DialtoneProduct.Icon`.
   - Mounted components (`lib/mounted.mjs`, `MOUNTED` in `generate.mjs`), 38 of them: Box, Stack, Text, Button,
     EmptyState, Badge, Link, Skeleton, ButtonGroup, Loader, Input, ListItem, ListItemGroup, Checkbox, Toggle, Chip,
     Notice, Banner, Card, Toast, Avatar, RadioGroup, Radio, CheckboxGroup, Breadcrumbs, BreadcrumbItem, TextList,
     TextListItem, ProgressBar, Presence, Prose, ItemLayout, SplitButton, SegmentedControl, SegmentedControlItem,
     TabGroup, Tab and TabPanel as `DialtoneProduct.Box` and the rest in `bundle.js`, after Icon, with
     `BoxProps` and the rest in `index.d.ts`, so a canvas's properties panel edits their props. Nothing is hand-written:
     - Each is rendered in the browser (a pass of its own) bare, at every value of each prop that lists values, both
       values of each boolean, and each static instance in its own docs page's examples. The data is the bare render
       and, per value, what it changes on the root (tag, classes, attributes). One small runtime turns the data and a
       canvas's props into a React element with that markup.
     - `MOUNTED` holds only exceptions, each with its reason: `leave` (Box's `scrollbar`), `with` (DtText reads `size`
       only beside a `variant`) and `samples` for a prop that lists no values (Stack's `as`, ten tags; Text's
       `max-lines`, checked at 1, 2 and 3), and `needs` for a text prop the API no longer marks required but the
       component still warns without outside a navigation group (DtTab's `panel-id`), so every render sets it. A value
       whose render fails or that changes what's inside the root is left
       out of its union, as is a listed `null` (DtLink's `tone`: the prop unset), and `report.json`
       (`counts.mounted.props.*.leftOut`) lists each one.
     - Slot props (Button): a named slot a docs example fills with one icon is an icon prop (typed `IconName`, the
       icons' names); one filled only with plain text is a text prop; any other is left out with its reason (Button's
       `leading` and `trailing` hold other markup). Every combination of the slots is rendered, and each prop value
       again in each slot state and with each mode (Button's `link`) on, so the data holds what a value does there. A
       value one of the Combinator's rules disables beside the defaults is rendered beside the first value no rule
       disables (`render/combos.mjs` passes the rules as `api.rules`).
     - EmptyState: `children` names the slot a component with no default slot takes its children in (its `body`), and
       `text` names string props it draws as text (`header-text`, required, and `body-text`). The markup it draws
       whatever is filled (its content block) is read as a tree with each text prop in its place, and what each prop
       value changes inside it is read element by element. A fill Dialtone refuses (neither body text nor a body) is
       left out, and `report.json` (`counts.mounted.props.EmptyState.refusedFills`) lists it.
     - The same tree model holds slots and children inside markup a component always draws (Input, Notice, Banner),
       and the icons it draws. `parts` makes a slot a part drawn where it's placed (`Card.Header`, `Notice.Message`,
       `Toast.Action`; the role data's `parts`), and `set` gives every render an attribute (Toast's `open`).
     - Groups and their items: `set` gives a group the name it requires (RadioGroup, CheckboxGroup); an item Dialtone
       renders only in its group renders inside it and is taken out again (`inside`, `unwrapInside`: TextListItem,
       SegmentedControlItem); `content` gives a list its children (TextList). SegmentedControlItem takes from its
       group what Dialtone hands on by inject (`provide`, `from`: size, disabled, and selected when its value is the
       group's `model-value`), and each item in a group is checked composed, inside the group's runtime.
     - TabGroup puts its tabs in `TabGroup.List` (`from.slot` names the `tabs` slot). TabPanel children follow the
       list, even when the list is empty. The group's `selected` matches a Tab's `panel-id` and a TabPanel's `id`.
       The selected tab's classes depend on both `kind` and `outlined`, so each mode is measured with the other
       modes on and off. Each panel keeps the `tabindex` Dialtone sets after mounting.
     - Tab and SegmentedControlItem take `aria-label` as text. An unset Tab label stays empty. For ids and their
       references, `normalizeIds` preserves stand-ins such as `dt-panel-«id»` so the runtime can add the prefix.
       A docs instance with a literal id or reference goes in `docsSkipped` with its reason because the renderer
       renames those ids. The example can still appear in the README.
     - Avatar: an image, else its icon, else the initials of `full-name` (`choice`). The initials are Dialtone's own
       function, copied as written (`INITIALS_SOURCE`); the build stops when Dialtone's changes. Unset, `family` and
       `variant` are picked from `full-name` by the system's own function (the same name, the same color), unless it
       shows a picture (`pickFrom`); `image-src` renders with a 1×1 PNG every render can load (`stands`).
     - ProgressBar's `value` is offered at the steps Dialtone draws differently (`steps`: 0 to 100).
       The `indeterminate` mode removes `aria-valuenow`, the value style and the completion class at every step.
       SplitButton draws its end icon in place of its chevron (`choice`). The generator records a reason for each
       prop or value it omits (`leave`). Each component's render ids share a prefix (`stableIds`).
     - The canvas draws each mounted component inside a host wrapper (`<div class="sc-host-x" style="display:
       contents">`): an item is no longer its group's child. The served `bundle.css` repeats each dialtone-css rule
       that walks from a group to its items through the wrapper, at the same specificity (`lib/host.mjs`); a way in it
       can't repeat stops the build, and `host-check.mjs` checks the styles in Chromium.
     - The build fails unless the runtime renders every value, slot combination, context and docs instance as Dialtone
       does (tag, the classes `bundle.css` styles, attributes and content), `index.d.ts` parses (esbuild) with each
       prop's values as its union, every value the API lists is in its union or left out with a reason, and the
       mounted part of `bundle.js` stays under `MOUNTED_BYTES` (192 KB stored). The runtime runs with React 18.3.1, as a
       canvas does: `lib/react18.mjs` loads the `react-18` and `react-dom-18` UMD builds in a context of their own,
       because the workspace resolves react-dom's own `react` to React 19.
     - The overview says to mount them when the system has them (the layout line, compose.md's primitives intro and
       the canvas paragraph, all from the bundle's list); compose.md's examples give Box and Text props first, and the
       build fails if no mounted component takes a span of props written there. Each one's README opens with a
       "Mounted" line: an `x-import` example and what's left out. The overview's "Detach" paragraph says how to turn a
       mounted one back into markup when asked, and the State Tweak's empty state is a mounted EmptyState.
   - `tokens.json`: what the editor's pickers can hold (Claude Design's grammar).
     - Colors: the semantic `--dt-color-*` families plus `--dt-action-color-*`, `--dt-inputs-color-*` and
       `--dt-checkbox-color-*` (the cap is 600). Base colors (`--dt-color-purple-600` and the rest) are left out:
       use-dialtone deprecates them. They stay in `bundle.css`. Values are resolved, and `oklch(from …)` gets its alpha.
       A reference to another picker color stays an alias. Order (`colorRank`): the README's common picks
       (`COMMON_PICKS`), then every other role token with Dialtone's description (a `usage` note), then role tokens
       without one (the rest of `CORE_COLORS` first), then the other families, charts last. The roles (`ROLES`) are
       foreground, surface, border, link, action, inputs, checkbox and brand, in that order; plain names come before
       variants within each. The common picks are printed in the README with their descriptions from the token
       source; the build fails if one has none.
     - Text style names: each `--dt-text-*` style is named by the class DtText itself renders for it
       (`d-text-body--md`), so the class the editor's Text style menu writes is DtText's own. The name comes from the
       primitives' render (below): the class DtText renders for each `variant`, tied to its style by the font token
       dialtone-css gives that class. The build fails if a text style has no such class, or a name isn't one DtText
       renders. Button and field styles keep their `dt-typography-*` names, and the README and section files use the
       new names wherever they name a `dt-text-*` class.
     - Text styles: `--dt-text-*` plus `--dt-typography-button-*` and `--dt-typography-inputs-*`. `components/bundle.css`
       gets one class per style, so `class="dt-text-body-md"` works on a canvas. The older body, headline, label, helper
       and code `--dt-typography-*` composites are deprecated, so they're left out.
     - Spacing, layout, radius, shadows, border widths, opacity.
   - `README.md`, the overview: stamped with commit, version and date. Claude reads the whole overview every time it
     uses the system, so it holds only the rules that change what Claude draws (components first with the layout line
     and the fold-back paragraph, layered frames, the Tweaks for states and open layers, hover and focus, color by role,
     space and type, the checklist) and an index of the section files with when to read each. The Tweaks section names
     a state's component (`stateParts`: EmptyState, Skeleton, Notice); the build fails if one has no card.
     Its color rules are generated by `lib/guidance.mjs` at the same commit: the use-dialtone Color rule, quoted, and the
     role sentences from the Color in product and Chart colors docs. The "Check before you finish" list comes from
     `lib/roles.mjs`, the same rules `role-check.mjs` runs.
   - Six section files beside it, the reference parts (`sectionDocs` in `generate.mjs`, in path order; Claude Design
     shows each `project/*.md` outside `components/` as a further section, at most 24, titled by its `#` heading):
     - `charts.md`: the chart palettes and rules (`lib/guidance.mjs`);
     - `component-tokens.md`: each component's tokens, read from its dialtone-css stylesheet;
     - `components.md`: each component's base class, modifiers and sample (`lib/components.mjs`), and the no-card list.
       The base is the component's own (`pickBase`, `baseProblem`): its class table's base, else the class named for
       it, else the first class in its markup that a dialtone-css component stylesheet defines, that is the page's own
       (from `<page>.less`, or extending `d-<page>`) and that no other page owns. None when nothing passes (Hovercard,
       Combobox multi-select);
     - `compose.md`: `templates/compose.md`, the three kinds of Dialpad screen, plus filters, views and counts, with
       the primitives' class map at its `{{primitives}}` line: DtStack, DtBox and DtText rendered in the browser (a
       pass of their own) at every value of the props `PRIMITIVES` in `generate.mjs` lists, each compared with a
       render with no props (`lib/primitives.mjs`). One line per prop: the class pattern, a value, the values it fits,
       the default and any value with its own class, plus one rendered example per primitive, which the overview's
       layout line quotes. The build fails if a value renders no class, a class isn't in `bundle.css`, or an example
       doesn't render;
     - `frames.md`: placing an open frame in a screen;
     - `utilities.md`: `templates/utilities.md`, how the utility names read.
   - `design-system.json` and the cover (`templates/cover.html`).
6. Checks names, caps (600 colors, 60 per family, 8 themes, 80 text styles), color grammar and aliases. It also checks:
   - that every token, class, text style and theme the README, a section file or the cover names exists;
   - that each section file opens with its one `#` heading, is in the README's index and stays under 200 KB, with at
     most 24 of them;
   - that every file the README or a section file names in backticks (`components/bundle.css`, `charts.md`) is one the
     system serves;
   - that the cover passes the role check.

## Role check

`node role-check.mjs <file or folder>…` flags role misuse in a design's HTML. A folder is searched for `.html` and
`.dc.html` files; `ds/` copies are skipped. Rules are in `lib/roles.mjs`; the README's "Check before you finish" list
is the same rules, numbered.

It flags:
- a color outside its role (buttons take only action tokens, fields only inputs tokens, checkboxes their own tokens plus
  the two inputs tokens Dialtone's checkbox uses, brand colors only in brand marks), and a color token on a size;
- base colors, as tokens or as utilities (`d-bgc-purple-100`);
- raw colors and sizes (0 isn't a size);
- raw type, and `font: var()` where a class belongs;
- physical left and right;
- deprecated or unknown tokens. The deprecated set comes from every source token's metadata (the root, base, dp theme
  and component token files), so the old size scale (negatives and percentages included), the `--dt-typography-*`
  composites other than button and inputs, and the badge's old success colors are caught.

Colors count wherever a design sets them: `style=""`, `<style>` rules, and SVG `fill` and `stroke` attributes (outside
Dialtone's own icon and illustration artwork, an `svg` with `d-icon` or `d-illustration`).

In the markup it also flags:
- hand-built controls: a `<button>` without `d-btn` or its component's own class (a utility like `d-p-200` isn't
  enough), a field without `d-input`, a checkbox without `d-checkbox`, a plain `<a>`;
- inline color, spacing or type on a Dialtone component;
- deprecated and legacy classes, from dialtone-css's own `less-deprecations.cjs` and `migration-metadata.cjs`, plus
  `d-stack8` and `d-flow8`;
- physical classes (`d-ml-*` → `d-mis-*`);
- unknown classes (an error on a control, a warning elsewhere);
- an artboard root without a text style;
- **stack-fit** (a warning): an inline `display: flex` element whose direction, gap, alignment and wrap Stack's classes
  can set, with the classes to use (`d-stack d-stack--row d-stack--gap-200`). What each Stack class sets is read from
  `bundle.css` at build (`stackDeclarations` in `lib/primitives.mjs`, into the role data's `stack`): `d-stack--row`
  also centers, so a plain flex row is `d-stack--row d-stack--align-stretch`. Not on controls, components, an element
  that's already `d-stack`, inline-flex, separate row and column gaps, a reversed direction whose `justify-content` is
  `flex-end`, `start` or `left` (Stack's classes pack those at the other end there), or a value Stack has no class for;
- **mounted-props** (an error) and **mounted-style** (a warning): an `x-import` of the system's namespace names a
  mounted component, and each attribute is one of its props at a listed value (an icon slot prop at an icon name, a
  boolean as `{{ true }}` or `{{ false }}`, a number 1 or more; a `{{ }}` hole isn't read; `class`, `class-name` and
  `className` pass as the className prop); an inline style on one is a warning. From the role data's `mounted`.
- **mount-fit** (a warning, canvas files only): a `d-stack`, `d-box`, `d-text` or `d-btn` element the mounted one
  renders the same (every class a default or a prop value, a tag `as` lists, no inline style but `max-lines`'s
  variable, and for Button its slots' markup), with the `x-import` to use. Not the artboard root, and not inside a
  component's own markup. The `x-import` is given only when it renders the same; otherwise the warning names why and
  gives none: a label with markup or a non-breaking space, a label wrapper with an attribute of its own (a `title`),
  an icon at another size than the mounted one draws, a
  Button without the `type` the mounted one sets, or a default the mounted one adds that would show. A missing
  default doesn't show when `bundle.css` styles it only inside another component (`withInert`), when it's a Stack
  class that sets what `.d-stack` already does on a Stack that isn't reversed, or when it's Box's border color with
  no border width (`SHOWS_BESIDE`).
- **fold-back** (a warning): the editor's properties panel writes inline styles, so a gap changed there lands as
  `style="gap: 12px"` over a `d-stack--gap-*` class. An inline `gap` on a `d-stack`, or `padding`, `padding-inline` or
  `padding-block` on a `d-box` (two-value padding is block and inline), names the class at the nearest stop (a tie
  takes the smaller) and the class of the same prop it replaces; a Stack's inline direction, alignment or wrap names
  the classes that set the Stack's whole layout (`d-stack--row` also centers). Only px or a `--dt-spacing-*` token.
  The stops are read at build (`foldStops` in `lib/primitives.mjs`, into the role data's `fold`): each class with the
  px of the spacing token its rule sets. A class is named only when it renders the same; otherwise the warning names
  why and names none: the same property twice in the style, a shorthand (`flex-flow`, `place-items`, `row-gap`) or a
  `--stack-*` or `--box-*` property in the same style, a reversed Stack (where `start` and `flex-start` differ), or a narrower Box padding class or
  declaration on the same sides (side and axis classes win over the padding class).

Inline styles count in any HTML, an exported design's body as much as an artboard. The exception is the place Dialtone
measured for an open layer or a runtime part (Floating UI's position, inset, margin and translate; the virtual
scroller; the multi-select's padding; Collapsible's width): `RUNTIME_INLINE` in `lib/roles.mjs`, and the exact
classes and style of every such element in Dialtone's rendered markup (`capturedStyles` in the role data).

**The role data** is `out/role-data.json`, from the same build as the bundle: the source commit, a hash of the rules
(`rulesVersion`), deprecated tokens and classes, component classes, every known class and the captured styles. The CLI
reads it by default (or `--role-data <file>`), prints the commit and rules it checked against, and stops with exit 2 if
the file is missing, incomplete or from another commit than the bundle. It exits 1 on errors.

- **Dialtone's own markup:** `node role-check.mjs --upstream out/project/components` must report 0 errors. The
  generator runs the same check on every card and fails the build on any finding. This is regression calibration, not
  independent proof: the checker and the cards come from the same build. The fixtures below are what show it catches
  what it should. `--upstream` lists the findings `lib/upstream.mjs` attributes to Dialtone's own markup, each with its
  reason, instead of counting them. Never use `--upstream` on a design.
- **Fixtures** (`fixtures/`, expected counts in `checks.mjs`):
  - `mounted.dc.html` mounts Box, Stack, Text and Button: listed values, a boolean hole, a passed-through
    `aria-label`, Icon and a className pass; a value Stack doesn't list, a prop Box doesn't have, a boolean written as
    a word, a component that isn't in the bundle, a tone Text doesn't list and an icon slot prop at a name that isn't
    an icon are 6 errors, and an inline style the 1 warning, pinned by line.
  - `mount-fit.dc.html` holds markup Stacks, Boxes, Texts and Buttons, some a mounted one renders the same and some
    it doesn't: 7 mount-fit warnings and no errors, pinned by line. `checks.mjs` expects a fixture with no errors to
    exit 0.
  - `fold-back.dc.html` has inline gap, padding and direction over Stack and Box classes: 8 fold-back warnings, and 6
    raw-size errors where the inline value is raw px, pinned by line.
  - `stack-fit.dc.html` holds inline flex containers. Eight are ones Stack's classes can set: a centered row with a
    gap, a column with a gap, a plain row, space between, a column at the start, a reversed row, a wrapping row and a
    bare column. Seven aren't: inline-flex, a raw gap, separate row and column gaps, a control, an element that's
    already `d-stack`, `last baseline`, and a component's own element. 1 error (the raw gap) and 8 stack-fit warnings,
    pinned by line.
  - `settings-artboard.dc.html`, a settings artboard that misuses roles throughout: 20 errors and 30 warnings (13 of
    them stack-fit: its rows are inline flex).
  - `markup-rules.dc.html` breaks each markup rule once: 9 errors and 3 warnings.
  - `bound-classes.dc.html` has classes its script computes (`class="{{saveClass}}"`), as an interactive artboard does.
    The check reads them from the script: the bound `d-btn` passes, a binding it can't read is skipped, and the bound
    legacy tab gives 3 errors (`d-tab`, `d-tab--selected`, and a button with no Dialtone button class).
  - `chart-marks.dc.html` is an HTML bar chart. Chart colors pass on the bars inside its `<figure>` (labelled by the
    chart's title) and the `role="img"` element in it, on the swatches of a list labelled "Legend", inside elements
    named `GRAPH: …` and `callsChart`, and in a `.trend-chart` rule. They fail on a panel outside the chart, on a card in
    the section the chart's title labels, on a photo's figure, on a `role="img"` status dot, on a BEM `__legend` part,
    inside `hero-graphic` and `isGraphical`, on `#configure-panel` and `.status svg` rules, as a text color inside the
    chart, and on a `dt-typography-*` element. 11 errors, pinned by line in `checks.mjs`. Chart context
    (`isChartRegion` and `chartSelector` in `lib/roles.mjs`): an element or ancestor whose class, id or `aria-label`
    names a chart, graph or legend as a whole word or camelCase part, or a `<figure>` or `role="img"` element whose
    `aria-labelledby` does; in a stylesheet, a chart-named class or id. The README's role rule and `charts.md` tell
    Claude to name a chart that way.
- **Where the docs don't match the Vue component:** `lib/components.mjs` holds the corrections, each with its reason.
  - `prepareTemplate()` adjusts an example before it is rendered. Avatars that load a docs-site image show initials, or
    are dropped, in examples that mix them with other avatars.
  - `CLASS_CORRECTIONS` replaces rows of a docs class table (`drop`, `add`) or patches one (`patch`). The generator
    fails if an "Applies to" names a class the system doesn't have.
  - `DEPRECATED_VALUES` (`lib/combos.mjs`) marks prop values the docs deprecate but the metadata doesn't
    (`kind="inverted"` on DtButton): "(deprecated)" in the API table, out of the class map's lines and the grids.
  - `LEGACY_CLASSES` marks classes for the role check that dialtone-css's own lists don't (`d-tab`, `d-tab--selected`).
  - `README_SAMPLES` gives a README line a short rendered sample; `COMPONENT_NOTES` adds a line to a component README.
  - Recheck these when a new Dialtone version changes those docs pages or components.
- **Where Dialtone's own markup is right and a rule would flag it** (`lib/roles.mjs`): inside `d-prose`, plain links
  and controls are what Prose styles; DtComboboxMultiSelect pads its own input past its chips (`OVERRIDE_RUNTIME`), and
  Dialtone's measured positions and sizes aren't raw sizes (`RUNTIME_INLINE`, captured styles).

## State frames

`lib/states.mjs` lists the layered components' recipes. Each renders twice, closed and open, in a frame of a fixed
size in layout tokens: Modal, Popover, Dropdown, Tooltip, Hovercard, Toast, Combobox, Combobox with popover, Combobox
multi-select, Datepicker (in a popover), Split button, Filter pill, Image viewer and Collapsible.

- Popover, Dropdown, Toast and Collapsible use the Combinator's presets that open them; the closed frame is the same
  preset with `open` off. The rest are written in `lib/states.mjs`. Split button and Combobox multi-select open with a
  click (`click`); their open props don't open them on mount.
- Each frame gets a freshly loaded page with the viewport at the frame's size. A layer teleported to the body moves
  into the frame at the same offsets. The card shows the first pair; the README holds every pair under "States (closed
  and open)", with the container (`position: relative; contain: paint` at the frame's size).
- **The check:** every open frame must show its `layer` selector and no closed frame may. The generator exits 1 with
  "state frame …" otherwise. A failure after a Dialtone release usually means a prop, slot or class was renamed: fix the
  recipe.
- **Not covered:** Select menu (native `<select>`; the operating system draws its open list) and Emoji picker (its
  emoji are images from a CDN, which a canvas can't load).

## API tables, class maps and grids

Each component README gets the Vue API and a class map, and a card can get a pairwise grid. All of it comes from the
Combinator's own code at the source commit, loaded by `render/combinator-lib.mjs` (the same loader `render/presets.mjs`
uses). Nothing drives the Combinator's UI.

- **Which components:** the ones a docs page's "Vue API" section names (`<component-vue-api component-name="…">`), so
  the Tabs README covers DtTabGroup, DtTabPanel and DtTab.
- **API table** (`render/combos.mjs`, sweep mode): props with their values and defaults, slots and events, from
  Dialtone's component metadata with defaults from the Vue components. Deprecated members are left out, as the
  Combinator hides them by default. A prop that only applies with a boolean parent says so ("only with `link`"). A value
  that only shows something with a slot another preset fills brings that slot along (`COMPANION_SLOTS`). Props that only
  pass classes to a part (`label-class`) are listed together under the table.
- **Class map:** the Combinator's `default` preset, then one prop value changed at a time (enumerated props and
  booleans). Both are rendered, layers teleported to the body included, and diffed (`lib/combos.mjs`): the classes each
  value adds or removes, on which element (`tag.class`), and the attributes it changes. The Combinator's rules apply; a
  value Dialtone rejects (its prop validator warns) is listed as rejected, with the warning. Box, Stack and Text, and the
  components the Combinator marks unsupported, get an API table only.
- **Grid:** the visual axes are the props whose values change classes on the component's own elements. The two main
  axes are the grid's rows and columns; each cell sets one value of each other axis (up to 4 axes), picked to cover the
  most pairs of values not covered yet, among the combinations the Combinator's rules allow. Caps (`lib/combos.mjs`): 6
  values per axis, 5 columns, about 1.8 KB of cell markup per grid. A grid whose cells hold more than 4 KB stays off the
  card; its cells still feed the README's "Combinations" (up to 8 cells within about 1 KB).
- **Order in a README:** classes, notes, Vue API, class map, states, docs examples, presets, combinations. The examples
  fill what the 64 KB cap leaves; the closing line names what was left out. Examples `README_LEAVE` leaves out by
  decision (Tabs' overflow examples) get a closing line of their own.

## Changing what's in it

- **Themes:** the `THEMES` array in `generate.mjs`. Claude Design allows 8. A theme's token files must be published in
  `dist/tokens/css`; add them to `TOKEN_FILES` in `lib/build-tokens.mjs`. `lib/build-css.mjs` maps `data-dt-mode` to the theme of the
  same name.
- **README wording:** the `readme` template in `generate.mjs`, and the generated section files beside it
  (`chartsDoc`, `componentTokensDoc`, `componentsDoc`, `framesDoc`). Keep in the overview only what changes what
  Claude draws; move reference detail to a section file and give it an index line in `sectionDocs` (its `when`). The
  checks fail on a token or class name that doesn't exist, in any of the files.
- **Hand-written section files:** `templates/compose.md` ("Compose a Dialpad screen": the app, settings and checkout
  layouts, and filters, views and counts) and `templates/utilities.md` ("Utility classes: how the names work"). Each
  opens with its one `#` heading. `lib/readme-sections.mjs` checks them against the built bundle: every class they
  name must exist, and `UTILITY_CLAIMS` must hold (what each class sets, `!important`, which forms don't exist). Edit a
  claim there when you edit the text.
- **Cover:** `templates/cover.html`. Every `var(--dt-…)` is checked.
- **Mounted components:** `MOUNTED` in `generate.mjs`: one line per component, with only its exceptions (`leave`,
  `with`, `samples`, `needs`). A component tried and left out stays out of the list.
- **Primitives' map:** `PRIMITIVES` in `generate.mjs`: per primitive, the props to render at every value and the example
  the overview quotes. The classes come from the renders; an example value must be one the prop's API lists.

## The scrub check

The system is generated for a private Claude Design account, from this public repo. `scrub.mjs` keeps private details
out of the package, its guide page and the system the build writes (`out/project`, `out/manifest.json`): local paths, `claude.ai` links, artifact and account
identifiers, email addresses (other than the team's and reserved `example.com`, `.org` and `.net` ones; encoded ones
too), private links and hosts (Atlassian, Google Docs and Drive, Slack, Glean, Notion, Figma, Loom, Granola, Meet,
Dialpad hosts other than the public ones) and credential formats (GitHub, npm, Google, Anthropic, Slack, AWS, PEM keys). A
finding prints the file, line and kind, never the matched text; a file whose name is itself a finding is shown by
number. The generator turns the email addresses in docs examples' sample data into `name@example.com` (`copyable()`).

- **At commit:** lint-staged runs it on staged files under the package, the guide page and the release workflow.
- **In CI:** the package's tests run it on the tree.
- **On the build:** `check` runs it on `out/project` and `out/manifest.json`.

Names can't be matched by a pattern. Keep a list of strings to refuse in a file outside the repo and pass it with
`--terms <file>` or `DIALTONE_SCRUB_TERMS=<file>`. Docs sample data (a name in a table example) can match a term; check
those hits against the source.

## If it breaks

- **A token file that isn't found:** Dialtone renamed or moved its published token CSS. Update `TOKEN_FILES` in
  `lib/build-tokens.mjs`, or the paths in `render/published.mjs`.
- **`npm pack` fails for @dialpad/dialtone@X:** that version isn't on npm yet (between a version bump and its
  publish), or the network is down. The release workflow waits for npm before it starts.
- **"the tarball's integrity … isn't the registry's …":** the bytes npm handed over aren't the ones the registry lists
  for that version (a corrupt cache or a tampered mirror). Don't work around it.
- **"… has files that aren't an earlier output of this generator":** `--out` points at a folder without the output
  marker. Pick another folder, or delete an output folder made before the marker existed.
- **Cap errors:** Dialtone added tokens. Trim a family, or drop deprecated tokens if the source marks them.
- **"use-dialtone has no Color rule", "docs heading not found" or "no token declarations for …":** the skill, the docs
  page or a component stylesheet changed shape. Update `lib/guidance.mjs` (`PATHS`, the headings, or `RECIPES`).
- **"cover breaks role rule …":** the cover uses a token outside its role. Fix `templates/cover.html`.
- **"components/<Name>/preview.html breaks role rule …":** a card trips a rule. Read which: a rule that's wrong for
  Dialtone (fix `lib/roles.mjs`), a defect in the copyable markup (fix `copyable()` or the recipe), or a Dialtone issue
  this system can't change (add it to `lib/upstream.mjs` with its reason, and route it to Dialtone).
- **"--dt-avatar-anchor-hue in … is "…", not a hue number" or "--dt-shell-base-color-accent in … is "…", not a
  color":** the published avatar hue token changed shape. The generator computes the hue from the accent only while the
  published value is `var(--dt-shell-base-color-accent)`, and steps aside once a release with dialtone #1783 publishes
  a number (`counts.workarounds.avatarAnchorHue` in `out/report.json` says which ran). Update the hue step near the top of
  `generate.mjs`.
- **"README section names …" or "the primer says …":** a Dialtone release renamed a utility or changed what it sets.
  Update `templates/compose.md` or `templates/utilities.md` and `UTILITY_CLAIMS` in `lib/readme-sections.mjs` to match
  dialtone-css.
- **"… isn't in the README's index" or "… must open with its one # heading":** a section file was added or renamed
  without its `sectionDocs` entry, or its text has a second top-level heading. Fix `sectionDocs` or the heading levels.
- **"… names <file>, which the system doesn't serve":** the README or a section file asks Claude to read or link a file
  the build doesn't write. Fix the wording, or write the file and add it to `servedFiles` in `generate.mjs`.
- **"coverage: the docs example … is gone" or "… the state pair … is gone":** a docs example or state pair the system had
  no longer reaches it (a docs edit, a filter, a preset that stops opening). Fix the cause, or add it to `coverage.json`'s
  `exclusions` with the reason, in the same change.
- **"coverage: the combinations grid on the … card is gone":** the card's grid outgrew `CARD_GRID_BYTES` and moved to
  the README only, or the component lost its visual axes. Look for markup that grew (whitespace or attributes the
  cleanup should drop), or add the card's title to `exclusions` with the reason.
- **"mounted …" from the generator:** a mounted component's render, union or runtime no longer matches Dialtone's.
  Read `report.json` `counts.mounted` for what each prop holds and leaves out; a new value usually needs nothing, and
  a changed root (a new wrapper, a slot moved) shows in the runtime check's message with the markup that differs.
- **"templates/compose.md: no mounted component takes …":** a span of props in compose.md names a prop or value the
  mounted components don't have. Fix the span.
- **"fold-back: … sets no spacing token in bundle.css":** a Stack gap or Box padding class no longer sets a
  `--dt-spacing-*` token. Read its rule in `bundle.css`; the fold-back stops can't be guessed.
- **"the state Tweak names …, which has no card":** EmptyState, Skeleton or Notice left the system. Pick another card
  for that state in `stateParts` in `generate.mjs`.
- **"primitives: …":** DtStack, DtBox or DtText changed a prop: one was renamed (`has no prop`), lists no values, renders
  no class, or renders a class `bundle.css` doesn't define. Update the prop lists or the example in `PRIMITIVES`.
- **"text style … has no DtText name" or "… isn't a class DtText renders":** DtText's variant classes no longer match
  the `--dt-text-*` styles one for one. Read the primitives' render in `report.json` (`counts.primitives`) for the
  classes DtText now emits.
- **"EXCLUDED_DOCS_PAGES names …, which isn't a docs page":** the page was renamed or removed. Drop the entry, or use the
  new name.
- **"… names …, which EXCLUDED_DOCS_PAGES leaves out":** a README line, section file or card mentions an excluded
  component. Drop the mention, or keep the component.
- **"the … note names …, which bundle.css doesn't define":** a `COMPONENT_NOTES` entry names a class dialtone-css no
  longer has. Update the note.
- **"class table: … which the system doesn't have":** a docs class table's "Applies to" names a class with no rule. Add
  a `patch` in `CLASS_CORRECTIONS`.
- **role-check exits 2:** the role data is missing or from another build than the bundle. Regenerate, or pass the
  matching `--role-data`.
- **host-check fails:** read `out/check/host.json`, and follow its row in "Build errors and what to do": a component
  that left the bundle (its cases in `host-check.mjs`, as that row says), a dialtone-css rule that stopped reaching a
  mounted item through the canvas's wrapper (`lib/host.mjs`), or a part that draws twice or not at all (`lib/mounted.mjs`).
- **theme-check fails:** read `out/check/theme.json`. The theme re-scoping in `lib/build-css.mjs` no longer reaches
  the checkbox, the switch or the tokens inside a nested `data-theme`.
- **test/browser/mounted.test.mjs fails:** compare the generated component with its Vue render for the failing
  combination. Check the component's `MOUNTED` entry, then the mode and slot handling in `lib/mounted.mjs`.
- **test/browser/render.test.mjs fails:** the render page stopped catching a warning, or one of the two kept warnings
  changed its wording. Read the failing assertion; fix the capture in `render/browser-page.js`, or the pattern in
  `NOT_FAILURES` (`render/browser-render.mjs`) when Dialtone reworded the warning. Never loosen the test.
- **A Less import that isn't found:** dialtone-css started inlining another package. Add it to `package.json` at the
  lockfile's version.
- **Fewer cards than before:** read `report.json` `counts.components` (`examplesFailed`, `presets.failed`). Each
  failure names its cause: `Failed to resolve component: <tag>` when a docs page needs a page-local component,
  `page script: <error>` when the page's script throws, `example script: <error>` when an example's own script does.
  The card comes back when its examples render.
- **"state frame …":** a layered component's recipe no longer opens it, or its layer class changed. See State frames.
- **A class map or grid is missing:** read `report.json` `counts.components.step3` (`notSwept`, `renderFailed`,
  `gridFailed`). The Combinator may have renamed its `default` preset or changed a rule; `render/combos.mjs` uses its
  `buildVariantState()`, `computeDisabledMembers()`, exclusion rules and `serializeExampleTemplate()`.
