---
title: Product themes
description: Theme options that allow user customization of Dialpad products.
no_preview: true
keywords: ["dark mode","light mode","color scheme"]
---

## Overview

> [!BASE] In progress
> This page is currently being worked on, and may not reflect the current state of the theming system.

Dialtone's theming system is a flexible foundation for creating consistent visual experiences. It lets you adapt the user interface to different contexts, preferences, and product variations. Our approach uses semantic color tokens to easily switch between themes and modes.

Theming is limited to the application's navigation regions, consisting of the top and left.

<div class="d-bgc-secondary d-bar-400"><svg-loader class="d-fl1" name="theme-image" /></div>

### Mode

A mode defines a visual style that applies across all themes. It determines the overall luminosity and contrast of the interface. For example, light mode has a light background and dark text, while dark mode has a dark background and light text.

### Theme

A theme represents the core color scheme. It applies a unique set of colors to themeable regions, and it works in conjunction with a mode. For example, the default "Dialpad" theme accent may be purple, while a "Sunflower" theme's is a deep yellow.

### Theme list

<div class="d-bb d-bc-default">
  <table class="d-table">
    <thead>
      <tr>
        <th>Theme</th>
        <th>Light Mode</th>
        <th>Dark Mode</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Dialpad</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #1C1C1C;" title="Background"></div>
            <div class="color-swatch" style="background-color: #252525;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #F9F9F9;" title="Border"></div>
            <div class="color-swatch" style="background-color: #7C5CF6;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #999999;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #E6E6E6;" title="Background"></div>
            <div class="color-swatch" style="background-color: #1F1F1F;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #D4D4D4;" title="Border"></div>
            <div class="color-swatch" style="background-color: #B8A6FC;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #cccccc;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">T-Mobile</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #1C1C1C;" title="Background"></div>
            <div class="color-swatch" style="background-color: #252525;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #F9F9F9;" title="Border"></div>
            <div class="color-swatch" style="background-color: #E20074;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #999999;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #E6E6E6;" title="Background"></div>
            <div class="color-swatch" style="background-color: #1F1F1F;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #D4D4D4;" title="Border"></div>
            <div class="color-swatch" style="background-color: #F8A6CB;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #cccccc;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <!-- <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Sunflower</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #380010;" title="Background"></div>
            <div class="color-swatch" style="background-color: #6A652A;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #FFF9E5;" title="Border"></div>
            <div class="color-swatch" style="background-color: #93173A;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #999999;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #1F1C00;" title="Background"></div>
            <div class="color-swatch" style="background-color: #FE1F76;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #FFF2F3;" title="Border"></div>
            <div class="color-swatch" style="background-color: #FA8D62;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #cccccc;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Melon</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #FFE6FD;" title="Background"></div>
            <div class="color-swatch" style="background-color: #190826;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #511E76;" title="Border"></div>
            <div class="color-swatch" style="background-color: #9A006A;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #321249;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #190826;" title="Background"></div>
            <div class="color-swatch" style="background-color: #FFE6FD;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #FFF0FE;" title="Border"></div>
            <div class="color-swatch" style="background-color: #FFB1CF;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #cccccc;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Aegean</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #D3E0F4;" title="Background"></div>
            <div class="color-swatch" style="background-color: #10022C;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #228782;" title="Border"></div>
            <div class="color-swatch" style="background-color: #651E06;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #143A52;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #072C2A;" title="Background"></div>
            <div class="color-swatch" style="background-color: #8CBAEB;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #8CBAEB;" title="Border"></div>
            <div class="color-swatch" style="background-color: #F4B59F;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #F9F6FF;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Verdant Haze</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #EDF0EB;" title="Background"></div>
            <div class="color-swatch" style="background-color: #1A2214;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #344626;" title="Border"></div>
            <div class="color-swatch" style="background-color: #C0CAAE;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #3F5F01;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #C0CAAE;" title="Background"></div>
            <div class="color-swatch" style="background-color: #1A2214;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #3F5F01;" title="Border"></div>
            <div class="color-swatch" style="background-color: #EDF0EB;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #cccccc;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Plum</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #E4E0E8;" title="Background"></div>
            <div class="color-swatch" style="background-color: #0A0029;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #1C1C1C;" title="Border"></div>
            <div class="color-swatch" style="background-color: #DE0276;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #65318E;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #0A0029;" title="Background"></div>
            <div class="color-swatch" style="background-color: #10022C;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #65318E;" title="Border"></div>
            <div class="color-swatch" style="background-color: #E2A4E5;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #F6E6E6;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Buttercream</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #F0E4CB;" title="Background"></div>
            <div class="color-swatch" style="background-color: #15242E;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #1B2F3B;" title="Border"></div>
            <div class="color-swatch" style="background-color: #F4CD0B;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #2B485F;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #282317;" title="Background"></div>
            <div class="color-swatch" style="background-color: #D2E0FF;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #ECF9F8;" title="Border"></div>
            <div class="color-swatch" style="background-color: #F4CD0B;" title="Brand"></div>
            <div class="color-swatch" style="background-color: #FFF5D3;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">Botany</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #E6EBD8;" title="Background"></div>
            <div class="color-swatch" style="background-color: #022443;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #0D6D4C;" title="Border"></div>
            <div class="color-swatch" style="background-color: #6633BB;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #1C1C1C;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #072C2A;" title="Background"></div>
            <div class="color-swatch" style="background-color: #C6E4FF;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #D3BCFF;" title="Border"></div>
            <div class="color-swatch" style="background-color: #E6E6E6;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #FEDFBF;" title="Text"></div>
          </dt-stack>
        </td>
      </tr>
      <tr>
        <td>
          <dt-text kind="code" as="code" size="200">High Desert</dt-text>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #ECE2CE;" title="Background"></div>
            <div class="color-swatch" style="background-color: #141F00;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #223300;" title="Border"></div>
            <div class="color-swatch" style="background-color: #E45C10;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #7A5608;" title="Text"></div>
          </dt-stack>
        </td>
        <td>
          <dt-stack direction="row" gap="100">
            <div class="color-swatch" style="background-color: #3F3D3C;" title="Background"></div>
            <div class="color-swatch" style="background-color: #DCD138;" title="Sidebar"></div>
            <div class="color-swatch" style="background-color: #F48662;" title="Border"></div>
            <div class="color-swatch" style="background-color: #FAEBA4;" title="Accent"></div>
            <div class="color-swatch" style="background-color: #FFE89C;" title="Text"></div>
          </dt-stack>
        </td>
      </tr> -->
    </tbody>
  </table>
