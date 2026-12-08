import type { Meta, StoryObj } from '@storybook/react-vite';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtProgressCircle, type DtProgressCircleProps } from './ProgressCircle';
import {
  PROGRESS_CIRCLE_SIZES,
  PROGRESS_CIRCLE_SIZE_DEFAULT,
  PROGRESS_CIRCLE_KINDS,
  PROGRESS_CIRCLE_KIND_DEFAULT,
  type ProgressCircleKind,
  type ProgressCircleSize,
} from './ProgressCircleConstants';

type ProgressCircleStoryArgs = DtProgressCircleProps;

export const argsData: Partial<ProgressCircleStoryArgs> = {
  ariaLabel: 'Upload progress',
  value: 50,
  size: PROGRESS_CIRCLE_SIZE_DEFAULT,
  kind: PROGRESS_CIRCLE_KIND_DEFAULT,
};

export const argTypesData = {
  value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  size: {
    options: Object.keys(PROGRESS_CIRCLE_SIZES),
    control: { type: 'select' },
  },
  kind: {
    options: Object.keys(PROGRESS_CIRCLE_KINDS),
    control: { type: 'select' },
  },
} satisfies Meta<ProgressCircleStoryArgs>['argTypes'];

const meta = {
  title: 'Components/Progress Circle',
  component: DtProgressCircle,
  excludeStories: /.*Data$/,
  args: argsData,
  argTypes: argTypesData,
} satisfies Meta<ProgressCircleStoryArgs>;

export default meta;
type Story = StoryObj<ProgressCircleStoryArgs>;

const sizes = Object.keys(PROGRESS_CIRCLE_SIZES) as ProgressCircleSize[];
const kinds = Object.keys(PROGRESS_CIRCLE_KINDS) as ProgressCircleKind[];

// ProgressCircleDefault.story.vue
// Vue's template binds only aria-label and value, but the rest of the args (size, kind) fall through
// onto its single root DtProgressCircle as attributes, so every control reaches the component.
function ProgressCircleDefault (args: ProgressCircleStoryArgs) {
  return <DtProgressCircle {...args} />;
}

// ProgressCircleVariants.story.vue
function ProgressCircleVariants () {
  return (
    <DtStack direction="column" gap="200">
      <DtStack>
        <h4>Value</h4>
        <DtStack direction="row" gap="200" align="center">
          {[0, 25, 50, 75, 100].map(v => (
            <DtStack key={v} gap="50" align="center">
              <span className="d-code--sm">{v}%</span>
              <DtProgressCircle value={v} ariaLabel={`${v}% complete`} />
            </DtStack>
          ))}
        </DtStack>
      </DtStack>
      <DtStack>
        <h4>Size</h4>
        <DtStack direction="row" gap="200" align="start">
          {sizes.map(size => (
            <DtStack key={size} gap="50" align="center">
              <span className="d-code--sm">{size}</span>
              <DtProgressCircle size={size} value={66} ariaLabel={`size ${size}`} />
            </DtStack>
          ))}
        </DtStack>
      </DtStack>
      <DtStack>
        <h4>Kind</h4>
        <DtStack direction="row" gap="200" align="center">
          {kinds.map(kind => (
            <DtStack key={kind} gap="50" align="center">
              <span className="d-code--sm">{kind}</span>
              <DtProgressCircle kind={kind} value={66} ariaLabel={`kind ${kind}`} />
            </DtStack>
          ))}
        </DtStack>
      </DtStack>
    </DtStack>
  );
}

// ProgressCircleIndeterminate.story.vue
const SPEEDS = [
  { label: '1000ms', className: 'progress-circle-story-speed-1000' },
  { label: '1400ms (default)', className: '' },
  { label: '2000ms', className: 'progress-circle-story-speed-2000' },
];

const MOTIONS = [
  { label: 'Full motion', className: '' },
  { label: 'Reduced motion (simulated)', className: 'progress-circle-story-reduced-motion' },
];

const DIRECTIONS = [
  { label: 'LTR', dir: 'ltr', className: '' },
  { label: 'RTL (default)', dir: 'rtl', className: '' },
  { label: 'RTL mirrored', dir: 'rtl', className: 'progress-circle-story-mirrored' },
] as const;

