---
name: style-work
description: Use when work in the Dialtone repo needs a style value or a new style primitive. Covers choosing a token or utility class for a component, story or Less file (a size, height, spacing, gap, color, radius, shadow or type value, for example "make the badge 20px tall", "space this list", "add a hover color"), adding or changing a CSS utility class (d-*) or a design token (--dt-*), and checking whether a class or token already exists.
---

# Dialtone Style Work

## Goal

Add as little CSS as possible. Reuse a component or primitive first, then an existing class or token; build a new one only when the search finds nothing close.

## Trigger

- Editing `packages/dialtone-css/lib/build/less/**`, `packages/dialtone-css/postcss/constants.cjs` or `dialtone-generators.cjs`.
- Editing `packages/dialtone-tokens/tokens/**`.
- A component needs a size, space, color or radius value and no class or token is named yet.

## Required Context

- `.agents/resources/rules/css-utilities.md`
- `.agents/resources/rules/design-tokens.md`

Each workflow step names the other files it needs.

## Constraints

- Search first; do not add a second class or token with the same output.
- A CSS value that a design token covers (color, spacing, size, radius, shadow, type) is a `var(--dt-*)` token, never a raw value; CSS keywords such as `flex` or `none` stay as they are. In CSS, colors are semantic tokens. A base palette token is only for a variant named after its stop (DtBadge `decorate-black-400`), never a fallback when no semantic token seems to fit. In token JSON, base tokens hold literal values (colors in `oklch()`) or a formula on a base unit (`spacing.125` is `{spacing.base} * 1.25`; keep the formula when you add a stop), semantic tokens may reference a palette stop (`{color.black.900}`), and component tokens reference semantic tokens, or a palette stop only when the value is tied to that stop and no semantic token fits (presence and badge colors do this).
- A value that sets a component's height or size uses `--dt-layout-*`, with `calc()` where there is no exact stop. Spacing tokens (`--dt-spacing-*`) are for gaps, padding and margins. `--dt-space-*` and numeric `--dt-size-*` (such as `--dt-size-400`) are deprecated, even where nearby code still uses them; `--dt-size-border-*` and `--dt-size-radius-*` are current. For a deprecated token, `dialtone token --name=<token>` and the lint messages name its replacement for each context, from the token's generated deprecation record. Review lesson: a badge used `--dt-spacing-*` for line-height, and the maintainer asked for `--dt-layout-*` because that line-height sets the badge's overall height. For text, line-height comes from a composed text style (`--dt-text-*` through `font`) or a `--dt-font-line-height-*` token.
- Keep the change scoped to the requested class or token.
- Code is the source of truth for tokens. `pnpm sync:variables` in `packages/dialtone-tokens` pushes them to Figma and is a separate step the user asks for.

## Workflow

### 1. Does It Already Exist?

1. Should a component or primitive own this? A prop or variant on the owning component, or on DtBox, DtStack or DtText, beats a new utility; an existing utility beats a new token. Check with `search_components` / `get_component`, or the component source if lookup is unavailable.
2. Dialtone MCP `search_utility_classes` and `search_tokens`, or the `dialtone` CLI (see `dialtone-lookup.md`).
3. The generated-class stops in `packages/dialtone-css/postcss/constants.cjs`, the Less sources in `packages/dialtone-css/lib/build/less/`, and the token sources in `packages/dialtone-tokens/tokens/`.

If the MCP and CLI are unavailable, grep `constants.cjs`, the Less and the token JSON instead, and say in the result which search ran. If something close exists, use it or ask whether to extend it.

Prefer a semantic token over a base one (Constraints).

### 2. Naming

- Logical names: `logical-naming.md`.
- Match the numeric scale the neighbors use: read two or three siblings, for classes in `constants.cjs`, for tokens in the same JSON file (`spacing.400`, `--dt-spacing-400`). Do not add a new scale step when one is near. If the neighbors use a deprecated family (some component tokens still reference `{size.500}`), follow the current family instead.

### 3. Build It

Utilities (`css-utilities.md`). Most padding, margin, gap, sizing, position, color, border and grid classes are generated, not written in Less. Token-stop classes (`d-p-100`, `d-h-25`, `d-bar-400`) come from `SPACING_STOPS`, `LAYOUT_STOPS` and `RADIUS_STOPS` in `constants.cjs` through `dialtone-generators.cjs`; `d-p-100` is in no Less file. The pixel-keyed maps (`PADDING_SIZES_SPACING`, `MARGIN_SIZES_SPACING`, `WIDTH_HEIGHTS_*` and the like) generate legacy names such as `d-p8`, which lookup marks deprecated: never add a stop to them. The sizing maps' `0` entry also emits `d-{h,w,hmn,hmx,wmn,wmx}-0`, the current zero classes.

