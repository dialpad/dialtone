// The overflow stories' templates, for Tabs.stories.tsx and TabsTabOverflow.stories.tsx: TabsStoryPanels,
// TabsOverflowTrigger, TabsScroll, TabsMenu, TabsMenuVertical, TabsMenuClipped, TabsMenuLong, TabsOverflowPlayground
// and TabOverflowDefault (the .story.vue files of the same names), as React components.
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react';
import { DtBadge } from '../Badge';
import { DtBox } from '../Box';
import { DtIcon, type IconName } from '../Icon';
import type { IconSize } from '../../icons';
import { DtSegmentedControl, DtSegmentedControlItem } from '../SegmentedControl';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { useTooltipDirective } from '../Tooltip';
import { DtTab } from './Tab';
import { DtTabGroup, type DtTabGroupChangePayload, type DtTabGroupOverflowMenuProps } from './TabGroup';
import { DtTabOverflow, type DtTabOverflowProps } from './TabOverflow';
import { DtTabPanel } from './TabPanel';
import type { TabInfo } from './modules/TabOverflowMenuRow';
import { TAB_OVERFLOWS, type TabListSize, type TabOrientation, type TabOverflow, type TabSpread } from './TabsConstants';
import {
  buildTabs,
  selectedPanelId,
  type StoryTab,
  type TabLabelLength,
  type TabSelectedPosition,
} from './TabsOverflowStoryConstants';

/** The args the overflow stories read, besides the group's own. */
export interface TabsOverflowStoryArgs {
  size?: TabListSize;
  spread?: TabSpread;
  onChange?: (payload: DtTabGroupChangePayload) => void;
  /** Right-to-left (dir="rtl" on the container). */
  rtl?: boolean;
  /** Every tab in More, with a late tab selected (TabsMenuLong). */
  allHidden?: boolean;
  /** The group's overflow mode; the control also offers 'unset', for none. */
  overflow?: TabOverflow;
  orientation?: TabOrientation;
  /** How many tabs. */
  tabCount?: number;
  labelLength?: TabLabelLength;
  selectedPosition?: TabSelectedPosition;
  disabledTabs?: boolean;
  linkTabs?: boolean;
  icons?: boolean;
  counts?: boolean;
  trigger?: 'default' | 'combined' | 'kebab';
}

type StoryArgs = TabsOverflowStoryArgs;

// DtTabOverflow's slot scope types iconSize as a string; DtIcon takes the icon sizes.
const asIconSize = (size: string | undefined) => size as IconSize | undefined;

// The overflow mode of the `overflow` arg: 'unset' (a choice the control adds) is none.
export const overflowMode = (value: string | undefined): TabOverflow | undefined => (
  TAB_OVERFLOWS.find(mode => mode === value)
);

// The overflow stories' tab panels, the way the docs site shows them. A story with several groups prefixes the tab and
// panel ids.
export function TabsStoryPanels ({ tabs, prefix = '' }: { tabs: StoryTab[]; prefix?: string }) {
  // DtBox has no border-style prop, so the dashed style is the one utility.
  return (
    <DtBox
      borderWidth="200"
      borderColor="subtle"
      inlineSize="100p"
      paddingBlock="800"
      paddingInline="200"
      className="d-bas-dashed"
    >
      {tabs.map(tab => (
        <DtTabPanel
          key={tab.id}
          id={`${prefix}${tab.panelId}`}
          tabId={`${prefix}${tab.id}`}
        >
          <DtText
            as="p"
            variant="code-xs"
            tone="muted"
            align="center"
          >
            <strong>{tab.label}</strong>
            {' '}
            tab content panel
          </DtText>
        </DtTabPanel>
      ))}
    </DtBox>
  );
}

