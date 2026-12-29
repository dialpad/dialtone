 

export default {
  default: {
    props: {
      open: {
        initialValue: false,
      },
      placement: {
        initialValue: 'bottom',
      },
    },
    slots: {
      anchor: {
        initialValue: '<dt-button importance="outlined" kind="muted">Hover over me</dt-button>',
      },
      content: {
        initialValue: 'Hovercard content',
      },
    },
  },

  'above another layer': {
    props: {
      open: { initialValue: true },
      placement: { initialValue: 'bottom-start' },
      zIndex: { initialValue: 'notification' },
    },
    slots: {
      anchor: { initialValue: `<dt-button>Hovercard above the panel</dt-button>
<dt-box position="relative" z-index="drawer" surface="secondary" padding="500">Panel at the drawer level</dt-box>` },
      content: { initialValue: 'Hovercard content' },
    },
  },
};
