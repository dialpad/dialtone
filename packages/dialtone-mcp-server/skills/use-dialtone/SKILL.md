---
name: use-dialtone
description: Use before building, fixing or restyling UI in an app that uses Dialtone (@dialpad/dialtone or @dialpad/dialtone-vue), even when the request never says "Dialtone", for example a page, form or component; spacing, layout, sizes, colors, typography, hover or dark-mode changes; matching a Figma design or screenshot; writing a style block, inline style, hex color or pixel value; or writing UI text such as a button label, heading, empty state, error or confirmation. Also use when asked which Dialtone component, token, utility class or icon fits. Also use when asked to set up Dialtone, or after upgrading it.
---

# Use Dialtone

## Look up before you write

Check the installed version first: `npm ls @dialpad/dialtone @dialpad/dialtone-vue` (or `pnpm why`, `yarn why`, or the installed package's `package.json`). Do this once, early, and reuse the answers: the version, which props and classes in the files you touch are deprecated, and the pixel value of each spacing stop (`search_tokens` for `spacing` with its continuations, the CLI `token --name=--dt-spacing-<stop> --values`, or the installed tokens file). Before `@dialpad/dialtone` 10 (`@dialpad/dialtone-vue` 4), DtBox and DtText do not exist and some values differ, so use only what lookups of the installed packages report.

Before choosing or changing Dialtone components, tokens, CSS utilities, icons or usage patterns, consult the available Dialtone lookup tools. Do not guess a component, prop, slot, event, token or class name.

With the Dialtone MCP server connected, use its tools this way (its connection instructions add detail):

- **You know the component:** call `get_component` directly and ask for the one field you need, such as `{ "component": "DtBox", "field": "padding" }`.
- **You don't know the name:** search first. Use `search_components` for components, `search_tokens` for tokens, `search_utility_classes` for utility classes and `search_icons` for icons. For guides and longer examples, use `search_documentation`, then `get_documentation` for the section you pick. Search results are summaries; read the selected component or section before relying on details.
- **Continuations:** follow one only when the item you need is not on the page you already have.
- **UI text:** before you write or change a heading, label, link, empty state, error or confirmation, call `search_documentation` for that kind of text (such as `button label` or `confirmation message`), read the guide section it returns with `get_documentation`, and follow it. With CLI-only access, use the CLI `docs` command for the same search, then `dialtone docs --id <id>` to read the section you pick. If the guide you get says buttons, menus or links use title case, your lookup data is older than the current guides. Use sentence case.

With CLI-only access, use the installed CLI from the application directory: start with `npm exec --no -- dialtone --help`, then the relevant command.

## Prefer what Dialtone already has

Pick the first of these that fits:

1. A component made for the job, which brings its behavior and semantics, such as `DtButton` instead of a styled `<button>`.
2. The primitives: `DtBox` for surface, padding, border, shadow and sizing; `DtStack` for direction, gap and alignment; `DtText` for typography. DtBox and DtText need `@dialpad/dialtone` 10 (`@dialpad/dialtone-vue` 4) or later.
3. Utility classes, for what the primitives do not cover: display, grid, flex children (grow, shrink, order, `align-self` on anything but `DtStack`, which has an `alignSelf` prop, and a basis such as `d-fl-basis-200` on anything but `DtBox`, which has a `flex-basis` prop), positioning outside `DtBox`, or one small adjustment.
4. Custom CSS, only when none of the above fit, and then with design tokens (`var(--dt-*)`), never raw colors, sizes or spacing. This order holds when you only restyle existing markup: add utility classes or swap in a primitive before writing a `<style>` block.

- **Primitive props:** don't put a utility class on a primitive for something it has a prop for: `DtStack` `gap` and `align` instead of gap classes such as `d-g-200` or `d-ai-*`, `DtText` `tone` instead of a `d-fc-*` class it has a value for, `DtBox` `padding` instead of padding utilities. Use `as` when the primitive supports the element you need.
- **App components:** before composing from `Dt*` components, check the app's own component list (a components index or manifest, the project's agent rules, its shared UI folder) and reuse a fitting component that is already built from Dialtone components and tokens. Don't reuse one with raw sizes or colors.