// A tab as the stories render it: its start icon and count badge when the story has them.
function StoryTabs ({ tabs, prefix, withIcons, withCounts, withLinks, disabledTabs }: {
  tabs: StoryTab[];
  prefix: string;
  withIcons: boolean;
  withCounts: boolean;
  withLinks: boolean;
  disabledTabs?: boolean;
}) {
  return (
    <>
      {tabs.map(tab => (
        <DtTab
          key={tab.id}
          id={`${prefix}${tab.id}`}
          panelId={`${prefix}${tab.panelId}`}
          disabled={disabledTabs ? tab.disabled : undefined}
          href={withLinks ? tab.href : undefined}
          trailingClass="d-pie-100"
          startIcon={withIcons && tab.icon
            ? ({ iconSize }) => <DtIcon name={tab.icon as IconName} size={iconSize} />
            : undefined}
          trailing={withCounts && tab.count
            ? <DtBadge kind="count" text={tab.count} />
            : undefined}
        >
          {tab.label}
        </DtTab>
      ))}
    </>
  );
}

// An icon-only More: the label names it, with the count, and the tooltip shows that name to sighted readers. The
// tooltip opens above More, or below when there's no room: never to a side, over the tabs.
function KebabTrigger ({ name }: { name: string }) {
  const [el, setEl] = useState<HTMLButtonElement | null>(null);
  const tooltip = useMemo(
    () => ({ message: name, placement: 'top' as const, fallbackPlacements: ['bottom' as const] }),
    [name],
  );
  useTooltipDirective(el, tooltip);
  return (
    <DtTabOverflow
      ref={setEl}
      ariaLabel={name}
      startIcon={({ iconSize }) => <DtIcon name="more-vertical" size={asIconSize(iconSize)} />}
    />
  );
}

interface TabsOverflowTriggerProps {
  /** 'combined' or 'kebab'. */
  recipe: 'combined' | 'kebab';
  /** The overflowTrigger slot's count and hiddenTabs. */
  count: number;
  hiddenTabs?: TabInfo[];
  /** The story's own tab data, where the unread counts live. */
  tabs?: StoryTab[];
  /** The story prefixes its tab ids: strips it to find the tab's data. */
  prefix?: string;
  /** The group's selected panel id and label: when More shows alone, its name starts with the selected tab. */
  selected?: string;
  groupLabel?: string;
  vertical?: boolean;
  rtl?: boolean;
}

// The overflow stories' More trigger recipes, for DtTabGroup's overflowTrigger slot.
export function TabsOverflowTrigger ({
  recipe,
  count,
  hiddenTabs = [],
  tabs = [],
  prefix = '',
  selected = '',
  groupLabel = '',
  vertical = false,
  rtl = false,
}: TabsOverflowTriggerProps) {
  // The hidden tabs' unread total, from the story's own data.
  const ids = new Set(hiddenTabs.map(tab => tab.id.slice(prefix.length)));
  const unread = tabs.filter(tab => ids.has(tab.id)).reduce((sum, tab) => sum + Number(tab.count || 0), 0);

  // When More shows alone, the hidden tabs include the selected one: its label, from the story's own data.
  const hidden = hiddenTabs.find(tab => tab.panelId === selected);
  const selectedLabel = hidden ? tabs.find(tab => tab.id === hidden.id.slice(prefix.length))?.label ?? '' : '';

  if (recipe === 'kebab') {
    return (
      <KebabTrigger
        name={selectedLabel ? `${selectedLabel}, ${groupLabel}, ${count} tabs` : `More tabs, ${count} hidden`}
      />
    );
  }

  // With no unread, the trigger's own name ("More, 6 hidden tabs", or the selected tab's when More shows alone) says it
  // all. Otherwise it follows that name, with the unread total.
  let combinedName: string | undefined;
  if (unread) {
    combinedName = selectedLabel
      ? `${selectedLabel}, ${groupLabel}, ${count} tabs, ${unread} unread`
      : `More, ${count} hidden tabs, ${unread} unread`;
  }
  // Down in a row; toward the inline end in a column, where the menu opens.
  const chevron: IconName = !vertical ? 'chevron-down' : (rtl ? 'chevron-left' : 'chevron-right');

  // The hidden tabs' unread total as a badge of the tabs' own type; the hidden count is in the name only. The badge and
  // the chevron share the trailing slot, where a tab keeps its own count badge, so More keeps a tab's height and
  // padding, with the same 8px after the chevron as after a tab's badge.
  return (
    <DtTabOverflow
      ariaLabel={combinedName}
      trailingClass="d-pie-100"
      trailing={({ iconSize }) => (
        <>
          {unread
            ? <DtBadge kind="count" aria-hidden="true" text={String(unread)} />
            : null}
          <DtIcon name={chevron} size={asIconSize(iconSize)} />
        </>
      )}
    >
      More
    </DtTabOverflow>
  );
}

