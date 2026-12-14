# Contributing

Thanks for your interest in contributing to Dialtone Icons! Please take a moment to review this document before submitting a pull request.

## Overview

### What is Dialtone Icons?

Dialtone Icons is an icon repository which serves to store, pre-process and ship icons
to use either on [Dialtone-vue icon]
or standalone as SVG files.

[Check the Icon catalog.](https://dialtone.dialpad.com/design/icons/)

## Adding an icon

- In the [Icons Figma file] select and export each icon as SVG.
- Place the exported SVG file(s) in the appropriate folder category inside `./src/svg/`
- Add the name and keywords in the `keywords-icons.json` file. Add the keywords array as the value. e.g:

```js
{
  "categories": {
    "arrows": {
      "arrow-left": ["back", "previous", "direction"],
      // ...
    }
    // ...
  }
}
```

- Run `nx run dialtone-icons:build`
- Add, commit and push your changes.
- Open a pull request.
- Once approved it can be merged into staging and will go out in the next release.

[Learn more on How to craft an icon.](https://dialtone.dialpad.com/design/icons/#crafting-an-icon)

> **Claude Code and Codex users:** The `icon-work` skill checks the SVG, keywords and build for you. Ask it to add or update an icon.

## SVG Preparation

Figma exports require cleanup before committing. These steps apply to **standard icons** (all categories except `brand-full-color`). Icons in `brand-full-color` keep their brand hex colors, gradients and other attributes, but the black fills listed under [Normalize fill colors](#normalize-fill-colors) still become `currentColor`, as in `brand-full-color/x-brand.svg`.

### Source from 12px (size 100)

Always export from the Figma component's **12px size** (size 100). Full-color icons in the `brand-full-color` category may use 24x24.

### Outline strokes

Icons must be fill-based, not stroke-based. In Figma, run **Edit > Outline Stroke** before exporting. Confirm the icon renders correctly after outlining.

### Normalize fill colors

The build pipeline replaces these fill values with `currentColor`: `black`, `#000`, `#000000`, `#0D0C0F`, `#222`, `#222222`.

Figma commonly exports `fill="#1C1C1C"` or other near-black hex values. **These are NOT in the replacement list** and would pass through as hardcoded colors, preventing CSS color inheritance, so the icon build fails on them. Change any non-standard dark fill to `fill="black"` before committing.

### Remove no-op clipPath wrappers

Figma adds `<g clip-path="url(#...)">` with a `<clipPath><rect width="12" height="12">` when "Clip content" is enabled on the frame. This clips to the full viewBox — a no-op that adds unnecessary markup. Remove the `<g>` wrapper, the `<defs>`, and the `<clipPath>` block.

### Consider combining path elements

If multiple `<path>` elements share all attributes (fill, fill-rule, clip-rule, opacity, transform, etc.), consider combining them into a single `<path>` by concatenating their `d` values. Do not combine paths that differ in any attribute beyond `d`.

## Icon checks

`nx run dialtone-icons:build` checks every icon before it cleans or writes any output. It stops with one line per problem naming the file, and a failing build leaves the previous output in place.

- **Standard icons** (every category except `brand-full-color`) are plain filled shapes inside a single root `<svg>`. Elements: `svg`, `g`, `path`, `circle`, `ellipse`, `rect`, `polygon`, `polyline`, `line`, `defs`, `clipPath`. Attributes: `xmlns`, `viewBox`, `width`, `height`, `fill`, `fill-rule`, `clip-rule`, `clip-path`, `id`, `d`, `transform`, `x`, `y`, `rx`, `ry`, `cx`, `cy`, `r`, `points`. No strokes, and `fill="none"` only on the root `<svg>`. After the build, every shape outside `<defs>` and `<clipPath>` must resolve to `fill="currentColor"`.
- **Files and entries:** each SVG sits at `src/svg/icons/<category>/<name>.svg` with a lowercase kebab-case name and has an entry at `categories.<category>.<name>` in `keywords-icons.json`, and every entry has its SVG. Names and generated Vue export names are unique across categories.
- **Keywords** (all icons): each keyword is one lowercase term (phrases with single spaces are fine; no hyphens, capitals or punctuation), appears once per icon, and isn't the icon's name or a run of words from it. An empty list is allowed.

The build can't tell whether a glyph is visible or centred: a zero-area path, a path outside the viewBox or a fully clipped shape passes. Check the icon on the [docs icon page](https://dialtone.dialpad.com/design/icons/).

The checks live in `icon-checks.cjs`; run `nx run dialtone-icons:test` after changing them.

## Icon build process

Because our SVG's come from Figma, it's possible to have duplicated identifiers if we exported the icons as is.
We convert our icons into Vue components and using a common function called `getUniqueString()` from [utils](../src/utils.js)
to prefix the identifiers of every icon with `dt-icon` and append a counter. That way even if we have multiple instances of the same icon, they'll have different identifiers.

Generated Vue icons are output to the `src/icons/` folder when you do `nx run dialtone-icons:build`

## Important Folders and Files

- `src/svg/icons`: All the source SVG icon files.
- `src/svg/illustrations`: All the source SVG icon files.
- `src/keywords-icons.json`: Contains the categories on which icons are going to be included and the keywords to make the icons more discoverable while searching on [Dialtone icons documentation](https://dialtone.dialpad.com/components/icon.html).
- `src/keywords-illustrations.json`: Contains the categories on which illustrations are going to be included and the keywords to make the illustrations more discoverable.
- `icons.js`: This file is auto generated and used to list all the icons in Storybook.
- `illustrations.js`: This file is auto generated and used to list all the illustrations in Storybook.

[Dialtone-vue icon]: https://dialtone.dialpad.com/vue/index.html?path=/story/components-icon--default
[Icons Figma file]: https://www.figma.com/file/zz40wi0uW9MvaJ5RuhcRZR/DT9-Icon-Library?type=design&node-id=10023-2864&mode=design&t=MvRnRubYryeiG1az-0
