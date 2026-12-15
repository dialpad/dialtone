import { action } from 'storybook/actions';
import { createTemplateFromVueFile } from '@/common/storybook_utils';
import { DtResizable } from './';

import ResizableDefaultStory from './ResizableDefault.story.vue';
import ResizableThreePanelStory from './ResizableThreePanel.story.vue';
import ResizableConstraintsStory from './ResizableConstraints.story.vue';
import ResizableCollapsibleStory from './ResizableCollapsible.story.vue';
import ResizablePersistenceStory from './ResizablePersistence.story.vue';
import ResizableKeyboardStory from './ResizableKeyboard.story.vue';
import ResizableOffsetStory from './ResizableOffset.story.vue';
import ResizableRtlStory from './ResizableRtl.story.vue';

export const argsData = {
  direction: 'row',
  storageKey: null,
  onPanelResize: action('panel-resize'),
  onPanelCollapse: action('panel-collapse'),
  onResizeStart: action('resize-start'),
  onResizeEnd: action('resize-end'),
};

export const argTypesData = {
  // Props
  direction: {
    options: ['row', 'column'],
    control: {
      type: 'select',
    },
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'row' },
    },
  },
  storageKey: {
    control: 'text',
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'null' },
    },
  },
  spaceAllocationStrategy: {
    description: 'Deprecated: has no effect and will be removed in the next major version.',
    options: ['proportional', 'preserve-manual'],
    control: {
      type: 'select',
    },
    table: {
      type: { summary: 'string' },
      defaultValue: { summary: 'proportional' },
    },
  },

  // Slots
  default: {
    control: { type: null },
    table: {
      type: {
        summary: 'VNode',
        detail: `Slot for DtResizablePanel and DtResizableHandle children.
Scoped slot provides: { panels, direction, isResizing, resizePanel, collapsePanel, startResize, stopResize }`,
      },
    },
  },

  // Action Event Handlers
  onPanelResize: {
    table: { disable: true },
  },
  onPanelCollapse: {
    table: { disable: true },
  },
  onResizeStart: {
    table: { disable: true },
  },
  onResizeEnd: {
    table: { disable: true },
  },

  // Events
  'panel-resize': {
    description: 'Emitted for every committed size change. Payload: (panelId, size, source), where source is \'drag\', \'keyboard\', \'api\' or \'reset\'',
    table: {
      type: { summary: 'event' },
    },
  },
  'panel-collapse': {
    description: 'Emitted when a panel is collapsed or expanded. Payload: (panelId, collapsed)',
    table: {
      type: { summary: 'event' },
    },
  },
  'resize-start': {
    description: 'Emitted when a resize drag begins. Payload: (handleId)',
    table: {
      type: { summary: 'event' },
    },
  },
  'resize-end': {
    description: 'Emitted after every user gesture on a handle that changed sizes: drag end, each key step, or a handle reset. Payload: (handleId, sizes), where sizes maps every panel id to its size in px after the change',
    table: {
      type: { summary: 'event' },
    },
  },
};

export default {
  title: 'Components/Resizable',
  component: DtResizable,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
  parameters: {
    layout: 'padded',
  },
};

// Templates
const DefaultTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableDefaultStory);

const ThreePanelTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableThreePanelStory);

const ConstraintsTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableConstraintsStory);

const CollapsibleTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableCollapsibleStory);

const PersistenceTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizablePersistenceStory);

const KeyboardTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableKeyboardStory);

const OffsetTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableOffsetStory);

const RtlTemplate = (args, { argTypes }) =>
  createTemplateFromVueFile(args, argTypes, ResizableRtlStory);

export const Default = {
  render: DefaultTemplate,
  args: {},
  parameters: {
    docs: {
      source: {
        code: `
<d-resizable>
  <d-resizable-panel id="left">
    Left Panel
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="right">
    Right Panel
  </d-resizable-panel>
</d-resizable>`,
      },
    },
  },
};

export const Vertical = {
  render: DefaultTemplate,
  args: {
    direction: 'column',
  },
  parameters: {
    docs: {
      source: {
        code: `
<d-resizable direction="column">
  <d-resizable-panel id="top">
    Top Panel
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="bottom">
    Bottom Panel
  </d-resizable-panel>
</d-resizable>`,
      },
    },
  },
};

