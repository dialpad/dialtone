## Compose a Dialpad screen

Pick the components first, then lay the screen out the way the Dialpad app does. It has three kinds of screen, and each has its own layout; match the one you're building.

### In-app screens: inbox, call history, a conversation

- A left navigation column and a wide content pane, with search in the top bar (Input's search field).
- Content sits on the page surface (`--dt-color-surface-primary`). Lists and threads aren't wrapped in cards.
- Tabs switch views and underline the selected one: DtTabGroup's default (`d-tablist--horizontal-underline`), not a row of buttons.
- A list row is ListItem (or ItemLayout): an avatar, the name, one secondary line of preview, and the time and a count badge (`d-badge--count`) at the end.
- Something embedded in a thread, such as a call or an attachment, sits on the secondary surface with a modest radius: `d-bgc-secondary d-bar-400 d-p-200`.

### Admin and settings

- No cards. Each setting is a section on one surface, separated from the next by a thin rule (`d-bb`): a heading, one secondary line that explains it (`d-fc-secondary`), then its controls.
- Breadcrumbs go above the page title.
- Tables are flat (`d-table`), with no card around them.
- Buttons are compact (`d-btn--sm`), not full width.
- A destructive action in a row or a section is a critical link (`d-link d-link--critical`), such as "Remove", not a large critical button. The confirmation is a Modal, which is where the critical primary button belongs.

### Signup, upgrade and checkout

- The one place for cards: each step in a Box with a thin border and no shadow (`d-ba d-bar-400 d-p-300`).
- The order summary on the secondary surface (`--dt-color-surface-secondary`), with amounts aligned to the end.
- One full-width primary action (`d-btn--primary d-w100p`).

### Corners

Components bring their own radius: leave it. For your own containers, keep rounding modest, `--dt-size-radius-400` for cards and embedded blocks, and save the pill (`--dt-size-radius-pill`) for search fields, filter pills and badges.
