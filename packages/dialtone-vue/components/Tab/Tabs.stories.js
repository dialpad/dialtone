import { action } from 'storybook/actions';
import { expect, userEvent, waitFor } from 'storybook/test';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtTabGroup from './TabGroup.vue';

import DtTabsDefaultTemplate from './TabsDefault.story.vue';
import DtTabsVariantsTemplate from './TabsVariants.story.vue';
import DtTabsScrollTemplate from './TabsScroll.story.vue';
import DtTabsOverflowPlaygroundTemplate from './TabsOverflowPlayground.story.vue';
import DtTabsMenuTemplate from './TabsMenu.story.vue';
import DtTabsMenuVerticalTemplate from './TabsMenuVertical.story.vue';
import DtTabsMenuClippedTemplate from './TabsMenuClipped.story.vue';
import DtTabsMenuLongTemplate from './TabsMenuLong.story.vue';
import DtTabsMaxVisibleTemplate from './TabsMaxVisible.story.vue';
import DtTabsNavigationTemplate from './TabsNavigation.story.vue';
import { TAB_LIST_SIZES, TAB_SPREADS, TAB_OVERFLOWS, TAB_ORIENTATIONS } from './TabsConstants';
import { TAB_LABEL_LENGTHS, TAB_SELECTED_POSITIONS } from './TabsOverflowStoryConstants';

// Default Prop Values
export const argsData = {
  size: 300,
  spread: 'none',
  onChange: action('change'),
};

export const argTypesData = {
  // Slots
  default: {
    control: 'text',
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },
  tabs: {
    control: 'text',
    table: {
      type: {
        summary: 'VNode',
      },
    },
  },

  // Props
  size: {
    options: TAB_LIST_SIZES,
    control: {
      type: 'select',
    },
  },
  spread: {
    options: TAB_SPREADS,
    control: {
      type: 'select',
    },
  },
  overflow: {
    options: TAB_OVERFLOWS,
    control: {
      type: 'select',
    },
    table: {
      type: { summary: 'string' },
    },
  },
  maxVisible: {
    control: { type: 'number', min: 1, step: 1 },
  },
  showOverflowArrows: {
    control: 'boolean',
  },
  navigation: {
    control: 'boolean',
  },

  // Action Event Handlers
  onChange: {
    table: {
      disable: true,
    },
  },

  change: {
    description:
      'Change tab event with the arguments: `selected` id of the current tab and `disabled` value',
    table: {
      type: { summary: 'event' },
    },
  },
  inverted: {
    table: { category: 'Deprecated' },
    description: 'Deprecated.',
  },
};

// Story Collection
export default {
  title: 'Components/Tabs',
  component: DtTabGroup,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

// Templates
const DefaultTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsDefaultTemplate,
);
const VariantsTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsVariantsTemplate,
);
const ScrollTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsScrollTemplate,
);
const MenuTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsMenuTemplate,
);
const MenuVerticalTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsMenuVerticalTemplate,
);
const MenuClippedTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsMenuClippedTemplate,
);
const MenuLongTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsMenuLongTemplate,
);
const OverflowPlaygroundTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsOverflowPlaygroundTemplate,
);

export const Default = {
  render: DefaultTemplate,
  args: {},
};

export const Variants = {
  render: VariantsTemplate,
  args: {},
  parameters: { options: { showPanel: false }, controls: { disable: true } },
};

