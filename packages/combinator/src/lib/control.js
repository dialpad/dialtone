/**
 * See /.github/documentation/internal/CONTROLS.MD
 * For in-depth information about controls.
 */
import DtcControlEvent from '@/src/components/controls/control_event.vue';
import DtcControlSlot from '@/src/components/controls/control_slot.vue';
import DtcControlDynamic from '@/src/components/controls/control_dynamic.vue';
import DtcControlObject from '@/src/components/controls/control_object.vue';
import DtcControlArray from '@/src/components/controls/control_array.vue';
import DtcControlBoolean from '@/src/components/controls/control_boolean.vue';
import DtcControlSlider from '@/src/components/controls/control_slider.vue';
import DtcControlNumber from '@/src/components/controls/control_number.vue';
import DtcControlSelection from '@/src/components/controls/control_selection.vue';
import DtcControlString from '@/src/components/controls/control_string.vue';
import DtcControlNullish from '@/src/components/controls/control_nullish.vue';
import DtcControlBase from '@/src/components/controls/control_base.vue';
import DtcControlIconSlot from '@/src/components/controls/control_icon_slot.vue';
import DtcControlSegmented from '@/src/components/controls/control_segmented.vue';

import { typeOfMemberValue } from '@/src/lib/utils';
import { getSliderControlConfig } from '@/src/lib/slider_control';

const MAX_SEGMENTED_COUNT = 5;
const MAX_SEGMENTED_LABEL_LENGTH = 4;

/**
 * Symbol representing a value that is "not set".
 * The main usage is to indicate that a prop value should be 'undefined' instead of using its default value.
 *
 * @type {symbol}
 */
export const UNSET = Symbol('unset');

/**
 * Map of controls containing control component and related information.
 * Controls must have the 'component' and 'default' entries.
 *
 * @type {object}
 */
export const controlMap = Object.freeze({
  event: {
    component: DtcControlEvent,
    default () { return null; },
  },
  slot: {
    component: DtcControlSlot,
    default () { return getControlDataDefault(this); },
  },
  dynamic: {
    component: DtcControlDynamic,
    default () { return getControlDataDefault(this); },
    defaultControl () { return 'undefined'; },
    serialize: true,
  },
  object: {
    component: DtcControlObject,
    default () { return getControlDataDefault(this); },
  },
  array: {
    component: DtcControlArray,
    default () { return getControlDataDefault(this); },
  },
  selection: {
    component: DtcControlSelection,
    default ({ values } = {}) { return values?.[0]; },
  },
  segmented: {
    component: DtcControlSegmented,
    default ({ values } = {}) { return values?.[0]; },
  },
  string: {
    component: DtcControlString,
    default () { return getControlDataDefault(this); },
  },
  slider: {
    component: DtcControlSlider,
    default () { return getControlDataDefault(this); },
  },
  number: {
    component: DtcControlNumber,
    default () { return getControlDataDefault(this); },
  },
  boolean: {
    component: DtcControlBoolean,
    default () { return getControlDataDefault(this); },
  },
  null: {
    component: DtcControlNullish,
    default () { return getControlDataDefault(this); },
    serialize: true,
  },
  base: {
    component: DtcControlBase,
    default () { return getControlDataDefault(this); },
  },
  'icon-slot': {
    component: DtcControlIconSlot,
    default () { return null; },
  },
});

function getControlDataDefault (controlData) {
  const defaultValue = controlData.component.props.value.default;
  return typeof defaultValue === 'function' ? defaultValue() : defaultValue;
}

export function getControlByValue (value) {
  const control = value === undefined || value === null || value === UNSET
    ? 'null'
    : typeOfMemberValue(value);

  return control in controlMap
    ? control
    : 'base';
}

export function getControlByMemberType (type, args) {
  const values = args?.values ?? [];

  if (isMixedBooleanEnum(values)) return 'segmented';
  // A switch can't offer modes: a Boolean prop that also takes modes lists true and false as options.
  if (type === 'boolean' && !hasModeValues(values)) return 'boolean';
  if (type === 'number' && getSliderControlConfig(args)) return 'slider';

  if (values.length > 0) {
    return shouldUseSegmented(values) ? 'segmented' : 'selection';
  }

  return type === 'string' ? 'string' : type;
}

/**
 * Gets an array of controls for a binding.
 * Calls the utility function `getControlByMemberType(...)` which converts
 * each type for a member to a given control.
 *
 * Extra controls can be passed in as parameters.
 *
 * @param binding - The binding member.
 * @param value - The binding member value.
 * @param controls - The extra controls to allow.
 * @returns {Array} Array of a default control and valid controls.
 */
export function getBindingControls (binding, value, ...controls) {
  const typeControls = binding.types?.map(type => getControlByMemberType(type, binding)) ?? [];
  const validControls = [
    ...typeControls,
    ...controls,
  ];

  const valueControl = getControlByValue(value);
  const defaultControl = valueControl === 'null' && typeControls.length > 0
    ? typeControls[0]
    : validControls.find(control => control === valueControl) ?? validControls[0];

  return [
    validControls,
    defaultControl,
  ];
}

/**
 * Whether documented values include modes beyond on, off and unset, so a Boolean
 * switch can't represent them.
 *
 * @param {Array} values - The documented values.
 * @returns {boolean}
 */
export function hasModeValues (values = []) {
  return values.some(value => ![true, false, null, undefined, 'null'].includes(value));
}

/**
 * The option bar's controls for a prop or attribute: its type controls plus the nullish control.
 *
 * @param {object} member - The member.
 * @param {*} value - Its current value.
 * @returns {Array} Valid controls and the default control.
 */
export function getMemberControls (member, value) {
  return getBindingControls(member, value, 'null');
}

function isMixedBooleanEnum (values) {
  return values.length === 3 &&
    values.includes(true) &&
    values.includes(false) &&
    values.includes('mixed');
}
function shouldUseSegmented (values) {
  return values.length <= MAX_SEGMENTED_COUNT &&
    values.every(v => String(v).length <= MAX_SEGMENTED_LABEL_LENGTH);
}

/**
 * Serializes a value before giving it to a control that requires a serialized value.
 * Currently, this only converts between 'UNSET' and 'undefined'.
 *
 * @param {*} value - The value to serialize
 * @returns {*} The serialized value
 */
export function serializeControlValue (value) {
  return value === undefined
    ? UNSET
    : value;
}

/**
 * Deserializes a value after receiving it from a control that requires a serialized value.
 * Currently, this only converts between 'UNSET' and 'undefined'.
 *
 * @param {*} value - The value to deserialize
 * @returns {*} The deserialized value
 */
export function deserializeControlValue (value) {
  return value === UNSET
    ? undefined
    : value;
}
