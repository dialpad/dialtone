
const SCROLLBAR_COPY_NOTICE = 'Needs app.use(DtScrollbarDirective) and the overlayscrollbars/overlayscrollbars.css ' +
  'stylesheet in the app; see https://dialtone.dialpad.com/components/dropdown.html#with-the-dialtone-scrollbar.';

export default {
  defaults: {
    slots: {
      anchor: { scopeName: 'anchorAttrs' },
    },
  },
  default: {
    metadata: { copyNotice: SCROLLBAR_COPY_NOTICE },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      scrollbar: { initialValue: true },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: `<dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 1</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 2</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 3</dt-list-item>`,
      },
    },
  },

  'with groups': {
    metadata: { copyNotice: SCROLLBAR_COPY_NOTICE },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      scrollbar: { initialValue: true },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: `<dt-list-item-group heading="Menu Heading A">
  <dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 1</dt-list-item>
  <dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 2</dt-list-item>
</dt-list-item-group>
<dt-dropdown-separator />
<dt-list-item-group heading="Menu Heading B">
  <dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 3</dt-list-item>
</dt-list-item-group>`,
      },
    },
  },

  'with scrollbar': {
    metadata: {
      copyNotice: SCROLLBAR_COPY_NOTICE,
      lookupExclude: {
        reason: 'Generated example apps install no directive plugins or stylesheets yet, so the copy would show ' +
          'the native scrollbar. Include it once the generator can set up DtScrollbarDirective and its stylesheet.',
        owner: 'Combinator preset example generator',
      },
    },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      scrollbar: { initialValue: true },
      maxHeight: { initialValue: '160px' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: `<dt-list-item role="menuitem" navigation-type="arrow-keys">Copy link</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Rename</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Move to folder</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Duplicate</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Archive</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Share</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Download</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Print</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Pin to top</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Report</dt-list-item>`,
      },
    },
  },

  'starting row': {
    // The menu applies its starting row as it opens, and this preview is open from the start: a new row or a switch
    // from another preset remounts it, so it opens again.
    metadata: { previewIdentity: bindings => [bindings.initialHighlightId] },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      initialHighlightId: { initialValue: 'starting-row-3' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: [1, 2, 3, 4].map(number => `<dt-list-item id="starting-row-${number}" role="menuitem" ` +
          `navigation-type="arrow-keys">Menu Item ${number}</dt-list-item>`).join('\n'),
      },
    },
  },

  'persistent choices': {
    metadata: { copyNotice: SCROLLBAR_COPY_NOTICE },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      appendTo: { initialValue: 'root' },
      scrollbar: { initialValue: true },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Sort order
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: `<!-- Requires @dialpad/dialtone 10.12.0 or later for menuitemradio support.
Bind selected to application state and update that state on click.
append-to="root" keeps this preview in its host; choose the append target for your application. -->
<dt-list-item-group heading="Sort order">
  <dt-list-item role="menuitemradio" navigation-type="arrow-keys" selected>Newest first</dt-list-item>
  <dt-list-item role="menuitemradio" navigation-type="arrow-keys" :selected="false">Oldest first</dt-list-item>
</dt-list-item-group>
<dt-dropdown-separator />
<dt-list-item role="menuitem" navigation-type="arrow-keys">Refresh</dt-list-item>`,
      },
    },
  },

  'multiple choices': {
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      appendTo: { initialValue: 'root' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
  importance="clear"
  kind="muted"
>
  Apps
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>
<dt-box block-size="200"><!-- holding space... delete me... --> </dt-box>` },
      list: {
        initialValue: `<!-- Bind selected to application state and flip that state on click.
append-to="root" keeps this preview in its host; choose the append target for your application. -->
<dt-list-item-group heading="Show apps">
  <dt-list-item role="menuitemcheckbox" navigation-type="arrow-keys" selected>Calendar</dt-list-item>
  <dt-list-item role="menuitemcheckbox" navigation-type="arrow-keys" selected>Notes</dt-list-item>
  <dt-list-item role="menuitemcheckbox" navigation-type="arrow-keys" :selected="false">Tasks</dt-list-item>
</dt-list-item-group>`,
      },
    },
  },

  'above another layer': {
    metadata: { copyNotice: SCROLLBAR_COPY_NOTICE },
    props: {
      navigationType: { initialValue: 'arrow-keys' },
      open: { initialValue: true },
      modal: { initialValue: false },
      placement: { initialValue: 'bottom-start' },
      scrollbar: { initialValue: true },
      zIndex: { initialValue: 'notification' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  :aria-expanded="anchorAttrs['aria-expanded']"
  :aria-controls="anchorAttrs['aria-controls']"
  :aria-haspopup="anchorAttrs['aria-haspopup']"
>
  Menu above the panel
</dt-button>
<dt-box position="relative" z-index="drawer" surface="secondary" padding="500">Panel at the drawer level</dt-box>` },
      list: {
        initialValue: `<dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 1</dt-list-item>
<dt-list-item role="menuitem" navigation-type="arrow-keys">Menu Item 2</dt-list-item>`,
      },
    },
  },
};