// Story-only overrides, so the options can be compared side by side.
const INDETERMINATE_CSS = `
.progress-circle-story-speed-1000 .d-progress-circle {
  --progress-circle-duration: 1000ms;
}

.progress-circle-story-speed-2000 .d-progress-circle {
  --progress-circle-duration: 2000ms;
}

/* Applies the prefers-reduced-motion rule from progress_circle.less. */
.progress-circle-story-reduced-motion .d-progress-circle--indeterminate {
  --progress-circle-fill-animation: var(--progress-circle-indeterminate-pulse);
}

.progress-circle-story-mirrored .d-progress-circle {
  --progress-circle-spin-dir: -1;
}
`;

function ProgressCircleIndeterminate () {
  return (
    <>
      <DtStack gap="500" className="d-wmx-800">
        <DtText>
          A quarter arc spins on the shared track for as long as the circle is shown, and aria-valuenow is
          omitted. Under reduced motion the arc sits centred on 12 o&apos;clock and pulses in place.
        </DtText>

        <DtStack gap="200">
          <h4>Size</h4>
          <DtStack direction="row" gap="300" align="end">
            {sizes.map(size => (
              <DtStack key={size} gap="50" align="center">
                <span className="d-code--sm">{size}</span>
                <DtProgressCircle indeterminate size={size} ariaLabel={`size ${size}`} />
              </DtStack>
            ))}
          </DtStack>
        </DtStack>

        <DtStack gap="200">
          <h4>Kind</h4>
          <DtStack direction="row" gap="300" align="end">
            {kinds.map(kind => (
              <DtStack key={kind} gap="50" align="center">
                <span className="d-code--sm">{kind}</span>
                <DtProgressCircle indeterminate size="700" kind={kind} ariaLabel={`kind ${kind}`} />
              </DtStack>
            ))}
          </DtStack>
        </DtStack>

        <DtStack gap="200">
          <h4>Speed (one turn)</h4>
          <DtStack direction="row" gap="500" align="end">
            {SPEEDS.map(speed => (
              <DtStack key={speed.label} gap="50" align="center" className={speed.className}>
                <span className="d-code--sm">{speed.label}</span>
                <DtProgressCircle indeterminate size="800" ariaLabel={speed.label} />
              </DtStack>
            ))}
          </DtStack>
        </DtStack>

        <DtStack gap="200">
          <h4>Motion</h4>
          <DtText tone="tertiary">
            For the real media query, use Chrome DevTools → Rendering → Emulate CSS prefers-reduced-motion;
            the right one simulates it.
          </DtText>
          <DtStack direction="row" gap="500" align="end">
            {MOTIONS.map(motion => (
              <DtStack key={motion.label} gap="50" align="center" className={motion.className}>
                <span className="d-code--sm">{motion.label}</span>
                <DtProgressCircle indeterminate size="800" ariaLabel={motion.label} />
              </DtStack>
            ))}
          </DtStack>
        </DtStack>

        <DtStack gap="200">
          <h4>Direction</h4>
          <DtText tone="tertiary">
            RTL keeps the clockwise spin by default. The right one shows it mirrored, if we want that.
          </DtText>
          <DtStack direction="row" gap="500" align="end">
            {DIRECTIONS.map(dir => (
              <DtStack key={dir.label} gap="50" align="center" dir={dir.dir} className={dir.className}>
                <span className="d-code--sm">{dir.label}</span>
                <DtProgressCircle indeterminate size="800" ariaLabel={dir.label} />
              </DtStack>
            ))}
          </DtStack>
        </DtStack>
      </DtStack>
      <style>{INDETERMINATE_CSS}</style>
    </>
  );
}

export const Default: Story = {
  render: args => <ProgressCircleDefault {...args} />,
  args: {},
};

export const Variants: Story = {
  render: () => <ProgressCircleVariants />,
  parameters: { options: { showPanel: false }, controls: { disable: true } },
  args: {},
};

export const Indeterminate: Story = {
  render: () => <ProgressCircleIndeterminate />,
  parameters: { options: { showPanel: false }, controls: { disable: true } },
  args: {},
};
