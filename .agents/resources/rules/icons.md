# Icon Rules

Apply to `packages/dialtone-icons/**`.

## Source SVGs

- Add or update source SVGs under the correct `src/svg/icons/<category>/` location.
- Standard icons use the expected viewBox and inherit foreground color via generated `currentColor`.
- Standard icons use `viewBox="0 0 12 12"`, and `brand-full-color` icons may use `0 0 24 24`. The root `<svg>` needs `width`, `height`, `viewBox`, `fill="none"` and `xmlns`.
- Preserve brand/full-color icon fills and gradients when appropriate.
- The icon build checks every icon before writing output and fails naming the file: standard icons are plain filled shapes (no strokes, `style`, `color`, `opacity` or `<use>`) that build to `currentColor`; each SVG sits at `src/svg/icons/<category>/<name>.svg` with a kebab-case, unique name and a keyword entry. It can't detect blank or off-centre glyphs; check those on the docs icon page.

## Keywords

- Update `packages/dialtone-icons/src/keywords-icons.json` when adding icons; every icon needs an entry, and an empty list is allowed.
- Keep keywords useful for search and sorted with the existing structure.
- Each keyword is one lowercase term (phrases with single spaces are fine; no hyphens or capitals), appears once per icon, and is not the icon's name or a run of words from it. The build enforces this.

## Generated Files

- Do not hand-edit generated icon components or platform resources.
- Build icons after source SVG or keyword changes.
