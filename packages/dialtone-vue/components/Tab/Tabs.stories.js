import { action } from 'storybook/actions';
import { expect, userEvent, waitFor } from 'storybook/test';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtTabGroup from './TabGroup.vue';

import DtTabsDefaultTemplate from './TabsDefault.story.vue';
import DtTabsVariantsTemplate from './TabsVariants.story.vue';
import DtTabsScrollTemplate from './TabsScroll.story.vue';
import DtTabsOverflowPlaygroundTemplate from './TabsOverflowPlayground.story.vue';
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
const OverflowPlaygroundTemplate = (args, { argTypes }) => createTemplateFromVueFile(
  args,
  argTypes,
  DtTabsOverflowPlaygroundTemplate,
);

// A tab's edges, and the viewport's, on the axis the row scrolls along.
const edges = (tab, viewport, vertical) => {
  const t = tab.getBoundingClientRect();
  const v = viewport.getBoundingClientRect();
  return vertical
    ? { start: t.top - v.top, end: v.bottom - t.bottom }
    : { start: t.left - v.left, end: v.right - t.right };
};

export const Default = {
  render: DefaultTemplate,
  args: {},
};

export const Variants = {
  render: VariantsTemplate,
  args: {},
  parameters: { options: { showPanel: false }, controls: { disable: true } },
};

// overflow="scroll", horizontal and vertical, arriving on a tab far down the row.
export const Scroll = {
  render: ScrollTemplate,
  args: {},
  parameters: { controls: { include: ['size', 'spread'] } },
  play: async ({ canvasElement }) => {
    const view = canvasElement.ownerDocument.defaultView;
    const pageScroll = [view.scrollX, view.scrollY];
    const viewports = canvasElement.querySelectorAll('[data-qa="dt-tab-group-scroll-viewport"]');
    for (const viewport of viewports) {
      const vertical = viewport.querySelector('[role="tablist"]').getAttribute('aria-orientation') === 'vertical';
      const inset = parseFloat(vertical
        ? view.getComputedStyle(viewport).scrollPaddingBlockStart
        : view.getComputedStyle(viewport).scrollPaddingInlineStart);
      const selected = viewport.querySelector('[aria-selected="true"]');
      // Arriving: the selected tab already sits clear of the edge fade, with the next tab peeking, unless the row
      // has scrolled as far as it goes.
      const atEnd = () => (vertical
        ? viewport.scrollTop >= viewport.scrollHeight - viewport.clientHeight - 1
        : viewport.scrollLeft >= viewport.scrollWidth - viewport.clientWidth - 1);
      await waitFor(() => expect(atEnd() || edges(selected, viewport, vertical).end >= inset - 1).toBe(true));
      expect(edges(selected, viewport, vertical).end).toBeGreaterThanOrEqual(0);

      // The keyboard moves focus and scrolls only the row: the next tab is fully in view, and the page hasn't moved.
      selected.focus();
      await userEvent.keyboard(vertical ? '{ArrowDown}' : '{ArrowRight}');
      const focused = canvasElement.ownerDocument.activeElement;
      expect(focused).not.toBe(selected);
      const focusedEdges = edges(focused, viewport, vertical);
      expect(Math.min(focusedEdges.start, focusedEdges.end)).toBeGreaterThanOrEqual(-1);
      expect([view.scrollX, view.scrollY]).toEqual(pageScroll);
    }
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
    rtl: false,
    tabCount: 12,
    labelLength: 'short',
    selectedPosition: 'far down',
    disabledTabs: false,
    linkTabs: false,
    icons: false,
    counts: false,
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
  },
  parameters: { options: { showPanel: true } },
};
