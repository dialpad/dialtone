import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useArgs } from 'storybook/preview-api';
import { DtIconBoxSelect, DtIconLaptop2, DtIconListSpacingCompact, DtIconListSpacingExpanded, DtIconListSpacingRegular, DtIconMoon, DtIconSun } from '../../icons';
import { DtBadge } from '../Badge';
import { DtBox, type DtBoxLayout } from '../Box';
import { DtIcon, type IconName } from '../Icon';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtSegmentedControl, type DtSegmentedControlProps } from './SegmentedControl';
import { DtSegmentedControlItem } from './SegmentedControlItem';
import {
  SEGMENTED_CONTROL_SIZES,
  SEGMENTED_CONTROL_SIZE_DEFAULT,
  SEGMENTED_CONTROL_ORIENTATIONS,
  SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  SEGMENTED_CONTROL_ACTIVATION_MODES,
  SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  SEGMENTED_CONTROL_SPREADS,
  SEGMENTED_CONTROL_SPREAD_DEFAULT,
  SEGMENTED_CONTROL_OVERFLOWS,
  type SegmentedControlSize,
} from './SegmentedControlConstants';

// The default slot is an arg named as in Vue. `rtl` is the Overflow stories' own: their examples read right to left.
type SegmentedControlStoryArgs = Omit<DtSegmentedControlProps, 'children'> & { default?: string; rtl?: boolean };

export const argsData = {
  orientation: SEGMENTED_CONTROL_ORIENTATION_DEFAULT,
  size: SEGMENTED_CONTROL_SIZE_DEFAULT,
  activationMode: SEGMENTED_CONTROL_ACTIVATION_MODE_DEFAULT,
  disabled: false,
  showDivider: true,
  borderless: false,
  spread: SEGMENTED_CONTROL_SPREAD_DEFAULT,
  labelClass: '',
} satisfies Partial<SegmentedControlStoryArgs>;

export const argTypesData = {
  // Props
  value: {
    control: 'text',
    table: {
      type: { summary: 'string' },
    },
  },
  ariaLabel: {
    control: 'text',
  },
  orientation: {
    control: 'select',
    options: SEGMENTED_CONTROL_ORIENTATIONS,
  },
  size: {
    control: 'select',
    options: SEGMENTED_CONTROL_SIZES,
  },
  activationMode: {
    control: 'select',
    options: SEGMENTED_CONTROL_ACTIVATION_MODES,
  },
  disabled: {
    control: 'boolean',
  },
  showDivider: {
    control: 'boolean',
  },
  borderless: {
    control: 'boolean',
  },
  spread: {
    control: 'select',
    options: SEGMENTED_CONTROL_SPREADS,
  },
  labelClass: {
    control: 'text',
  },
  overflow: {
    control: 'select',
    options: [undefined, ...SEGMENTED_CONTROL_OVERFLOWS],
  },
  overflowTooltip: {
    control: 'text',
  },
  maxVisible: {
    control: { type: 'number', min: 1, step: 1 },
  },

  // Slots
  default: {
    control: 'text',
    table: {
      type: { summary: 'ReactNode' },
    },
  },

  // Events
  onValueChange: {
    action: 'onValueChange',
    table: {
      type: { summary: 'event' },
    },
  },
  onChange: {
    action: 'onChange',
    table: {
      type: { summary: 'event' },
    },
  },
  onBeforeChange: {
    action: 'onBeforeChange',
    table: {
      type: { summary: 'event' },
    },
  },
} satisfies Meta<SegmentedControlStoryArgs>['argTypes'];

// Story Collection
const meta = {
  title: 'Components/Segmented Control',
  component: DtSegmentedControl,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
} satisfies Meta<SegmentedControlStoryArgs>;

export default meta;
type Story = StoryObj<SegmentedControlStoryArgs>;

// SegmentedControlDefault.story.vue
// Storybook calls `render` inside its preview-hook context, so `useArgs` has to be called here and not in a
// child component, which React renders after that context is gone.
function SegmentedControlDefault (args: SegmentedControlStoryArgs) {
  // The `value` control sets the selection, and clicks write back to it so the control stays in sync.
  const [, updateArgs] = useArgs<SegmentedControlStoryArgs>();
  return (
    <DtSegmentedControl
      value={args.value ?? 'all'}
      onValueChange={(value) => {
        updateArgs({ value });
        args.onValueChange?.(value);
      }}
      onChange={args.onChange}
      onBeforeChange={args.onBeforeChange}
      orientation={args.orientation}
      size={args.size}
      activationMode={args.activationMode}
      disabled={args.disabled}
      showDivider={args.showDivider}
      borderless={args.borderless}
      spread={args.spread}
      labelClass={args.labelClass}
      ariaLabel={args.ariaLabel ?? 'View filter'}
    >
      {viewItems()}
    </DtSegmentedControl>
  );
}