- **Color:** use semantic tokens such as `--dt-color-foreground-tertiary` or `--dt-color-surface-positive`. Base color tokens such as `--dt-color-purple-600` are deprecated: they don't follow brand or contrast modes. If no semantic token fits, ask a product designer before using a base color.
- **Text:** in Vue, use `DtText` with `variant` and `tone`, for example `<dt-text as="p" variant="body-sm" tone="tertiary">`. Outside Vue, use typography classes such as `d-text-body--md` or tokens such as `--dt-text-body-md`. Avoid pairing separate font-size and line-height classes.
- **Direction:** use logical properties and classes (`padding-inline-end`, `d-pie-*`), not left and right. `d-ml-100` is a deprecated physical alias of `d-mis-100` (the same rule), and older installs list both unmarked; pick the logical name. For `d-ji-*` and `d-js-*` left and right, choose `-start` or `-end` by the edge you mean. The same goes for icon slots in `@dialpad/dialtone` 10 (`@dialpad/dialtone-vue` 4) or later: DtButton's `#icon` slot is deprecated (lookup data from older installs and older CLI versions don't mark it); use `#startIcon` or `#endIcon` (or `#blockStartIcon` and `#blockEndIcon`). Earlier stable releases have only `#icon`.
- **Spacing and size:** gaps, padding and margins use `--dt-spacing-*` (or DtStack `gap`, DtBox `padding`); heights and sizes use `--dt-layout-*`; borders and radii use `--dt-size-border-*` and `--dt-size-radius-*`. The older `--dt-space-*` tokens, numeric `--dt-size-*` tokens, pixel-named classes such as `d-ml8` or `d-h32`, and numbered stack and flow classes such as `d-stack8` and `d-flow8` (use DtStack `gap`, with `direction="row"` for `d-flow`) are deprecated. When you replace them, set DtStack `wrap` if the old layout wrapped (a row DtStack does not wrap by default), and for gaps above 64px, which have no `gap` stop, use the nearest stop and say which you chose, or keep the exact gap with custom CSS on the parent when it is required. Existing code and the installed CSS still use them, so look a name up before copying it from nearby code; lookup data from installs before `@dialpad/dialtone` 10.16 (`@dialpad/dialtone-css` 9.9) doesn't flag the numbered stack and flow classes.
- **Design values:** when a mock gives a raw value (16px padding, a 32px height, a hex color), look up the stop or token that equals it, for example `search_tokens` with `spacing 16px`. A stop number is not a pixel count: DtBox `padding="200"` is 16px, `"400"` is 32px and `"500"` is 40px. The older numeric size names use a different scale (their `500` was 16px), so take each spacing stop's pixels from the environment read, never from the number or an old name. If none equals it, use the nearest stop and say which you chose. A color with no matching semantic token goes to a product designer, as above.

## Read results carefully

- **No match:** an empty search is not proof the name does not exist. The `dialtone://client-rules` resource has search tips. Try the exact name, or search again by token family, CSS property or value (`foreground`, `surface`, `spacing 16px`, `32px`, `radius`) instead of a description. Broad searches hide most deprecated items, so a name from existing code can look missing. Check the selected projection when a field is missing, and verify the answer against the installed package. Use only a name you can confirm; never use a near miss.
- **Descriptions:** read a prop's description, not only its values. Some props only work together.
- **Deprecated:** use the replacement the result names, in its logical form. For example, if a result points to the deprecated physical class `d-ml-100`, use the logical `d-mis-100`. If a deprecated result names no replacement, look up the current family and verify the name before using it.
- **Bundled data:** when a result starts with `Bundled data:` or its source says `bundled`, say once in your summary that results come from bundled data and may differ from the installed version. Prefer lookups that read the installed packages: the CLI run from the app, or the MCP server started from the app with `--installed`, or with `DIALTONE_PROJECT_ROOT` set to the app. That setting wins over `--installed`, so check that the installed package a result names belongs to the app you're changing. Documentation and examples are always bundled; check them against the installed version.