// Checks each scroll row in the story: arriving on a tab far down the row, then a keyboard move.
const scrollPlay = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  const view = doc.defaultView;
  // A page that can scroll, scrolled a little, so the checks can tell if the keyboard moves it.
  doc.body.style.minBlockSize = '200vh';
  view.scrollTo(0, 10);
  try {
    for (const viewport of canvasElement.querySelectorAll('[data-qa="dt-tab-group-scroll-viewport"]')) {
      const vertical = viewport.querySelector('[role="tablist"]').getAttribute('aria-orientation') === 'vertical';
      const style = view.getComputedStyle(viewport);
      const rtl = !vertical && style.direction === 'rtl';
      const inset = parseFloat(vertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart);
      const position = () => Math.abs(vertical ? viewport.scrollTop : viewport.scrollLeft);
      const max = () => (vertical
        ? viewport.scrollHeight - viewport.clientHeight
        : viewport.scrollWidth - viewport.clientWidth);
      // A tab's distance from the viewport's logical start and end edges.
      const gaps = tab => {
        const t = tab.getBoundingClientRect();
        const v = viewport.getBoundingClientRect();
        if (vertical) return { start: t.top - v.top, end: v.bottom - t.bottom };
        if (rtl) return { start: v.right - t.right, end: t.left - v.left };
        return { start: t.left - v.left, end: v.right - t.right };
      };
      // Clear of both fades, unless the row is scrolled all the way toward that edge.
      const clearOfFades = tab => {
        const { start, end } = gaps(tab);
        return (position() <= 1 || start >= inset - 1) && (position() >= max() - 1 || end >= inset - 1);
      };

      // The row scrolls: in a flex row it shrinks to fit, and a column never scrolls sideways.
      expect(max()).toBeGreaterThan(0);
      if (vertical) expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);

      const selected = viewport.querySelector('[aria-selected="true"]');
      await waitFor(() => expect(clearOfFades(selected)).toBe(true));

      // Focusing may bring the row into view; the keyboard move after it mustn't move the page.
      selected.focus();
      const pageScroll = [view.scrollX, view.scrollY];
      await userEvent.keyboard(vertical ? '{ArrowDown}' : (rtl ? '{ArrowLeft}' : '{ArrowRight}'));
      const focused = doc.activeElement;
      expect(focused).not.toBe(selected);
      expect(clearOfFades(focused)).toBe(true);
      expect([view.scrollX, view.scrollY]).toEqual(pageScroll);
    }
  } finally {
    doc.body.style.minBlockSize = '';
    view.scrollTo(0, 0);
  }
};

// overflow="scroll": a row, and a column beside a full-width panel, each arriving on a tab far down.
export const OverflowScroll = {
  render: ScrollTemplate,
  args: {},
  parameters: { controls: { include: ['size', 'spread', 'showOverflowArrows'] } },
  play: scrollPlay,
};

// The same, with arrows in place of the scrollbar; the play's clear area is inside the arrows as well as the fades.
export const OverflowScrollArrows = {
  ...OverflowScroll,
  args: { showOverflowArrows: true },
  play: async context => {
    const rows = context.canvasElement.querySelectorAll('[data-qa="dt-tab-group-scroll"]');
    // The arrows render after mount.
    await waitFor(() => rows.forEach(row =>
      expect(row.querySelectorAll('[data-qa^="dt-tab-group-scroll-arrow-"] button')).toHaveLength(2)));
    await scrollPlay(context);
  },
};

// The same, right to left.
export const OverflowScrollRightToLeft = {
  render: ScrollTemplate,
  args: { rtl: true },
  parameters: { controls: { include: ['size', 'spread', 'showOverflowArrows'] } },
  play: scrollPlay,
};

// overflow="menu": the default More, the trigger recipes and link tabs. More alone (collapsed) is in the playground.
const menuExample = (canvasElement, name) => canvasElement.querySelector(`[data-qa="tabs-menu-${name}"]`);
const visibleTabs = group => [...group.querySelectorAll('[role="tab"]')]
  .filter(tab => getComputedStyle(tab).visibility !== 'hidden');
// The group's open menu, which renders in the body by default: found through More's aria-controls.
const menuOf = group => group.ownerDocument
  .getElementById(group.querySelector('[data-qa="dt-tab-overflow"]').getAttribute('aria-controls'));
const menuRows = group => [...(menuOf(group)?.querySelectorAll('[data-qa="dt-tab-overflow-item"]') ?? [])];
const openMenuWith = async (group, key) => {
  // More shows once the group has measured its tabs.
  const more = group.querySelector('[data-qa="dt-tab-group-more"]');
  await waitFor(() => expect(getComputedStyle(more).visibility).toBe('visible'));
  group.querySelector('[data-qa="dt-tab-overflow"]').focus();
  await userEvent.keyboard(key);
  await waitFor(() => expect(group.querySelector('[data-qa="dt-tab-overflow"]').getAttribute('aria-expanded')).toBe('true'));
};

