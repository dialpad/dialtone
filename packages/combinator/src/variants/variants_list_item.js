 

export default {
  default: {
    props: {
      navigationType: {
        initialValue: 'tab',
      },
    },
    slots: {
      default: {
        initialValue: 'Default List Item',
      },
    },
  },

  // The default listitem role leaves a link row its native link role, which is valid outside a menu.
  link: {
    props: {
      navigationType: {
        initialValue: 'tab',
      },
      href: {
        initialValue: '#settings',
      },
    },
    slots: {
      default: {
        initialValue: 'Settings',
      },
    },
  },

  disabled: {
    props: {
      navigationType: {
        initialValue: 'tab',
      },
      disabled: {
        initialValue: true,
      },
    },
    slots: {
      default: {
        initialValue: 'Delete',
      },
    },
  },
};
