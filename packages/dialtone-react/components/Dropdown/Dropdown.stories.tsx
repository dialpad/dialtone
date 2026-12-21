import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { CONTENT_MODE_TYPES } from '../../common/mode_constants';
import { DtButton } from '../Button';
import { DtListItem } from '../ListItem';
import { DtListItemGroup } from '../ListItemGroup';
import { LIST_ITEM_NAVIGATION_TYPES } from '../ListItem/ListItemConstants';
import { POPOVER_CONTENT_WIDTHS } from '../Popover';
import { POPOVER_DIRECTIONS } from '../Popover/PopoverConstants';
import { DtScrollbarProvider, useScrollbar } from '../../common/scrollbar';
import { DtStack } from '../Stack';
import { MemoryRouterProvider } from '../../tests/helpers/router';
import { DtDropdown, type DtDropdownAnchorScope, type DtDropdownProps } from './Dropdown';
import { DROPDOWN_PADDING_CLASSES } from './DropdownConstants';
import { DtDropdownSeparator } from './DropdownSeparator';
import { DROPDOWN_STORY_ITEMS } from './DropdownStoryConstants';
import { wheelCheck, shrinkCheck, overscrollCheck, modalLockCheck } from './DropdownScrollbarChecks.story';

// Slots are args named as in Vue: `anchor`, `list` and `footer` are HTML strings, as the .story.vue templates render
// them with v-html.
type DropdownStoryArgs = Omit<DtDropdownProps, 'anchor' | 'list' | 'footer'> & {
  anchor?: string;
  list?: string;
  footer?: string;
};

// dialtone-vue's CONTENT_MODE_ARG_TYPE (common/mode_constants.js), which the React port of mode_constants doesn't have,
// plus `type: 'string'`: react-docgen reports contentMode as a union, and Storybook drops a URL value for a union arg.
const CONTENT_MODE_ARG_TYPE = {
  options: [null, ...Object.values(CONTENT_MODE_TYPES)],
  type: 'string',
  control: {
    type: 'select',
    labels: { null: '(none)' },
  },
  table: {
    category: 'props',
    defaultValue: { summary: 'null' },
  },
};

// Default Prop Values
export const argsData: Partial<DropdownStoryArgs> = {
  onHighlight: action('highlight'),
  onOpened: action('opened'),
  navigationType: 'arrow-keys',
  placement: 'bottom',
  appendTo: 'body',
  padding: 'none',
  contentWidth: '',
};

export const argTypesData = {
  // Slots
  anchor: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },
  list: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },
  footer: {
    table: {
      category: 'slots',
      type: {
        summary: 'VNode',
      },
    },
    control: {
      type: 'text',
    },
  },

  // Props
  contentMode: CONTENT_MODE_ARG_TYPE,
  navigationType: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'arrow-keys' },
    },
    options: Object.values(LIST_ITEM_NAVIGATION_TYPES),
    control: {
      type: 'select',
    },
  },
  listId: {
    table: {
      defaultValue: {
        summary: 'generated unique ID',
      },
    },
  },
  placement: {
    options: POPOVER_DIRECTIONS,
    control: {
      type: 'select',
    },
    table: {
      defaultValue: {
        summary: 'bottom',
      },
    },
  },
  appendTo: {
    table: {
      defaultValue: {
        summary: 'body',
      },
    },
  },
  padding: {
    options: Object.keys(DROPDOWN_PADDING_CLASSES),
    control: {
      type: 'select',
    },
  },
  contentWidth: {
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
    options: POPOVER_CONTENT_WIDTHS,
    control: {
      type: 'select',
    },
    // Not in Vue's argTypes: see contentMode.
    type: 'string',
  },
  scrollbar: {
    table: {
      category: 'props',
      type: { summary: 'boolean' },
      defaultValue: { summary: 'undefined (the app default, else off)' },
    },
    control: {
      type: 'boolean',
    },
  },
  initialHighlightId: {
    table: {
      category: 'props',
      type: { summary: 'string' },
      defaultValue: { summary: 'undefined' },
    },
    control: {
      type: 'text',
    },
  },

  // Action Event Handlers
  onOpened: {
    table: {
      disable: true,
    },
  },
  onHighlight: {
    table: {
      disable: true,
    },
  },
  'update:open': {
    table: {
      disable: true,
    },
  },

  opened: {
    description: `emitted when dropdown is shown or hidden.`,
    table: {
      type: { summary: 'event' },
    },
  },
  highlight: {
    description: 'Event fired when the highlight changes',
    table: {
      type: { summary: 'event' },
    },
  },
};

