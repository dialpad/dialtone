---
title: Getting started
description: A quick start guide to add Dialtone to your project.
keywords: ["install", "npm", "setup", "import", "less", "css"]
---

## Adding Dialtone to your project

To take advantage of Dialtone's customizations, classes, and variables in your project, you will want to install Dialtone via [npm](https://www.npmjs.com/).

```bash
npm install @dialpad/dialtone-css
```

Add the following line in your Less file:

```less
@import "@dialpad/dialtone-css/lib/build/less/dialtone.less";
```

If you only need access to Dialtone's variables and customizations to build a file and don't need the whole library exported, use this line instead in your Less file:

```less
@import (reference) "@dialpad/dialtone-css/lib/build/less/dialtone.less";
```

## Coding agents

Using Claude Code or Codex? [Set up Dialtone for coding agents](/guides/agent-setup/) with one command.

## Theme and mode

Dialtone has a four-dimension theming system: mode (light/dark), brand, material (the neutral ramp), and contrast. Add it to your project:

```bash
npm install @dialpad/dialtone
```

```js
import { initDialtoneTheme } from '@dialpad/dialtone/themes/config';
import Dp from '@dialpad/dialtone/themes/dp';

initDialtoneTheme(Dp, 'light');
```

This gives you runtime switching across all four dimensions, brand-locked materials, high contrast support, and Shadow DOM compatibility for web components.

The `@dialpad/dialtone/css` stylesheet doesn't define the `--dt-*` theme tokens; `initDialtoneTheme` writes them. Code that reads one earlier, such as with `getComputedStyle`, gets an empty string and no error. See [Reading a token in script returns an empty string](/guides/theme-and-mode/#reading-a-token-in-script-returns-an-empty-string).

[Learn more about Theme and Mode →](/guides/theme-and-mode/)

## Usage

Dialtone's CSS library offers a framework of [CSS utilities](/utilities/) classes. Each class is a small, [atomic style](https://css-tricks.com/lets-define-exactly-atomic-css/) declaration that, when chained together, should mitigate most situations in which custom CSS must be written. Just write these classes right in your mark-up and you're all set!

<code-well-header>
  <dt-stack
    direction="row"
    gap="100"
    justify="space-between"
    class="
      d-w100p
      d-bar-400
      d-fc-tertiary
      d-p-200
      d-bgc-moderate
      d-ba
      d-bc-subtle
    "
  >
    <dt-text as="p" kind="body" :size="200" align="center" tone="tertiary" wrap="balance">
      The quick brown fox jumps over the lazy dog.
    </dt-text>
    <dt-text as="p" kind="body" :size="200" align="center" tone="tertiary" wrap="balance">
      The quick brown fox jumps over the lazy dog.
    </dt-text>
    <dt-text as="p" kind="body" :size="200" align="center" tone="tertiary" wrap="balance">
      The quick brown fox jumps over the lazy dog.
    </dt-text>
  </dt-stack>
</code-well-header>

```html
<dt-stack
  direction="row"
  gap="100"
  justify="space-between"
  class="
    d-w100p
    d-bar-400
    d-fc-tertiary
    d-p-200
    d-bgc-moderate
    d-ba
    d-bc-subtle
  "
  >
  <dt-text as="p" variant="body-sm" align="center" tone="tertiary" wrap="balance">
    The quick brown fox jumps over the lazy dog.
  </dt-text>
  <dt-text as="p" variant="body-sm" align="center" tone="tertiary" wrap="balance">
    The quick brown fox jumps over the lazy dog.
  </dt-text>
  <dt-text as="p" variant="body-sm" align="center" tone="tertiary" wrap="balance">
    The quick brown fox jumps over the lazy dog.
  </dt-text>
</dt-stack>
```

In the above example, we used:

- **[Stack component](/components/stack.md)** `<dt-stack>` to layout items in a row with consistent gap.
- **[Text component](/components/text.md)** `<dt-text>` for typography with relevant props.
- **[Width utility](/utilities/sizing/width.md)** `.d-w100p` for full width.
- **[Padding utility](/utilities/spacing/padding.md)** `.d-p-200` to add 16px of padding on all sides.
- **[Background color utility](/utilities/backgrounds/color.md)** `.d-bgc-moderate` for a moderate background.
- **[Border utility](/utilities/borders/style.md)** `.d-ba` for a border on all sides.
- **[Border color utility](/utilities/borders/color.md)** `.d-bc-subtle` for a subtle border color.
- **[Border radius utility](/utilities/borders/radius.md)** `.d-bar-400` for rounded corners.

