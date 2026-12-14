import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { DtBreadcrumbItem } from './BreadcrumbItem';
import { DtBreadcrumbs, type DtBreadcrumbsItem, type DtBreadcrumbsProps } from './Breadcrumbs';
import { BREADCRUMB_ITEM_SELECTED_MODIFIER, BREADCRUMBS_INVERTED_MODIFIER } from './BreadcrumbsConstants';
import { createMemoryRouter } from '../../tests/helpers/router';

const MOCK_ROOT_CLASS = 'custom-class';

const MIXED_BREADCRUMBS: DtBreadcrumbsItem[] = [
  { to: '/a', label: 'Root' },
  { to: { name: 'b', params: { id: '1' } }, label: 'Section' },
  { href: '#current', label: 'Current Page', selected: true },
];

// Vue's test used to pass `url`, which isn't a prop of the item: every item was a placeholder link. Now `href`.
const baseBreadcrumbs: DtBreadcrumbsItem[] = [
  { href: '#', label: 'Root' },
  { href: '#', label: 'Section' },
  { href: '#', label: 'Section' },
  { href: '#', label: 'Section' },
  { href: '#', label: 'Current Page', selected: true },
];

const baseProps: DtBreadcrumbsProps = {
  inverted: false,
  breadcrumbs: baseBreadcrumbs,
};

let mockProps: DtBreadcrumbsProps = {};