// Story Collection
const meta = {
  title: 'Components/Dropdown',
  component: DtDropdown,
  args: argsData,
  // Vue's argTypes as they are, though Storybook's types have no `type: 'select'`.
  argTypes: argTypesData as unknown as Meta<DropdownStoryArgs>['argTypes'],
  excludeStories: /.*Data$/,
} satisfies Meta<DropdownStoryArgs>;

export default meta;
type Story = StoryObj<DropdownStoryArgs>;

const Html = ({ html }: { html: string }) => <div dangerouslySetInnerHTML={{ __html: html }} />;

// The .story.vue templates bind the three ARIA scope keys on the trigger one by one.
const ariaOf = (attrs: DtDropdownAnchorScope) => ({
  'aria-expanded': attrs['aria-expanded'],
  'aria-controls': attrs['aria-controls'],
  'aria-haspopup': attrs['aria-haspopup'],
});

// DropdownDefault.story.vue
function DropdownDefault ({
  open,
  placement,
  fallbackPlacements,
  contentWidth,
  padding,
  modal,
  maxHeight,
  scrollbar,
  maxWidth,
  listClass,
  navigationType,
  openOnContext,
  tether,
  transition,
  onHighlight,
  onOpened,
  anchor,
  list,
  footer,
  ...rest
}: DropdownStoryArgs) {
  // v-model:open, starting from the `open` arg and following it.
  const [isOpen, setIsOpen] = useState(open);
  useEffect(() => {
    setIsOpen(open);
  }, [open]);

  return (
    <DtDropdown
      // DropdownDefault.story.vue declares no props and its root is DtDropdown, so Vue's attribute fallthrough hands
      // it every other arg (appendTo, listId, footerClass, contentMode…). Spread first, as the bindings below are the
      // template's own.
      {...rest}
      open={isOpen}
      onOpenChange={setIsOpen}
      placement={placement}
      fallbackPlacements={fallbackPlacements}
      contentWidth={contentWidth}
      padding={padding}
      modal={modal}
      maxHeight={maxHeight}
      scrollbar={scrollbar}
      maxWidth={maxWidth}
      listClass={listClass}
      navigationType={navigationType}
      openOnContext={openOnContext}
      tether={tether}
      transition={transition}
      onHighlight={onHighlight}
      onOpened={onOpened}
      anchor={attrs => (anchor
        ? <Html html={anchor} />
        : (
          <DtButton {...ariaOf(attrs)}>
            Click to open
          </DtButton>
          ))}
      list={({ close }) => (list
        ? <Html html={list} />
        : DROPDOWN_STORY_ITEMS.map(item => (
          <DtListItem
            key={item.id}
            role="menuitem"
            navigationType={navigationType}
            onClick={close}
          >
            {item.name}
          </DtListItem>
        )))}
      footer={footer ? <Html html={footer} /> : undefined}
    />
  );
}

const PLACEMENT_VARIANTS = ['bottom-start', 'bottom', 'bottom-end'] as const;
const HEADING_CLASS = 'd-py-50 d-px-100 d-fw-semibold d-c-default';