// The four items most variants share.
const viewItems = (disabledValue?: string) => (
  <>
    <DtSegmentedControlItem value="all">
      All
    </DtSegmentedControlItem>
    <DtSegmentedControlItem
      value="favorites"
      disabled={disabledValue === 'favorites'}
    >
      Favorites
    </DtSegmentedControlItem>
    <DtSegmentedControlItem value="recent">
      Recent
    </DtSegmentedControlItem>
    <DtSegmentedControlItem value="groups">
      Groups
    </DtSegmentedControlItem>
  </>
);

const appearanceItems = (
  <>
    <DtSegmentedControlItem
      value="system"
      ariaLabel="System"
      startIcon={({ iconSize }) => <DtIconLaptop2 size={iconSize} />}
    />
    <DtSegmentedControlItem
      value="light"
      ariaLabel="Light"
      startIcon={({ iconSize }) => <DtIconSun size={iconSize} />}
    />
    <DtSegmentedControlItem
      value="dark"
      ariaLabel="Dark"
      startIcon={({ iconSize }) => <DtIconMoon size={iconSize} />}
    />
  </>
);

const sizeItems = ['option1', 'option2', 'option3'].map((value, i) => (
  <DtSegmentedControlItem
    key={value}
    value={value}
    startIcon={({ iconSize }) => <DtIconBoxSelect size={iconSize} />}
    endIcon={({ iconSize }) => <DtIconBoxSelect size={iconSize} />}
  >
    Option {i + 1}
  </DtSegmentedControlItem>
));

const SIZE_EXAMPLES: { size: SegmentedControlSize; label: string }[] = [
  { size: 100, label: 'Extra small size' },
  { size: 200, label: 'Small size' },
  { size: 300, label: 'Default size' },
  { size: 400, label: 'Large size' },
  { size: 500, label: 'Extra large size' },
];