// overflow="scroll": a row, and a column beside a full-width panel, each arriving on a tab far down.
const scrollTabs = buildTabs({ count: 10 });
const scrollFarDown = selectedPanelId(scrollTabs, 'far down');

export function TabsScroll (args: StoryArgs) {
  const [horizontalSelected, setHorizontalSelected] = useState(`h-${scrollFarDown}`);
  const [verticalSelected, setVerticalSelected] = useState(`v-${scrollFarDown}`);
  return (
    <DtStack gap="500" dir={args.rtl ? 'rtl' : undefined}>
      {/* At most 512px (--dt-layout-800), so the row scrolls. */}
      <DtBox maxInlineSize="800" data-qa="tabs-scroll-horizontal">
        <DtTabGroup
          overflow="scroll"
          ariaLabel="Workspace views"
          size={args.size}
          spread={args.spread}
          selected={horizontalSelected}
          onChange={(event) => { setHorizontalSelected(event.selected); args.onChange?.(event); }}
          tabs={(
            <StoryTabs
              tabs={scrollTabs}
              prefix="h-"
              withIcons={false}
              withCounts={false}
              withLinks={false}
            />
          )}
        >
          <TabsStoryPanels tabs={scrollTabs} prefix="h-" />
        </DtTabGroup>
      </DtBox>

      {/* A column beside a full-width panel, 320px high (--dt-layout-500): the column keeps its width. */}
      <DtBox blockSize="500" maxInlineSize="800" data-qa="tabs-scroll-vertical">
        {/* The group fills the box's height: neither DtBox nor DtStack sizes a child, so this is the one utility. */}
        <DtTabGroup
          className="d-h100p"
          overflow="scroll"
          orientation="vertical"
          ariaLabel="Settings sections"
          size={args.size}
          selected={verticalSelected}
          onChange={(event) => { setVerticalSelected(event.selected); args.onChange?.(event); }}
          tabs={(
            <StoryTabs
              tabs={scrollTabs}
              prefix="v-"
              withIcons={false}
              withCounts={false}
              withLinks={false}
            />
          )}
        >
          <TabsStoryPanels tabs={scrollTabs} prefix="v-" />
        </DtTabGroup>
      </DtBox>
    </DtStack>
  );
}

// overflow="menu": the default More, the trigger recipes and link tabs.
interface MenuExample {
  name: string;
  label: string;
  description: string;
  trigger?: 'combined' | 'kebab';
  counts?: boolean;
  icons?: boolean;
  links?: boolean;
  spread?: TabSpread;
}

const menuTabs = buildTabs({ count: 10, linkTabs: true, icons: true, counts: true });
const menuFarDown = selectedPanelId(menuTabs, 'far down');

const MENU_EXAMPLES: MenuExample[] = [
  { name: 'default', label: 'Workspace views', description: 'The default More, with the selected tab pinned last.' },
  {
    name: 'combined',
    label: 'Inbox views',
    description: 'The hidden tabs\' unread total as a badge; the hidden count is in More\'s name.',
    trigger: 'combined',
    counts: true,
  },
  { name: 'kebab', label: 'Call views', description: 'An icon-only trigger, named with the count.', trigger: 'kebab' },
  { name: 'icons', label: 'Report views', description: 'A start icon in each tab.', icons: true },
  { name: 'links', label: 'Site sections', description: 'Link tabs: their rows are links.', links: true, spread: 'grow' },
];

