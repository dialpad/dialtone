---
title: "Transition delay 25 ms removed"
description: "The --td25 token and the .d-t-delay25 utility have been removed. Use --td50 and .d-t-delay50. The delay changes from 25 ms to 50 ms."
keywords: ["--td25", "d-t-delay25", "transition-delay", "motion", "tokens", "utilities"]
---

## TLDR

> [!CRITICAL] Breaking Change
> The `--td25` token and the `.d-t-delay25` utility are removed. Run the migration script to switch to `--td50` and `.d-t-delay50`. The delay changes from 25 ms to 50 ms.

## What changed

| Before | After |
| --- | --- |
| `var(--td25)` (25 ms) | `var(--td50)` (50 ms) |
| `.d-t-delay25` | `.d-t-delay50` |

All other delay stops (`50`, `100`, `150`, `200`, `300`) are unchanged.

## Migration

This task ships with the release that removes `--td25`. An older installed `dialtone-migrate` reports `td25-to-td50` as an unknown id. Upgrade `@dialpad/dialtone-css` first. If `@dialpad/dialtone` below 10.18.0 is installed, upgrade it too, or run the command from outside the project with `--cwd <project path>`.

The task is opt-in: `--all` does not run it, so name it with `--only`. Run the migration script from your project root:

```bash
npx dialtone-migrate --only td25-to-td50 --cwd ./src
```

The script rewrites `var(--td25)` and `d-t-delay25` in `.css`, `.less`, `.scss`, `.sass`, `.styl`, `.html`, `.vue`, `.md`, `.js`, `.ts`, `.jsx` and `.tsx` files. Add `--dry-run` to list the files it would change. Add `--yes` to apply without prompting.

```html
<!-- Before -->
<div class="d-t-delay25">...</div>

<!-- After -->
<div class="d-t-delay50">...</div>
```

```css
/* Before */
.panel { transition-delay: var(--td25); }

/* After */
.panel { transition-delay: var(--td50); }
```

If you need a shorter delay than 50 ms, remove the delay instead.