export const ThreePanel = {
  render: ThreePanelTemplate,
  args: {},
  parameters: {
    docs: {
      source: {
        code: `
<d-resizable direction="row">
  <d-resizable-panel id="sidebar" initial-size="20p">
    Sidebar
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="content">
    Content
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="details" initial-size="25p">
    Details
  </d-resizable-panel>
</d-resizable>`,
      },
    },
  },
};

export const Constraints = {
  render: ConstraintsTemplate,
  args: {},
  parameters: {
    docs: {
      description: {
        story: 'Initial sizes with min/max constraints. Sidebar uses a Dialtone layout token (300 = 192px) for minimum and a percentage for maximum.',
      },
      source: {
        code: `
<dt-resizable>
  <dt-resizable-panel id="sidebar" initial-size="25p" user-min-size="300" user-max-size="50p">
    Sidebar (min 192px, max 50%)
  </dt-resizable-panel>
  <dt-resizable-handle />
  <dt-resizable-panel id="content" user-min-size="30p">
    Content (min 30%)
  </dt-resizable-panel>
</dt-resizable>`,
      },
    },
  },
};

export const Collapsible = {
  render: CollapsibleTemplate,
  args: {},
  parameters: {
    docs: {
      description: {
        story: 'Panel with collapsible prop. Use the button to toggle collapse state programmatically.',
      },
      source: {
        code: `
<d-resizable ref="group" direction="row">
  <d-resizable-panel id="sidebar" initial-size="25p" user-min-size="20p" collapsible :collapsed="isCollapsed">
    Collapsible Sidebar
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="content">Content</d-resizable-panel>
</d-resizable>`,
      },
    },
  },
};

export const Persistence = {
  render: PersistenceTemplate,
  args: { storageKey: 'storybook-persistence-demo' },
  parameters: {
    docs: {
      description: {
        story: 'Panel sizes persist to localStorage via the storageKey prop. Resize panels, then refresh the page to see sizes restored.',
      },
      source: {
        code: `
<d-resizable direction="row" storage-key="my-layout">
  <d-resizable-panel id="sidebar" initial-size="25p" user-min-size="15p" user-max-size="40p">
    Sidebar
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="content">Content</d-resizable-panel>
</d-resizable>`,
      },
    },
  },
};

export const Keyboard = {
  render: KeyboardTemplate,
  args: {},
  parameters: {
    docs: {
      description: {
        story: 'Keyboard navigation demo. Tab to a handle, then use arrow keys to resize, Enter to collapse, R to reset, and Escape to blur.',
      },
      source: {
        code: `
<d-resizable>
  <d-resizable-panel id="left" initial-size="50p">
    Left Panel
  </d-resizable-panel>
  <d-resizable-handle />
  <d-resizable-panel id="right" initial-size="50p">
    Right Panel
  </d-resizable-panel>
</d-resizable>

<!-- Keyboard Controls (Tab to handle first):
  Arrow keys — Resize (8px)
  Shift + Arrow — Large resize (24px)
  Ctrl/Cmd + Arrow — Fine resize (1px)
  Enter — Collapse/expand adjacent panel
  Home — Set to minimum size
  End — Set to maximum size
  R — Reset adjacent panels
  Escape — Remove focus from handle -->`,
      },
    },
  },
};

export const Offset = {
  render: OffsetTemplate,
  args: {},
  parameters: {
    docs: {
      description: {
        story: 'Handle with offset-element prop. The handle shortens to avoid overlapping a fixed toolbar.',
      },
      source: {
        code: `
<div style="position: relative;">
  <div id="toolbar" style="height: 48px;">Toolbar</div>
  <d-resizable>
    <d-resizable-panel id="left" initial-size="50p">
      Left Panel
    </d-resizable-panel>
    <d-resizable-handle offset-element="#toolbar" :offset-amount="8" />
    <d-resizable-panel id="right" initial-size="50p">
      Right Panel
    </d-resizable-panel>
  </d-resizable>
</div>`,
      },
    },
  },
};

export const RightToLeft = {
  render: RtlTemplate,
  args: {},
  parameters: {
    docs: {
      description: {
        story: 'Under dir="rtl" a row lays out from the right and a column stays top to bottom.',
      },
    },
  },
};
