---
title: DtIcon to icon components
description: "DtIcon is deprecated. The icon-components migration turns a static <dt-icon name=\"x\"> into <dt-icon-x>, adds the import, and lists what you need to change by hand."
keywords: ["DtIcon", "dt-icon", "dialtone-icons", "icon", "codemod", "deprecation"]
---

## TLDR

> [!WARNING] Deprecation
> `DtIcon` is deprecated. It still works, but you should import the icon components you use from `@dialpad/dialtone-icons` instead. The `icon-components` migration converts the static tags for you and lists the rest.

## What Changed

| Before | After |
| --- | --- |
| `<dt-icon name="close" size="300" />` | `<dt-icon-close size="300" />` |
| `<DtIcon name="arrow-up" />` | `<DtIconArrowUp />` |
| `import { DtIcon } from '@dialpad/dialtone/vue';` | `import { DtIconClose } from '@dialpad/dialtone-icons/vue';` |

Only `name` goes. Size, `aria-label`, classes, attributes and listeners work the same on the icon component.

Direct imports let your build leave out icons you don't use. The saving depends on what else still uses `DtIcon` and on your build.

## Migration

The migration is opt-in, so `--all` doesn't run it. Check that `npx dialtone-migrate --help` lists `icon-components`, and upgrade `@dialpad/dialtone` or `@dialpad/dialtone-css`, whichever supplies `dialtone-migrate`, if it doesn't. Install your app's dependencies first: the script reads your installed packages to check every icon name.

```bash
# Preview: name each file that would change and list what's left, without writing
npx dialtone-migrate --only icon-components --cwd ./src --dry-run

# Apply
npx dialtone-migrate --only icon-components --cwd ./src
```

```html
<!-- Before -->
<script setup>
import { DtIcon } from '@dialpad/dialtone/vue';
</script>

<template>
  <dt-icon name="close" size="300" />
</template>

<!-- After -->
<script setup>
import { DtIconClose } from '@dialpad/dialtone-icons/vue';
</script>

<template>
  <dt-icon-close size="300" />
</template>
```

In the Options API, the script also updates the `components` object. The import path is the one your app already imports icon components from by name (`/icons/vue` or `@dialpad/dialtone-icons/vue`). Otherwise it's `@dialpad/dialtone-icons/vue` if your `package.json` declares that package, or your Dialtone package's `/icons/vue` entry. The `DtIcon` import goes only when nothing in the file still needs it. Run your formatter afterwards, as import lines can get long.

The script ignores `--package`. With `--no-import` it changes nothing and only lists.

## What you change by hand

What it can't convert is listed for you; search each listed file for `DtIcon`. Each line gives `file:line:column`, the reason and what to do, with one line for each tag left in a `.vue` file and one for a script file. Common cases:

- A bound name (`:name="icon"`), a `v-bind` object or a dynamic argument.
- A name that isn't in your installed icons, such as a removed or renamed icon. Choose the icon yourself.
- A `ref` that your code uses for more than its `$el`.
- `DtIcon` imported under another name, not imported from Dialtone, registered as your own component, or passed to `<component :is>`.
- `h(DtIcon)` and JSX in script files.
- A file where the icon component's name, or `dtIcon`, is already taken by something else.
- A file with a comment inside an import or the `components` list being edited.
- A file with both `<script>` and `<script setup>` where the plain one registers `DtIcon`.
- A file the script can't read safely: a preprocessed template such as Pug, or a `components` object that's missing `DtIcon` or has a spread.

It also leaves a file when your installed packages don't line up: `DtIcon` and the icon import must come from the same installed copy of `@dialpad/dialtone-icons`, and that copy needs a `/vue` entry (`@dialpad/dialtone-icons` 4.53.0 or later).

## Limits

- Apps that register `DtIcon` globally or auto-import it get nothing converted.
- Tests in other files that find or stub `DtIcon` need updating.
- `.md` and `.html` files, and template strings in script files, aren't rewritten.
- Uses through `require`, or `resolveComponent` with a global registration, aren't listed.
- `ref<InstanceType<typeof DtIcon>>` doesn't keep a tag from converting.
- Code that reads `name` from `Object.values(this.$refs)` isn't seen.
- In a workspace, a published package may gain an import that only the root `package.json` declares.