// DropdownVariants.story.vue
function DropdownVariants ({
  open,
  placement,
  fallbackPlacements,
  padding,
  modal,
  maxHeight,
  maxWidth,
  listClass,
  navigationType,
  transition,
  onHighlight,
  onOpened,
  anchor,
}: DropdownStoryArgs) {
  const menuItem = (label: ReactNode, close: () => void, key?: string | number) => (
    <DtListItem
      key={key}
      role="menuitem"
      navigationType={navigationType}
      onClick={close}
    >
      {label}
    </DtListItem>
  );
  const items = (close: () => void) => DROPDOWN_STORY_ITEMS.map(item => menuItem(item.name, close, item.id));

  return (
    <div>
      <DtStack
        direction="row"
        className="d-mbe-150"
      >
        {PLACEMENT_VARIANTS.map(variant => (
          <DtDropdown
            key={variant}
            className="d-mie-100"
            placement={variant}
            padding={padding}
            navigationType={navigationType}
            transition={transition}
            open={open}
            onHighlight={onHighlight}
            anchor={attrs => (
              <DtButton {...ariaOf(attrs)}>
                {variant} aligned dropdown
              </DtButton>
            )}
            list={({ close }) => items(close)}
          />
        ))}

        <DtDropdown
          open={open}
          className="d-mie-100"
          placement={placement}
          fallbackPlacements={fallbackPlacements}
          padding={padding}
          modal={modal}
          maxHeight={maxHeight}
          maxWidth={maxWidth}
          navigationType={navigationType}
          transition={transition}
          onOpened={onOpened}
          anchor={attrs => (anchor
            ? <Html html={anchor} />
            : (
              <DtButton {...ariaOf(attrs)}>
                with sections
              </DtButton>
              ))}
          list={({ close }) => (
            <>
              <DtListItemGroup listClass={listClass}>
                {menuItem('Menu item 1', close)}
                {menuItem('Menu Item 2', close)}
              </DtListItemGroup>
              <DtDropdownSeparator />
              {menuItem('Menu Item 3', close)}
            </>
          )}
        />

        <DtDropdown
          className="d-mie-100"
          open={open}
          placement={placement}
          fallbackPlacements={fallbackPlacements}
          padding={padding}
          modal={modal}
          maxHeight={maxHeight}
          maxWidth={maxWidth}
          navigationType={navigationType}
          transition={transition}
          onOpened={onOpened}
          anchor={attrs => (anchor
            ? <Html html={anchor} />
            : (
              <DtButton {...ariaOf(attrs)}>
                with sections and headings
              </DtButton>
              ))}
          list={({ close }) => (
            <>
              <DtListItemGroup
                headingClass={HEADING_CLASS}
                listClass={listClass}
                heading="Menu Heading A"
              >
                {menuItem('Menu Item 1', close)}
                <DtDropdownSeparator />
                {menuItem('Menu Item 2', close)}
              </DtListItemGroup>
              <DtDropdownSeparator />
              <DtListItemGroup
                listClass={listClass}
                headingClass={HEADING_CLASS}
                heading="Menu Heading B"
              >
                {menuItem('Menu Item 3', close)}
              </DtListItemGroup>
            </>
          )}
        />

        <DtDropdown
          className="d-mie-100"
          open={open}
          anchor={attrs => (
            <DtButton {...ariaOf(attrs)}>
              with footer
            </DtButton>
          )}
          list={({ close }) => items(close)}
          footer={({ close }) => (
            <div className="d-px-150">
              <DtButton onClick={close}>
                Dropdown footer
              </DtButton>
            </div>
          )}
        />
      </DtStack>
      <DtStack>
        <p className="d-fw-bold d-mbe-25">
          Context menu
        </p>
        <p className="d-mbe-100">
          Displays the dropdown menu located at the pointer, triggered by a right-click
        </p>
        <DtStack
          direction="row"
        >
          <DtDropdown
            className="d-mie-100"
            padding={padding}
            navigationType={navigationType}
            open={open}
            openOnContext={true}
            transition={transition}
            anchor={(
              <div
                className="d-ba d-bas-dashed d-w264 d-py-600 d-ta-center d-bgc-black-300"
              >
                Right click to open
              </div>
            )}
            list={({ close }) => items(close)}
          />
        </DtStack>
      </DtStack>
    </div>
  );
}

interface StoryRouter { path: string; subscribe: (listener: () => void) => () => void }

function LinkRowsStatus ({ router, signedOut }: { router: StoryRouter; signedOut: boolean }) {
  const path = useSyncExternalStore(router.subscribe, () => router.path);
  return <p role="status">{signedOut ? 'Signed out' : `Route: ${path}`}</p>;
}

