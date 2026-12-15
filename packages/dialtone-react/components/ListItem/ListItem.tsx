import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ElementType,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cx, type ClassValue } from '../../common/cx';
import { devWarn } from '../../common/dev';
import { useHighlightIdContext } from '../../common/keyboard-list-navigation';
import { DtRouterLink, useLinkComponent, type DtLinkTo } from '../../common/link';
import { DtIconCheck } from '../../icons';
import { DtItemLayout } from '../ItemLayout';
import {
  LIST_ITEM_NAVIGATION_TYPES,
  LIST_ITEM_TYPES,
  type ListItemNavigationType,
  type ListItemRole,
  type ListItemType,
} from './ListItemConstants';

interface DtListItemOwnProps<T extends ElementType = 'li'> {
  /** Additional classes for the root element. */
  className?: string;

  /** Id for the item. Defaults to a generated unique id. */
  id?: string;

  /**
   * Contextual role: listitem for ordinary lists, menuitem for menu actions,
   * menuitemradio for persistent mutually exclusive menu choices, option for listboxes.
   * selected never changes the role automatically.
   * @values listitem, menuitem, option, menuitemradio
   */
  role?: ListItemRole;

  /**
   * HTML element type (tag name) of the content wrapper element.
   * Ignored when `href` or `to` is set: the row renders a link.
   */
  elementType?: T;

  /**
   * Renders the row as an `<a>` with this URL, for standard browser navigation.
   * A link row with the default `listitem` role renders no role, keeping the link role;
   * in an ordinary list, put it inside an `li`. Don't put interactive content inside a link row.
   * Not supported in DtCombobox, whose `option` rows are chosen from the input.
   */
  href?: string | null;

  /**
   * A router location (a path or a location object). Renders the row as the DtLinkProvider's link component for
   * client-side navigation. Takes precedence over `href`. Without a link component, the row renders an `<a>`
   * without a destination and warns in development.
   */
  to?: DtLinkTo | null;

  /**
   * HTML anchor target attribute. Only applied when using the `href` prop.
   * @values _self, _blank, _parent, _top
   */
  target?: string | null;

  /** HTML anchor rel attribute. Only applied when using the `href` prop. */
  rel?: string | null;

  /**
   * When true, navigation doesn't leave a history entry. Only applied when using the `to` prop.
   * @values true, false
   */
  replace?: boolean;

  /**
   * The type of child list item to use.
   * @values default, custom
   * @default 'default'
   */
  type?: ListItemType;

  /**
   * The type of navigation that this component should support.
   * - "arrow-keys" for items that are navigated with UP/DOWN keys.
   * - "tab" for items that are navigated using the TAB key.
   * - "none" for static items that are not interactive.
   * @values arrow-keys, tab, none
   * @default 'none'
   */
  navigationType?: ListItemNavigationType;

  /** Shows a selected checkmark. For menuitemradio, also sets aria-checked independently of highlight. */
  selected?: boolean;

  /**
   * Marks the item unavailable. Sets aria-disabled="true" and the disabled style, and stops
   * the item from calling onClick for pointer, Enter or Space activation. The item stays
   * focusable and reachable by keyboard navigation, and still calls onKeyDown, onMouseMove and
   * onMouseLeave. Only the item's own activation is gated: a parent that selects by
   * highlighted index, such as Combobox on Enter, must check availability itself.
   * Don't also set an aria-disabled attribute: it overrides the announced state, while this prop
   * still controls the style and activation.
   * A disabled link row renders without its destination (`href`, `target` and `rel`), so no
   * mouse button opens it.
   */
  disabled?: boolean;

  /**
   * Additional classes to apply to the wrapper element, note: it only applies on "default" type.
   * Same API as Vue's class binding: a string, an object or an array.
   */
  wrapperClass?: ClassValue;

  /** Slot for the start content. */
  start?: ReactNode;

  /** @deprecated Use start */
  left?: ReactNode;

  /** Slot for the end content. */
  end?: ReactNode;

  /** @deprecated Use end */
  right?: ReactNode;

  /** Slot for the content below the main content. */
  subtitle?: ReactNode;

  /** Slot for the content below the subtitle. */
  blockEnd?: ReactNode;

  /** @deprecated Use blockEnd */
  bottom?: ReactNode;

  /** Slot for the main content. In the "custom" type, it is the whole content of the item. */
  children?: ReactNode;

