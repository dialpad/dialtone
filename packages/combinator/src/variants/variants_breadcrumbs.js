 

export default {
  defaults: {
    metadata: {
      // The preview's links are demo links, so clicking one doesn't navigate the page.
      inertLinks: true,
      // Each `breadcrumbs` entry renders a DtBreadcrumbItem. The tab opens on the last item, the current page.
      parts: [
        {
          component: 'DtBreadcrumbItem',
          prop: 'breadcrumbs',
          defaultTarget: -1,
          inherited: { inverted: { from: 'inverted', resolve: 'entry-first' } },
        },
      ],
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