// SegmentedControlVariants.story.vue
function SegmentedControlVariants () {
  const [selectedHorizontal, setSelectedHorizontal] = useState('all');
  const [selectedSpread, setSelectedSpread] = useState('1');
  const [selectedVertical, setSelectedVertical] = useState('all');
  const [selectedIcons, setSelectedIcons] = useState('compact');
  const [selectedTrailing, setSelectedTrailing] = useState('apples');
  const [selectedIconOnly, setSelectedIconOnly] = useState('system');
  const [selectedSize, setSelectedSize] = useState('option1');
  const [selectedDisabled, setSelectedDisabled] = useState('all');
  const [selectedIndividualDisabled, setSelectedIndividualDisabled] = useState('all');
  const [selectedAuto, setSelectedAuto] = useState('all');
  const [selectedManual, setSelectedManual] = useState('all');

  return (
    <DtStack gap="600">
      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Horizontal (default)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedHorizontal}
            onValueChange={setSelectedHorizontal}
            ariaLabel="Horizontal example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
        <p className="d-mbe-100">
          Horizontal: inline-flex (aka &quot;hug&quot;)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedHorizontal}
            onValueChange={setSelectedHorizontal}
            ariaLabel="Horizontal example"
            className="d-d-inline-flex"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          No divider
        </p>
        <div>
          <DtSegmentedControl
            value={selectedHorizontal}
            onValueChange={setSelectedHorizontal}
            showDivider={false}
            ariaLabel="No divider example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Borderless
        </p>
        <div>
          <DtSegmentedControl
            value={selectedHorizontal}
            onValueChange={setSelectedHorizontal}
            borderless
            ariaLabel="Borderless example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Spread: evenly
        </p>
        <div>
          <DtSegmentedControl
            value={selectedSpread}
            onValueChange={setSelectedSpread}
            spread="evenly"
            ariaLabel="Spread evenly example"
          >
            <DtSegmentedControlItem value="1">
              1
            </DtSegmentedControlItem>
            <DtSegmentedControlItem value="two">
              Two
            </DtSegmentedControlItem>
            <DtSegmentedControlItem value="three">
              Three
            </DtSegmentedControlItem>
            <DtSegmentedControlItem value="four">
              Four long label
            </DtSegmentedControlItem>
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          With icons
        </p>
        <div>
          <DtSegmentedControl
            value={selectedIcons}
            onValueChange={setSelectedIcons}
            ariaLabel="List spacing"
          >
            <DtSegmentedControlItem
              value="compact"
              startIcon={({ iconSize }) => <DtIconListSpacingCompact size={iconSize} />}
            >
              Compact
            </DtSegmentedControlItem>
            <DtSegmentedControlItem
              value="regular"
              startIcon={({ iconSize }) => <DtIconListSpacingRegular size={iconSize} />}
            >
              Regular
            </DtSegmentedControlItem>
            <DtSegmentedControlItem
              value="expanded"
              startIcon={({ iconSize }) => <DtIconListSpacingExpanded size={iconSize} />}
            >
              Expanded
            </DtSegmentedControlItem>
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Icon only
        </p>
        <div>
          <DtSegmentedControl
            value={selectedIconOnly}
            onValueChange={setSelectedIconOnly}
            ariaLabel="Appearance mode"
          >
            {appearanceItems}
          </DtSegmentedControl>
        </div>
        <p className="d-fw-bold d-mbe-100">
          Icon only (inline-flex)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedIconOnly}
            onValueChange={setSelectedIconOnly}
            ariaLabel="Appearance mode"
            className="d-d-inline-flex"
          >
            {appearanceItems}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          With trailing slot
        </p>
        <div>
          <DtSegmentedControl
            value={selectedTrailing}
            onValueChange={setSelectedTrailing}
            ariaLabel="Fruit counts"
          >
            <DtSegmentedControlItem
              value="apples"
              trailingClass="d-pie-100"
              trailing={(
                <DtBadge kind="count">
                  24
                </DtBadge>
              )}
            >
              Apples
            </DtSegmentedControlItem>
            <DtSegmentedControlItem
              value="oranges"
              trailingClass="d-pie-100"
              trailing={(
                <DtBadge kind="count">
                  8
                </DtBadge>
              )}
            >
              Oranges
            </DtSegmentedControlItem>
            <DtSegmentedControlItem
              value="bananas"
              trailingClass="d-pie-100"
              trailing={(
                <DtBadge kind="count">
                  15
                </DtBadge>
              )}
            >
              Bananas
            </DtSegmentedControlItem>
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Vertical
        </p>
        <DtStack
          direction="row"
          gap="400"
          align="start"
        >
          <DtSegmentedControl
            value={selectedIconOnly}
            onValueChange={setSelectedIconOnly}
            ariaLabel="Appearance mode"
            orientation="vertical"
          >
            {appearanceItems}
          </DtSegmentedControl>
          <DtSegmentedControl
            value={selectedVertical}
            onValueChange={setSelectedVertical}
            className="d-w-250"
            orientation="vertical"
            ariaLabel="Vertical example"
            size={100}
          >
            {viewItems()}
          </DtSegmentedControl>
        </DtStack>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Sizes
        </p>
        <DtStack gap="400">
          {SIZE_EXAMPLES.map(({ size, label }) => (
            <div key={size}>
              <DtSegmentedControl
                value={selectedSize}
                onValueChange={setSelectedSize}
                size={size}
                ariaLabel={label}
              >
                {sizeItems}
              </DtSegmentedControl>
            </div>
          ))}
        </DtStack>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Disabled (entire group)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedDisabled}
            onValueChange={setSelectedDisabled}
            disabled
            ariaLabel="Disabled group example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Individual disabled option
        </p>
        <div>
          <DtSegmentedControl
            value={selectedIndividualDisabled}
            onValueChange={setSelectedIndividualDisabled}
            ariaLabel="Individual disabled example"
          >
            {viewItems('favorites')}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Activation mode: auto (selects on focus)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedAuto}
            onValueChange={setSelectedAuto}
            activationMode="auto"
            ariaLabel="Auto activation example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>

      <DtStack>
        <p className="d-fw-bold d-mbe-100">
          Activation mode: manual (Space/Enter to select)
        </p>
        <div>
          <DtSegmentedControl
            value={selectedManual}
            onValueChange={setSelectedManual}
            activationMode="manual"
            ariaLabel="Manual activation example"
          >
            {viewItems()}
          </DtSegmentedControl>
        </div>
      </DtStack>
    </DtStack>
  );
}