export function TabsMenu (args: StoryArgs) {
  const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries(
    MENU_EXAMPLES.map(example => [example.name, `${example.name}-${menuFarDown}`]),
  ));
  // Each example has a fixed width, 384px (--dt-layout-600): More shows because the tabs don't fit in it.
  return (
    <DtStack gap="500" dir={args.rtl ? 'rtl' : undefined}>
      {MENU_EXAMPLES.map(example => (
        <DtBox key={example.name} inlineSize="600" data-qa={`tabs-menu-${example.name}`}>
          <DtStack gap="100">
            <DtText as="p" variant="body-sm" tone="tertiary">
              {example.description}
            </DtText>
            <DtTabGroup
              overflow="menu"
              ariaLabel={example.label}
              size={args.size}
              spread={example.spread}
              selected={selected[example.name]}
              onChange={(event) => {
                setSelected(current => ({ ...current, [example.name]: event.selected }));
                args.onChange?.(event);
              }}
              tabs={(
                <StoryTabs
                  tabs={menuTabs}
                  prefix={`${example.name}-`}
                  withIcons={Boolean(example.icons)}
                  withCounts={Boolean(example.counts)}
                  withLinks={Boolean(example.links)}
                />
              )}
              overflowTrigger={example.trigger
                ? ({ count, hiddenTabs }) => (
                  <TabsOverflowTrigger
                    recipe={example.trigger as 'combined' | 'kebab'}
                    count={count}
                    hiddenTabs={hiddenTabs}
                    tabs={menuTabs}
                    prefix={`${example.name}-`}
                    selected={selected[example.name]}
                    groupLabel={example.label}
                  />
                )
                : undefined}
            >
              <TabsStoryPanels tabs={menuTabs} prefix={`${example.name}-`} />
            </DtTabGroup>
          </DtStack>
        </DtBox>
      ))}
    </DtStack>
  );
}

// overflow="menu" in a column: More at the bottom; its menu opens beside the column, on the inline-end side.
const verticalTabs = buildTabs({ count: 12 });

export function TabsMenuVertical (args: StoryArgs) {
  const [selected, setSelected] = useState(`v-${selectedPanelId(verticalTabs, 'far down')}`);
  // A fixed height (--dt-layout-500): More shows because the tabs don't fit in it.
  return (
    <DtBox
      blockSize="500"
      dir={args.rtl ? 'rtl' : undefined}
      data-qa="tabs-menu-vertical"
    >
      {/* The group fills the box's height: neither DtBox nor DtStack sizes a child, so this is the one utility. */}
      <DtTabGroup
        className="d-h100p"
        overflow="menu"
        orientation="vertical"
        ariaLabel="Settings sections"
        size={args.size}
        selected={selected}
        onChange={(event) => { setSelected(event.selected); args.onChange?.(event); }}
        tabs={(
          <StoryTabs
            tabs={verticalTabs}
            prefix="v-"
            withIcons={false}
            withCounts={false}
            withLinks={false}
          />
        )}
      >
        <TabsStoryPanels tabs={verticalTabs} prefix="v-" />
      </DtTabGroup>
    </DtBox>
  );
}

// The same group in a box that clips: by default the menu renders in the body and shows whole, in a row and in a
// column; kept in More's wrapper (appendTo 'parent'), the box cuts it off. The column fills the box's height: neither
// DtBox nor DtStack sizes a child, so d-h100p is the one utility.
interface MenuBoxExample {
  name: string;
  label?: string;
  description: string;
  menuProps: DtTabGroupOverflowMenuProps;
  orientation?: TabOrientation;
}

const clippedTabs = buildTabs({ count: 10 });
const clippedFarDown = selectedPanelId(clippedTabs, 'far down');

const CLIPPED_EXAMPLES: MenuBoxExample[] = [
  {
    name: 'body',
    label: 'Workspace views',
    description: 'Default: the menu renders in the body and shows whole.',
    menuProps: {},
  },
  {
    name: 'parent',
    label: 'Workspace views',
    description: 'overflow-menu-props appendTo "parent": the menu stays in More\'s wrapper, so the box clips it.',
    menuProps: { appendTo: 'parent' },
  },
  {
    name: 'column',
    label: 'Settings sections',
    description: 'A column, by default: the menu opens beside it, whole.',
    menuProps: {},
    orientation: 'vertical',
  },
];