// DropdownLinkRows.story.vue. Vue's preview installs a memory router for the stories that set `parameters.router`;
// React's has none, so the story wraps itself in one.
function DropdownLinkRows ({ visibilityChangeCallback }: DropdownStoryArgs) {
  const [signedOut, setSignedOut] = useState(false);

  return (
    <MemoryRouterProvider path="/" routes={{}}>
      {router => (
        <DtStack direction="row" gap="500" align="start">
          <DtDropdown
            visibilityChangeCallback={visibilityChangeCallback}
            anchor={attrs => <DtButton {...ariaOf(attrs)}>Account</DtButton>}
            list={({ close }) => (
              <>
                <DtListItem role="menuitem" navigationType="arrow-keys" to="/profile" onClick={() => close()}>
                  Profile
                </DtListItem>
                <DtListItem role="menuitem" navigationType="arrow-keys" to="/settings" onClick={() => close()}>
                  Settings
                </DtListItem>
                <DtListItem
                  role="menuitem"
                  navigationType="arrow-keys"
                  href="https://dialtone.dialpad.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => close()}
                >
                  Dialtone documentation
                </DtListItem>
                <DtListItem
                  role="menuitem"
                  navigationType="arrow-keys"
                  to="/billing"
                  disabled
                  aria-describedby="link-rows-billing-reason"
                  subtitle={<span id="link-rows-billing-reason" aria-hidden="true">Only owners can see billing</span>}
                >
                  Billing
                </DtListItem>
                <DtDropdownSeparator />
                <DtListItem
                  role="menuitem"
                  navigationType="arrow-keys"
                  onClick={() => { setSignedOut(true); close(); }}
                >
                  Sign out
                </DtListItem>
              </>
            )}
          />
          <LinkRowsStatus router={router} signedOut={signedOut} />
        </DtStack>
      )}
    </MemoryRouterProvider>
  );
}

// DropdownMenuRoles.story.vue
function DropdownMenuRoles ({ visibilityChangeCallback, onOpened }: DropdownStoryArgs) {
  const [newestFirst, setNewestFirst] = useState(true);
  const [actionStatus, setActionStatus] = useState('');

  return (
    <DtStack direction="row" gap="500" align="start">
      <ul aria-label="Ordinary list">
        <DtListItem>Ordinary list content</DtListItem>
        <DtListItem selected>
          A visual checkmark keeps the default listitem role
        </DtListItem>
      </ul>
      <DtDropdown
        visibilityChangeCallback={visibilityChangeCallback}
        onOpened={onOpened}
        anchor={attrs => (
          <DtButton {...ariaOf(attrs)}>
            Sort: {newestFirst ? 'Newest first' : 'Oldest first'}
          </DtButton>
        )}
        list={({ close }) => (
          <>
            <DtListItemGroup heading="Sort order">
              <DtListItem
                role="menuitemradio"
                navigationType="arrow-keys"
                selected={newestFirst}
                onClick={() => { setNewestFirst(true); close(); }}
              >
                Newest first
              </DtListItem>
              <DtListItem
                role="menuitemradio"
                navigationType="arrow-keys"
                selected={!newestFirst}
                onClick={() => { setNewestFirst(false); close(); }}
              >
                Oldest first
              </DtListItem>
            </DtListItemGroup>
            <DtDropdownSeparator />
            <DtListItem
              role="menuitem"
              navigationType="arrow-keys"
              onClick={() => { setActionStatus('Refreshed'); close(); }}
            >
              Refresh
            </DtListItem>
            <DtListItem
              role="menuitem"
              navigationType="arrow-keys"
              disabled
              aria-describedby="menu-roles-export-reason"
              subtitle={<span id="menu-roles-export-reason" aria-hidden="true">Only owners can export</span>}
            >
              Export
            </DtListItem>
          </>
        )}
      />
      <p role="status">
        {actionStatus}
      </p>
    </DtStack>
  );
}

