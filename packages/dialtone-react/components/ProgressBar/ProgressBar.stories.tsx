import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DtButton } from '../Button';
import { DtCard } from '../Card';
import { DtModeIsland } from '../ModeIsland';
import { DtProgressCircle } from '../ProgressCircle';
import { DtSlider } from '../Slider';
import { DtStack } from '../Stack';
import { DtText } from '../Text';
import { DtProgressBar, type DtProgressBarProps } from './ProgressBar';
import {
  PROGRESS_BAR_KINDS,
  PROGRESS_BAR_KIND_DEFAULT,
  PROGRESS_BAR_SIZES,
  PROGRESS_BAR_SIZE_DEFAULT,
  type ProgressBarKind,
} from './ProgressBarConstants';

export const argsData: Partial<DtProgressBarProps> = {
  ariaLabel: 'Upload progress',
  value: 50,
  indeterminate: false,
  rounded: true,
  size: PROGRESS_BAR_SIZE_DEFAULT,
  kind: PROGRESS_BAR_KIND_DEFAULT,
};

export const argTypesData = {
  ariaLabel: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string' } },
  },
  value: {
    control: { type: 'range', min: 0, max: 100, step: 1 },
    table: { category: 'props', type: { summary: 'number' } },
  },
  indeterminate: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
  },
  rounded: {
    control: 'boolean',
    table: { category: 'props', type: { summary: 'boolean' } },
  },
  size: {
    options: Object.keys(PROGRESS_BAR_SIZES),
    control: { type: 'select' },
    table: { category: 'props', type: { summary: 'string | number' } },
  },
  kind: {
    options: Object.keys(PROGRESS_BAR_KINDS),
    control: { type: 'select' },
    table: { category: 'props', type: { summary: 'string' } },
  },
} satisfies Meta<DtProgressBarProps>['argTypes'];

const meta = {
  title: 'Components/Progress Bar',
  component: DtProgressBar,
  excludeStories: /.*Data$/,
  args: argsData,
  argTypes: argTypesData,
} satisfies Meta<DtProgressBarProps>;

export default meta;
type Story = StoryObj<DtProgressBarProps>;

const kinds = Object.keys(PROGRESS_BAR_KINDS) as ProgressBarKind[];

// Scenario stories own their state, so the controls panel is hidden.
const scenario = (render: () => React.ReactElement): Story => ({
  render,
  parameters: { options: { showPanel: false }, controls: { disable: true } },
  args: {},
});

// The slider's value is a number for a single thumb.
const asNumber = (value: number | number[]) => (Array.isArray(value) ? value[0] : value);

// ProgressBarDefault.story.vue
function ProgressBarDefault (args: DtProgressBarProps) {
  return (
    <DtProgressBar
      aria-label={args.ariaLabel}
      value={args.value}
      indeterminate={args.indeterminate}
      rounded={args.rounded}
      size={args.size}
      kind={args.kind}
    />
  );
}

// ProgressBarVariants.story.vue
function ProgressBarVariants () {
  return (
    <DtStack gap="500">
      <DtStack gap="200">
        <h4>Value</h4>
        {[0, 25, 50, 75, 100].map(v => (
          <DtStack key={v} direction="row" gap="300" align="center">
            <span className="d-code--sm d-wmn-100">{v}%</span>
            <DtProgressBar value={v} ariaLabel={`${v}% complete`} />
          </DtStack>
        ))}
      </DtStack>
      <DtStack gap="200">
        <h4>Kind</h4>
        {kinds.map(kind => (
          <DtStack key={kind} direction="row" gap="300" align="center">
            <span className="d-code--sm d-wmn-100">{kind}</span>
            <DtProgressBar kind={kind} value={66} ariaLabel={`kind ${kind}`} />
          </DtStack>
        ))}
      </DtStack>
      <DtStack gap="200">
        <h4>Kind, indeterminate</h4>
        {kinds.map(kind => (
          <DtStack key={kind} direction="row" gap="300" align="center">
            <span className="d-code--sm d-wmn-100">{kind}</span>
            <DtProgressBar kind={kind} indeterminate ariaLabel={`kind ${kind}, loading`} />
          </DtStack>
        ))}
      </DtStack>
    </DtStack>
  );
}

// ProgressBarSizes.story.vue
const SIZE_ROWS = [
  { value: 100, px: '2px' },
  { value: 200, px: '4px, default' },
  { value: 300, px: '8px' },
  { value: 400, px: '12px' },
] as const;
const SIZE_VALUE_ROWS: { label: string; value?: number; indeterminate?: boolean }[] = [
  { label: '40%', value: 40 },
  { label: '1%', value: 1 },
  { label: '99%', value: 99 },
  { label: 'indeterminate', indeterminate: true },
];