export function TabsMenuClipped (args: StoryArgs) {
  const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries(
    CLIPPED_EXAMPLES.map(example => [example.name, `${example.name}-${clippedFarDown}`]),
  ));
  // Each group sits in a box that clips its content (overflow hidden), shorter than the menu.
  return (
    <DtStack gap="500" dir={args.rtl ? 'rtl' : undefined}>
      {CLIPPED_EXAMPLES.map(example => (
        <DtStack key={example.name} gap="100">
          <DtText as="p" variant="body-sm" tone="tertiary">
            {example.description}
          </DtText>
          <DtBox
            inlineSize="600"
            blockSize="300"
            overflow="hidden"
            borderWidth="100"
            borderColor="default"
            data-qa={`tabs-clip-${example.name}`}
          >
            <DtTabGroup
              overflow="menu"
              orientation={example.orientation}
              className={example.orientation === 'vertical' ? 'd-h100p' : undefined}
              ariaLabel={example.label}
              size={args.size}
              selected={selected[example.name]}
              overflowMenuProps={example.menuProps}
              onChange={(event) => {
                setSelected(current => ({ ...current, [example.name]: event.selected }));
                args.onChange?.(event);
              }}
              tabs={(
                <StoryTabs
                  tabs={clippedTabs}
                  prefix={`${example.name}-`}
                  withIcons={false}
                  withCounts={false}
                  withLinks={false}
                />
              )}
            >
              <TabsStoryPanels tabs={clippedTabs} prefix={`${example.name}-`} />
            </DtTabGroup>
          </DtBox>
        </DtStack>
      ))}
    </DtStack>
  );
}

// Thirty tabs in a narrow group: the More menu holds more rows than fit its max height, so it scrolls.
const longTabs = buildTabs({ count: 30 });

const LONG_EXAMPLES: MenuBoxExample[] = [
  { name: 'scrollbar', description: 'Default: the menu shows the Dialtone scrollbar.', menuProps: {} },
  {
    name: 'native',
    description: 'overflow-menu-props scrollbar false: the menu keeps the native scrollbar.',
    menuProps: { scrollbar: false },
  },
  {
    name: 'parent',
    description: 'overflow-menu-props appendTo "parent": the menu stays in More\'s wrapper, with the Dialtone scrollbar.',
    menuProps: { appendTo: 'parent' },
  },
  {
    name: 'column',
    description: 'A column: More at the bottom, the menu beside it, with the Dialtone scrollbar.',
    menuProps: {},
    orientation: 'vertical',
  },
];

// Every tab in More: the same placements and scrollbars, with a late tab selected so its row is far below the first.
const ALL_HIDDEN_EXAMPLES: MenuBoxExample[] = [
  { name: 'body-scrollbar', description: 'Body, Dialtone scrollbar (default).', menuProps: {} },
  { name: 'body-native', description: 'Body, native scrollbar.', menuProps: { scrollbar: false } },
  { name: 'parent-scrollbar', description: 'Parent, Dialtone scrollbar.', menuProps: { appendTo: 'parent' } },
  {
    name: 'parent-native',
    description: 'Parent, native scrollbar.',
    menuProps: { appendTo: 'parent', scrollbar: false },
  },
];
const lateTab = longTabs[longTabs.length - 3];
// Narrower than More and the selected tab together, so no tab shows (DtBox's sizes are fixed stops).
const allHiddenBoxStyle = { inlineSize: '120px' };
const allHiddenSpacerStyle = { blockSize: '1500px' };

