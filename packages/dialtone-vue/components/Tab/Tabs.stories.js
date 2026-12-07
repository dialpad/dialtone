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
  const pageScroll = [view.scrollX, view.scrollY];
  try {
    for (const viewport of canvasElement.querySelectorAll('[data-qa="dt-tab-group-scroll-viewport"]')) {
      const vertical = viewport.querySelector('[role="tablist"]').getAttribute('aria-orientation') === 'vertical';
      const rtl = !vertical && view.getComputedStyle(viewport).direction === 'rtl';
      const style = view.getComputedStyle(viewport);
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

      selected.focus();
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

// overflow="scroll": a row, a row in a flex parent, and a column beside long text, each arriving on a tab far down.
export const Scroll = {
  render: ScrollTemplate,
  args: {},
  parameters: { controls: { include: ['size', 'spread'] } },
  play: scrollPlay,
};

// The same, right to left.
export const ScrollRightToLeft = {
  render: ScrollTemplate,
  args: { rtl: true },
  parameters: { controls: { include: ['size', 'spread'] } },
  play: scrollPlay,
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