## Mistakes that give no error

None of these mistakes throws an error, and production is silent. Development shows at most a console warning or note. Check each one:

- **Unregistered directives:** some components use a Dialtone directive they look up by name, so it does nothing until the app installs it once with `app.use()`, even when the components are registered. Install `DtFocustrapDirective` for DtModal, DtImageViewer, DtBanner with `important`, DtHovercard, and DtPopover when `modal` (on by default) or `focustrap` is on, which includes DtDropdown and the DtFilterPill and DtSplitButton menus; without it, Tab can move focus out of them. Install `DtScrollbarDirective` for DtBox `scrollbar` and DtTabGroup `overflow="scroll"`, or the native scrollbar shows; the scrollbar also needs `overlayscrollbars/overlayscrollbars.css` imported (if the package manager doesn't hoist Dialtone's dependencies, add `overlayscrollbars` at the version Dialtone uses). The same setup gives DtInput textareas the Dialtone scrollbar; without it they keep the native one, which is fine unless the task asks for Dialtone's. Install `DtTooltipDirective` for the DtFilterPill and DtSplitButton tooltip props, or those tooltips never show. Import the directives from the same package as the components.
- **Layout stops are not spacing stops:** the same stop number gives different pixels. `--dt-spacing-550` and DtBox `padding="550"` are 44px; `--dt-layout-550` and DtBox `inline-size="550"` are 352px. DtStack `gap` and DtBox padding take spacing stops; DtBox `inline-size`, `block-size`, their `min-` and `max-` forms, and `flex-basis` take layout stops. `flex-basis` also takes `auto`, but no percentages. Pick the stop from the table below, not from the number.
- **Flex shorthands reset the basis:** `d-fl1`, `d-fl-none` and the other `flex` shorthand classes set `flex-basis` too, so they override DtBox `flex-basis`. To let a box grow around its basis, add `d-fl-grow1`; to stop it shrinking, add `d-fl-shrink0`.
- **`critical`, not `error`:** DtNotice, DtBanner and DtToast have no `error` kind. `kind="error"` renders with no kind color or icon; use `kind="critical"`.
- **`headerText`, not `title`:** DtNotice, DtBanner and DtToast take their heading as `headerText` (or the `header` slot). With `title`, no heading renders.
- **Tokens need the theme:** `@dialpad/dialtone/css` doesn't include the theme tokens, such as `--dt-spacing-*` and `--dt-color-foreground-*`, so without them those `var(--dt-*)` values are empty. Load them with `initDialtoneTheme` from `@dialpad/dialtone/themes/config` (`@dialpad/dialtone-tokens/themes/config` on the separate packages), or import `@dialpad/dialtone/css-default-theme` instead of `@dialpad/dialtone/css`. A token read in script (for example with `getComputedStyle`) is an empty string, with no error, until the theme is applied; read it only after `initDialtoneTheme` has run. `initDialtoneTheme` loads the tokens before it returns, but with `{ layers: false }` the core tokens, such as `--dt-spacing-*`, load after it returns; use `initDialtoneThemeNoLayers` from `themes/config-no-layers` when you need them at once.
- **Trimmed CSS:** components add classes at runtime, such as the `d-stack--gap-*` and `d-box--is-*` modifier classes, and Dialtone's stylesheet also styles classes and attributes its libraries and modes add, such as `os-scrollbar-handle` and `[data-dt-mode]`, none of which appear in your source. PurgeCSS, or a single-file build that keeps only the rules it finds in your source, drops them, and PurgeCSS's default extractor also drops variant classes such as `fv:d-bc-accent` that you do write. A `d-` safelist isn't enough: keep Dialtone's stylesheet, and the `overlayscrollbars` one if you import it, out of the trimming and trim only your own styles. Check the page in a browser after any trimming.
- **Not released yet:** a prop or value in Dialtone's repository (its default branch is `staging`) may not be in a published release, and a prop the installed component doesn't have gives no error. If lookups of the installed packages don't find it, don't build around it: use what is installed and say what is missing.