// DropdownControlledArrows.story.vue
function DropdownControlledArrows ({ visibilityChangeCallback, onOpened }: DropdownStoryArgs) {
  const [isOpen, setIsOpen] = useState(false);
  const [acceptArrows, setAcceptArrows] = useState(true);
  const [arrowCount, setArrowCount] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!triggerRef.current?.contains(event.target as Node) || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    setArrowCount(count => count + 1);
    if (!acceptArrows) return;
    event.preventDefault();
    setIsOpen(true);
  };

  const onVisibilityChange = (open: boolean) => {
    setIsOpen(open);
    visibilityChangeCallback?.(open);
  };

  return (
    <DtStack gap="500" align="start">
      <label>
        <input
          type="checkbox"
          data-qa="accept-arrow-opening"
          checked={acceptArrows}
          onChange={event => setAcceptArrows(event.target.checked)}
        />
        Accept anchor arrows synchronously
      </label>
      <DtDropdown
        open={isOpen}
        forwardAnchorArrowKeys
        visibilityChangeCallback={onVisibilityChange}
        onKeyDown={onKeyDown}
        onOpened={onOpened}
        anchor={attrs => (
          <DtButton
            ref={triggerRef}
            data-qa="controlled-arrow-trigger"
            {...ariaOf(attrs)}
            onClick={() => setIsOpen(open => !open)}
          >
            Controlled menu
          </DtButton>
        )}
        list={({ close }) => (
          <>
            <DtListItem role="menuitem" navigationType="arrow-keys" onClick={close}>
              Alpha action
            </DtListItem>
            <DtListItem role="menuitem" navigationType="arrow-keys" onClick={close}>
              Beta action
            </DtListItem>
          </>
        )}
      />
      <p role="status" data-qa="controlled-arrow-status">
        Forwarded anchor arrows: {arrowCount}. Opening is {acceptArrows ? 'accepted' : 'ignored'}.
      </p>
    </DtStack>
  );
}

const SCROLLBAR_ACTIONS = [
  'Copy link', 'Rename', 'Move to folder', 'Duplicate', 'Archive', 'Share', 'Download', 'Print',
];
const SCROLLBAR_ITEMS = Array.from({ length: 40 }, (_, i) => `${SCROLLBAR_ACTIONS[i % SCROLLBAR_ACTIONS.length]} ${i + 1}`);

// DropdownScrollbar.story.vue. The provider is what Vue's Storybook gets from `app.use(DtScrollbarDirective)`.
function DropdownScrollbar ({ scrollbar, visibilityChangeCallback }: DropdownStoryArgs) {
  return (
    <DtScrollbarProvider>
      <DtDropdown
        scrollbar={scrollbar}
        maxHeight="320px"
        data-qa="dropdown-scrollbar"
        visibilityChangeCallback={visibilityChangeCallback}
        anchor={attrs => (
          <DtButton data-qa="dropdown-scrollbar-anchor" {...ariaOf(attrs)}>
            {scrollbar ? 'Dialtone scrollbar' : 'Native scrollbar'}
          </DtButton>
        )}
        list={({ close }) => SCROLLBAR_ITEMS.map(item => (
          <DtListItem key={item} role="menuitem" navigationType="arrow-keys" onClick={close}>
            {item}
          </DtListItem>
        ))}
      />
    </DtScrollbarProvider>
  );
}

// The page scrollbars for the modal lock check: a scrollbar whose viewport is another scrollbar.
function PageScrollbars () {
  const [outer, setOuter] = useState<HTMLElement | null>(null);
  const [inner, setInner] = useState<HTMLElement | null>(null);
  useScrollbar(outer, undefined, { arg: 'always' });
  useScrollbar(inner, undefined, { arg: 'always' });
  return (
    <div ref={setOuter} className="d-h-250 d-w-400" data-qa="dropdown-scrollbar-check-page">
      <div ref={setInner} className="d-h-250">
        <div tabIndex={0} role="region" aria-label="Page content">
          {Array.from({ length: 20 }, (_, i) => <p key={i}>Page line {i + 1}</p>)}
        </div>
      </div>
    </div>
  );
}

