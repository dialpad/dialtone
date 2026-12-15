import type { ElementType } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HighlightIdContext } from '../../common/keyboard-list-navigation';
import { DtLinkProvider, type DtRouterLinkProps } from '../../common/link';
import { withRouterLink } from '../../tests/helpers/link';
import { DtListItem, type DtListItemProps as ListItemProps } from './ListItem';

// The tests switch elementType, so props are typed for any element.
type DtListItemProps = ListItemProps<ElementType>;
import { LIST_ITEM_NAVIGATION_TYPES } from './ListItemConstants';

const MOCK_CLICK_STUB = vi.fn();

const baseProps: DtListItemProps = {
  id: 'dt-item',
  navigationType: LIST_ITEM_NAVIGATION_TYPES.ARROW_KEYS,
  role: 'option',
  onClick: MOCK_CLICK_STUB,
};
const baseHighlightId = () => 'dt-item2';

let mockProps: DtListItemProps = {};

describe('DtListItem tests', () => {
  let rerender: (ui: ReturnType<typeof tree>) => void;

  // Vue's `provide: { highlightId }` is the keyboard navigation context's value.
  const tree = (props: DtListItemProps) => (
    <HighlightIdContext.Provider value={baseHighlightId}>
      <DtListItem {...baseProps} {...props} />
    </HighlightIdContext.Provider>
  );

  const mountComponent = (props: DtListItemProps = mockProps) => {
    ({ rerender } = render(tree(props)));
  };

  // Vue's `wrapper.setProps`.
  const setProps = (props: DtListItemProps) => {
    rerender(tree({ ...mockProps, ...props }));
  };

  const getItem = () => screen.getByRole('option');
  const getListItemWrapper = () => screen.getByTestId('dt-list-item-wrapper');

  beforeEach(() => {
    MOCK_CLICK_STUB.mockClear();
    mountComponent();
  });

  afterEach(() => {
    mockProps = {};
  });

  describe('Presentation Tests', () => {
    it('should render the component', () => {
      expect(getItem()).toBeInTheDocument();
    });

    describe('When navigation type is set to tab', () => {
      beforeEach(() => {
        setProps({ navigationType: LIST_ITEM_NAVIGATION_TYPES.TAB });
      });

      it('should apply the focusable class to the wrapper.', () => {
        expect(getItem()).toHaveClass('d-list-item--focusable');
      });

      it('should add tabindex 0 to the wrapper.', () => {
        expect(getItem()).toHaveAttribute('tabindex', '0');
      });
    });

    describe('When navigation type is set to none', () => {
      beforeEach(() => {
        setProps({ navigationType: LIST_ITEM_NAVIGATION_TYPES.NONE });
      });

      it('should not apply the classes to the wrapper.', () => {
        expect(getItem()).not.toHaveClass('d-list-item--focusable');
        expect(getItem()).not.toHaveClass('d-list-item--highlighted');
      });

      it('should add tabindex -1 to the wrapper.', () => {
        expect(getItem()).toHaveAttribute('tabindex', '-1');
      });
    });

    describe('When item is not highlighted', () => {
      it('should not apply the class to the wrapper.', () => {
        expect(getItem()).not.toHaveClass('d-list-item--highlighted');
      });

      it('aria-selected should not be set', () => {
        expect(getItem()).toHaveAttribute('aria-selected', 'false');
      });
    });

    describe('When item is highlighted', () => {
      beforeEach(() => {
        setProps({ id: 'dt-item2' });
      });

      it('should apply the class to the wrapper.', () => {
        expect(getItem()).toHaveClass('d-list-item--highlighted');
      });

      it('aria-selected should be set to "true"', () => {
        expect(getItem()).toHaveAttribute('aria-selected', 'true');
      });
    });

    describe('When item is selected', () => {
      it('should render checkmark icon', () => {
        setProps({ selected: true });

        const icon = screen.getByTestId('dt-icon');

        expect(icon).toBeInTheDocument();
        expect(icon).toHaveClass('d-icon--check');
      });
    });

    describe('When element type is provided', () => {
      it('should use the provided element type on the wrapper.', () => {
        setProps({ elementType: 'div' });

        expect(getItem().tagName).toBe('DIV');
      });
    });

    describe('When element type is not provided', () => {
      it('should use the default element type on the wrapper.', () => {
        expect(getItem().tagName).toBe('LI');
      });
    });
  });

  describe('Interactivity Tests', () => {
    // Vue's `wrapper.trigger('keydown', { code })`: the key goes to the focused item.
    const pressKey = async (key: string) => {
      act(() => { getItem().focus(); });
      await userEvent.keyboard(key);
    };

    describe('When "Enter" key is pressed', () => {
      beforeEach(async () => {
        await pressKey('[Enter]');
      });

      it('should call listener', async () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalled();
      });

      it('should emit click event', () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalledTimes(1);
      });
    });

    describe('When "Space" key is pressed', () => {
      beforeEach(async () => {
        await pressKey('[Space]');
      });

      it('should call listener', async () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalled();
      });

      it('should emit click event', () => {
        expect(MOCK_CLICK_STUB).toHaveBeenCalledTimes(1);
      });
    });

    describe('When mousemove is triggered', () => {
      it('should emit mousemove event', async () => {
        const onMouseMove = vi.fn();
        setProps({ onMouseMove });

        await userEvent.hover(getItem());

        expect(onMouseMove).toHaveBeenCalledTimes(1);
      });
    });

    describe('When mouseleave is triggered', () => {
      it('should emit mouseleave event', async () => {
        const onMouseLeave = vi.fn();
        setProps({ onMouseLeave });

        await userEvent.hover(getItem());
        await userEvent.unhover(getItem());

        expect(onMouseLeave).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('Disabled Tests', () => {
    describe('When disabled is not set', () => {
      it('renders the same root attributes as before the prop existed', () => {
        const item = getItem();
        const attributes = Object.fromEntries(Array.from(item.attributes, a => [a.name, a.value]));
        expect(attributes).toEqual({
          id: 'dt-item',
          class: 'd-list-item',
          tabindex: '-1',
          role: 'option',
          'aria-selected': 'false',
        });
      });

      it('passes a consumer aria-disabled through and still emits click', async () => {
        setProps({ 'aria-disabled': 'true' });

        await userEvent.click(getItem());

        expect(getItem()).toHaveAttribute('aria-disabled', 'true');
        expect(getItem().className).toBe('d-list-item');
        expect(MOCK_CLICK_STUB).toHaveBeenCalledTimes(1);
      });
    });

    describe('When disabled', () => {
      beforeEach(() => {
        mockProps = { disabled: true };
        setProps({});
      });

      it('sets aria-disabled and the disabled modifier together', () => {
        expect(getItem()).toHaveAttribute('aria-disabled', 'true');
        expect(getItem().className).toBe('d-list-item d-list-item--disabled');
      });

      it('emits pointer events except click', async () => {
        const onMouseMove = vi.fn();
        const onMouseLeave = vi.fn();
        setProps({ onMouseMove, onMouseLeave });

        await userEvent.click(getItem());
        await userEvent.hover(getItem());
        await userEvent.unhover(getItem());

        expect(MOCK_CLICK_STUB).not.toHaveBeenCalled();
        expect(onMouseMove).toHaveBeenCalled();
        expect(onMouseLeave).toHaveBeenCalledTimes(1);
      });

      it('cancels the native activation of a disabled link row', () => {
        mockProps = { disabled: true, elementType: 'a', href: '/settings', role: 'menuitem' };
        setProps({});
        const link = screen.getByRole('menuitem');
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        act(() => { link.dispatchEvent(click); });

        expect(click.defaultPrevented).toBe(true);
      });

      it('keeps the keyboard highlight', () => {
        // baseHighlightId highlights dt-item2.
        setProps({ id: 'dt-item2' });

        expect(getItem().className).toBe('d-list-item d-list-item--highlighted d-list-item--disabled');
        expect(getItem()).toHaveAttribute('aria-selected', 'true');
      });

      it('stays focusable for tab navigation', () => {
        setProps({ navigationType: LIST_ITEM_NAVIGATION_TYPES.TAB });

        expect(getItem()).toHaveAttribute('tabindex', '0');
      });
    });
  });

  describe('Extendability Tests', () => {
    describe('When type is "default" and "wrapperClass" prop is provided', () => {
      beforeEach(() => {
        setProps({ wrapperClass: 'custom-class' });
      });

      it('should apply the provided class to the wrapper.', () => {
        expect(getListItemWrapper()).toHaveClass('custom-class');
      });
    });
  });

  describe('Slot Forwarding Tests', () => {
    describe('When start slot is provided', () => {
      beforeEach(() => {
        mockProps = { start: 'start content' };
        setProps({});
      });

      it('should forward start slot to item layout', () => {
        expect(getItem()).toHaveTextContent('start content');
      });
    });

    describe('When end slot is provided', () => {
      beforeEach(() => {
        mockProps = { end: 'end content' };
        setProps({});
      });

      it('should forward end slot to item layout', () => {
        expect(getItem()).toHaveTextContent('end content');
      });
    });

    describe('When left slot is provided (deprecated)', () => {
      beforeEach(() => {
        mockProps = { left: 'left content' };
        setProps({});
      });

      it('should forward left slot to item layout', () => {
        expect(getItem()).toHaveTextContent('left content');
      });
    });

    describe('When right slot is provided (deprecated)', () => {
      beforeEach(() => {
        mockProps = { right: 'right content' };
        setProps({});
      });

      it('should forward right slot to item layout', () => {
        expect(getItem()).toHaveTextContent('right content');
      });
    });
  });
});

describe('ListItem contextual roles', () => {
  it('keeps ordinary selected list content as listitem', () => {
    render(<DtListItem selected />);
    const item = screen.getByRole('listitem');
    expect(item).not.toHaveAttribute('aria-selected');
    expect(item).not.toHaveAttribute('aria-checked');
  });

  it('keeps checked state independent of menu radio highlight', async () => {
    const tree = (selected: boolean) => (
      <DtListItem id="radio" role="menuitemradio" selected={selected} navigationType="arrow-keys" />
    );
    const { rerender } = render(tree(true));
    const item = screen.getByRole('menuitemradio');
    expect(item).toHaveAttribute('aria-checked', 'true');
    expect(item).not.toHaveAttribute('aria-selected');
    await userEvent.hover(item);
    expect(item).toHaveClass('d-list-item--highlighted');
    expect(item).toHaveAttribute('aria-checked', 'true');
    rerender(tree(false));
    expect(item).toHaveAttribute('aria-checked', 'false');
  });

  it.each(['Enter', 'Space'])('activates a menu radio once on %s with the default action prevented', async code => {
    const onClick = vi.fn();
    render(<DtListItem id="radio" role="menuitemradio" navigationType="arrow-keys" onClick={onClick} />);
    act(() => { screen.getByRole('menuitemradio').focus(); });
    await userEvent.keyboard(`[${code}]`);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0].defaultPrevented).toBe(true);
  });

  it.each(['Enter', 'Space'])('refuses %s on a disabled menu radio with the default action still prevented', async code => {
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <DtListItem
        id="radio"
        role="menuitemradio"
        navigationType="arrow-keys"
        disabled
        onClick={onClick}
        onKeyDown={onKeyDown}
      />,
    );
    act(() => { screen.getByRole('menuitemradio').focus(); });
    await userEvent.keyboard(`[${code}]`);
    expect(onClick).not.toHaveBeenCalled();
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0].defaultPrevented).toBe(true);
  });

  it('preserves option highlight markup without inferring a radio', async () => {
    render(<DtListItem role="option" selected navigationType="arrow-keys" />);
    const item = screen.getByRole('option');
    expect(item).toHaveAttribute('aria-selected', 'false');
    expect(item).not.toHaveAttribute('aria-checked');
    await userEvent.hover(item);
    expect(item).toHaveAttribute('aria-selected', 'true');
  });

  it('highlights a menuitem without aria-selected, which menuitem does not support', async () => {
    render(<DtListItem role="menuitem" selected navigationType="arrow-keys" />);
    const item = screen.getByRole('menuitem');
    await userEvent.hover(item);
    expect(item).toHaveClass('d-list-item--highlighted');
    expect(item).not.toHaveAttribute('aria-selected');
    expect(item).not.toHaveAttribute('aria-checked');
  });
});