export function TabsMenuLong (args: StoryArgs) {
  const allHidden = Boolean(args.allHidden);
  const examples = allHidden ? ALL_HIDDEN_EXAMPLES : LONG_EXAMPLES;
  const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries([
    ...LONG_EXAMPLES.map(example => [example.name, `${example.name}-${longTabs[0].panelId}`]),
    ...ALL_HIDDEN_EXAMPLES.map(example => [example.name, `${example.name}-${lateTab.panelId}`]),
  ]));
  return (
    <DtStack gap="500" dir={args.rtl ? 'rtl' : undefined}>
      {/* Space before the groups too, so the page can scroll with More mid-viewport: the play checks that opening
          More doesn't move it. */}
      {allHidden && <DtBox aria-hidden="true" style={allHiddenSpacerStyle} />}
      {examples.map(example => (
        <DtStack key={example.name} gap="100">
          <DtText as="p" variant="body-sm" tone="tertiary">
            {example.description}
          </DtText>
          <DtBox
            inlineSize={allHidden || example.orientation ? undefined : '400'}
            blockSize={example.orientation ? '500' : undefined}
            style={allHidden ? allHiddenBoxStyle : undefined}
            data-qa={`${allHidden ? 'tabs-hidden' : 'tabs-long'}-${example.name}`}
          >
            <DtTabGroup
              overflow="menu"
              ariaLabel="Channels"
              orientation={example.orientation}
              className={example.orientation === 'vertical' ? 'd-h100p' : undefined}
              size={args.size}
              selected={selected[example.name]}
              overflowMenuProps={example.menuProps}
              onChange={(event) => {
                setSelected(current => ({ ...current, [example.name]: event.selected }));
                args.onChange?.(event);
              }}
              tabs={(
                <StoryTabs
                  tabs={longTabs}
                  prefix={`${example.name}-`}
                  withIcons={false}
                  withCounts={false}
                  withLinks={false}
                />
              )}
            >
              <TabsStoryPanels tabs={longTabs} prefix={`${example.name}-`} />
            </DtTabGroup>
          </DtBox>
        </DtStack>
      ))}
      {/* Space after the groups, so the page scrolls. */}
      {allHidden && <DtBox aria-hidden="true" style={allHiddenSpacerStyle} />}
    </DtStack>
  );
}

// The readout is story code: it reads the rendered DOM, so it shows what a person sees, not the group's internals.
// Layout steps: 320 × 256, 576 × 320 and 960 × 384.
const PRESETS = [
  { name: 'Narrow', inlineSize: 'var(--dt-layout-500)', blockSize: 'var(--dt-layout-400)' },
  { name: 'Medium', inlineSize: 'var(--dt-layout-900)', blockSize: 'var(--dt-layout-500)' },
  { name: 'Wide', inlineSize: 'var(--dt-layout-1500)', blockSize: 'var(--dt-layout-600)' },
  { name: '320 × 256 (400% zoom)', inlineSize: 'var(--dt-layout-500)', blockSize: 'var(--dt-layout-400)' },
];

interface Readout {
  mode: string;
  selected: string;
  visible: string;
  hidden: string;
  pinned: string;
}