function ProgressBarSizes () {
  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtText>
        size sets the bar&apos;s thickness. The minimum dot, the gap before 100% and the indeterminate
        segment all scale with it.
      </DtText>

      {SIZE_ROWS.map(size => (
        <DtStack key={size.value} gap="200">
          <h4>size {size.value} ({size.px})</h4>
          {SIZE_VALUE_ROWS.map(row => (
            <DtStack key={row.label} direction="row" gap="300" align="center">
              <span className="d-code--sm d-wmn-100">{row.label}</span>
              <DtProgressBar
                size={size.value}
                value={row.value}
                indeterminate={row.indeterminate}
                ariaLabel={`size ${size.value}, ${row.label}`}
              />
            </DtStack>
          ))}
        </DtStack>
      ))}
    </DtStack>
  );
}

// ProgressBarIndeterminateToDeterminate.story.vue
function ProgressBarIndeterminateToDeterminate () {
  const [uploaded, setUploaded] = useState<number | null>(null);
  const [waitMs, setWaitMs] = useState(2000);
  const [run, setRun] = useState(0);
  const done = uploaded === 100;

  // The first event arrives after waitMs, then each tick adds 10 until 100, as Vue's does. Restarting changes `run`,
  // which clears the pending timer and starts the wait again.
  const start = (ms: number) => {
    setWaitMs(ms);
    setUploaded(null);
    setRun(run + 1);
  };

  useEffect(() => {
    if (uploaded === null) {
      const first = setTimeout(() => setUploaded(10), waitMs);
      return () => clearTimeout(first);
    }
    if (uploaded < 100) {
      const tick = setTimeout(() => setUploaded(Math.min(100, uploaded + 10)), 400);
      return () => clearTimeout(tick);
    }
    return undefined;
  }, [uploaded, waitMs, run]);

  return (
    <DtStack gap="400" className="d-wmx-800">
      <DtText>
        Starts indeterminate, then switches in place when the first progress event arrives
        after {waitMs / 1000}s. The bar then switches to the value in place.
      </DtText>
      <DtStack gap="200">
        <DtText id="itd-label" kind="label">
          Uploading recording.mp3
        </DtText>
        <DtProgressBar
          indeterminate={uploaded === null}
          value={uploaded ?? 0}
          kind={done ? 'positive' : 'default'}
          aria-labelledby="itd-label"
        />
        <div role="status" className="d-vi-visible-sr">
          {done ? 'Upload complete' : ''}
        </div>
      </DtStack>
      <DtStack direction="row" gap="300" align="center">
        <DtButton size="100" kind="muted" importance="outlined" onClick={() => start(2000)}>
          Restart (first event at 2s)
        </DtButton>
        <DtButton size="100" kind="muted" importance="outlined" onClick={() => start(8000)}>
          Restart (first event at 8s)
        </DtButton>
        <DtText kind="code" size="100">
          {uploaded === null ? 'indeterminate' : `${uploaded}%`}
        </DtText>
      </DtStack>
    </DtStack>
  );
}

// ProgressBarLowAndHighProgress.story.vue
const ENDS = [
  { label: 'Low end', values: [0, 0.5, 1, 2, 3, 5, 10] },
  { label: 'High end', values: [90, 95, 97, 98, 99, 99.5, 100] },
];
const LOW_HIGH_SIZES = [
  { label: 'size 200, default (4px)', value: 200 },
  { label: 'size 300 (8px)', value: 300 },
] as const;

function ProgressBarLowAndHighProgress () {
  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtText>
        Any value above 0 shows at least a round dot, as wide as the bar is thick. Any value below 100
        leaves a thickness-wide gap of track at the end, so the bar only looks finished at exactly 100.
        aria-valuenow still reports the real value.
      </DtText>
      {LOW_HIGH_SIZES.map(size => (
        <DtStack key={size.label} gap="300">
          <h4>{size.label}</h4>
          {ENDS.map(end => (
            <DtStack key={end.label} gap="200">
              <DtText kind="label" size="100">
                {end.label}
              </DtText>
              {end.values.map(v => (
                <DtStack key={v} direction="row" gap="300" align="center">
                  <span className="d-code--sm d-wmn-100">{v}%</span>
                  <DtProgressBar value={v} size={size.value} ariaLabel={`${v}% complete`} />
                </DtStack>
              ))}
            </DtStack>
          ))}
        </DtStack>
      ))}
    </DtStack>
  );
}

