---
title: Avatar
description: Visual identifier for a user, object, or participant group.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-avatar--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=5413-13176
keywords: ["profile picture", "user image", "profile image", "d-avatar", "DtAvatar", "dt-avatar", "initials", "user icon", "persona", "ai agent", "agent avatar", "glyph", "bot"]
combinator: DtAvatar
---

## Usage

An avatar is a visual representation of a contact, user, or entity in Dialpad.

The component prioritizes different sources for content display. A `glyph` takes priority over everything else. Without one, it checks first for an image source (`image-src`) or content in the icon slot. If neither are provided, initials are extracted from the full name (`full-name`) using the following logic:

* If the string contains two or more words, the result will be the first character of the first and last word capitalized. E.g.:
`full-name: "Jaqueline Nackos"` will result in: `JN`.
* If the string contains only one word, the result will be the first two characters capitalized. E.g:
`full-name: "Jaqueline"` will result in: `JA`.
`full-name: "10"` will result in: `10`.
* If full-name is not provided, the result will be an empty string.

<table class="d-table dialtone-doc-table d-mbe-200">
    <colgroup>
        <col class="d-w-100">
        <col>
        <col>
        <col>
    </colgroup>
    <thead>
        <tr>
            <th colspan="2">Type</th>
            <th>Usage</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>
                <dt-avatar>
                  <template #icon>
                    <dt-icon-user />
                  </template>
                </dt-avatar>
            </td>
            <th class="d-ta-left"><dt-link href="#icon">Icon</dt-link></th>
            <td>When no username can be associated with the Avatar.</td>
        </tr>
        <tr>
            <td>
                <dt-avatar full-name="Daniel Parker" seed="user-456" />
            </td>
            <th class="d-ta-left"><dt-link href="#initials">Initials</dt-link></th>
            <td>When the user's name is known.</td>
        </tr>
        <tr>
            <td>
                <dt-avatar image-alt="user avatar" image-src="/assets/images/person.png" />
            </td>
            <th class="d-ta-left"><dt-link href="#image">Image</dt-link></th>
            <td>When a custom image has been uploaded.</td>
        </tr>
        <tr>
            <td>
                <dt-avatar image-src="/assets/images/person.png" image-alt="person avatar" :group="3" />
            </td>
            <th class="d-ta-left"><dt-link href="#group">Group</dt-link></th>
            <td>When reflecting more than 2 participants.</td>
        </tr>
        <tr>
            <td>
                <dt-avatar glyph="ring-turn" seed="agent-1" />
            </td>
            <th class="d-ta-left"><dt-link href="#ai-agent">AI agent</dt-link></th>
            <td>When the participant is an AI agent, never a person.</td>
        </tr>
    </tbody>
</table>

## Variants and examples

### Icon

```vue demo
<dt-avatar>
  <template #icon>
    <dt-icon-user />
  </template>
</dt-avatar>
```

### Initials

Unless otherwise specified via the `color` prop, a background color will be provided based on the `seed` prop. This background is based on a hashed version of the user ID, allowing the colors to be consistent across sessions. Colors are dynamically computed using OKLCH and adapt to the current theme.

```vue demo
<dt-stack direction="row" gap="200" wrap class="d-w-500">
  <dt-avatar v-for="seed in seeds" :seed="seed" full-name="Daniel Parker" />
</dt-stack>
<!-- @code -->
<!-- Use seed for consistent random colors per user -->
<dt-avatar
  full-name="Daniel Parker"
  seed="user-unique-id"
/>
```

### Image

If `image-src` is not provided, or if image fails to load, the avatar will fall back to the initials extracted from the `full-name`.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" gap="100">
  <dt-avatar image-src="/assets/images/person.png" full-name="Daniel Parker" image-alt="avatar user" />
  <dt-avatar image-src="/assets/images/broken-image.png" full-name="Daniel Parker" image-alt="avatar user" />