// SegmentedControlOverflow.story.vue: overflow="menu" in a row, with icon-only items, in a column, and in a box to
// resize by hand.
const OVERFLOW_ITEMS: { value: string; label: string; icon: IconName }[] = [
  { value: 'all', label: 'All', icon: 'users' },
  { value: 'favorites', label: 'Favorites', icon: 'star' },
  { value: 'recent', label: 'Recent', icon: 'clock' },
  { value: 'groups', label: 'Groups', icon: 'users' },
  { value: 'shared', label: 'Shared with me', icon: 'share' },
  { value: 'archived', label: 'Archived', icon: 'archive' },
];

// A longer list for the column.
const OVERFLOW_COLUMN_ITEMS = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent', label: 'Recent' },
  { value: 'groups', label: 'Groups' },
  { value: 'shared', label: 'Shared with me' },
  { value: 'archived', label: 'Archived' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'unknown', label: 'Unknown callers' },
  { value: 'spam', label: 'Spam' },
];

const OVERFLOW_ROWS: { name: string; inlineSize: DtBoxLayout; description: string; iconOnly?: boolean }[] = [
  { name: 'row', inlineSize: '500', description: 'A row 320px wide: the items that fit, then More.' },
  {
    name: 'icon-only',
    inlineSize: '200',
    iconOnly: true,
    description: 'Icon-only items, 128px wide: each menu row shows its icon and label.',
  },
];

// The resizable box's styles, from the Vue story's <style> block.
const RESIZABLE_STYLE = {
  minInlineSize: 'var(--dt-layout-150)',
  maxInlineSize: '100%',
  inlineSize: 'var(--dt-layout-700)',
  // resize needs an overflow other than visible: without it there's no corner to drag.
  overflow: 'hidden',
  resize: 'horizontal',
} as const;

function SegmentedControlOverflow (args: SegmentedControlStoryArgs) {
  const [selected, setSelected] = useState<Record<string, string>>({
    row: 'all', 'icon-only': 'all', column: 'all', resizable: 'shared',
  });
  const select = (name: string) => (value: string) => setSelected(previous => ({ ...previous, [name]: value }));

  return (
    <DtStack
      gap="500"
      dir={args.rtl ? 'rtl' : undefined}
    >
      {OVERFLOW_ROWS.map(example => (
        <DtStack
          key={example.name}
          gap="100"
          data-qa={`segmented-overflow-${example.name}`}
        >
          <DtText
            as="p"
            variant="body-sm"
            tone="tertiary"
          >
            {example.description}
          </DtText>
          <DtBox inlineSize={example.inlineSize}>
            <DtSegmentedControl
              value={selected[example.name]}
              onValueChange={select(example.name)}
              overflow="menu"
              size={args.size}
              spread={args.spread}
              activationMode={args.activationMode}
              disabled={args.disabled}
              overflowTooltip={args.overflowTooltip || undefined}
              ariaLabel="Contacts filter"
            >
              {OVERFLOW_ITEMS.map(item => (
                <DtSegmentedControlItem
                  key={item.value}
                  value={item.value}
                  ariaLabel={example.iconOnly ? item.label : undefined}
                  startIcon={example.iconOnly
                    ? ({ iconSize }) => <DtIcon name={item.icon} size={iconSize} />
                    : undefined}
                >
                  {example.iconOnly ? undefined : item.label}
                </DtSegmentedControlItem>
              ))}
            </DtSegmentedControl>
          </DtBox>
        </DtStack>
      ))}

      <DtStack
        gap="100"
        data-qa="segmented-overflow-column"
      >
        <DtText
          as="p"
          variant="body-sm"
          tone="tertiary"
        >
          A column 160px tall: the items that fit, then More.
        </DtText>
        <DtBox
          blockSize="250"
          inlineSize="300"
        >
          <DtSegmentedControl
            value={selected.column}
            onValueChange={select('column')}
            overflow="menu"
            orientation="vertical"
            size={args.size}
            activationMode={args.activationMode}
            disabled={args.disabled}
            ariaLabel="Contacts filter"
          >
            {OVERFLOW_COLUMN_ITEMS.map(item => (
              <DtSegmentedControlItem
                key={item.value}
                value={item.value}
              >
                {item.label}
              </DtSegmentedControlItem>
            ))}
          </DtSegmentedControl>
        </DtBox>
      </DtStack>

      <DtStack
        gap="100"
        data-qa="segmented-overflow-resizable"
      >
        <DtText
          as="p"
          variant="body-sm"
          tone="tertiary"
        >
          Drag the box&apos;s corner to try other widths.
        </DtText>
        <div
          className="d-p8 d-ba d-bc-subtle d-bar4"
          style={RESIZABLE_STYLE}
        >
          <DtSegmentedControl
            value={selected.resizable}
            onValueChange={select('resizable')}
            overflow="menu"
            size={args.size}
            spread={args.spread}
            activationMode={args.activationMode}
            disabled={args.disabled}
            ariaLabel="Contacts filter"
          >
            {OVERFLOW_ITEMS.map(item => (
              <DtSegmentedControlItem
                key={item.value}
                value={item.value}
              >
                {item.label}
              </DtSegmentedControlItem>
            ))}
          </DtSegmentedControl>
        </div>
      </DtStack>
    </DtStack>
  );
}