// ProgressBarInContext.story.vue
function ProgressBarInContext () {
  const [progress, setProgress] = useState(66);

  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtStack gap="200">
        <h4>Next to a 24px DtProgressCircle (size 500)</h4>
        <DtStack direction="row" gap="300" align="center">
          <DtProgressCircle value={progress} ariaLabel="Circle" />
          <DtProgressBar value={progress} ariaLabel="Bar" />
        </DtStack>
        <DtSlider
          value={progress}
          onValueChange={value => setProgress(asNumber(value))}
          label="Progress"
          className="d-wmx-500"
        />
      </DtStack>

      <DtStack gap="200">
        <h4>With body text</h4>
        <DtStack gap="100">
          <DtStack direction="row" gap="200" align="center">
            <DtText id="ctx-file" className="d-fl-grow1">
              quarterly-report.pdf
            </DtText>
            <DtText tone="tertiary" numeric>
              {progress}%
            </DtText>
          </DtStack>
          <DtProgressBar value={progress} aria-labelledby="ctx-file" />
        </DtStack>
        <DtStack direction="row" gap="200" align="center">
          <DtText>Transcribing call</DtText>
          <DtProgressBar value={progress} ariaLabel="Transcribing call" />
          <DtText numeric>
            {progress}%
          </DtText>
        </DtStack>
        <DtText>
          A paragraph of body text above a bar, to judge weight against the x-height and the
          stroke of the type. The bar sits on its own line, full width of the column.
        </DtText>
        <DtProgressBar value={progress} ariaLabel="Syncing" />
      </DtStack>
    </DtStack>
  );
}

// ProgressBarValueReadout.story.vue
const FILES_TOTAL = 10;

function ProgressBarValueReadout () {
  const [progress, setProgress] = useState(30);
  const filesDone = Math.round(progress / 100 * FILES_TOTAL);
  const filesText = `${filesDone} of ${FILES_TOTAL} files`;

  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtText>
        The bar doesn&apos;t draw its value. The parent owns progress and renders the readout from the same
        value, so the two always agree. One slider drives every example below.
      </DtText>

      <DtSlider
        value={progress}
        onValueChange={value => setProgress(asNumber(value))}
        label="Progress"
        className="d-wmx-500"
      />

      <DtStack gap="200">
        <h4>Value beside the bar</h4>
        <DtStack direction="row" gap="300" align="center">
          <DtProgressBar value={progress} ariaLabel="Upload progress" className="d-fl-grow1" />
          <DtText numeric className="d-wmn-75 d-ta-end">
            {progress}%
          </DtText>
        </DtStack>
      </DtStack>

      <DtStack gap="200">
        <h4>Label above, value at the end</h4>
        <DtStack gap="100">
          <DtStack direction="row" gap="200" justify="space-between">
            <DtText id="value-readout-label">
              quarterly-report.pdf
            </DtText>
            <DtText tone="tertiary" numeric>
              {progress}%
            </DtText>
          </DtStack>
          <DtProgressBar value={progress} aria-labelledby="value-readout-label" />
        </DtStack>
      </DtStack>

      <DtStack gap="200">
        <h4>Non-percentage readout</h4>
        <DtStack gap="100">
          <DtStack direction="row" gap="200" justify="space-between">
            <DtText id="value-readout-files-label">
              Uploading files
            </DtText>
            <DtText tone="tertiary" numeric>
              {filesText}
            </DtText>
          </DtStack>
          {/* aria-valuetext replaces the announced percentage with the same words as the readout */}
          <DtProgressBar
            value={filesDone / FILES_TOTAL * 100}
            aria-labelledby="value-readout-files-label"
            aria-valuetext={filesText}
          />
        </DtStack>
      </DtStack>
    </DtStack>
  );
}

// ProgressBarSurfaces.story.vue
const SURFACES = [
  { label: 'surface-primary', className: 'd-bgc-primary d-ba d-bc-subtle', island: false },
  { label: 'surface-secondary', className: 'd-bgc-secondary', island: false },
  { label: 'DtModeIsland (inverted)', className: '', island: true },
];

