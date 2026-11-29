import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtProgressBar from './ProgressBar.vue';
import {
  PROGRESS_BAR_KINDS,
  PROGRESS_BAR_KIND_DEFAULT,
  PROGRESS_BAR_SIZES,
  PROGRESS_BAR_SIZE_DEFAULT,
} from './ProgressBarConstants';
import DtProgressBarDefaultTemplate from './ProgressBarDefault.story.vue';
import DtProgressBarVariantsTemplate from './ProgressBarVariants.story.vue';
import DtProgressBarSizesTemplate from './ProgressBarSizes.story.vue';
import DtProgressBarIndeterminateToDeterminateTemplate from './ProgressBarIndeterminateToDeterminate.story.vue';
import DtProgressBarLowAndHighProgressTemplate from './ProgressBarLowAndHighProgress.story.vue';
import DtProgressBarInContextTemplate from './ProgressBarInContext.story.vue';
import DtProgressBarSurfacesTemplate from './ProgressBarSurfaces.story.vue';
import DtProgressBarRtlTemplate from './ProgressBarRtl.story.vue';
import DtProgressBarMotionTemplate from './ProgressBarMotion.story.vue';
import DtProgressBarJumpyUploadTemplate from './ProgressBarJumpyUpload.story.vue';
import DtProgressBarValueReadoutTemplate from './ProgressBarValueReadout.story.vue';
import DtProgressBarNotRoundedTemplate from './ProgressBarNotRounded.story.vue';

export const argsData = {
  ariaLabel: 'Upload progress',
  progress: 50,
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
  progress: {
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
};

export default {
  title: 'Components/Progress Bar',
  component: DtProgressBar,
  excludeStories: /.*Data$/,
  args: argsData,
  argTypes: argTypesData,
};

const template = (component) => (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, component);

// Scenario stories own their state, so the controls panel is hidden.
const scenario = (component) => ({
  render: template(component),
  parameters: { options: { showPanel: false }, controls: { disable: true } },
  args: {},
});

export const Default = { render: template(DtProgressBarDefaultTemplate), args: {} };
export const Variants = scenario(DtProgressBarVariantsTemplate);
export const Sizes = scenario(DtProgressBarSizesTemplate);
export const IndeterminateToDeterminate = scenario(DtProgressBarIndeterminateToDeterminateTemplate);
export const LowAndHighProgress = scenario(DtProgressBarLowAndHighProgressTemplate);
export const InContext = scenario(DtProgressBarInContextTemplate);
export const ValueReadout = scenario(DtProgressBarValueReadoutTemplate);
export const Surfaces = scenario(DtProgressBarSurfacesTemplate);
export const RightToLeft = scenario(DtProgressBarRtlTemplate);
export const Motion = scenario(DtProgressBarMotionTemplate);
export const JumpyUpload = scenario(DtProgressBarJumpyUploadTemplate);
export const NotRounded = scenario(DtProgressBarNotRoundedTemplate);