// A resizable box for trying every overflow setting by hand. The readout under it reports what the row shows.
export function TabsOverflowPlayground (args: StoryArgs) {
  const {
    overflow, orientation, size, spread, rtl, tabCount = 12, labelLength, selectedPosition, disabledTabs, linkTabs,
    icons, counts, trigger = 'default',
  } = args;
  const mode = overflowMode(overflow);
  const [activePreset, setActivePreset] = useState('Medium');
  const [boxSize, setBoxSize] = useState({ inlineSize: PRESETS[1].inlineSize, blockSize: PRESETS[1].blockSize });
  const [picked, setPicked] = useState<{ key: string; id: string } | null>(null);
  const [readout, setReadout] = useState<Readout>({ mode: '', selected: '', visible: '', hidden: '', pinned: '' });
  const containerRef = useRef<HTMLDivElement>(null);

  const tabs = useMemo(
    () => buildTabs({ count: Number(tabCount), labelLength, disabledTabs, linkTabs, icons, counts }),
    [tabCount, labelLength, disabledTabs, linkTabs, icons, counts],
  );

  // A new tab set or mode starts fresh, the way a page would load it.
  const groupKey = JSON.stringify([
    tabCount, labelLength, disabledTabs, linkTabs, icons, counts, overflow, orientation,
  ]);
  // A new tab set or selected position resets the selection to that position's tab.
  const selectionKey = JSON.stringify([tabCount, labelLength, disabledTabs, linkTabs, icons, counts, selectedPosition]);
  const selected = picked?.key === selectionKey ? picked.id : selectedPanelId(tabs, selectedPosition);

  const updateReadout = useEffectEvent(() => {
    const container = containerRef.current;
    if (!container) return;
    const tablist = container.querySelector('[role="tablist"]');
    const tabEls = tablist ? [...tablist.querySelectorAll<HTMLElement>('[role="tab"]')] : [];
    const box = (tablist?.closest('[data-qa="dt-tab-group-scroll-viewport"]') || container).getBoundingClientRect();
    const fullyVisible = tabEls.filter((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return style.visibility !== 'hidden' && r.width > 0 &&
        r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
    });
    const order = tabs.map(tab => tab.id);
    const visibleIds = fullyVisible.map(el => el.id.replace('dt-tab-', ''));
    const selectedTab = tabs.find(tab => tab.panelId === selected);
    // Pinned: the selected tab is visible, but a tab written before it isn't (only `menu` pins).
    const selectedIndex = selectedTab ? order.indexOf(selectedTab.id) : -1;
    const pinned = Boolean(selectedTab) && visibleIds.includes(selectedTab?.id ?? '') &&
      order.slice(0, selectedIndex).some(id => !visibleIds.includes(id));
    const next: Readout = {
      mode: mode ?? 'unset (wrap)',
      selected: selectedTab?.label ?? 'none',
      visible: `${visibleIds.length} of ${tabs.length}`,
      hidden: String(tabs.length - visibleIds.length),
      pinned: mode === 'menu' && pinned ? selectedTab?.label ?? 'none' : 'none',
    };
    setReadout(current => (JSON.stringify(next) === JSON.stringify(current) ? current : next));
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const resizeObserver = new ResizeObserver(() => updateReadout());
    resizeObserver.observe(container);
    // The group lays out in its own observer, which runs after this one once the group remounts (its key changes), and
    // a mode change doesn't resize the container: read again when the layout changes the tabs' classes or styles.
    const mutationObserver = new MutationObserver(() => updateReadout());
    mutationObserver.observe(container, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    const onScroll = () => updateReadout();
    container.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      container.removeEventListener('scroll', onScroll, { capture: true });
    };
  }, []);

  // After every render, as Vue's `updated`: the readout follows the selection and the tab set.
  useEffect(() => { updateReadout(); });

  const readoutRows = [
    { term: 'Mode', value: readout.mode },
    { term: 'Selected', value: readout.selected },
    { term: 'Fully visible', value: readout.visible },
    { term: 'Hidden or cut', value: readout.hidden },
    { term: 'Pinned', value: readout.pinned },
  ];

  const applyPreset = (name: string) => {
    const preset = PRESETS.find(p => p.name === name);
    if (preset) setBoxSize({ inlineSize: preset.inlineSize, blockSize: preset.blockSize });
  };

  return (
    <DtStack gap="400">
      <DtStack direction="row" gap="200" align="center" wrap>
        <DtText variant="body-sm" tone="tertiary">
          Container
        </DtText>
        {/* Tracked by name, not size: Narrow and the 400% zoom preset share a size. */}
        <DtSegmentedControl
          value={activePreset}
          size="100"
          ariaLabel="Container"
          onValueChange={setActivePreset}
          onChange={applyPreset}
        >
          {PRESETS.map(preset => (
            <DtSegmentedControlItem key={preset.name} value={preset.name}>
              {preset.name}
            </DtSegmentedControlItem>
          ))}
        </DtSegmentedControl>
        <DtText variant="body-sm" tone="tertiary">
          or drag the box's corner.
        </DtText>
      </DtStack>

      {/* Its size is a style, not a DtBox prop: dragging the corner (resize) writes the box's inline size. */}
      <DtBox
        ref={containerRef}
        borderWidth="100"
        borderColor="default"
        borderRadius="200"
        padding="200"
        overflow="hidden"
        style={{ ...boxSize, resize: 'both', boxSizing: 'border-box' }}
        dir={rtl ? 'rtl' : undefined}
        data-qa="tabs-overflow-playground-container"
      >
        <DtTabGroup
          key={groupKey}
          ariaLabel="Workspace views"
          overflow={mode}
          orientation={orientation}
          size={size}
          spread={spread}
          selected={selected}
          className={orientation === 'vertical' ? 'd-h100p' : undefined}
          onChange={(event) => {
            setPicked({ key: selectionKey, id: event.selected });
            args.onChange?.(event);
          }}
          tabs={(
            <StoryTabs
              tabs={tabs}
              prefix=""
              withIcons
              withCounts
              withLinks
              disabledTabs
            />
          )}
          overflowTrigger={trigger !== 'default'
            ? ({ count, hiddenTabs }) => (
              <TabsOverflowTrigger
                recipe={trigger}
                count={count}
                hiddenTabs={hiddenTabs}
                tabs={tabs}
                selected={selected}
                groupLabel="Workspace views"
                vertical={orientation === 'vertical'}
                rtl={Boolean(rtl)}
              />
            )
            : undefined}
        >
          <TabsStoryPanels tabs={tabs} />
        </DtTabGroup>
      </DtBox>

      <DtStack as="dl" gap="50" data-qa="tabs-overflow-playground-readout">
        {readoutRows.map(row => (
          <DtStack key={row.term} direction="row" gap="100">
            <dt>
              <DtText variant="body-sm" tone="tertiary">
                {row.term}
              </DtText>
            </dt>
            <dd>
              <DtText variant="body-sm">
                {row.value}
              </DtText>
            </dd>
          </DtStack>
        ))}
      </DtStack>
    </DtStack>
  );
}