function ProgressBarSurfaces () {
  return (
    <DtStack gap="400" className="d-wmx-800">
      <DtText>
        Every kind shares the default track, border-subtle. Check it stays visible on
        surface-secondary and inside an inverted DtModeIsland.
      </DtText>
      {SURFACES.map((surface) => {
        const rows = (
          <DtStack gap="300">
            {kinds.map(kind => (
              <DtStack key={kind} direction="row" gap="300" align="center">
                <DtText kind="code" size="100" className="d-wmn-100">
                  {kind}
                </DtText>
                <DtProgressBar kind={kind} value={40} ariaLabel={`${surface.label}, ${kind}`} />
              </DtStack>
            ))}
          </DtStack>
        );
        return (
          <div key={surface.label}>
            <h4 className="d-pb-100">
              {surface.label}
            </h4>
            {surface.island
              ? <DtModeIsland mode="inverted" className={`d-p-400 d-bar-400 ${surface.className}`}>{rows}</DtModeIsland>
              : <div className={`d-p-400 d-bar-400 ${surface.className}`}>{rows}</div>}
          </div>
        );
      })}
    </DtStack>
  );
}

// ProgressBarRtl.story.vue
function ProgressBarRtl () {
  const [liveDir, setLiveDir] = useState<'rtl' | 'ltr'>('rtl');
  const [restartKey, setRestartKey] = useState(0);

  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtText>
        The fill grows from the inline-start edge (aka right in RTL). The bounce starts at that
        edge and turns at both ends.
      </DtText>

      <DtStack gap="200">
        <h4>Inherited dir=&quot;rtl&quot;</h4>
        <DtStack dir="rtl" gap="200">
          <DtProgressBar value={40} ariaLabel="RTL determinate" />
          <DtProgressBar key={`rtl-${restartKey}`} indeterminate ariaLabel="RTL indeterminate" />
        </DtStack>
      </DtStack>

      <DtStack gap="200">
        <h4>Nested: dir=&quot;ltr&quot; inside dir=&quot;rtl&quot;</h4>
        <div dir="rtl">
          <div dir="ltr">
            <DtProgressBar key={`nested-${restartKey}`} indeterminate ariaLabel="Nested LTR indeterminate" />
          </div>
        </div>
      </DtStack>

      <DtStack gap="200">
        <h4>Live dir change while animating (current: {liveDir})</h4>
        <DtStack dir={liveDir} gap="200">
          <DtProgressBar key={`live-${restartKey}`} indeterminate ariaLabel="Live dir indeterminate" />
          <DtProgressBar value={40} ariaLabel="Live dir determinate" />
        </DtStack>
      </DtStack>

      <DtStack direction="row" gap="300">
        <DtButton
          size="100"
          kind="muted"
          importance="outlined"
          onClick={() => setLiveDir(liveDir === 'rtl' ? 'ltr' : 'rtl')}
        >
          Flip dir
        </DtButton>
        <DtButton size="100" kind="muted" importance="outlined" onClick={() => setRestartKey(restartKey + 1)}>
          Restart bounces
        </DtButton>
      </DtStack>
    </DtStack>
  );
}

// ProgressBarMotion.story.vue
const MOTION_COLUMNS = [
  { label: 'Full motion', className: '' },
  { label: 'Reduced motion (simulated)', className: 'progress-bar-story-reduced-motion' },
];

// Story-only: applies the prefers-reduced-motion rule from progress_bar.less so both can be compared side by side.
const MOTION_CSS = `
.progress-bar-story-reduced-motion .d-progress-bar--indeterminate {
  --progress-bar-segment-middle: max(40%, var(--progress-bar-size));
  --progress-bar-fill-animation: var(--progress-bar-indeterminate-pulse);
}
`;

function ProgressBarMotion () {
  return (
    <>
      <DtStack gap="500" className="d-wmx-800">
        <DtText>
          The indeterminate animation (bounce, or a centred pulse under reduced motion) keeps going for as
          long as the bar is shown. For the real reduced-motion media query, use
          Chrome DevTools → Rendering → Emulate CSS prefers-reduced-motion; the right column simulates it.
        </DtText>

        <DtStack direction="row" gap="500">
          {MOTION_COLUMNS.map(column => (
            <DtStack key={column.label} gap="400" className={`d-w50p ${column.className}`}>
              <h4>{column.label}</h4>
              <DtProgressBar indeterminate ariaLabel={column.label} />
            </DtStack>
          ))}
        </DtStack>
      </DtStack>
      <style>{MOTION_CSS}</style>
    </>
  );
}

// ProgressBarJumpyUpload.story.vue
// Fixed sequence so the story is repeatable: [value, delay before it in ms]
const SEQUENCE = [[3, 300], [4, 900], [31, 150], [33, 1200], [68, 250], [69, 700], [70, 1500], [100, 200]];

