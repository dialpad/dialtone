---
paths:
  - "packages/dialtone-icons/**"
---

# Icons Package Rules

## Source SVG Location

Source SVGs live in `packages/dialtone-icons/src/svg/icons/<category>/`. The 15 categories are: alerts, arrows, brand, brand-full-color, communication, controls, data, devices, editing, general, os, people, places, time, weather.

Standard icons use `12x12` viewBox. Full-color gradient icons in `brand-full-color/` may use `24x24`.

## SVG Preparation (Figma Export Cleanup)

Always source from the Figma component's **12px size** (size 100).

**Note:** Icons in the `brand-full-color` category are exempt from the cleanup rules below. They keep solid brand hex colors (e.g., `#5059C9`), gradients, and other attributes as exported, but the black fills listed below still become `currentColor`, as in `brand-full-color/x-brand.svg`.

### Fill color normalization

The build pipeline only replaces these fill values with `currentColor`: `black`, `#000`, `#000000`, `#0D0C0F`, `#222`, `#222222`. Figma commonly exports `fill="#1C1C1C"` or other near-black hex values that will NOT be converted, causing icons to render as hardcoded colors instead of inheriting CSS color. **Normalize any non-standard dark fill to `fill="black"`.**

### Fill-based only (no strokes)

Icons must use fills, not strokes. In Figma, run **"Outline Stroke"** before exporting to convert strokes to filled paths. Confirm no undesirable mangling occurred.

### Remove no-op clipPath wrappers

Figma adds `<g clip-path="url(#...)">` with a `<clipPath><rect width="12" height="12">` when "Clip content" is enabled on the frame. This clips to the full viewBox — a no-op. Strip the `<g>` wrapper, the `<defs>`, and the `<clipPath>`. This also avoids unnecessary `uniqueID` handling in the generated Vue component.

### Consider combining path elements

If multiple `<path>` elements share all attributes (fill, fill-rule, clip-rule, opacity, transform, etc.), consider combining them into a single `<path>` by concatenating their `d` values (space-separated). Do not combine paths that differ in any attribute beyond `d`.

### Required SVG attributes

The root `<svg>` must have: `width`, `height`, `viewBox`, `fill="none"`, `xmlns="http://www.w3.org/2000/svg"`.

## Build Pipeline

The gulp build (`gulpfile.cjs`) first checks every icon with `icon-checks.cjs` (see Icon Checks below) and stops before cleaning or writing any output if a check fails. It then transforms source SVGs:

1. Strips every `fill="none"` attribute, on any element, not only `<svg>`
2. Replaces recognized fill colors with `fill="currentColor"`
3. Strips `width` and `height` from `<svg>` tag
4. Injects accessibility attributes: `aria-hidden`, `focusable`, `role`, `data-name`, `class`
5. Optimizes via svgmin (multipass)
6. Flattens category directories in dist output

Then `transformSVGtoVue.cjs` wraps processed SVGs into Vue components, adding `uniqueID` prefixing for gradient/clipPath IDs (SSR safety).

Build command: `pnpm nx run dialtone-icons:build`

## Generated Files (Never Edit Manually)

- `dist/svg/icons/*.svg` — processed SVGs
- `src/icons/*.vue` — Vue component sources
- `vue3/dist/`, `vue2/dist/` — compiled Vue 2/3 components
- `dist/icons.js` — icon name list
- `index.js` — barrel exports

Icon sizing uses the numeric scale: `100`, `200`, `300`, `400`, `500`, `600`, `700`, `800`.

## Keywords

Each icon needs keywords in `src/keywords-icons.json` for discoverability. Structure:

```json
{
  "categories": {
    "<category>": {
      "<icon-name>": ["keyword1", "keyword2"]
    }
  }
}
```

Each keyword is one lowercase term (phrases with single spaces are fine; no hyphens, capitals or punctuation), appears once per icon, and is not the icon's name or a run of words from it. An empty list is allowed. The build enforces these.

## Icon Checks

The build fails, naming the file, when:

- a standard icon uses a stroke, an element outside `svg g path circle ellipse rect polygon polyline line defs clipPath`, an attribute outside the supported fill-only set (`style`, `color` and `opacity` included), or `fill="none"` below the root `<svg>`;
- a built standard icon has no filled shape, or a shape whose fill doesn't resolve to `currentColor`;
- an SVG isn't at `src/svg/icons/<category>/<name>.svg` with a kebab-case name, lacks a keyword entry, or an entry lacks its SVG;
- two icons share a name or generated export name;
- a keyword breaks the rules above.

It can't detect blank geometry (zero-area paths, paths outside the viewBox, fully clipped shapes) or off-centre glyphs; check those on the docs icon page. Unit tests: `pnpm nx run dialtone-icons:test`.

## Verification

After adding or updating icons:

1. Run `pnpm nx run dialtone-icons:build`
2. Check dist SVGs: gradient icons preserve gradients (the build already checks mono icons resolve to `currentColor`)
3. Spot-check a generated `.vue` file in `src/icons/`
4. Validate rendering at `http://localhost:4000/design/icons/`
