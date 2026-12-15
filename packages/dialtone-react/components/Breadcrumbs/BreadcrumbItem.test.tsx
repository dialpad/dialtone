import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { DtBreadcrumbItem, type DtBreadcrumbItemProps } from './BreadcrumbItem';
import { BREADCRUMB_ITEM_SELECTED_MODIFIER } from './BreadcrumbsConstants';
import { createMemoryRouter } from '../../tests/helpers/router';

const baseProps: DtBreadcrumbItemProps = {
  label: 'Section',
};
const baseSlots: { default?: string } = {};

let mockProps: DtBreadcrumbItemProps = {};
let mockSlots: { default?: string } = {};

describe('DtBreadcrumbItem Tests', () => {
  const updateWrapper = () => render(
    <DtBreadcrumbItem {...baseProps} {...mockProps}>{mockSlots.default ?? baseSlots.default}</DtBreadcrumbItem>,
  );

  const getItem = () => screen.getByTestId('dt-breadcrumb-item');
  const getLink = () => screen.getByTestId('breadcrumb-item');

  // `back()` of the memory router shows whether a click pushed or replaced (see tests/helpers/router.tsx).
  const mountWithRouter = (path?: string) => {
    const { router, Provider } = createMemoryRouter(path);
    render(
      <Provider>
        <DtBreadcrumbItem {...baseProps} {...mockProps}>{mockSlots.default ?? baseSlots.default}</DtBreadcrumbItem>
      </Provider>,
    );
    return router;
  };

  beforeEach(() => {
    mockProps = {};
    mockSlots = {};
  });

  describe('Presentation Tests', () => {
    it('should render the breadcrumbItem', () => {
      updateWrapper();

      expect(getItem()).toBeInTheDocument();
    });

    describe('When a default slot is provided to breadcrumb item', () => {
      it('should render default slot label', () => {
        mockSlots = { default: 'Slotted section' };

        updateWrapper();

        expect(getItem()).toHaveTextContent(/^Slotted section$/);
      });
    });

    describe('When a label is provided to breadcrumb item', () => {
      it('should render label', () => {
        updateWrapper();

        expect(getItem()).toHaveTextContent(/^Section$/);
      });
    });

    it('should apply d-breadcrumbs__link class to the link element', () => {
      updateWrapper();

      expect(getLink()).toHaveClass('d-breadcrumbs__link');
    });

    describe('When an href is provided', () => {
      it('should render an anchor with that href', () => {
        mockProps = { href: '#section' };

        updateWrapper();

        expect(getLink().tagName).toBe('A');
        expect(getLink()).toHaveAttribute('href', '#section');
      });
    });

    describe.each(['', null])('When href is %j', href => {
      it('should render the placeholder href', () => {
        mockProps = { href };

        updateWrapper();

        expect(getLink()).toHaveAttribute('href', 'javascript:void(0)');
      });
    });
  });

  describe('Accessibility Tests', () => {
    describe('When selected with an href', () => {
      it('should mark the item selected and the link as the current location', () => {
        mockProps = { selected: true, href: '#section' };

        updateWrapper();

        expect(getItem()).toHaveClass(BREADCRUMB_ITEM_SELECTED_MODIFIER);
        expect(getLink()).toHaveAttribute('aria-current', 'location');
      });
    });

    describe('When the `to` destination is the current route', () => {
      it('should keep aria-current="location" when selected', () => {
        mockProps = { selected: true, to: '/c' };

        mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/c');
        expect(getLink()).toHaveAttribute('aria-current', 'location');
      });

      it('should not set aria-current when not selected, but keep the router active classes', () => {
        mockProps = { to: '/c' };

        mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/c');
        expect(getLink()).not.toHaveAttribute('aria-current');
        expect(getLink()).toHaveClass('router-link-active', 'router-link-exact-active');
      });
    });

    describe('When the `to` destination is a parent of the current nested route', () => {
      it('should get router-link-active but not router-link-exact-active or aria-current', () => {
        mockProps = { to: '/settings' };

        mountWithRouter('/settings/team');

        expect(getLink()).toHaveAttribute('href', '/settings');
        expect(getLink()).toHaveClass('router-link-active');
        expect(getLink()).not.toHaveClass('router-link-exact-active');
        expect(getLink()).not.toHaveAttribute('aria-current');
      });
    });
  });

  describe('Interactivity Tests', () => {
    describe('When `to` is a route location object', () => {
      it('should resolve the href and navigate on click', async () => {
        mockProps = { to: { name: 'b', params: { id: '1' } } };
        const router = mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/b/1');
        await userEvent.click(getLink());

        expect(router.path).toBe('/b/1');
      });
    });

    describe('When both `to` and `href` are provided', () => {
      it('should use the `to` destination', async () => {
        mockProps = { to: '/a', href: '#section' };
        const router = mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/a');
        await userEvent.click(getLink());

        expect(router.path).toBe('/a');
      });
    });

    describe.each([
      ['with bare `replace`', { replace: true }, '/'],
      ['without `replace`', {}, '/c'],
    ])('When a `to` item is clicked %s', (_, props, routeAfterBack) => {
      it(`should navigate, and back() should return to ${routeAfterBack}`, async () => {
        mockProps = { to: '/a', ...props };
        const router = mountWithRouter();

        await userEvent.click(getLink());
        expect(router.path).toBe('/a');

        router.back();
        expect(router.path).toBe(routeAfterBack);
      });
    });

    describe('When a `to` item is clicked with a modifier, another button or a target', () => {
      let router: ReturnType<typeof mountWithRouter>;
      let defaultPrevented: boolean | undefined;
      // jsdom would follow the resolved href; record what the browser would see once React's handlers have run
      // (they run at the root, so a listener on the body comes after them), then stop it.
      const recordAndStop = (event: Event) => {
        defaultPrevented = event.defaultPrevented;
        event.preventDefault();
      };

      beforeEach(() => {
        defaultPrevented = undefined;
        mockProps = { to: '/a' };
        document.body.addEventListener('click', recordAndStop);
      });

      afterEach(() => {
        document.body.removeEventListener('click', recordAndStop);
      });

      it('should navigate on a plain primary click (control)', async () => {
        router = mountWithRouter();
        expect(getLink()).toHaveAttribute('href', '/a');

        await userEvent.click(getLink());

        expect(defaultPrevented).toBe(true);
        expect(router.path).toBe('/a');
      });

      it.each([
        ['metaKey', { metaKey: true }],
        ['ctrlKey', { ctrlKey: true }],
        ['shiftKey', { shiftKey: true }],
        ['altKey', { altKey: true }],
        ['middle button', { button: 1 }],
      ])('should leave the click to the browser with %s', (_, init) => {
        router = mountWithRouter();
        expect(getLink()).toHaveAttribute('href', '/a');

        fireEvent.click(getLink(), init);

        expect(defaultPrevented).toBe(false);
        expect(router.path).toBe('/c');
      });

      it('should leave the click to the browser when target="_blank"', () => {
        mockProps = { to: '/a', target: '_blank' };
        router = mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/a');
        fireEvent.click(getLink());

        expect(defaultPrevented).toBe(false);
        expect(router.path).toBe('/c');
      });
    });

    describe('When the item has @click.capture.prevent', () => {
      it('should not navigate a `to` item', async () => {
        const onClickCapture = vi.fn((event: ReactMouseEvent) => event.preventDefault());
        const onClick = vi.fn();
        mockProps = { to: '/a', onClickCapture, onClick };
        const router = mountWithRouter();

        expect(getLink()).toHaveAttribute('href', '/a');
        await userEvent.click(getLink());

        expect(onClickCapture).toHaveBeenCalledTimes(1);
        // The bubble listeners ran, so the router saw the cancelled click.
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.path).toBe('/c');
      });
    });

    describe('When the item has @click.prevent', () => {
      it('should still navigate a `to` item', async () => {
        const onClick = vi.fn((event: ReactMouseEvent) => event.preventDefault());
        mockProps = { to: '/a', onClick };
        const router = mountWithRouter();

        await userEvent.click(getLink());

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(router.path).toBe('/a');
      });

      it('should prevent the default action of an `href` item', async () => {
        const onClick = vi.fn((event: ReactMouseEvent) => event.preventDefault());
        mockProps = { href: '#section', onClick };
        updateWrapper();

        await userEvent.click(getLink());

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(onClick.mock.calls[0][0].defaultPrevented).toBe(true);
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When link attributes are provided', () => {
      it('should forward them to the link', () => {
        mockProps = { href: '#section', target: '_blank', rel: 'noopener', 'data-test': 'crumb' } as
          DtBreadcrumbItemProps;

        updateWrapper();

        expect(getLink()).toHaveAttribute('target', '_blank');
        expect(getLink()).toHaveAttribute('rel', 'noopener');
        expect(getLink()).toHaveAttribute('data-test', 'crumb');
      });
    });

    describe('When class and style are provided', () => {
      it('should apply them to the list item, not the link', () => {
        mockProps = { className: 'my-crumb', style: { color: 'red' } };

        updateWrapper();

        expect(getItem()).toHaveClass('my-crumb');
        expect(getItem()).toHaveAttribute('style', 'color: red;');
        expect(getLink()).not.toHaveClass('my-crumb');
        expect(getLink()).not.toHaveAttribute('style');
      });
    });
  });
});