export const OverflowMenu = {
  render: MenuTemplate,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    const group = menuExample(canvasElement, 'default');
    const more = group.querySelector('[data-qa="dt-tab-overflow"]');

    // The selected tab, far down the list, is pinned last in the row, with its place in the whole set.
    await waitFor(() => expect(visibleTabs(group).at(-1).getAttribute('aria-selected')).toBe('true'));
    expect(visibleTabs(group).at(-1).getAttribute('aria-posinset')).toBe('9');

    // Down opens on the first row, Up on the last; Escape returns to More.
    await openMenuWith(group, '{ArrowDown}');
    await waitFor(() => expect(doc.activeElement).toBe(menuRows(group)[0]));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(doc.activeElement).toBe(more));
    await openMenuWith(group, '{ArrowUp}');
    await waitFor(() => expect(doc.activeElement).toBe(menuRows(group).at(-1)));
    await userEvent.keyboard('{Escape}');

    // A resize that hides the focused tab hands focus to More: it never lands on the page.
    const groupEl = group.querySelector('[data-qa="dt-tab-group"]');
    visibleTabs(group)[0].focus();
    groupEl.style.inlineSize = '160px';
    try {
      await waitFor(() => expect(doc.activeElement).toBe(more));
    } finally {
      groupEl.style.inlineSize = '';
    }
  },
};

// A group in a box that clips: by default the menu renders in the body and shows whole; with overflowMenuProps appendTo
// 'parent' it stays in More's wrapper and the box cuts it off. The play opens each menu, checks which rows a pointer
// reaches, and closes it.
const reachableRows = (doc, menu) => [...menu.querySelectorAll('[data-qa="dt-tab-overflow-item"]')].filter(row => {
  const r = row.getBoundingClientRect();
  return row.contains(doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});
export const OverflowMenuClipped = {
  render: MenuClippedTemplate,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    const counts = {};
    for (const name of ['body', 'parent', 'column']) {
      const box = canvasElement.querySelector(`[data-qa="tabs-clip-${name}"]`);
      await openMenuWith(box, '{ArrowDown}');
      const menu = menuOf(box);
      await waitFor(() => expect(menuRows(box).length).toBeGreaterThan(0));
      const rows = menuRows(box).length;
      counts[name] = { inBox: box.contains(menu), rows, reachable: reachableRows(doc, menu).length };
      await userEvent.keyboard('{Escape}');
    }
    // In the body every row is in reach; kept in More's wrapper, the box clips the menu.
    expect(counts.parent.inBox).toBe(true);
    expect(counts.parent.reachable).toBeLessThan(counts.parent.rows);
    expect(counts.body.inBox).toBe(false);
    expect(counts.body.reachable).toBe(counts.body.rows);
    expect(counts.column.inBox).toBe(false);
    expect(counts.column.reachable).toBe(counts.column.rows);
  },
};

// A More menu with more rows than fit: by default it gets the Dialtone scrollbar (created after the fade-in), and
// with overflowMenuProps.scrollbar false it keeps the native one. Either way End reaches the last row, scrolled into
// view, and Escape returns focus to More.
export const OverflowMenuLong = {
  render: MenuLongTemplate,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    for (const name of ['scrollbar', 'native']) {
      const box = canvasElement.querySelector(`[data-qa="tabs-long-${name}"]`);
      await openMenuWith(box, '{ArrowDown}');
      await waitFor(() => expect(doc.activeElement).toBe(menuRows(box)[0]));
      // The menu (More's aria-controls) holds the popover's content region, which scrolls.
      const content = menuOf(box).querySelector('.d-popover__content');
      expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
      // A browser without scroll-driven animations (Firefox today) keeps the native scrollbar, as designed.
      if (name === 'scrollbar' && 'ScrollTimeline' in doc.defaultView) {
        await waitFor(() => expect(content.hasAttribute('data-overlayscrollbars')).toBe(true), { timeout: 3000 });
      } else if (name === 'native') {
        expect(content.hasAttribute('data-overlayscrollbars')).toBe(false);
      }

      await userEvent.keyboard('{End}');
      const last = menuRows(box).at(-1);
      await waitFor(() => expect(doc.activeElement).toBe(last));
      const row = last.getBoundingClientRect();
      const view = content.getBoundingClientRect();
      expect(row.top >= view.top - 1 && row.bottom <= view.bottom + 1).toBe(true);

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(doc.activeElement).toBe(box.querySelector('[data-qa="dt-tab-overflow"]')));
    }
  },
};

