 

export default {
  defaults: {
    props: {
      // DtBreadcrumbs rejects an entry without a label and an href, so Add starts from one that has both.
      breadcrumbs: { newItem: { label: 'Section', href: '#' } },
    },
    metadata: {
      // The preview's links are demo links, so clicking one doesn't navigate the page.
      inertLinks: true,
      // Each `breadcrumbs` entry renders a DtBreadcrumbItem.
      parts: [
        {
          component: 'DtBreadcrumbItem',
          prop: 'breadcrumbs',
          // DtBreadcrumbs renders the array only when its default slot is empty.
          shadowedBy: 'default',
          inherited: { inverted: { from: 'inverted', resolve: 'entry-first' } },
        },
      ],
      // The item tab opens on the last item, the current page.
      partTargets: { DtBreadcrumbItem: -1 },
    },
  },

  default: {
    props: {
      breadcrumbs: {
        initialValue: [
          { label: 'Root', href: '#' },
          { label: 'Section', href: '#' },
          { label: 'Section', href: '#' },
          { label: 'Section', href: '#' },
          { label: 'Current Page', href: '#', selected: true },
        ],
      },
    },
  },
};