// DropdownScrollbarChecks.story.vue
function DropdownScrollbarChecks () {
  const [counts, setCounts] = useState({ scrollbar: 200, native: 200 });
  return (
    <DtScrollbarProvider>
      <div>
        <PageScrollbars />
        {(['scrollbar', 'native'] as const).map(mode => (
          <DtDropdown
            key={mode}
            scrollbar={mode === 'scrollbar'}
            maxHeight="320px"
            data-qa={`dropdown-scrollbar-check-${mode}`}
            anchor={attrs => (
              <DtButton data-qa={`dropdown-scrollbar-check-${mode}-button`} {...ariaOf(attrs)}>
                {mode}
              </DtButton>
            )}
            list={(
              <>
                <DtListItem
                  role="menuitem"
                  navigationType="arrow-keys"
                  data-qa={`dropdown-scrollbar-check-${mode}-shrink`}
                  onClick={() => setCounts(current => ({ ...current, [mode]: 20 }))}
                >
                  Show 20 items
                </DtListItem>
                {Array.from({ length: counts[mode] }, (_, i) => (
                  <DtListItem key={i} role="menuitem" navigationType="arrow-keys">
                    Item {i + 1}
                  </DtListItem>
                ))}
              </>
            )}
          />
        ))}
      </div>
    </DtScrollbarProvider>
  );
}

export const Default: Story = {
  render: args => <DropdownDefault {...args} />,
  args: {},

  parameters: {
    percy: {
      args: {
        open: true,
      },
    },
  },

  decorators: [
    Story => (
      <DtStack direction="row" justify="center" align="center" className="d-h-250">
        <Story />
      </DtStack>
    ),
  ],
};

export const Variants: Story = {
  render: args => <DropdownVariants {...args} />,
  args: {},

  parameters: {
    ...Default.parameters,
    options: { showPanel: false },
    controls: { disable: true },
    // The context-menu example's anchor is a plain div, which takes the popover's aria-expanded.
    a11y: {
      config: {
        rules: [
          {
            id: 'aria-allowed-attr',
            enabled: false,
          },
        ],
      },
    },
  },

  decorators: [
    Story => (
      <DtStack direction="row" justify="center" align="center">
        <Story />
      </DtStack>
    ),
  ],
};

export const MenuRoles: Story = {
  render: args => <DropdownMenuRoles {...args} />,
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'ListItem defaults to ordinary list content. Menu actions explicitly use menuitem; persistent mutually exclusive menu choices explicitly use menuitemradio and consumer-owned selected state. Highlight moves focus without changing checked state. Listbox choices remain option.',
      },
    },
  },
};

export const LinkRows: Story = {
  render: args => <DropdownLinkRows {...args} />,
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'Menu rows that navigate. `to` renders a router link and `href` an anchor; Enter and a click follow the link once, and modified clicks are left to the browser. A disabled link row has no destination, so no mouse button opens it.',
      },
    },
  },
};

export const Scrollbar: Story = {
  render: args => <DropdownScrollbar {...args} />,
  args: { scrollbar: true, visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'A menu with more items than fit shows the Dialtone scrollbar, so people can see there are more below. It is created just after the menu first opens and fades in, with no wrapper element around the list; creating it can move the menu\'s children out and back, so an `iframe` in the menu can reload once. The app needs a `DtScrollbarProvider` around it and the `overlayscrollbars/overlayscrollbars.css` stylesheet. Turn `scrollbar` off to compare with the native scrollbar.',
      },
    },
  },
};

// Browser checks for the Dialtone scrollbar, played by the Storybook test runner in CI (see
// DropdownScrollbarChecks.story.ts); hidden from the sidebar, the docs page and Percy (their plays open and close
// menus, so a snapshot would depend on when it's taken). Each is a plain object: Storybook reads `tags` statically,
// so they can't come from a shared factory.
const scrollbarCheckRender = () => <DropdownScrollbarChecks />;

export const ScrollbarWheelCheck: Story = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: wheelCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarShrinkCheck: Story = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: shrinkCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarOverscrollCheck: Story = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: overscrollCheck,
  parameters: { percy: { skip: true } },
};

export const ScrollbarModalLockCheck: Story = {
  render: scrollbarCheckRender,
  tags: ['!dev', '!autodocs'],
  play: modalLockCheck,
  parameters: { percy: { skip: true } },
};

export const ControlledArrows: Story = {
  render: args => <DropdownControlledArrows {...args} />,
  args: { visibilityChangeCallback: action('logical-visibility') },
  parameters: {
    docs: {
      description: {
        story: 'The boolean-open menu accepts anchor arrows synchronously in its own onKeyDown callback and checks the target. Turn acceptance off to ignore arrows, then click the trigger to verify pointer opening retains dialog focus.',
      },
    },
  },
};