  /** Native click event. Also called, with the keyboard event, when Enter or Space is pressed. */
  onClick?: (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void;

  /** Key down event. */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;

  /** Native mouse move event. */
  onMouseMove?: (event: MouseEvent<HTMLElement>) => void;

  /** Native mouse leave event. */
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void;
}

/** Like Vue's `$attrs`, every other attribute goes on the root element, `ref` included. */
export type DtListItemProps<T extends ElementType = 'li'> =
  DtListItemOwnProps<T> & Omit<ComponentPropsWithRef<T>, keyof DtListItemOwnProps<T>>;

/**
 * A list item is an element that can be used to represent individual items in a list.
 * @see https://dialtone.dialpad.com/components/list_item.html
 */
export function DtListItem<T extends ElementType = 'li'> ({
  id: idProp,
  role = 'listitem',
  elementType = 'li' as T, // the default is the T default
  href = null,
  to = null,
  target = null,
  rel = null,
  replace = false,
  type = LIST_ITEM_TYPES.DEFAULT,
  navigationType = LIST_ITEM_NAVIGATION_TYPES.NONE,
  selected = false,
  disabled = false,
  wrapperClass = '',
  start,
  left,
  end,
  right,
  subtitle,
  blockEnd,
  bottom,
  children,
  className,
  onClick,
  onKeyDown,
  onMouseMove,
  onMouseLeave,
  ...rest
}: DtListItemProps<T>) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const highlightId = useHighlightIdContext();
  const [mouseHighlighted, setMouseHighlighted] = useState(false);

  const isDefaultType = type === LIST_ITEM_TYPES.DEFAULT;
  const isFocusable = navigationType === LIST_ITEM_NAVIGATION_TYPES.TAB;
  const isHoverable = navigationType !== LIST_ITEM_NAVIGATION_TYPES.NONE;

  // For keyboard navigation, whether this item is currently highlighted.
  // An injected highlightId overrides the default mouseover highlight.
  const injectedHighlightId = highlightId?.();
  const isHighlighted = isHoverable
    ? (injectedHighlightId ? id === injectedHighlightId : mouseHighlighted)
    : false;

  const isMenuItemRadio = role === 'menuitemradio';

  // An empty href is a valid URL (the current page).
  const isLink = Boolean(to) || (href !== null && href !== undefined);
  // A link row with the default role, outside a widget: it keeps the link's own semantics.
  const isStandaloneLink = isLink && role === 'listitem';
  // Without a link component from DtLinkProvider a `to` row renders an `<a>` without a destination, as Vue does
  // without vue-router.
  const linkComponent = useLinkComponent();
  const isRouterLinkRow = Boolean(to) && linkComponent !== null;
  const missingLinkComponent = Boolean(to) && linkComponent === null;

  // The listitem role would replace a link's own role. A disabled link has no href, so it states the role itself.
  const rowRole = isStandaloneLink ? (disabled ? 'link' : undefined) : role;
  // A static standalone link keeps the browser's own tab stop. Every other row stays focusable by script, so a row
  // keeps focus when it becomes disabled and its href goes away.
  const rowTabIndex = isFocusable ? 0 : (isStandaloneLink && !isHoverable && !disabled ? undefined : -1);
  // `to` rows get their href from the link component; an href row without a destination, when disabled, has none.
  const linkAttrs = isLink && !disabled && !to
    ? { href: href ?? undefined, target: target ?? undefined, rel: rel ?? undefined }
    : {};

  // Vue's `created()` watcher on `to`, once per instance.
  const warnedRef = useRef(false);
  useEffect(() => {
    if (warnedRef.current || !missingLinkComponent) return;
    warnedRef.current = true;
    devWarn('DtListItem: "to" needs a link component from DtLinkProvider. The row renders without a destination.');
  }, [missingLinkComponent]);

  // A disabled `to` row swaps its link component for a plain `<a>`, a new element that React doesn't focus. Vue keeps
  // the node, so the row keeps focus: note the focused row while rendering, and refocus the element that replaced it.
  const rowRef = useRef<HTMLElement | null>(null);
  const focusedRowRef = useRef<HTMLElement | null>(null);
  if (isLink && typeof document !== 'undefined' && rowRef.current && rowRef.current === document.activeElement) {
    focusedRowRef.current = rowRef.current;
  }
  useLayoutEffect(() => {
    const focused = focusedRowRef.current;
    focusedRowRef.current = null;
    if (focused && rowRef.current && focused !== rowRef.current && Boolean(to)) rowRef.current.focus();
  });
  const consumerRef = rest.ref as Ref<HTMLElement> | undefined;
  // Stable per consumer ref. React 19 calls the cleanup a callback ref returns on detach instead of calling it with
  // null, so return one: the consumer's own if it returned one, else the ref with null.
  const setRowRef = useCallback((element: HTMLElement | null) => {
    rowRef.current = element;
    let consumerCleanup: void | (() => void);
    if (typeof consumerRef === 'function') consumerCleanup = consumerRef(element) as void | (() => void);
    else if (consumerRef) consumerRef.current = element;
    return () => {
      rowRef.current = null;
      if (typeof consumerCleanup === 'function') consumerCleanup();
      else if (typeof consumerRef === 'function') consumerRef(null);
      else if (consumerRef) consumerRef.current = null;
    };
  }, [consumerRef]);

