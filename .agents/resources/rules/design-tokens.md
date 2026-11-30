# Design Token Rules

Apply to `packages/dialtone-tokens/**`.

## Hierarchy

- Base tokens define primitive values.
- Semantic tokens express purpose.
- Component tokens reference semantic tokens. They reference a palette stop only when the value is tied to that stop and no semantic token fits (presence and badge colors do this).

## Naming And Themes

- Base colors use `oklch(L C H)`. The `-h`, `-s`, `-l`, `-hsl` and `-hsla` variables no longer exist; do not reference them.
- Chromatic `color.*` palettes use 12 stops: 50, 100, 200 to 900 in hundreds, 950 and 1000. `color.black` and the `material.*` palettes in `tokens/base/refs/` keep 50-step stops (50 to 1000); `color.black` references them, for example `{material.sandstone.250}`.
- Current families include `dtColor*`, `dtSpacing*`, `dtLayout*`, `dtFont*`, `dtShadow*`, `dtSizeBorder*`, `dtSizeRadius*` and `dtOpacity*`. `dtSpace*` and numeric `dtSize*` are deprecated.
- New color/theme tokens need light and dark coverage for supported themes: check dark mode and add a `dark.json` override wherever the dark value differs.
- Do not modify token build order without understanding `$metadata.json`.

## References

- Token references use curly-brace syntax such as `{color.black.900}`, `{spacing.base}` or `{layout.base}`.
- Check for circular or missing references.

## Verification

- Build tokens after token source changes.
- Check generated CSS and platform outputs when token changes affect shipped packages.