Pixel values in `@dialpad/dialtone` 10 (`@dialpad/dialtone-vue` 4); earlier versions differ, so confirm with a lookup:

| Stop | Spacing | Layout |
| --- | --- | --- |
| 25 | 2px | 16px |
| 50 | 4px | 32px |
| 75 | 6px | 48px |
| 100 | 8px | 64px |
| 125 | 10px | 80px |
| 150 | 12px | 96px |
| 175 | 14px | 112px |
| 200 | 16px | 128px |
| 250 | 20px | 160px |
| 300 | 24px | 192px |
| 350 | 28px | 224px |
| 400 | 32px | 256px |
| 450 | 36px | 288px |
| 500 | 40px | 320px |
| 525 | 42px | none |
| 550 | 44px | 352px |
| 600 | 48px | 384px |
| 650 | 52px | 416px |
| 700 | 56px | 448px |
| 750 | 60px | 480px |
| 800 | 64px | 512px |

Spacing also has `0` and `1` (1px). Layout also has `0`, continues in steps of 50 (32px) up to `1600` (1024px), has fixed stops `1px`, `2px`, `8px`, `20px` and `24px`, and has percent stops such as `--dt-layout-50-percent` (DtBox `50p`).

## Check your result

- Imports match what the project installs (check `package.json`): `@dialpad/dialtone/vue` for an app on `@dialpad/dialtone` (`/vue3` before 9.173), `@dialpad/dialtone-vue` for an app on that package. Match the import to the app's installed package and exports; a bundled hint may name the other one. If the project has its own import rule, follow it.
- You restyled no Dialtone component from outside: no selectors that reach into its internal `d-*` classes (for example with `:deep()`), no `!important` to beat it, no inline `style` for spacing, color or type. If its props, slots or variants can't do what you need, say so instead of overriding it.
- Any custom CSS uses tokens, and your summary says why no component, primitive or utility fit. A large layout is where custom CSS creeps in: don't write CSS for flex-child sizing, display, grid or positioning when a primitive prop or utility class already does it; replace it, or name why not.
- Check the CSS in your diff (`<style>` blocks, `.css`, `.less` and `.scss` files, `style` bindings) for raw `px`, `rem` or `em` sizes and hex, `rgb()`, `hsl()` or `oklch()` colors. Replace each with a primitive prop, a utility or a token, and list any that remain, with the reason, in your summary.
- Where the project enables the Dialtone ESLint and Stylelint rules, they report nothing new in the files you changed, warnings included.
- End your summary with a short basis: the installed Dialtone version, the option from the list above you used for each need (component, app component, primitive, utility or custom CSS), and any custom CSS left, with its reason.

## Keep the setup current

Never run `setup`, a refresh or a package update without a yes in this conversation. Offer once, at the end of the task, and drop it after a no. Being asked to set Dialtone up is a yes.

- When the Dialtone server says setup is missing or out of date, offer what it names. Setup's lookup approvals cover everyone who trusts the folder.
- To set Dialtone up, run `npx -y @dialpad/dialtone-mcp-server@latest setup` at the repository root. For an app in a subfolder add `--app <app folder>`.
- In Codex, run `setup` outside the sandbox from the first try. A first run in the sandbox stops and changes nothing.
- After upgrading Dialtone in a set-up repo: run `node .dialtone/mcp-server.mjs --check` at the repository root, which changes nothing. If it reports stale files, offer `node .dialtone/mcp-server.mjs --setup`. If it says the server is older than Dialtone, offer to update `@dialpad/dialtone-mcp-server` and `@dialpad/dialtone-cli` first, then `--setup`.

## When lookup is unavailable

If the lookup tools are unavailable or fail, say so. Use the project's existing guidance and the public Dialtone documentation at <https://dialtone.dialpad.com>, mark details you could not verify, and do not invent Dialtone APIs or claim a lookup succeeded.