// Every tab hidden in More, a late tab selected: the menu opens on the selected row, by key or by click, in the body
// or in More's wrapper, with the Dialtone scrollbar or the native one.
const playAllHidden = async ({ canvasElement }) => {
  const doc = canvasElement.ownerDocument;
  for (const name of ['body-scrollbar', 'body-native', 'parent-scrollbar', 'parent-native']) {
    const box = canvasElement.querySelector(`[data-qa="tabs-hidden-${name}"]`);
    for (const how of ['key', 'click']) {
      // More just above the viewport's middle on a page that scrolls, so a page scroll on open would show.
      box.scrollIntoView({ block: 'center' });
      const pageScroll = doc.defaultView.scrollY;
      expect(pageScroll).toBeGreaterThan(0);
      if (how === 'key') {
        await openMenuWith(box, '{ArrowDown}');
      } else {
        const more = box.querySelector('[data-qa="dt-tab-group-more"]');
        await waitFor(() => expect(getComputedStyle(more).visibility).toBe('visible'));
        await userEvent.click(box.querySelector('[data-qa="dt-tab-overflow"]'));
      }
      const selected = menuRows(box).find(row => row.getAttribute('aria-checked') === 'true');
      await waitFor(() => expect(doc.activeElement).toBe(selected));
      // The menu (More's aria-controls) holds the popover's content region, which scrolls.
      const content = menuOf(box).querySelector('.d-popover__content');
      expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
      // The Dialtone scrollbar is built a task after the focus move; a browser without scroll-driven animations
      // (Firefox today) keeps the native one, as designed.
      if (name.endsWith('-scrollbar') && 'ScrollTimeline' in doc.defaultView) {
        await waitFor(() => expect(content.hasAttribute('data-overlayscrollbars')).toBe(true), { timeout: 3000 });
      } else if (name.endsWith('-native')) {
        expect(content.hasAttribute('data-overlayscrollbars')).toBe(false);
      }
      // Revealing the row scrolls the menu only: the page stays where it was.
      expect(doc.defaultView.scrollY).toBe(pageScroll);
      await waitFor(() => {
        const row = selected.getBoundingClientRect();
        const view = content.getBoundingClientRect();
        expect(row.top >= view.top - 1 && row.bottom <= view.bottom + 1).toBe(true);
      });
      // The arrow keys continue from the selected row, not from the first.
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(doc.activeElement).toBe(menuRows(box)[menuRows(box).indexOf(selected) + 1]));

      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(box.querySelector('[data-qa="dt-tab-overflow"]').getAttribute('aria-expanded')).toBe('false'));
    }
  }
};

export const OverflowMenuAllHidden = {
  render: MenuLongTemplate,
  args: { allHidden: true },
  // A check of where the open menu lands: the closed groups are no visual target.
  parameters: { controls: { include: ['size'] }, percy: { skip: true } },
  play: playAllHidden,
};

export const OverflowMenuAllHiddenRightToLeft = {
  render: MenuLongTemplate,
  args: { allHidden: true, rtl: true },
  parameters: { controls: { include: ['size'] }, percy: { skip: true } },
  play: playAllHidden,
};

