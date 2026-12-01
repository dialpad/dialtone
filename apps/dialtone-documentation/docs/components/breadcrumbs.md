---
title: Breadcrumbs
description: Navigation trail that shows the current page location.
status: ready
thumb: true
storybook: https://dialtone.dialpad.com/vue/?path=/story/components-breadcrumbs--default
figma_url: https://www.figma.com/design/W58r5BkO8qTw3vem9YieJd/DT9-Component-Library--Rebrand-2025-?node-id=2455-0
keywords: ["navigation", "path", "d-breadcrumbs", "DtBreadcrumbs", "dt-breadcrumbs", "trail", "path navigation"]
combinator: DtBreadcrumbs
---

## Usage

Breadcrumbs show users where they are within a site's hierarchy. Breadcrumbs help orient the user and allow for navigation to previous page levels. It can be appropriate to use a breadcrumb when:

- The user is many levels of navigation deep
- The current page does not have its own navigation
- The user needs to quickly go back to the previous parent page

Breadcrumbs should be the first page element—placed directly above the page's title. All pages that appear in the breadcrumb should link to their respective page. The page the user is on should always be the last page listed and not linked.

### When Not to Use

Breadcrumbs are always treated as secondary and should not entirely replace the primary navigation. They shouldn't be used for products that have single level navigation because they create unnecessary clutter.

## Variants and Examples

### Default

```vue demo
<dt-breadcrumbs
  :breadcrumbs="[
    { href: '#', label: 'Root' },
    { href: '#', label: 'Section' },
    { href: '#', label: 'Section' },
    { href: '#', label: 'Section' },
    { href: '#', label: 'Current Page', selected: true },
  ]"
/>
```

### Inverted

> [!WARNING] Deprecated
> The `inverted` prop has been deprecated. Use the [v-dt-mode directive](mode-island.html#inverting) instead.

In place of the `inverted` prop, use the [v-dt-mode directive](mode-island.html#inverting) on the component element.

```vue demo
<div class="d-bgc-contrast">
  <dt-breadcrumbs
    v-dt-mode:invert
    class="d-p-200 d-bar-400"
    :breadcrumbs="[
      { href: '#', label: 'Root' },
      { href: '#', label: 'Section' },
      { href: '#', label: 'Current Page', selected: true },
    ]"
  />
</div>
```

## Navigation

Each breadcrumb renders a [DtLink](link.html), which handles the navigation. Give each item either an `href` for a native link or a `to` for a Vue Router destination. `to` requires Vue Router in your app; use `href` otherwise.

The examples in this section show only ancestor crumbs, which link to their pages.

### href

Use `href` for standard anchor links.

```vue code-only
<dt-breadcrumbs
  :breadcrumbs="[
    { href: '/', label: 'Home' },
    { href: '/settings', label: 'Settings' },
    { href: '/settings/team', label: 'Team' },
  ]"
/>
```

### to

Use `to` with a path string or a route location object. A truthy `to` (anything but `''`, `null` or `undefined`, including a route object) takes precedence over `href`.

```vue code-only
<dt-breadcrumbs
  :breadcrumbs="[
    { to: '/', label: 'Home' },
    { to: { name: 'settings' }, label: 'Settings' },
    { to: { name: 'team', params: { id: '42' } }, label: 'Team' },
  ]"
/>
```

The same destinations work on slotted items:

```vue code-only
<dt-breadcrumbs>
  <dt-breadcrumb-item to="/" label="Home" />
  <dt-breadcrumb-item :to="{ name: 'settings' }" label="Settings" />
  <dt-breadcrumb-item :to="{ name: 'team', params: { id: '42' } }" label="Team" />
</dt-breadcrumbs>
```

### Replace history

Use `replace` to replace the current history entry instead of pushing a new one. It only applies with `to`.

```vue code-only
<dt-breadcrumbs :breadcrumbs="[{ to: '/settings', label: 'Settings', replace: true }]" />

<dt-breadcrumbs>
  <dt-breadcrumb-item to="/settings" label="Settings" replace />
</dt-breadcrumbs>
```

### Mixed trails

A trail can mix `href` and `to` items, for example when the root is outside the router app.

```vue code-only
<dt-breadcrumbs
  :breadcrumbs="[
    { href: 'https://example.com', label: 'Example' },
    { to: '/settings', label: 'Settings' },
    { to: '/settings/team', label: 'Team' },
  ]"
/>
```

### Cancelling navigation

`@click.prevent` doesn't cancel a `to` navigation, because the router handles the click first. Cancel it in the capture phase instead: `@click.capture.prevent`, or a `@click.capture` handler that calls `event.preventDefault()`. A router navigation guard also works. In the array form, pass the handler as `onClickCapture`.

```vue code-only
<script setup>
import { ref } from 'vue';
import { DtBreadcrumbItem, DtBreadcrumbs } from '@dialpad/dialtone-vue';

const hasUnsavedChanges = ref(true);

function cancelWhenUnsaved (event) {
  if (hasUnsavedChanges.value) {
    event.preventDefault();
  }
}
</script>

<template>
  <dt-breadcrumbs>
    <dt-breadcrumb-item to="/settings" label="Settings" @click.capture="cancelWhenUnsaved" />
  </dt-breadcrumbs>

  <dt-breadcrumbs :breadcrumbs="[{ to: '/settings', label: 'Settings', onClickCapture: cancelWhenUnsaved }]" />
</template>
```

### Active route classes

Vue Router adds its `router-link-active` and `router-link-exact-active` classes to `to` crumbs by its own matching rules, which compare route records and params, not URL path prefixes. For example, a crumb for the parent of the current nested route gets `router-link-active`. Your app can rename these classes. Scope any global styles for them away from breadcrumbs. Breadcrumbs don't set `aria-current` from the route; use `selected` for that.

### Navigation attributes

`DtBreadcrumbItem` forwards these attributes to [DtLink](link.html). In the array form, set them as keys on each item.

| Attribute | Type | Description |
| --- | --- | --- |
| `href` | `string` | URL for a native link. Ignored when `to` is truthy. An empty or `null` value renders a placeholder link. |
| `to` | `string \| object` | Vue Router destination: a path string or a route location object. Requires Vue Router. Takes precedence over `href`. |
| `replace` | `boolean` | Replaces the current history entry instead of pushing one. Only applies with `to`. |

## Accessibility

HTML doesn't provide dedicated semantic elements for breadcrumbs, so we need to add a few ARIA attributes to make them accessible.

<component-accessible-table component-name="breadcrumbs"></component-accessible-table>

## Vue API

### Breadcrumbs

<component-vue-api component-name="breadcrumbs" :also-import="['breadcrumbitem']" />

### Breadcrumb Item

<component-vue-api component-name="breadcrumbitem" :show-import="false" />

## Classes

<component-class-table component-name="breadcrumbs"></component-class-table>