// SegmentedControlMaxVisible.story.vue: maxVisible alone, in a row, a column with no set height, and a column too short
// for the cap.
const MAX_VISIBLE_ITEMS = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'recent', label: 'Recent' },
  { value: 'groups', label: 'Groups' },
  { value: 'shared', label: 'Shared with me' },
  { value: 'archived', label: 'Archived' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'spam', label: 'Spam' },
];

const MAX_VISIBLE_EXAMPLES: {
  name: string;
  orientation: 'horizontal' | 'vertical';
  inlineSize?: DtBoxLayout;
  blockSize?: DtBoxLayout;
  description: string;
}[] = [
  {
    name: 'row',
    orientation: 'horizontal',
    description: 'A row as wide as the page: the cap decides, or the width when it\'s narrower. The selected item, ' +
      'far down, takes the last place.',
  },
  {
    name: 'column',
    orientation: 'vertical',
    inlineSize: '300',
    description: 'A column with no set height: the cap decides.',
  },
  {
    name: 'column-short',
    orientation: 'vertical',
    inlineSize: '300',
    blockSize: '250',
    description: 'A column with a set height too short for the cap: the smaller of the cap and what fits.',
  },
];

function SegmentedControlMaxVisible (args: SegmentedControlStoryArgs) {
  const [selected, setSelected] = useState<Record<string, string>>({
    row: 'blocked', column: 'blocked', 'column-short': 'all',
  });
  const select = (name: string) => (value: string) => setSelected(previous => ({ ...previous, [name]: value }));

  return (
    <DtStack
      gap="500"
      dir={args.rtl ? 'rtl' : undefined}
    >
      {MAX_VISIBLE_EXAMPLES.map(example => (
        <DtStack
          key={example.name}
          gap="100"
          data-qa={`segmented-max-visible-${example.name}`}
        >
          <DtText
            as="p"
            variant="body-sm"
            tone="tertiary"
          >
            {example.description}
          </DtText>
          <DtBox
            inlineSize={example.inlineSize}
            blockSize={example.blockSize}
          >
            <DtSegmentedControl
              value={selected[example.name]}
              onValueChange={select(example.name)}
              maxVisible={args.maxVisible}
              orientation={example.orientation}
              size={args.size}
              spread={args.spread}
              activationMode={args.activationMode}
              disabled={args.disabled}
              ariaLabel="Contacts filter"
            >
              {MAX_VISIBLE_ITEMS.map(item => (
                <DtSegmentedControlItem
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </DtSegmentedControlItem>
              ))}
            </DtSegmentedControl>
          </DtBox>
        </DtStack>
      ))}
    </DtStack>
  );
}

export const Default: Story = {
  render: SegmentedControlDefault,
  args: {},
};

export const Variants: Story = {
  render: () => <SegmentedControlVariants />,
  args: {},
  parameters: {
    controls: { disable: true },
  },
};

// overflow="menu": a row, icon-only items, a column, and a box to resize by hand.
export const Overflow: Story = {
  render: SegmentedControlOverflow,
  args: {},
  parameters: { controls: { include: ['size', 'spread', 'activationMode', 'disabled', 'overflowTooltip'] } },
};

export const OverflowRightToLeft: Story = {
  render: SegmentedControlOverflow,
  args: { rtl: true },
  parameters: { controls: { include: ['size', 'spread', 'activationMode', 'disabled', 'overflowTooltip'] } },
};

// maxVisible alone: a wide row, a column with no set height, and a column too short for the cap.
export const OverflowMaxVisible: Story = {
  render: SegmentedControlMaxVisible,
  args: { maxVisible: 4 },
  parameters: { controls: { include: ['maxVisible', 'size', 'spread', 'activationMode', 'disabled'] } },
};

export const OverflowMaxVisibleRightToLeft: Story = {
  render: SegmentedControlMaxVisible,
  args: { maxVisible: 4, rtl: true },
  parameters: { controls: { include: ['maxVisible', 'size', 'spread', 'activationMode', 'disabled'] } },
};