</dt-stack>
```

### AI agent

Set `glyph` to render an AI agent avatar. It keeps the same sizes and shape as every other avatar, and `seed`, `family` and `variant` set its color. Your app decides which glyph each agent gets, and DtAvatar renders the one you pass. Available glyphs: `plus-fold`, `ring-turn`, `ring-hand-off`, `grid-turn` and `saltire-turn`. At sizes 100 to 250 each glyph draws a simpler pattern of 4 or 5 dots. `ring-turn` and `ring-hand-off` look and move the same at those sizes, so only color tells them apart there.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar glyph="plus-fold" seed="agent-1" />
  <dt-avatar glyph="ring-turn" seed="agent-2" />
  <dt-avatar glyph="ring-hand-off" seed="agent-3" />
  <dt-avatar glyph="grid-turn" seed="agent-4" />
  <dt-avatar glyph="saltire-turn" seed="agent-5" />
</dt-stack>
```

Resting glyphs play a short ripple about every 30 seconds. Set `glyph-active` while the agent is working to play the glyph's motion instead. When you set it back to `false`, the glyph finishes its current loop, then rests. Both stop when the user prefers reduced motion. `glyph-active` is visual only. Assistive technology doesn't announce it and reduced motion hides it, so also show the agent's status in text.

<!-- @example {"key":"active"} -->
```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar glyph="ring-turn" seed="agent-1" />
  <dt-avatar glyph="ring-turn" seed="agent-1" glyph-active />
</dt-stack>
```

The glyph takes precedence over `image-src`, `full-name`, the `icon` slot, `icon-only`, `presence` and `group`; those are ignored. Agents can sit next to people.

<!-- @example {"key":"with-people"} -->
```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar full-name="Daniel Parker" seed="user-1" />
  <dt-avatar glyph="ring-turn" seed="agent-1" aria-label="Sarah, AI agent" />
  <dt-avatar full-name="Maria Lopez" seed="user-2" />
</dt-stack>
```

### Sizes

Avatar supports a 100-based sizing scale. T-shirt sizes (`xs`, `sm`, `md`, `lg`, `xl`) are deprecated but still supported as aliases.

| Size | Alias | Dimensions |
|------|-------|------------|
| `100` | `xs` | 16px |
| `150` | — | 20px |
| `200` | `sm` | 24px |
| `250` | — | 28px |
| `300` | `md` | 32px (default) |
| `400` | — | 40px |
| `500` | `lg` | 48px |
| `600` | `xl` | 64px |
| `700` | — | 96px |
| `800` | — | 128px |
| `900` | — | 256px |

```vue demo
<dt-stack direction="row" align="center" justify="center" gap="200" wrap>
  <dt-avatar v-for="size in sizes" :size="size">
    <template #icon>
      <dt-icon-user />
    </template>
  </dt-avatar>
</dt-stack>
<!-- @code -->
<dt-avatar size="{size}">
  <template #icon>
    <dt-icon-user />
  </template>
</dt-avatar>
```

### Group

The group avatar is used to represent group discussions in a compact form. A count badge is added on top of the avatar. The avatar shown is the last person to send a message in the group. The group avatar is available only from sizes 100-500. At size 100, only the count badge is shown.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar size="100" :group="3" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="150" :group="5" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="200" :group="12" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="250" :group="8" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="300" :group="24" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="400" :group="100" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  <dt-avatar size="500" :group="7" image-src="/assets/images/person.png" image-alt="Person Avatar" />
</dt-stack>
```

### Presence

Provides the user's current [presence](/components/presence.md), positioned in the bottom right corner.

```vue demo
<!-- @wrapper -->
<dt-stack gap="100">
  <dt-stack direction="row" align="center" gap="100">
    <dt-avatar :size="100" presence="active" image-src="/assets/images/person.png" image-alt="Person Avatar" />
    <dt-avatar :size="200" presence="away" image-src="/assets/images/person.png" image-alt="Person Avatar" />
    <dt-avatar :size="300" presence="busy" image-src="/assets/images/person.png" image-alt="Person Avatar" />
    <dt-avatar :size="400" presence="dnd" image-src="/assets/images/person.png" image-alt="Person Avatar" />
    <dt-avatar :size="500" presence="offline" image-src="/assets/images/person.png" image-alt="Person Avatar" />
  </dt-stack>
  <dt-stack direction="row" align="center" gap="100">
    <dt-avatar :size="100" presence="active" seed="user-1" full-name="Test Name" />
    <dt-avatar :size="200" presence="away" seed="user-2" full-name="William Steele" />
    <dt-avatar :size="300" presence="busy" seed="user-3" full-name="Frank Richard" />
    <dt-avatar :size="400" presence="dnd" seed="user-4" full-name="John Hawkins" />
    <dt-avatar :size="500" presence="offline" seed="user-5" full-name="Alice Edwards" />
  </dt-stack>