// overflow="menu" in a column: More at the bottom; its menu opens beside the column, on the inline-end side.
const menuVerticalPlay = async ({ canvasElement }) => {
  const group = canvasElement.querySelector('[data-qa="tabs-menu-vertical"]');
  const rtl = getComputedStyle(group).direction === 'rtl';
  // The selected tab, far down the list, is pinned last in the column.
  await waitFor(() => expect(visibleTabs(group).at(-1).getAttribute('aria-selected')).toBe('true'));

  // Down opens on the first row, beside the column. (Up on More goes back to the column's last tab.)
  await openMenuWith(group, '{ArrowDown}');
  const doc = canvasElement.ownerDocument;
  await waitFor(() => expect(doc.activeElement).toBe(menuRows(group)[0]));
  // Beside the column, clear of its divider (the tablist's inline-end edge), so the pinned tab's indicator shows.
  const list = group.querySelector('[role="tablist"]').getBoundingClientRect();
  const menu = menuOf(group).getBoundingClientRect();
  expect(rtl ? menu.right <= list.left - 1 : menu.left >= list.right + 1).toBe(true);
};

export const OverflowMenuVertical = {
  render: MenuVerticalTemplate,
  args: {},
  parameters: { controls: { include: ['size'] } },
  play: menuVerticalPlay,
};

export const OverflowMenuVerticalRightToLeft = {
  render: MenuVerticalTemplate,
  args: { rtl: true },
  parameters: { controls: { include: ['size'] } },
  play: menuVerticalPlay,
};

const MaxVisibleTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsMaxVisibleTemplate,
);

// maxVisible alone: a row with room for more, and a column with no set height.
export const OverflowMaxVisible = {
  render: MaxVisibleTemplate,
  args: { maxVisible: 4 },
  parameters: { controls: { include: ['maxVisible', 'size'] } },
};

export const OverflowMaxVisibleRightToLeft = {
  render: MaxVisibleTemplate,
  args: { maxVisible: 4, rtl: true },
  parameters: { controls: { include: ['maxVisible', 'size'] } },
};

const NavigationTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsNavigationTemplate,
);

// Tabs that switch routes: the route sets selected, and a click follows the tab's link.
export const Navigation = {
  render: NavigationTemplate,
  args: { overflow: 'menu', maxVisible: 5 },
  parameters: {
    router: { start: '/views/tab-2' },
    controls: { include: ['overflow', 'maxVisible', 'size'] },
  },
};

// A resizable box for trying every overflow setting by hand. The readout under it reports what the row shows.
export const OverflowPlayground = {
  render: OverflowPlaygroundTemplate,
  args: {
    overflow: 'scroll',
    orientation: 'horizontal',
    size: 300,
    spread: 'none',
    showOverflowArrows: false,
    rtl: false,
    tabCount: 12,
    labelLength: 'short',
    selectedPosition: 'far down',
    disabledTabs: false,
    linkTabs: false,
    icons: false,
    counts: false,
    trigger: 'default',
  },
  argTypes: {
    overflow: { options: ['unset', ...TAB_OVERFLOWS], control: { type: 'select' } },
    orientation: { options: TAB_ORIENTATIONS, control: { type: 'select' } },
    rtl: { control: 'boolean', description: 'Right-to-left (dir="rtl" on the container).' },
    tabCount: { control: { type: 'range', min: 1, max: 20, step: 1 }, description: 'How many tabs.' },
    labelLength: { options: TAB_LABEL_LENGTHS, control: { type: 'select' }, description: 'Tab label lengths.' },
    selectedPosition: { options: TAB_SELECTED_POSITIONS, control: { type: 'select' }, description: 'Which tab starts selected.' },
    disabledTabs: { control: 'boolean', description: 'Every fourth tab disabled.' },
    linkTabs: { control: 'boolean', description: 'Tabs are links (href).' },
    icons: { control: 'boolean', description: 'A start icon in each tab.' },
    counts: { control: 'boolean', description: 'A count badge in some tabs.' },
    trigger: {
      options: ['default', 'combined', 'kebab'],
      control: { type: 'select' },
      description: 'For overflow="menu": the default More, More with the hidden tabs\' unread total as a badge, or an icon-only More.',
    },
  },
  parameters: { options: { showPanel: true } },
};