</div>

## Theming with shell tokens

The shell tokens are a specialized set of tokens for theming the topbar and sidebar. They are designed to be easily customized while maintaining a coherent color scheme.

### Shell base tokens

These are the core reference colors for the shell. They are directly linked to the base tokens and determine the overall color palette of the topbar and sidebar. These base tokens are the only ones that should be modified when creating a custom theme.

<div class="d-bgc-secondary d-bar-400"><svg-loader class="d-fl1" name="base-tokens" /></div>

<div class="d-m-400"></div>

### Shell modifier tokens

These tokens, such as `shell-action...`, `shell-status...` `shell-mention...`, inherit their values from the shell base tokens. For example, they use modifiers to create variations or color states (e.g., `hover`, `active`, `disabled`).

<div class="d-bgc-secondary d-bar-400"><svg-loader class="d-fl1" name="base-shell-token" /></div>

<div class="d-m-400"></div>

This structure allows for a cascading effect: changing a shell base token automatically updates all related shell modifier tokens, making it simple to create and manage custom themes for the application's shell.
<div class="d-bgc-secondary d-bar-400"><svg-loader class="d-fl1" name="token-structure" /></div>

<div class="d-m-400"></div>

### Shell color classes

The shell is the frame around an app: the top bar, the side rail and the sidebar. Page content sits inside it.

Use shell colors only on that frame. Brand themes change the shell colors and leave page colors alone. Light and dark mode change both, and so do the accessibility themes and high contrast. Most apps set shell colors once, on the wrappers that hold the whole app, so you'll rarely need them in a component. For anything inside a page, use the regular [background](../../../utilities/backgrounds/color.md), [border](../../../utilities/borders/color.md), [divider](../../../utilities/borders/divide-color.md) and [font](../../../utilities/typography/font-color.md) colors.