</dt-stack>
```

### Overlay

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar :size="400" image-src="/assets/images/person.png" image-alt="avatar user">
    <template #overlayIcon>
      <dt-icon-hear />
    </template>
  </dt-avatar>
  <dt-avatar :size="400" image-src="/assets/images/person.png" image-alt="avatar user" overlay-text="+3" />
</dt-stack>
```

### Interactive

Avatars that appear alongside a visible label (e.g., a user's name) are decorative and should not be focusable or announced by screen readers. This is the default behavior.

Avatars that convey meaning on their own — such as navigation or actions — should be made interactive using the `interactive` prop. This renders the avatar as a `<button>` with visible focus ring and keyboard activation via Enter and Space. Provide an accessible name via `icon-aria-label` (for icon avatars), `full-name` (for initials avatars), `image-alt` (for image avatars), or `aria-label` or `aria-labelledby` (for AI agent avatars).

```vue demo
<dt-avatar interactive icon-aria-label="user">
  <template #icon>
    <dt-icon-user />
  </template>
</dt-avatar>
```

### Deactivated

Use the `deactivated` prop to render the avatar in a desaturated/washed-out state. This is useful to indicate that a user is deactivated or inactive.

```vue demo
<!-- @wrapper -->
<dt-stack direction="row" align="center" gap="200">
  <dt-avatar deactivated image-src="/assets/images/person.png" image-alt="Deactivated user" />
  <dt-avatar deactivated full-name="Deactivated User" seed="user-deactivated" />
  <dt-avatar deactivated>
    <template #icon>
      <dt-icon-user />
    </template>
  </dt-avatar>
</dt-stack>
```

## Accessibility

Initials avatars use background and text color pairings that meet WCAG AA minimum contrast requirements. Variants 0–5 use light text on dark backgrounds, and variants 6–9 use dark text on light backgrounds.

The `deactivated` prop applies a visual desaturation effect that is not conveyed to screen readers. If the deactivated status is meaningful, communicate it through surrounding text or an `aria-label` on a parent element.

The group count badge includes `role="img"` and an `aria-label` (e.g., "3 participants") so screen readers announce the participant count with context rather than reading the raw number.

The AI agent avatar adds no text of its own. Unless it is `interactive` or named with `aria-label` or `aria-labelledby`, it is not announced by screen readers (its SVG is `aria-hidden`), so show the agent's name beside it in your app's language, for example "Sarah, AI agent". If the avatar stands alone, set `aria-label` (or `aria-labelledby`) on it and it is exposed as an image. An `interactive` AI agent avatar is a button, so it always needs `aria-label` or `aria-labelledby`. Glyph motion stops when the user prefers reduced motion.

For more guidance, see the [WCAG images tutorial](https://www.w3.org/WAI/tutorials/images/decorative/).

<script setup>
import { DtIconUser, DtIconHear } from '@dialpad/dialtone-icons/vue';

const seeds = ['alice', 'bob', 'carol', 'david', 'eve', 'frank', 'grace', 'henry', 'iris', 'jack', 'kate', 'leo', 'mia', 'noah', 'olive', 'paul', 'quinn', 'ruby'];
const sizes = ['100', '150', '200', '250', '300', '400', '500', '600', '700', '800', '900'];
</script>

## Vue API

<component-vue-api component-name="avatar" />

## Classes

<component-class-table component-name="avatar"></component-class-table>