// A link component like react-router's `Link`, which dialtone-vue's vue-router tests have no counterpart for: it
// calls `onClick` first and navigates only when the click is still uncanceled, unmodified and the primary button.
// `current` is the route it treats as the current page.
function createRouterLink (current: string) {
  const navigate = vi.fn();
  function RouterLink ({ to, replace, onClick, className, ref, ...rest }: DtRouterLinkProps) {
    const href = typeof to === 'string' ? to : String(to.path);
    const exact = href === current;
    return (
      <a
        {...rest}
        ref={ref}
        href={href}
        aria-current={exact ? 'page' : undefined}
        className={[className, exact && 'router-link-active router-link-exact-active'].filter(Boolean).join(' ')}
        onClick={event => {
          onClick?.(event);
          const modified = event.metaKey || event.altKey || event.ctrlKey || event.shiftKey;
          if (!event.defaultPrevented && !modified && event.button === 0) {
            event.preventDefault();
            navigate(href, { replace: Boolean(replace) });
          }
        }}
      />
    );
  }
  return { RouterLink, navigate };
}

describe('ListItem links', () => {
  const { RouterLink, navigate } = createRouterLink('/c');
  const renderItem = (props: DtListItemProps, { withRouter = true }: { withRouter?: boolean } = {}) => {
    const row = <DtListItem {...props}>Settings</DtListItem>;
    return render(withRouter ? <DtLinkProvider component={RouterLink}>{row}</DtLinkProvider> : row);
  };
  // The row: an anchor without a destination has no link role, so it's found by its text.
  const getRow = () => screen.getByText('Settings').closest('.d-list-item') as HTMLElement;

  // A dispatched event exposes defaultPrevented; user-event's keyboard doesn't return the event.
  const dispatchKey = (el: Element, code: string) => {
    const event = new KeyboardEvent('keydown', {
      code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true,
    });
    act(() => { el.dispatchEvent(event); });
    return event;
  };

  // Whether the click reached the document uncanceled; then cancels it, since jsdom can't navigate.
  const isLeftToBrowser = (el: Element, init: MouseEventInit) => {
    let leftToBrowser: boolean | undefined;
    document.addEventListener('click', event => {
      leftToBrowser = !event.defaultPrevented;
      event.preventDefault();
    }, { once: true });
    fireEvent.click(el, init);
    return leftToBrowser;
  };

  beforeEach(() => {
    navigate.mockClear();
  });

  describe('Presentation', () => {
    it('renders an anchor with href, target and rel, ignoring elementType', () => {
      renderItem({ href: '#settings', target: '_blank', rel: 'noopener', elementType: 'div', role: 'menuitem' });

      const row = getRow();
      expect(row.tagName).toBe('A');
      expect(row).toHaveAttribute('href', '#settings');
      expect(row).toHaveAttribute('target', '_blank');
      expect(row).toHaveAttribute('rel', 'noopener');
      expect(row).toHaveAttribute('role', 'menuitem');
      expect(row).toHaveClass('d-list-item--link');
    });

    it('renders a router link for to, with the router href and without target or rel', () => {
      renderItem({ to: '/settings', href: '#ignored', target: '_blank', rel: 'noopener', role: 'menuitem' });

      const row = getRow();
      expect(row.tagName).toBe('A');
      expect(row).toHaveAttribute('href', '/settings');
      expect(row).not.toHaveAttribute('target');
      expect(row).not.toHaveAttribute('rel');
    });

    // aria-current and the active classes come from the app's link component, as react-router's NavLink does.
    it('marks an exact-active router link row as the current page', () => {
      renderItem({ to: '/c', role: 'menuitem' });

      const row = getRow();
      expect(row).toHaveAttribute('aria-current', 'page');
      expect(row).toHaveClass('router-link-active', 'router-link-exact-active', 'd-list-item');
    });

    // A standalone link keeps the link role and the browser's tab stop; every other link row is focusable
    // by script whether or not it's disabled, and is a tab stop only with navigation-type tab.
    it.each([
      ['a standalone link row', {}, undefined, undefined],
      ['a disabled standalone link row', { disabled: true }, 'link', '-1'],
      ['a disabled standalone router link row', { to: '/settings', disabled: true }, 'link', '-1'],
      ['a menu link row', { role: 'menuitem' }, 'menuitem', '-1'],
      ['a disabled menu link row', { role: 'menuitem', disabled: true }, 'menuitem', '-1'],
      ['a tab-navigated menu link row', { role: 'menuitem', navigationType: 'tab' }, 'menuitem', '0'],
      ['an arrow-key menu link row', { role: 'menuitem', navigationType: 'arrow-keys' }, 'menuitem', '-1'],
    ] as [string, DtListItemProps, string | undefined, string | undefined][])(
      'gives %s its role and tabindex',
      (_, props, role, tabindex) => {
        renderItem({ href: '#settings', ...props });

        const row = getRow();
        if (role === undefined) expect(row).not.toHaveAttribute('role');
        else expect(row).toHaveAttribute('role', role);
        if (tabindex === undefined) expect(row).not.toHaveAttribute('tabindex');
        else expect(row).toHaveAttribute('tabindex', tabindex);
      },
    );

    // The stub stands in for the app's link component, as Vue Test Utils' RouterLinkStub for RouterLink. React has
    // no router to install besides it, so both runs render the same.
    it.each([false, true])('renders a to row under RouterLinkStub (router installed: %s)', () => {
      render(withRouterLink(<DtListItem to="/settings" role="menuitem">Settings</DtListItem>));
      const row = screen.getByTestId('router-link-stub');

      expect(row.tagName).toBe('A');
      expect(row).toHaveAttribute('href', '/settings');
      expect(row).toHaveAttribute('data-to', '/settings');
      expect(row).not.toHaveAttribute('aria-current');
      expect(row).not.toHaveClass('router-link-active');
    });

    it('renders a to row under RouterLinkStub without a warning', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(withRouterLink(<DtListItem to="/settings" role="menuitem">Settings</DtListItem>));

      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it('renders an empty href', () => {
      renderItem({ elementType: 'a', href: '' });

      expect(getRow()).toHaveAttribute('href', '');
    });

    // The link component owns its active class names, so an app's own (even empty) ones are what the row gets.
    it('uses the router\'s active class names, including empty ones', () => {
      function CustomClassesLink ({ to, className, ref, ...rest }: DtRouterLinkProps) {
        return <a {...rest} ref={ref} href={String(to)} className={`${className} is-current`} />;
      }
      render(
        <DtLinkProvider component={CustomClassesLink}>
          <DtListItem to="/" role="menuitem">Settings</DtListItem>
        </DtLinkProvider>,
      );

      expect(getRow()).toHaveClass('is-current');
      expect(getRow()).not.toHaveClass('router-link-active');
    });

    it('renders an inert anchor and warns once when to is set without a router', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { rerender } = renderItem({ to: '/settings', role: 'menuitem' }, { withRouter: false });
      rerender(<DtListItem to="/a" role="menuitem">Settings</DtListItem>);

      const row = getRow();
      expect(row.tagName).toBe('A');
      expect(row).not.toHaveAttribute('href');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('needs a link component');
      warn.mockRestore();
    });
  });

  describe('Interactivity', () => {
    it.each([
      ['href', { href: '#settings' }],
      ['to', { to: '/settings' }],
    ] as [string, DtListItemProps][])('leaves Enter on a %s row to the browser, then emits once for its click', (_, linkProps) => {
      const onClick = vi.fn();
      renderItem({ ...linkProps, role: 'menuitem', navigationType: 'arrow-keys', onClick });

      const keydown = dispatchKey(getRow(), 'Enter');
      expect(keydown.defaultPrevented).toBe(false);
      expect(onClick).not.toHaveBeenCalled();

      // Stands in for the browser's native activation, which jsdom doesn't perform on Enter.
      isLeftToBrowser(getRow(), {});
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('navigates once on a router link row click', () => {
      renderItem({ to: '/settings', role: 'menuitem' });

      const notCanceled = fireEvent.click(getRow());

      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/settings', { replace: false });
      expect(notCanceled).toBe(false);
    });

    it('replaces the history entry when replace is set', () => {
      renderItem({ to: '/a', replace: true, role: 'menuitem' });

      fireEvent.click(getRow());

      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('/a', { replace: true });
    });

    it('emits click before navigating, so a click handler can cancel the navigation', () => {
      renderItem({ to: '/settings', role: 'menuitem', onClick: event => event.preventDefault() });

      fireEvent.click(getRow());

      expect(navigate).not.toHaveBeenCalled();
    });

    it('emits click without navigating for Space, as a non-link row does', () => {
      const onClick = vi.fn();
      renderItem({ to: '/settings', role: 'menuitem', navigationType: 'arrow-keys', onClick });

      dispatchKey(getRow(), 'Space');

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][0].nativeEvent).toBeInstanceOf(KeyboardEvent);
      expect(navigate).not.toHaveBeenCalled();
    });

    it.each(['metaKey', 'ctrlKey', 'shiftKey', 'altKey'])('leaves a %s click on a router link row to the browser', modifier => {
      const onClick = vi.fn();
      renderItem({ to: '/settings', role: 'menuitem', onClick });

      expect(isLeftToBrowser(getRow(), { [modifier]: true })).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('activates a menu radio link row through the browser and keeps its checked state', () => {
      const onClick = vi.fn();
      renderItem({ to: '/settings', role: 'menuitemradio', selected: true, navigationType: 'arrow-keys', onClick });

      const keydown = dispatchKey(getRow(), 'Enter');
      fireEvent.click(getRow());

      expect(keydown.defaultPrevented).toBe(false);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(getRow()).toHaveAttribute('aria-checked', 'true');
    });

    it('keeps emitting click for Enter on an element-type="a" row without href', () => {
      const onClick = vi.fn();
      renderItem({ elementType: 'a', role: 'menuitem', onClick });

      dispatchKey(getRow(), 'Enter');

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('keeps emitting click for Enter a parent already canceled on a link row', () => {
      // The browser won't activate a link for a canceled Enter, so the row has to emit.
      document.addEventListener('keydown', event => event.preventDefault(), { capture: true, once: true });
      const onClick = vi.fn();
      renderItem({ href: '#settings', role: 'menuitem', onClick });

      dispatchKey(getRow(), 'Enter');

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('emits click once for Enter its own keydown listener cancels on a link row', () => {
      const onClick = vi.fn();
      renderItem({ href: '#settings', role: 'menuitem', onClick, onKeyDown: event => event.preventDefault() });

      const keydown = dispatchKey(getRow(), 'Enter');

      expect(keydown.defaultPrevented).toBe(true);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    // Differs from Vue: a key typed in a descendant never activates the item here (react-components.md's port of
    // the first DtListItem), so the Enter goes to the row itself, the way a user's focus would have it.
    it('keeps emitting click for Enter pressed on content inside a link row', async () => {
      const onClick = vi.fn();
      render(
        <DtListItem href="#settings" role="menuitem" onClick={onClick}>
          <span data-qa="inner">Settings</span>
        </DtListItem>,
      );
      const row = screen.getByRole('menuitem');
      act(() => { row.focus(); });

      await userEvent.keyboard('[Enter]');

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('inner').closest('a')).toBe(row);
    });

    it('activates a consumer element-type="a" row once per Enter and once per Space', () => {
      const onSelect = vi.fn();
      renderItem({
        elementType: 'a',
        // A consumer's own role: not one of DtListItem's, so it only type-checks through a cast.
        role: 'link' as DtListItemProps['role'],
        navigationType: 'tab',
        href: '#calendar',
        target: '_blank',
        rel: 'noopener noreferrer',
        onClick: onSelect,
      });

      const row = getRow();
      expect(row).toHaveAttribute('href', '#calendar');
      expect(row).toHaveAttribute('target', '_blank');
      expect(row).toHaveAttribute('rel', 'noopener noreferrer');

      dispatchKey(row, 'Enter');
      isLeftToBrowser(row, {});
      expect(onSelect).toHaveBeenCalledTimes(1);

      dispatchKey(row, 'Space');
      expect(onSelect).toHaveBeenCalledTimes(2);
    });
  });

  describe('Disabled', () => {
    it.each([
      ['href', { href: '#settings', target: '_blank', rel: 'noopener' }],
      ['to', { to: '/settings' }],
    ] as [string, DtListItemProps][])('renders a disabled %s row without a destination', (_, linkProps) => {
      renderItem({ ...linkProps, role: 'menuitem', disabled: true });

      const row = getRow();
      expect(row.tagName).toBe('A');
      expect(row).not.toHaveAttribute('href');
      expect(row).not.toHaveAttribute('target');
      expect(row).not.toHaveAttribute('rel');
      expect(row).toHaveAttribute('aria-disabled', 'true');
    });

    it('ignores a click on a disabled router link row', () => {
      const onClick = vi.fn();
      renderItem({ to: '/settings', role: 'menuitem', disabled: true, onClick });

      const notCanceled = fireEvent.click(getRow());

      expect(notCanceled).toBe(false);
      expect(onClick).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it.each(['Enter', 'Space'])('ignores %s on a disabled router link row', code => {
      const onClick = vi.fn();
      renderItem({ to: '/settings', role: 'menuitem', disabled: true, onClick });

      const keydown = dispatchKey(getRow(), code);

      expect(keydown.defaultPrevented).toBe(true);
      expect(onClick).not.toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('ignores a middle click on a disabled link row', () => {
      const onAuxClick = vi.fn();
      renderItem({ href: '#settings', role: 'menuitem', disabled: true, onAuxClick });

      const notCanceled = fireEvent(getRow(), new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));

      expect(notCanceled).toBe(false);
      expect(onAuxClick).not.toHaveBeenCalled();
    });

    it('still calls a consumer onAuxClickCapture on a disabled link row, after the guard', () => {
      const onAuxClickCapture = vi.fn();
      const onAuxClick = vi.fn();
      renderItem({ href: '#settings', role: 'menuitem', disabled: true, onAuxClickCapture, onAuxClick });

      const notCanceled = fireEvent(getRow(), new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));

      expect(notCanceled).toBe(false);
      expect(onAuxClickCapture).toHaveBeenCalledTimes(1);
      expect(onAuxClick).not.toHaveBeenCalled();
    });

    it('forwards a callback ref\'s cleanup and keeps the ref stable across re-renders', () => {
      const cleanup = vi.fn();
      const ref = vi.fn((_el: HTMLElement | null) => cleanup);
      const { rerender, unmount } = render(<DtListItem ref={ref}>Settings</DtListItem>);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLElement);

      rerender(<DtListItem ref={ref} selected>Settings</DtListItem>);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();

      unmount();
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(ref).toHaveBeenCalledTimes(1);
    });

    it('calls a callback ref without a cleanup with null on unmount', () => {
      const ref = vi.fn();
      const { unmount } = render(<DtListItem ref={ref}>Settings</DtListItem>);
      unmount();
      expect(ref).toHaveBeenLastCalledWith(null);
    });

    // Vue skips a listener attached in the millisecond of an event another of the row's listeners saw first, so
    // only a disabled link row carries the guard. React has no such timing rule: an enabled row always passes it.
    it.each([
      ['an enabled link row', { href: '#settings' }],
      ['a row that isn\'t a link', {}],
    ] as [string, DtListItemProps][])('passes a middle click to %s in the millisecond it mounts', (_, props) => {
      const onAuxClick = vi.fn();
      renderItem({ ...props, role: 'menuitem', onAuxClick });

      fireEvent(getRow(), new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));

      expect(onAuxClick).toHaveBeenCalledTimes(1);
    });

    it('leaves middle click alone on a disabled row that isn\'t a link', () => {
      const onAuxClick = vi.fn();
      renderItem({ role: 'menuitem', disabled: true, onAuxClick });

      const notCanceled = fireEvent(getRow(), new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true }));

      expect(notCanceled).toBe(true);
      expect(onAuxClick).toHaveBeenCalledTimes(1);
    });

    // The element itself changes (the link component's `<a>` becomes a plain one), so React can't keep the node as
    // Vue does; the row takes focus back, and href goes away.
    it('keeps the same focused element when a router link row becomes disabled', () => {
      const props = { to: '/settings', role: 'menuitem', navigationType: 'arrow-keys' } as const;
      const { rerender } = renderItem(props);
      act(() => { getRow().focus(); });
      expect(document.activeElement).toBe(getRow());

      rerender(
        <DtLinkProvider component={RouterLink}>
          <DtListItem {...props} disabled>Settings</DtListItem>
        </DtLinkProvider>,
      );

      expect(document.activeElement).toBe(getRow());
      expect(getRow()).not.toHaveAttribute('href');
    });
  });
});
