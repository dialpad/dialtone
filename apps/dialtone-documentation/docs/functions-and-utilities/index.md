---
title: Vue utilities
description: Consumer-facing directives and utilities exported by Dialtone Vue.
status: ready
thumb: true
keywords: ["directive", "function", "utility", "utilities", "plugin", "v-dt-focusgroup", "v-dt-mode", "v-dt-tooltip", "v-dt-scrollbar", "keyboard navigation", "roving tabindex", "dark mode", "date", "time", "phone", "phone number", "localization", "i18n", "lazy show", "DtLazyShow", "accessibility", "a11y", "internationalization", "theme"]
---

## Directives

Behavioral plugins that attach to any element. Add keyboard navigation, color modes, tooltips, and more.

| Directive | Description |
| --- | --- |
| [v-dt-focusgroup](https://dialtone.dialpad.com/vue/?path=/docs/directives-focusgroup--docs) | Roving tabindex for composite widgets — arrow-key cycling, looping, memory, and disabled-item handling |
| [v-dt-focustrap](https://dialtone.dialpad.com/vue/?path=/docs/directives-focustrap--docs) | Trap Tab/Shift+Tab within a container — initial focus, boundary wrapping, and focus restoration for dialogs and overlays |
| [v-dt-mode](https://dialtone.dialpad.com/vue/?path=/docs/directives-mode--docs) | Scope descendant design tokens to a light, dark, or inverted color palette |
| [v-dt-tooltip](https://dialtone.dialpad.com/vue/?path=/docs/directives-tooltip--docs) | Attach a tooltip to any element without a wrapper component |
| [v-dt-scrollbar](https://dialtone.dialpad.com/vue/?path=/docs/directives-scrollbar--docs) | Replace native scrollbars with a styled overlay that auto-hides |

## Functions

Stateless helpers for formatting and transforming data.

| Function | Description |
| --- | --- |
| [Date and Time](https://dialtone.dialpad.com/vue/?path=/docs/functions-date-and-time--docs) | Format dates, relative timestamps, and durations with i18n locale support |
| [Phone Number](https://dialtone.dialpad.com/vue/?path=/docs/functions-phone-number--docs) | Format phone numbers for display, following the content guide. Import from `@dialpad/dialtone/vue3/phone` |

### Date formats

Five functions format a `Date` as text. They need no setup and no [date picker](../components/datepicker.md), and follow the user's language.

```js
import {
  formatLong,
  formatMedium,
  formatShort,
  formatNoYear,
  formatNumerical,
} from '@dialpad/dialtone/vue';

const date = new Date(2026, 11, 22);
```

| Call | Example output (`en-US`) |
| --- | --- |
| `formatLong(date)` | Tuesday, December 22, 2026 |
| `formatMedium(date)` | December 22, 2026 |
| `formatShort(date)` | Tue, Dec 22, 2026 |
| `formatShort(date, null, false)` (no weekday) | Dec 22, 2026 |
| `formatNoYear(date)` | December 22 |
| `formatNoYear(date, null, true)` (abbreviated) | Dec 22 |
| `formatNumerical(date)` | 12/22/26 |

The second argument is an optional locale, such as `'de-DE'`, and defaults to the user's preferred locale. `formatShort` includes the weekday and `formatNoYear` uses the full month unless the third argument says otherwise. See [Date and Time in Storybook](https://dialtone.dialpad.com/vue/?path=/docs/functions-date-and-time--docs) for the parameters.

## Utilities

Foundational modules for rendering optimization and internationalization.

| Utility | Description |
| --- | --- |
| [DtLazyShow](https://dialtone.dialpad.com/vue/?path=/docs/utilities-lazy-show--docs) | Defer child rendering until first shown — reduces initial mount cost for popovers and modals |
| [Localization](https://dialtone.dialpad.com/vue/?path=/docs/utilities-localization--docs) | Singleton i18n manager that localizes strings across all Dialtone components |