In this example the top bar and sidebar use shell colors, and the page inside them uses regular colors. Point at Channels, then press it, to see its background change.

```vue demo
<dt-box class="d-bgc-shell-default d-fc-shell-primary" inline-size="100p">
  <dt-box class="d-bb d-bc-shell-default" padding="200">Top bar</dt-box>
  <dt-stack direction="row">
    <dt-box padding="200">
      <dt-stack gap="100">
        <dt-button kind="unstyled" class="d-p-100 d-bar-300 d-fc-shell-primary d-bgc-shell-action-muted-selected" aria-current="true">
          Inbox
        </dt-button>
        <dt-button kind="unstyled" class="d-p-100 d-bar-300 d-fc-shell-primary d-bgc-shell-action-muted">
          Channels
        </dt-button>
      </dt-stack>
    </dt-box>
    <dt-box class="d-fl-grow1 d-fc-primary" surface="primary" padding="400">Page content</dt-box>
  </dt-stack>
</dt-box>
```

Pick a class by what you're coloring:

| What you're coloring | Example class | Its variable |
| --- | --- | --- |
| The frame's background | `d-bgc-shell-default` | `--dt-shell-color-surface-default` |
| Text and icons on the frame | `d-fc-shell-primary` | `--dt-shell-color-foreground-primary` |
| A border on the frame | `d-bc-shell-default` | `--dt-shell-color-border-default` |
| Lines between items on the frame | `d-divide-shell-default` | `--dt-shell-color-border-default` |
| A button or navigation item | `d-bgc-shell-action-muted` | `--dt-shell-action-color-background-muted-default`, `-hover` and `-active` |
| The selected button or navigation item | `d-bgc-shell-action-muted-selected` | `--dt-shell-action-color-background-muted-selected` |
| A mention count | `d-bgc-shell-mention-primary` | `--dt-shell-mention-color-surface-primary` |

Four classes change color by themselves when someone points at the element or presses it: `d-bgc-shell-action-primary`, `d-bgc-shell-action-secondary`, `d-bgc-shell-action-muted` and `d-fc-shell-action-muted`.

- You don't add a class for hover or press. They have no `h:`, `f:` or `fv:` version.
- They stay still on an element that is `disabled` or has `aria-disabled="true"`. Put the class on the button itself, because text inside a disabled button still changes.
- For the selected item, use the `-selected` class. It keeps its color on hover and press.
- The element that has the class is the one that reacts. Text with `d-fc-shell-action-muted` changes when someone points at the text, not at the row around it.
- Don't add an opacity class such as `d-bgo50`. The states can then look the same.

Every class is listed in the tables for [background](../../../utilities/backgrounds/color.md#classes), [border](../../../utilities/borders/color.md#classes), [divider](../../../utilities/borders/divide-color.md#classes) and [font](../../../utilities/typography/font-color.md#classes) color. Use the variable when you write your own CSS. The shell base, logo and presence tokens have no class, so use their variables from the [token catalog](/tokens/index.md).

## Accessibility

When creating a custom theme, it is important to ensure that the colors used are accessible. This means that the colors should be easy to read and contrast well with the background.

<dialtone-usage class="d-d-grid d-g-300 d-g-cols2">
  <template #do>
    <div class="d-bgc-secondary d-bar-400">
      <img src="/assets/images/theme-contrast-do.png" alt="" class="d-d-block d-wmx100p d-bar-400" />
    </div>
  </template>
  <template #dont>
    <div class="d-bgc-secondary d-bar-400">
      <img src="/assets/images/theme-contrast-dont.png" alt="" class="d-d-block d-wmx100p d-bar-400" />
    </div>
  </template>
</dialtone-usage>

## Related

- If you need full list of all the shell tokens, [Check out our list of colors](../palette/index.md).
- [See our entire token catalog with full descriptions and values of all tokens.](../../../tokens/index.md).

<style scoped>
.color-swatch {
  --color-swatch-size: calc(var(--dt-layout-25) * 1.5);

  inline-size: var(--color-swatch-size);
  block-size: var(--color-swatch-size);
  border-radius: var(--dt-size-radius-300);
  border: var(--dt-size-border-100) solid var(--dt-color-border-default);
  flex-shrink: 0;
}
</style>