  // The guard always runs; the consumer's own capture handler is still called after it, as Vue's merged listeners.
  const consumerAuxClickCapture = (rest as { onAuxClickCapture?: (event: MouseEvent<HTMLElement>) => void })
    .onAuxClickCapture;
  const handleAuxClickCapture = (event: MouseEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    consumerAuxClickCapture?.(event);
  };

  const handleClick = (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
    if (disabled) {
      // Also cancel the native default, such as navigation when elementType is "a".
      event.preventDefault();
      return;
    }
    // A `to` row's link component navigates after this, unless the handler cancels the event.
    onClick?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const root = event.currentTarget;
    // event.key, not event.code, so the keypad Enter activates too.
    const isEnter = event.key === 'Enter';
    const isSpace = event.key === ' ';
    // The browser turns Enter on a link with a destination into a click, which calls onClick; calling it here too
    // would double it. Only the anchor itself activates natively, and not for an Enter already canceled.
    const isNativeLinkEnter = isEnter && event.target === root && !event.defaultPrevented &&
      root instanceof HTMLAnchorElement && root.hasAttribute('href');
    // A native button also turns Enter and Space into a click. A menu radio cancels the key's default, which also
    // cancels that native click, so it synthesizes its own. Keys typed in a descendant (an input) don't activate the
    // item.
    const activatesNatively = isNativeLinkEnter || (!isMenuItemRadio && root instanceof HTMLButtonElement);
    if ((isEnter || isSpace) && event.target === root && !activatesNatively) {
      // Space would otherwise scroll the page.
      if (isSpace || isMenuItemRadio) event.preventDefault();
      handleClick(event);
    }
    onKeyDown?.(event);
    // The row's own keydown handler canceled Enter, so the browser won't click: call onClick here.
    if (isNativeLinkEnter && event.defaultPrevented) handleClick(event);
  };

  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    setMouseHighlighted(true);
    onMouseMove?.(event);
  };

  const handleMouseLeave = (event: MouseEvent<HTMLElement>) => {
    setMouseHighlighted(false);
    onMouseLeave?.(event);
  };

  const content = isDefaultType
    ? (
      <DtItemLayout
        unstyled
        className={cx('d-list-item__wrapper', wrapperClass)}
        startClass="d-list-item__left"
        contentClass="d-list-item__content"
        titleClass="d-list-item__title"
        subtitleClass="d-list-item__subtitle"
        blockEndClass="d-list-item__bottom"
        endClass="d-list-item__right"
        selectedClass="d-list-item__selected"
        data-qa="dt-list-item-wrapper"
        start={start}
        left={left}
        subtitle={subtitle}
        blockEnd={blockEnd}
        bottom={bottom}
        end={end}
        right={right}
        selected={selected ? <DtIconCheck size="200" /> : undefined}
      >
        {children}
      </DtItemLayout>
    )
    : children;

  const rowProps = {
    id,
    className: cx('d-list-item', {
      'd-list-item--focusable': isFocusable,
      'd-list-item--highlighted': isHighlighted,
      'd-list-item--static': !isHoverable,
      'd-list-item--disabled': disabled,
      'd-list-item--link': isLink,
    }, className),
    tabIndex: rowTabIndex,
    role: rowRole,
    // Highlight is a listbox option's selection; menuitem rows don't support aria-selected.
    'aria-selected': role === 'option' ? isHighlighted : undefined,
    'aria-checked': isMenuItemRadio ? selected : undefined,
    'aria-disabled': disabled ? 'true' as const : undefined,
    ...linkAttrs,
    ...rest,
    // A disabled link row has no destination. Capture runs before a consumer's onAuxClick on the row.
    ...(disabled && isLink && { onAuxClickCapture: handleAuxClickCapture }),
    ref: setRowRef,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
    onMouseMove: handleMouseMove,
    onMouseLeave: handleMouseLeave,
  };

  // A `to` row renders through the app's link component (DtLinkProvider). A disabled one renders an `<a>` without a
  // destination instead, since the link component always renders its `href`.
  if (isRouterLinkRow && !disabled) {
    return (
      <DtRouterLink {...rowProps} to={to as DtLinkTo} replace={replace}>
        {content}
      </DtRouterLink>
    );
  }

  const Component: ElementType = isLink ? 'a' : elementType;
  return <Component {...rowProps}>{content}</Component>;
}
