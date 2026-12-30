import { disableAndClearProps, hasValue } from '@/src/lib/exclusion_rules';

export default {
  exclusions: [
    {
      when: { externalAnchorElement: hasValue },
      ...disableAndClearProps(['externalAnchor']),
    },
  ],

  default: {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom' },
      modal: { initialValue: false },
    },
    slots: {
      anchor: {
        initialValue: `<dt-button
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>`,
      },
      content: {
        initialValue: '<p>Popover Content</p>',
      },
    },
  },

  'with header': {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom' },
      modal: { initialValue: false },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>` },
      headerContent: { initialValue: '<div class="d-w100p">This is the header</div>' },
      content: { initialValue: '<p>Popover Content</p>' },
    },
  },

  'fallback placement': {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom' },
      modal: { initialValue: false },
      fallbackPlacements: { initialValue: ['top'] },
    },
    slots: {
      anchor: { initialValue: '<dt-button>fallback placement: top</dt-button>' },
      content: { initialValue: '<p>Popover Content</p>' },
    },
  },

  'with scrollbar': {
    metadata: {
      copyNotice: 'Needs app.use(DtScrollbarDirective) and the overlayscrollbars/overlayscrollbars.css stylesheet ' +
        'in the app; see https://dialtone.dialpad.com/components/popover.html#scrollbar.',
      lookupExclude: {
        reason: 'Generated example apps install no directive plugins or stylesheets yet, so the copy would show ' +
          'the native scrollbar. Include it once the generator can set up DtScrollbarDirective and its stylesheet.',
        owner: 'Combinator preset example generator',
      },
    },
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom' },
      modal: { initialValue: false },
      scrollbar: { initialValue: true },
      maxHeight: { initialValue: '160px' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>` },
      content: { initialValue: `<p>Popover content that is taller than the popover's max height.</p>
<p>The Dialtone scrollbar shows once the popover has opened, so people can see there is more below.</p>
<p>Scroll to read the rest.</p>
<p>More content.</p>
<p>The end.</p>` },
    },
  },

  'small padding': {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom' },
      modal: { initialValue: false },
      padding: { initialValue: 'small' },
    },
    slots: {
      anchor: { initialValue: `<dt-button
  importance="clear"
  kind="muted"
>
  Label
  <template #endIcon="{ iconSize }">
    <dt-icon-chevron-down :size="iconSize" />
  </template>
</dt-button>` },
      content: { initialValue: '<p>Popover Content</p>' },
    },
  },

  'above another layer': {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom-start' },
      modal: { initialValue: false },
      zIndex: { initialValue: 'notification' },
    },
    slots: {
      anchor: { initialValue: `<dt-button v-bind="attrs">Popover above the panel</dt-button>
<dt-box position="relative" z-index="drawer" surface="secondary" padding="500">Panel at the drawer level</dt-box>` },
      content: { initialValue: '<p>Popover Content</p>' },
    },
  },
};
