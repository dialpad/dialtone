# Utility classes: how the names work

Dialtone's utilities (`d-*`) are all in `components/bundle.css`, and every one is `!important`: a utility beats an inline style, so to change one, swap the class.

- **A name abbreviates the CSS property.** `d-bgc-*` is background color, `d-bar-*` the radius of all four corners, `d-bbsr-*` the two block-start corners, `d-plc-*` place-content, `d-cg-*` and `d-rg-*` column and row gap, `d-px-*` and `d-py-*` inline and block padding, `d-pis-*` and `d-mis-*` padding and margin on the inline-start side. The number is the token step: `d-px-300` uses `--dt-spacing-300`, `d-bar-400` uses `--dt-size-radius-400`.
- **A few families take the value with no dash:** `d-baw2` (border width), `d-o25` (opacity 25%), `d-w100p` (inline size 100%). The dashed forms (d-baw-2, d-o-25) don't exist.
- **`d-r-*` isn't radius.** `d-r-*` and `d-l-*` are insets (`inset-inline-end`, `inset-inline-start`), the same rules as `d-iie-*` and `d-iis-*`: use the logical names. Rounding is `d-bar-*`.
- **`d-ff-*` is two families.** `d-ff-mono` sets the font family; `d-ff-row-nowrap` sets the flex flow.
- **State prefixes.** `h:` applies a utility on hover, `f:` on focus (and focus within), `fv:` on keyboard focus: `h:d-bgc-secondary`, `fv:d-bgc-secondary`. Like Dialtone's own hover and focus styles, they show when the design is played, not in a static frame.