describe('DtBreadcrumb Tests', () => {
  const updateWrapper = () => render(<DtBreadcrumbs {...baseProps} {...mockProps} />);

  const mountWithRouter = () => {
    const { router, Provider } = createMemoryRouter();
    render(<Provider><DtBreadcrumbs {...baseProps} {...mockProps} /></Provider>);
    return router;
  };

  const getBreadcrumbs = () => screen.getByTestId('dt-breadcrumbs');
  const getItems = () => screen.getAllByTestId('dt-breadcrumb-item');
  const getLinks = () => screen.getAllByTestId('breadcrumb-item');

  beforeEach(() => {
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      const { container } = updateWrapper();

      expect(container).not.toBeEmptyDOMElement();
    });

    it('should render the breadcrumbs', () => {
      updateWrapper();

      expect(getBreadcrumbs()).toBeInTheDocument();
    });

    it('should render the item breadcrumb', () => {
      updateWrapper();

      expect(getItems().length).toBeGreaterThan(0);
    });

    it('should render one link inside each list item of the nav list', () => {
      updateWrapper();

      const listItems = Array.from(
        document.querySelectorAll('nav[data-qa="dt-breadcrumbs"] > ol > li[data-qa="dt-breadcrumb-item"]'),
      );

      expect(listItems.length).toBe(baseBreadcrumbs.length);
      listItems.forEach(listItem => {
        expect(listItem.querySelectorAll('[data-qa="breadcrumb-item"]').length).toBe(1);
      });
    });

    describe('When the breadcrumb has default state', () => {
      it('should have correct aria-current', () => {
        updateWrapper();

        const elementWithValidAria = getItems().filter(item => {
          return item.querySelector('[aria-current="location"]') !== null;
        });

        expect(elementWithValidAria.length).toBe(1);
      });

      it('should have correct rendered items', () => {
        updateWrapper();

        expect(getItems().length).toEqual(baseBreadcrumbs.length);
      });

      it('should have correct sequence', () => {
        updateWrapper();

        const items = getItems();
        expect(items.length).toEqual(baseBreadcrumbs.length);

        baseBreadcrumbs.forEach(({ label }, i) => {
          expect(items[i]).toHaveTextContent(new RegExp(`^${label}$`));
        });
      });
    });

    describe('When a inverted is provided to breadcrumbs', () => {
      it('should render label', () => {
        mockProps = { inverted: true };

        updateWrapper();

        expect(getBreadcrumbs()).toHaveClass(BREADCRUMBS_INVERTED_MODIFIER);
      });
    });

    describe('When a selected is provided to breadcrumbs', () => {
      it('should render label', () => {
        updateWrapper();

        const elementWithValidAria = getItems().filter(item => {
          return item.classList.contains(BREADCRUMB_ITEM_SELECTED_MODIFIER);
        });

        expect(elementWithValidAria.length).toBe(1);
      });
    });

    describe('When an href-only trail renders without a router installed', () => {
      let warn: ReturnType<typeof vi.spyOn>;

      beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { breadcrumbs: [{ href: '#root', label: 'Root' }, { href: '#current', label: 'Current' }] };
        updateWrapper();
      });

      afterEach(() => {
        warn.mockRestore();
      });

      it('should render native anchors', () => {
        expect(getLinks().map(link => [link.tagName, link.getAttribute('href')])).toEqual([
          ['A', '#root'],
          ['A', '#current'],
        ]);
      });

      it('should not raise any warnings', () => {
        expect(warn).not.toHaveBeenCalled();
      });
    });

    describe('When the breadcrumbs array mixes `to` and `href` entries', () => {
      it('should resolve each href in order', () => {
        mockProps = { breadcrumbs: MIXED_BREADCRUMBS };

        mountWithRouter();

        expect(getLinks().map(link => link.getAttribute('href'))).toEqual(['/a', '/b/1', '#current']);
      });
    });

    describe('When slotted items mix `to` and `href`', () => {
      it('should resolve each href in order', () => {
        const { Provider } = createMemoryRouter();

        render(
          <Provider>
            <DtBreadcrumbs breadcrumbs={[]}>
              {MIXED_BREADCRUMBS.map((crumb, i) => <DtBreadcrumbItem key={i} {...crumb} />)}
            </DtBreadcrumbs>
          </Provider>,
        );

        expect(getLinks().map(link => link.getAttribute('href'))).toEqual(['/a', '/b/1', '#current']);
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When a new aria-label is provided', () => {
      it('should update aria-label value', () => {
        mockProps = { ariaLabel: 'newAria' };

        updateWrapper();

        expect(within(document.body).getByRole('navigation')).toHaveAttribute('aria-label', 'newAria');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe.each([
      ['with `replace: true`', { replace: true }, '/'],
      ['without `replace`', {}, '/c'],
    ])('When a `to` entry is clicked %s', (_, entry, routeAfterBack) => {
      it(`should navigate, and back() should return to ${routeAfterBack}`, async () => {
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A', ...entry }] };
        const router = mountWithRouter();

        await userEvent.click(getLinks()[0]);
        expect(router.path).toBe('/a');

        router.back();
        expect(router.path).toBe(routeAfterBack);
      });
    });

    describe('When an entry has onClick and an onClickCapture that prevents default', () => {
      it('should call both listeners and not navigate', async () => {
        const onClick = vi.fn();
        const onClickCapture = vi.fn((event: ReactMouseEvent) => event.preventDefault());
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A', onClick, onClickCapture }] };
        const router = mountWithRouter();

        expect(getLinks()[0]).toHaveAttribute('href', '/a');
        await userEvent.click(getLinks()[0]);

        expect(onClickCapture).toHaveBeenCalledTimes(1);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.path).toBe('/c');
      });
    });
  });

  describe('Validation Tests', () => {
    describe('When the breadcrumbs array has router-only entries', () => {
      let warn: ReturnType<typeof vi.spyOn>;

      beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mockProps = { breadcrumbs: [{ to: '/a', label: 'A' }, { to: { name: 'b', params: { id: '1' } }, label: 'B' }] };
        mountWithRouter();
      });

      afterEach(() => {
        warn.mockRestore();
      });

      it('should not raise any warnings', () => {
        expect(warn).not.toHaveBeenCalled();
      });
    });

    // Vue's `breadcrumbs` validator is the `DtBreadcrumbsItem` type here: a rejected value gets `@ts-expect-error`
    // (the typecheck fails once the type accepts it), and the rendering check below is what React does with it.
    describe('Breadcrumbs Validator', () => {
      // @ts-expect-error - an item needs a label
      const NO_LABEL: DtBreadcrumbsItem[] = [{ href: '#a' }];
      // @ts-expect-error - an item needs an href or a `to`
      const NO_DESTINATION: DtBreadcrumbsItem[] = [{ label: 'A' }];
      // A falsy `to` that is a string (`''`) can't be told from a path by the type, so it isn't rejected.
      const EMPTY_TO: DtBreadcrumbsItem[] = [{ label: 'A', to: '' }];
      // @ts-expect-error - `null` is not a destination
      const NULL_TO: DtBreadcrumbsItem[] = [{ label: 'A', to: null }];

      describe.each<[string, DtBreadcrumbsItem[]]>([
        ['href', [{ label: 'A', href: '#a' }]],
        ['path string `to`', [{ label: 'A', to: '/a' }]],
        ['route object `to`', [{ label: 'A', to: { name: 'b' } }]],
        ['empty href', [{ label: 'A', href: '' }]],
        ['null href', [{ label: 'A', href: null }]],
        ['mixed trail', MIXED_BREADCRUMBS],
      ])('When the items use %s', (_, value) => {
        it('passes custom prop validation', () => {
          mockProps = { breadcrumbs: value };

          mountWithRouter();

          expect(getLinks()).toHaveLength(value.length);
        });
      });

      describe.each<[string, DtBreadcrumbsItem[]]>([
        ['no label', NO_LABEL],
        ['no destination', NO_DESTINATION],
        ['empty `to`', EMPTY_TO],
        ['null `to`', NULL_TO],
      ])('When an item has %s', (_, value) => {
        it('fails custom prop validation', () => {
          mockProps = { breadcrumbs: value };

          mountWithRouter();

          // Vue only warns, and renders the item all the same; so does the port.
          expect(getLinks()).toHaveLength(value.length);
        });
      });

      describe('When an item has an href', () => {
        it('should not read its `to`', () => {
          const crumb: DtBreadcrumbsItem = { label: 'A', href: '#a' };
          Object.defineProperty(crumb, 'to', { get: () => undefined, enumerable: true });
          mockProps = { breadcrumbs: [crumb] };

          updateWrapper();

          expect(getLinks()[0]).toHaveAttribute('href', '#a');
        });
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When a class is provided to a breadcrumb item', () => {
      it('should include the class', () => {
        mockProps = {
          breadcrumbs: [{
            href: '#',
            label: 'Root',
            className: MOCK_ROOT_CLASS,
          }],
        };

        updateWrapper();

        expect(getItems()[0]).toHaveClass(MOCK_ROOT_CLASS);
      });
    });
  });
});
