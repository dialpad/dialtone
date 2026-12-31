import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtMeter from './Meter.vue';
import {
  METER_KINDS,
  METER_KIND_DEFAULT,
  METER_SIZES,
  METER_SIZE_DEFAULT,
} from './MeterConstants';
import DtMeterDefaultTemplate from './MeterDefault.story.vue';
import DtMeterSegmentedTemplate from './MeterSegmented.story.vue';
import DtMeterKindsTemplate from './MeterKinds.story.vue';
import DtMeterSizesTemplate from './MeterSizes.story.vue';
import DtMeterRtlTemplate from './MeterRtl.story.vue';

export const argsData = {
  ariaLabel: 'Storage used',
  value: 60,
  min: 0,
  max: 100,
  segments: undefined,
  size: METER_SIZE_DEFAULT,
  kind: METER_KIND_DEFAULT,
};

export const argTypesData = {
  ariaLabel: {
    control: 'text',
    table: { category: 'props', type: { summary: 'string' } },
  },
  value: {
    control: 'number',
    table: { category: 'props', type: { summary: 'number' } },
  },
  min: {
    control: 'number',
    table: { category: 'props', type: { summary: 'number' } },
  },
  max: {
    control: 'number',
    table: { category: 'props', type: { summary: 'number' } },
  },
  segments: {
    control: 'number',
    table: { category: 'props', type: { summary: 'number' } },
  },
  size: {
    options: Object.keys(METER_SIZES),
    control: { type: 'select' },
    table: { category: 'props', type: { summary: 'string | number' } },
  },
  kind: {
    options: Object.keys(METER_KINDS),
    control: { type: 'select' },
    table: { category: 'props', type: { summary: 'string' } },
  },
};

export default {
  title: 'Components/Meter',
  component: DtMeter,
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

export const Default = { render: template(DtMeterDefaultTemplate), args: {} };
export const Segmented = scenario(DtMeterSegmentedTemplate);
export const Kinds = scenario(DtMeterKindsTemplate);
export const Sizes = scenario(DtMeterSizesTemplate);
export const RightToLeft = scenario(DtMeterRtlTemplate);