Though an atomic CSS approach comes with many advantages, we know it also offers a notable disadvantage: reducing the CSS cascade. This is especially true for repeated UI elements, which can end up creating redundant mark-up. For these instances, Dialtone offers components.

### Components

There are two methods to implement Dialtone components: Vue (recommended) and CSS. Vue is the preferred method as it's more robust and readily accessible out-of-the-box. [Get started with Vue components](https://dialtone.dialpad.com/vue/).

<code-well-header>
  <dt-button>Primary button</dt-button>
</code-well-header>

```html
<dt-button>Primary button</dt-button>
```

In the event Dialtone Vue doesn't suit your needs, Dialtone's CSS library offers the same set of components in raw HTML and CSS. These may require more work to implement and make accessible, but will work in a pinch.

<code-well-header>
  <button class="d-btn d-btn--primary">Primary button</button>
</code-well-header>

```html
<button class="d-btn d-btn--primary">Primary button</button>
```

### Authoring custom style

In the event you need to write CSS, use [BEM (Block Element Modifier)](http://getbem.com/). This is a simple, common naming convention that helps make our CSS easier to read and understand. If you aren't familiar with the approach, here's a [quick synposis](http://getbem.com/introduction/):

- **Block:** A parent entity that is meaningful on its own. For example: `.card`
- **Element:** A child that is meaningful only in relation to its parent. For example: `.card__header`
- **Modifier:** A modifying flag on a Block or Element that changes appearance or behavior. For example: `.card--featured`

### HTML

```html
<div class="card card--featured">
  <div class="card__header">...</div>
  <div class="card__body">...</div>
  <div class="card__footer">...</div>
</div>
```

### CSS

```less
.card {
  // Local CSS Custom Properties
  --card-color-background: var(--dt-color-surface-primary);

  // Default block styles
  display: flex;
  flex-direction: column;
  background-color: var(--card-color-background);
  border: var(--dt-size-border-100) solid var(--dt-color-border-default);

  // Modifier for block
  &--featured {
    --card-color-background: var(--dt-color-surface-info);
  }

  // Elements within block
  &__header {
    padding: var(--dt-spacing-200);
  }

  &__body {
    flex-grow: 1;
    padding: var(--dt-spacing-200);
  }

  &__footer {
    padding: var(--dt-spacing-200);
  }
}
```

### Backbone

For internal Dialpad projects, using Dialtone in Backbone should be rare, since most front end changes are now being implemented using Vue. Regardless, if you find yourself needing to use Dialtone in Backbone, there are a few steps:

1. Create a `.less` file for your feature, if one does not yet exist.
2. Import this `.less` file into the relevant base less file e.g. `single.less`, `web.less` etc.
3. Import Dialtone into your `.less` file and compose your styles like shown in the example above.

### Polyfills

In order to make Dialtone work across our supported browsers you need to manually install **focus-visible** polyfill and **postcss-focus-visible** plugin.

1. Focus-visible adds a listener to every element that should be keyboard-focused only and when the element is focused, it adds the .focus-visible class to it, follow the [focus-visible](https://github.com/WICG/focus-visible#installation) installation instructions.
2. Postcss focus-visible plugin adds a .focus-visible class for every :focus-visible class found in your css, follow the [postcss-focus-visible](https://www.npmjs.com/package/postcss-focus-visible) installation instructions.

### Box-sizing

All Dialtone components are implemented with `box-sizing: border-box;` applied. To understand why we prefer `border-box` over `content-box`, please visit this [Stack Overflow Teams question](https://stackoverflow.com/c/dialpad/questions/121).

In `Vue`, we apply `border-box` globally at the `VueView` level, ensuring all child elements use this style. As such, Dialtone styles will work correctly in Vue with respect to element sizing.

In `Backbone` we are not using `border-box` by default. Because Dialtone expects this, anytime we wish to use Dialtone styles in Backbone we must ensure to apply the `border-box` style to all affected elements.

## AI-assisted development

Use the [Dialtone CLI](/guides/cli/) for explicit terminal lookups, or connect the [Dialtone MCP server](/guides/mcp-server/#installation) to Claude Code or Codex. Follow the Dialtone MCP Server guide's installation and client configuration steps; installing a package alone does not connect an assistant or load its instructions.

To set up the server, CLI, skill and rule in one step, use [agent setup](/guides/agent-setup/). The steps below wire them by hand.

MCP uses bundled references unless you start it with `--installed` (or `DIALTONE_DATA=installed`) or configure an absolute application data root. Check the selected source/version after connecting, and restart the server after configuration or dependency changes. Keep your project's existing assistant guidance and permission controls.

### Add the use-dialtone skill

When your assistant uses it, the `use-dialtone` skill tells it to look Dialtone up before choosing or changing components, tokens, CSS utilities, icons or usage patterns, to read the content guides before writing UI text, to prefer what Dialtone already has over custom CSS, and to say when a lookup failed. It covers MCP and CLI-only access.

The skill ships in `@dialpad/dialtone-mcp-server`. From the directory where you start your assistant, run `npx -y @dialpad/dialtone-mcp-server install-skill`. It copies the skill into the folders Claude Code (`.claude/skills/`) and Codex (`.agents/skills/`) read, whether or not the project installs the package (see the [MCP server README](https://www.npmjs.com/package/@dialpad/dialtone-mcp-server#skills)). If it prints `Dialtone MCP Server running on stdio` instead of `Wrote` lines, an older install of the package answered: update it, or run `npx -y @dialpad/dialtone-mcp-server@latest install-skill`. Commit the copies and start a new session. Unlike text in `CLAUDE.md` or `AGENTS.md`, a skill is loaded when the assistant judges it relevant, so ask for it by name if a session skips it.

Also add this line to the file your assistant always loads (`CLAUDE.md` or `AGENTS.md`). It makes the assistant use the skill for small UI edits too, where skills are often skipped:

```text
This app uses Dialtone. Before any UI, layout or style change, use the use-dialtone skill. If it isn't available, look up the installed Dialtone API and reuse a component, primitive or utility before writing CSS with var(--dt-*) tokens.
```

Copied skills do not update with the package. Run `install-skill` again after updating, and review the diff alongside your project's own guidance. Keep your project's existing `CLAUDE.md`, `AGENTS.md` and permission settings.

Installing a package or reading its README does not load the skill into another project. After setup, confirm in a fresh session that the assistant lists the skill, then confirm an actual lookup call and its returned source/version. A connection or visible tool list alone does not prove the assistant used it.

## Build Dialtone locally

We're excited you want to install Dialtone locally as this most likely means you'll be contributing soon! Before you get to get started though,  **please make sure you've read our [contributing docs](https://github.com/dialpad/dialtone/blob/master/.github/CONTRIBUTING.md)**.

### Install Node & npm

To run Dialtone locally, you must have Node installed. The required version is specified in `.nvmrc` at the repo root — use [nvm](https://github.com/nvm-sh/nvm) to install and switch to it automatically:

```bash
nvm install
nvm use
```

Once Node is installed, enable [Corepack](https://nodejs.org/api/corepack.html) so that the correct pnpm version is used automatically:

```bash
corepack enable
```

Corepack reads the `packageManager` field in `package.json` and uses the pinned pnpm version without any manual version switching.

### Clone project

Download the project:

```bash
// SSH
git clone git@github.com:dialpad/dialtone.git

// HTTPS
git clone https://github.com/dialpad/dialtone.git
```

Then `cd` into the Dialtone directory:

```bash
cd ./path/to/dialtone
```

### Install dependencies

Dialtone uses [Gulp](https://gulpjs.com/) to automate its various workflows.
Run the following command to install Gulp and all other project dependencies:

```bash
pnpm install
```

### Building Dialtone

You're now ready to build Dialtone! To build and run the development server:

```bash
nx run dialtone-documentation:start
```

Once finished, visit [http://localhost:4000/](http://localhost:4000/).
