import { createTemplateFromVueFile } from '@/common/storybook_utils';
import DtChoiceCardGroup from './ChoiceCardGroup.vue';
import {
  CHOICE_CARD_CONTROL_POSITIONS,
  CHOICE_CARD_DEFAULT_GAP,
  CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  CHOICE_CARD_GAPS,
  CHOICE_CARD_ITEM_MIN_INLINE_SIZES,
  CHOICE_CARD_LAYOUTS,
} from './ChoiceCardConstants';
import DtChoiceCardDefaultTemplate from './ChoiceCardDefault.story.vue';
import DtChoiceCardVariantsTemplate from './ChoiceCardVariants.story.vue';
import DtChoiceCardSlotsTemplate from './ChoiceCardSlots.story.vue';
import DtChoiceCardLayoutsTemplate from './ChoiceCardLayouts.story.vue';
import DtChoiceCardDetailsTemplate from './ChoiceCardDetails.story.vue';
import DtChoiceCardFormsTemplate from './ChoiceCardForms.story.vue';
import DtChoiceCardExamplesTemplate from './ChoiceCardExamples.story.vue';

export const argsData = {
  multiple: false,
  name: undefined,
  legend: 'Notify me by',
  showLabel: true,
  description: '',
  controlPosition: 'start',
  layout: 'vertical',
  columns: 2,
  gap: CHOICE_CARD_DEFAULT_GAP,
  itemMinInlineSize: CHOICE_CARD_DEFAULT_ITEM_MIN_INLINE_SIZE,
  disabled: false,
  required: false,
  maxSelected: undefined,
  messages: [],
  showMessages: true,
  disabledIndex: -1,
  showStart: false,
  showLabelEnd: false,
  showBlockEnd: false,
  showEnd: false,
  showDetails: false,
  dir: 'ltr',
};

const prop = (control, summary, extra = {}) => ({ control, table: { category: 'props', type: { summary } }, ...extra });
const slotToggle = summary => ({ control: 'boolean', table: { category: 'slots', type: { summary } } });

export const argTypesData = {
  // Props
  multiple: prop('boolean', 'boolean'),
  name: prop('text', 'string'),
  legend: prop('text', 'string'),
  showLabel: prop('boolean', 'boolean'),
  description: prop('text', 'string'),
  controlPosition: prop({ type: 'select' }, 'string', { options: CHOICE_CARD_CONTROL_POSITIONS }),
  layout: prop({ type: 'select' }, 'string', { options: CHOICE_CARD_LAYOUTS }),
  columns: prop({ type: 'number', min: 1, max: 6 }, 'number'),
  gap: prop({ type: 'select' }, 'string', { options: CHOICE_CARD_GAPS }),
  itemMinInlineSize: prop({ type: 'select' }, 'string', { options: CHOICE_CARD_ITEM_MIN_INLINE_SIZES }),
  disabled: prop('boolean', 'boolean'),
  required: prop('boolean', 'boolean'),
  maxSelected: prop({ type: 'number', min: 1 }, 'number'),
  messages: prop('object', 'array'),
  showMessages: prop('boolean', 'boolean'),
  legendClass: prop('text', 'string | array | object'),
  descriptionClass: prop('text', 'string | array | object'),
  itemsClass: prop('text', 'string | array | object'),
  messagesClass: prop('text', 'string | array | object'),

  // Slots: each toggles that slot on the example cards
  showStart: slotToggle('start'),
  showLabelEnd: slotToggle('labelEnd (first card)'),
  showBlockEnd: slotToggle('blockEnd'),
  showEnd: slotToggle('end'),
  showDetails: slotToggle('details'),

  // Events
  'onUpdate:modelValue': { table: { disable: true } },
  onBeforeChange: { table: { disable: true } },

  // Example only
  disabledIndex: {
    control: { type: 'number', min: -1, max: 3 },
    table: { category: 'example', type: { summary: 'which DtChoiceCard is disabled (-1: none)' } },
  },
  dir: {
    control: { type: 'select' },
    options: ['ltr', 'rtl'],
    table: { category: 'example', type: { summary: 'text direction of the example' } },
  },
};

export default {
  title: 'Components/Choice Card',
  component: DtChoiceCardGroup,
  args: argsData,
  argTypes: argTypesData,
  excludeStories: /.*Data$/,
};

const template = component => (args, { argTypes }) => createTemplateFromVueFile(args, argTypes, component);

// Scenario stories own their state, so the controls panel shows only what they read.
const scenario = (component, args = {}, argTypes = {}) => ({
  render: template(component),
  args,
  argTypes,
  parameters: { controls: { include: Object.keys(argTypes) } },
});

const widthArg = summary => ({ control: 'text', table: { category: 'example', type: { summary } } });

export const Default = {
  render: template(DtChoiceCardDefaultTemplate),
  args: {},
};

const variants = scenario(DtChoiceCardVariantsTemplate, {}, {
  dir: argTypesData.dir,
  controlPosition: argTypesData.controlPosition,
});

// Contrast fails the a11y run here (it's review-only elsewhere), so links on the selected fill stay
// at AA. Text on a disabled or blocked card is exempt (an inactive control), but axe can't tell
// that of a card's description, so those are left out.
export const Variants = {
  ...variants,
  parameters: {
    ...variants.parameters,
    a11y: {
      config: { rules: [{ id: 'color-contrast', reviewOnFail: false }] },
      context: {
        include: [['#storybook-root']],
        exclude: [
          ['.d-choice-card--disabled [data-qa="dt-choice-card-description"]'],
          ['.d-choice-card--blocked [data-qa="dt-choice-card-description"]'],
        ],
      },
    },
  },
};

export const Slots = scenario(DtChoiceCardSlotsTemplate, {}, {
  dir: argTypesData.dir,
  controlPosition: argTypesData.controlPosition,
});

export const Layouts = scenario(DtChoiceCardLayoutsTemplate, { rowWidth: '100%' }, {
  dir: argTypesData.dir,
  rowWidth: widthArg('width of the icon row'),
});

export const Details = scenario(DtChoiceCardDetailsTemplate, { rowWidth: '100%' }, {
  dir: argTypesData.dir,
  rowWidth: widthArg('width of the row with details'),
});

export const Forms = scenario(DtChoiceCardFormsTemplate, {}, { dir: argTypesData.dir });

export const Examples = scenario(DtChoiceCardExamplesTemplate, {}, { dir: argTypesData.dir });