function ProgressBarJumpyUpload () {
  const [steps, setSteps] = useState([0]);
  const [run, setRun] = useState(0);
  const progress = steps[steps.length - 1];

  // Each step waits its own delay after the one before it. Restarting changes `run`, which clears the pending step.
  useEffect(() => {
    const index = steps.length - 1;
    if (index >= SEQUENCE.length) return undefined;
    const [value, delay] = SEQUENCE[index];
    const timer = setTimeout(() => setSteps(previous => [...previous, value]), delay);
    return () => clearTimeout(timer);
  }, [steps, run]);

  return (
    <DtStack gap="400" className="d-wmx-800">
      <DtText>
        Simulates an upload that reports in large, irregular jumps at irregular intervals, to judge
        the 200ms linear transition between values.
      </DtText>
      <DtStack gap="100">
        <DtStack direction="row" gap="200" align="center">
          <DtText id="jumpy-label" className="d-fl-grow1">
            site-recording.mov
          </DtText>
          <DtText tone="tertiary" numeric>
            {progress}%
          </DtText>
        </DtStack>
        <DtProgressBar value={progress} aria-labelledby="jumpy-label" />
      </DtStack>
      <DtStack direction="row" gap="300" align="center">
        <DtButton
          size="100"
          kind="muted"
          importance="outlined"
          onClick={() => { setSteps([0]); setRun(run + 1); }}
        >
          Restart
        </DtButton>
        <DtText kind="code" size="100">
          steps: {steps.join(' → ')}
        </DtText>
      </DtStack>
    </DtStack>
  );
}

// ProgressBarNotRounded.story.vue
const CARDS = [
  { id: 'not-rounded-import', title: 'Importing contacts', detail: '1,240 of 3,100', value: 40, indeterminate: false },
  { id: 'not-rounded-sync', title: 'Syncing calendar', detail: 'Waiting for the server', value: 0, indeterminate: true },
];

function ProgressBarNotRounded () {
  return (
    <DtStack gap="500" className="d-wmx-800">
      <DtText>
        With rounded=&#123;false&#125; the track, the fill and the indeterminate segment have square ends, and a
        tiny value shows as a small square. Use it where the bar runs edge to edge, like along the top of
        a card. The card clips the bar to its own corners.
      </DtText>

      <DtStack direction="row" gap="500">
        {CARDS.map(card => (
          <DtCard
            key={card.title}
            className="d-of-hidden d-w50p"
            headerClass="d-p0"
            header={(
              <DtProgressBar
                rounded={false}
                value={card.value}
                indeterminate={card.indeterminate}
                aria-labelledby={card.id}
              />
            )}
            content={(
              <DtStack gap="100">
                <DtText id={card.id} kind="headline" size="200">
                  {card.title}
                </DtText>
                <DtText tone="tertiary">
                  {card.detail}
                </DtText>
              </DtStack>
            )}
          />
        ))}
      </DtStack>

      <DtStack gap="200">
        <h4>Low values</h4>
        {[1, 3, 99].map(v => (
          <DtStack key={v} direction="row" gap="300" align="center">
            <span className="d-code--sm d-wmn-50">{v}%</span>
            <DtProgressBar rounded={false} value={v} size="300" ariaLabel={`${v}% complete, not rounded`} />
          </DtStack>
        ))}
      </DtStack>
    </DtStack>
  );
}

export const Default: Story = {
  render: args => <ProgressBarDefault {...args} />,
  args: {},
};
export const Variants: Story = scenario(() => <ProgressBarVariants />);
export const Sizes: Story = scenario(() => <ProgressBarSizes />);
export const IndeterminateToDeterminate: Story = scenario(() => <ProgressBarIndeterminateToDeterminate />);
export const LowAndHighProgress: Story = scenario(() => <ProgressBarLowAndHighProgress />);
export const InContext: Story = scenario(() => <ProgressBarInContext />);
export const ValueReadout: Story = scenario(() => <ProgressBarValueReadout />);
export const Surfaces: Story = scenario(() => <ProgressBarSurfaces />);
export const RightToLeft: Story = scenario(() => <ProgressBarRtl />);
export const Motion: Story = scenario(() => <ProgressBarMotion />);
export const JumpyUpload: Story = scenario(() => <ProgressBarJumpyUpload />);
export const NotRounded: Story = scenario(() => <ProgressBarNotRounded />);
