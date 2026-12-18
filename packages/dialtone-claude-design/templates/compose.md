# Compose a Dialpad screen

Pick the components first, then lay the screen out the way the Dialpad app does. It has three kinds of screen, and each has its own layout; match the one you're building.

{{primitives}}

## In-app screens: inbox, call history, a conversation

- A left navigation column and a wide content pane, with search in the top bar (Input's search field).
- Content sits on the page surface (`--dt-color-surface-primary`). Lists and threads aren't wrapped in cards.
- Tabs switch views and underline the selected one: DtTabGroup's default (`d-tablist--horizontal-underline`), not a row of buttons.
- A list row is ListItem (or ItemLayout): an avatar, the name, one secondary line of preview, and the time and a count badge (`d-badge--count`) at the end.
- Something embedded in a thread, such as a call or an attachment, sits on the secondary surface with a modest radius, a Box: `surface="secondary" border-radius="400" padding="200"` (as markup, `d-box d-box--surface-secondary d-box--br-400 d-box--p-200`).

## Admin and settings

- No cards. Each setting is a section on one surface, separated from the next by a thin rule (`d-bb`): a heading, one secondary line that explains it (a Text with `tone="secondary"`; as markup, `d-text d-text--tone-secondary`), then its controls.
- Breadcrumbs go above the page title.
- Tables are flat (`d-table`), with no card around them.
- Buttons are compact (`d-btn--sm`), not full width.
- A destructive action in a row or a section is a critical link (`d-link d-link--critical`), such as "Remove", not a large critical button. The confirmation is a Modal, which is where the critical primary button belongs.

## Signup, upgrade and checkout

- The one place for cards: each step in a Box with a thin border and no shadow (`border-width="100" border-color="default" border-radius="400" padding="300"`; as markup, `d-box d-box--bw-100 d-box--bc-default d-box--br-400 d-box--p-300`).
- The order summary on the secondary surface (`--dt-color-surface-secondary`), with amounts aligned to the end.
- One full-width primary action (`d-btn--primary d-w100p`).

## Filters, views and counts

From the components' own docs: a segmented control switches between views or formats of the same content (all or filtered, grid or list); a filter pill filters a list by one attribute, with a dropdown for one choice or a checkbox popover for several, and isn't an on/off setting or a general action; a chip is a selected value or a dismissible item, and its close button removes it. So an inbox's All / Unread / Missed is a segmented control, a "Channel" filter with options is a filter pill, and a chip is for a filter value someone can remove. Counts are a count badge (`d-badge--count`); keep its critical type for something that needs action, not a plain unread count.

## Corners

Components bring their own radius: leave it. For your own containers, keep rounding modest, `--dt-size-radius-400` for cards and embedded blocks, and save the pill (`--dt-size-radius-pill`) for search fields, filter pills and badges.
