# Design Token Rules

Apply to `packages/dialtone-tokens/**`.

## Hierarchy

- Base tokens define primitive values.
- Semantic tokens express purpose.
- Component tokens reference semantic tokens. They reference a palette stop only when the value is tied to that stop and no semantic token fits (presence and badge colors do this).
- References point from `root`, through `tokens/base/` and `tokens/theme/`, to `tokens/components/<name>/`. The build order is `tokenSetOrder` in `tokens/$metadata.json`; do not change it without understanding the dependency chain.

## Naming And Themes

- Token names are camelCase with a category prefix and produce CSS custom properties, for example `--dt-color-foreground-primary` and `--dt-spacing-100`.
- Base colors use `oklch(L C H)`. The `-h`, `-s`, `-l`, `-hsl` and `-hsla` variables no longer exist; do not reference them.
- Chromatic `color.*` palettes use 12 stops: 50, 100, 200 to 900 in hundreds, 950 and 1000. `color.black` and the `material.*` palettes in `tokens/base/refs/` keep 50-step stops (50 to 1000); `color.black` references them, for example `{material.sandstone.250}`, and theme files reference `color.black`, for example `{color.black.750}`.
- Current families include `dtColor*`, `dtSpacing*`, `dtLayout*`, `dtFont*`, `dtShadow*`, `dtSizeBorder*`, `dtSizeRadius*` and `dtOpacity*`. `dtSpace*` and numeric `dtSize*` are deprecated.
- Deprecation records (`$extensions.dt.deprecation`, and the `$deprecated` text of size and space tokens) are written by `node scripts/generate-migration-guidance.mjs` and checked by `scripts/tests/token-deprecations.test.mjs`. Don't edit them by hand; see "Deprecating a Token" in `packages/dialtone-docs/src/content/development/development-design-tokens.md`.
- New color/theme tokens need light and dark coverage for supported themes. A value in `dark.json` overrides the one in `default.json`, so check dark mode and add a `dark.json` override, with the matching dark palette reference, wherever the dark value differs.

## References

- Token references use curly-brace syntax such as `{color.black.900}`, `{spacing.base}` or `{layout.base}`:

  ```json
  {
    "color": {
      "foreground": {
        "primary": { "value": "{color.black.900}", "type": "color" }
      }
    }
  }
  ```

- Check that every reference resolves, none is circular, and dark mode references point to valid dark-mode base values.

## Verification

- Build tokens after token source changes: `pnpm nx run dialtone-tokens:build`.
- Check generated CSS, docs JSON and platform outputs when token changes affect shipped packages.
- Use the Dialtone MCP `search_tokens` tool to check for duplicates and that the token is discoverable.
- Do not push token edits to Figma by hand: merging to `staging` syncs the main Figma file (`.github/workflows/sync-variables-to-figma.yml`), and a `/sync-tokens` comment on the PR syncs a preview file. Locally, after a tokens build, `pnpm sync:variables:check` (in `packages/dialtone-tokens`) compares resolved values with the built CSS without Figma access. Code is the source of truth: `sync:figma-to-tokens` still exists and pulls Figma variables back into the repo, but it is a migration tool, not authoritative. Do not run both directions.