/** The args TabOverflow's story reads: its props, with the icon slots as icon names and the others as HTML strings. */
export interface TabOverflowStoryArgs extends Pick<DtTabOverflowProps,
  'ariaLabel' | 'labelClass' | 'startIconClass' | 'endIconClass' | 'blockStartIconClass' | 'blockEndIconClass'
  | 'leadingClass' | 'trailingClass'> {
  default?: string;
  startIcon?: IconName;
  endIcon?: IconName;
  blockStartIcon?: IconName;
  blockEndIcon?: IconName;
  leading?: string;
  trailing?: string;
}

const overflowDefaultTabs = buildTabs({ count: 10 });

// An HTML string, as Vue's v-html renders it, in a <span>.
const htmlSpan = (html: string): ReactNode => <span dangerouslySetInnerHTML={{ __html: html }} />;

// DtTabOverflow renders only in a group with overflow="menu": 384px (--dt-layout-600) leaves tabs hidden.
export function TabOverflowDefault (args: TabOverflowStoryArgs) {
  const [selected, setSelected] = useState(`overflow-${selectedPanelId(overflowDefaultTabs, 'far down')}`);
  const iconSlot = (name: IconName | undefined) => (name
    ? ({ iconSize }: { iconSize: string | undefined }) => <DtIcon name={name} size={asIconSize(iconSize)} />
    : undefined);
  return (
    <DtBox inlineSize="600" data-qa="tab-overflow-story">
      <DtTabGroup
        overflow="menu"
        ariaLabel="Workspace views"
        selected={selected}
        onChange={(event) => { setSelected(event.selected); }}
        tabs={(
          <StoryTabs
            tabs={overflowDefaultTabs}
            prefix="overflow-"
            withIcons={false}
            withCounts={false}
            withLinks={false}
          />
        )}
        overflowTrigger={(
          <DtTabOverflow
            ariaLabel={args.ariaLabel}
            labelClass={args.labelClass}
            startIconClass={args.startIconClass}
            endIconClass={args.endIconClass}
            blockStartIconClass={args.blockStartIconClass}
            blockEndIconClass={args.blockEndIconClass}
            leadingClass={args.leadingClass}
            trailingClass={args.trailingClass}
            startIcon={iconSlot(args.startIcon)}
            endIcon={iconSlot(args.endIcon)}
            blockStartIcon={iconSlot(args.blockStartIcon)}
            blockEndIcon={iconSlot(args.blockEndIcon)}
            leading={args.leading ? htmlSpan(args.leading) : undefined}
            trailing={args.trailing ? htmlSpan(args.trailing) : undefined}
          >
            {args.default ? htmlSpan(args.default) : undefined}
          </DtTabOverflow>
        )}
      >
        <TabsStoryPanels tabs={overflowDefaultTabs} prefix="overflow-" />
      </DtTabGroup>
    </DtBox>
  );
}