- A new scale class means adding the stop to `constants.cjs`. Each generated stop reads a token, and without it the class has no value: a `SPACING_STOPS` stop needs `spacing.<stop>` and `spacing.<stop>-negative`, a `LAYOUT_STOPS` stop needs `layout.<stop>`, and a `RADIUS_STOPS` stop needs `size.radius.<stop>`, all in `tokens/base/default.json`. For any other scale, grep `dialtone-generators.cjs` for the `var(--dt-*)` it emits and add that token. Every `RADIUS_STOPS` entry also emits a legacy selector from its `legacyPx`, so a stop without one emits `.d-barundefined`: keep the existing aliases, and for a new stop change the generator to skip a missing `legacyPx` rather than invent a legacy name. Write hand-made Less only for a one-off class, in the existing file for that CSS property.
- Color utilities are generated as OKLCH relative colors; read `dialtone-generators.cjs` before debugging their output.
- Responsive variants (`sm:` … `xl:`) are generated in consuming apps by `postcss-responsive-variations` from the app's own class list: `sm:d-d-flex` exists only if the app's config matches `.d-d-flex`. dialtone-css does not configure them; a new utility needs no responsive work here.
- Specificity: `.agents/skills/pr-prep/references/specialists/css.md`.

Tokens (`design-tokens.md`):

- Base values go in `tokens/base/` (`default.json`, with palettes in `material/` and `refs/`; `spacing.base` is in `tokens/root.json`). Semantic tokens live in `tokens/theme/dp/` (`default`, `dark`, `high-contrast`, `high-contrast-dark`); the other folders under `tokens/theme/` are further themes. Component tokens go in `tokens/components/<component>/`.
- A new semantic token goes in `tokens/theme/dp/default.json`, then check dark mode and high contrast: add the `dp/dark.json` override and the high-contrast pair wherever the value differs. The other theme folders are small brand overrides layered on dp: touch one only when that brand needs a different value.
- Dark values: palette and shadow tokens go in `tokens/base/dark.json` (it only holds `color` and `shadow`); semantic tokens go in `tokens/theme/<theme>/dark.json`.
- References use the source keys: `{color.black.900}`, `{spacing.base}`, `{layout.base}`. No circular or missing references.
- Leave `tokens/$metadata.json` build order alone unless you have read the dependency chain.

### 4. Checks

Take the commands from `validation.md`, and read its Writes section first. Builds write only git-ignored output unless noted below.

- Utilities: `pnpm nx run dialtone-css:build` (writes `themes`, because it depends on `dialtone-tokens:build`, which runs `git clean -fx themes/`). The built CSS contains the class.
- Tokens: `pnpm nx run dialtone-tokens:build` (also writes `themes`). `dist/css/tokens-dp-light.css` contains the token, and `tokens-dp-dark.css` (or `[data-dt-mode="dark"]` in the layered build) has the dark value where you added one.
- Mobile outputs, all git-ignored: grep for the token in `packages/dialtone-tokens/dist/android/res/values/`, `dist/android/java/` and `dist/ios/tokens-*.swift`. `dist_ios/Sources` is written only by `pnpm nx run dialtone-tokens:build:ios`.
- Docs JSON: `dialtone-css:build` writes `packages/dialtone-css/lib/dist/dialtone-docs.json` (utilities) and `tokens-docs.json` (the token data MCP and CLI read). `dialtone-tokens:build` alone does not refresh `tokens-docs.json`. `packages/dialtone-tokens/dist/doc.json` is the tokens package's own docs.
- Lookup: `dialtone-query-core` bundles those JSON files at build time and the MCP server bundles query-core. Build with `pnpm nx run-many -t build -p dialtone-cli dialtone-mcp-server`, which also writes `themes` and `keywords` (tracked `packages/dialtone-icons/src/keywords-*.json`; check `git status`). Restart the session, then `search_utility_classes` or `search_tokens` finds the name. The rebuilt `dialtone` CLI needs no restart; check its reported source, since it can read installed data instead of the fresh build.
- Docs data: after changing token sources or the generator constants, run `pnpm nx run dialtone-documentation:generate-token-data` and commit any changed files under `apps/dialtone-documentation/docs/_data/`. CI compares them with a fresh regeneration.

## Done When

- The search step found nothing close, or the reuse is recorded.
- If you added a class or token: it is in the build output, `tokens-docs.json` or `dialtone-docs.json`, and the CLI or MCP lookup. When neither lookup is available, the build output and a grep of the docs JSON count, and the result says the lookup did not run. State-prefixed classes (`h:`, `f:`, `fv:`, as in `fv:d-fc-primary`) ship in the CSS without a catalog entry: check them in the built CSS, and use the keyboard for a focus variant.
- If you added or changed a token: it has a dark value where it differs, and it shows up in each mobile output whose filters emit it. Both skip `linear-gradient` tokens and reference-only sets (such as `material.*` in `tokens/base/refs/`; check the emitted tokens that reference them), and Android also skips shadow and negative tokens (filters in `build-sd-transforms.js`).
- If you changed token sources or `constants.cjs`: regenerated docs data is committed.

## Verification

- Commands from `validation.md` for the changed path.
- Focused lint and tests listed there for `packages/dialtone-css/**` or `packages/dialtone-tokens/**`.

## References

- `.agents/resources/rules/css-utilities.md`
- `.agents/resources/rules/design-tokens.md`
- `.agents/resources/rules/logical-naming.md`
- `.agents/resources/dialtone-lookup.md`
- `.agents/resources/validation.md`
- `.agents/skills/pr-prep/references/specialists/css.md`
