/**
 * Compares the controls the Combinator builds for a component with the component's
 * real props, for every preset. Pure functions: `control_drift.test.js` runs the sweep
 * over every supported component and fails on any finding not covered by
 * `control_drift_exceptions.json`.
 *
 * Rules:
 * - emitted-value-rejected (3a): a value the active control can emit fails Vue's validation.
 * - invalid-preset-value (3a-preset): a value a bank sets fails Vue's validation.
 * - missing-value (3b): a documented or preset value Vue accepts can't be shown by the control.
 * - boolean-control-for-modes (3c): a Boolean switch on a prop that accepts modes.
 * - default-mismatch (3d): a bank, Combinator or control default that disagrees with Vue's.
 * - unknown-member (3e): a bank entry for a member the component doesn't have.
 * - preset-sets-deprecated (3f): a bank explicitly sets a deprecated member or prop value.
 * - unresolved-default, documented-default-mismatch, undocumented-default (3g): the docs
 *   default isn't a literal, differs from Vue's, or is missing. These run for every
 *   public component, with or without Combinator support.
 */
import { getMemberControls, hasModeValues } from '@/src/lib/control';
import {
  CLEARED_VALUE,
  isClearableMember,
  isDocDeprecated,
  isSelectionOptionDisabled,
  segmentedValueMap,
  selectionEmitValue,
} from '@/src/lib/control_emit';
import { getDisabledValues, shouldClear } from '@/src/lib/exclusion_rules';
import { getComponentDefaults, getComponentInfo } from '@/src/lib/info';
import { normalizeDocValue } from '@/src/lib/info_extend';
import { buildVariantInfo, computeDisabledMembers, getInitialValues, listVariantNames } from '@/src/lib/variant_state';
import { parseDocValue } from '@/src/lib/parse';
import { getSliderControlConfig, isSliderControlValue } from '@/src/lib/slider_control';
import {
  acceptsTextAndNumber,
  hasFactoryDefault,
  resolvePropDeclarations,
  resolveProps,
  staticDefault,
  validateCandidate,
} from '@/src/lib/vue_props';

const MEMBER_GROUPS = ['props', 'slots', 'attributes', 'events'];
const EXCEPTIONS_FILE = 'packages/combinator/src/control_drift_exceptions.json';
// Props whose values the Combinator doesn't offer as options; only default checks apply.
const STRUCTURED_TYPES = new Set(['object', 'array', 'function', 'func']);

/**
 * The finding key for a value: typed, so `true` and `"true"` never share an exception.
 *
 * @param {*} value
 * @returns {string}
 */
function valueKey (value) {
  return value === undefined ? 'undefined' : JSON.stringify(value);
}

function sameValue (a, b) {
  return valueKey(a) === valueKey(b);
}

function variantsFile (componentName) {
  const snake = componentName.replace(/^Dt/, '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
  return `packages/combinator/src/variants/variants_${snake}.js`;
}

// Same path rule as componentPath in scripts/lib/vue-doc-checks.mjs.
function sourceFile (documentation) {
  const path = documentation.identity?.source?.path;
  return path ? `packages/dialtone-vue/${path}` : documentation.displayName;
}

function isStructured (member) {
  return member.types?.length > 0 && member.types.every(type => STRUCTURED_TYPES.has(type));
}

/**
 * Lists the presets the Combinator can show: the default, the initial preset and every named preset.
 *
 * @param {object} variants - The component's variant bank, if any.
 * @returns {string[]}
 */
function listPresets (variants) {
  const initialPreset = variants?.defaults?.metadata?.initialPreset ?? 'default';
  return [...new Set(['default', initialPreset, ...listVariantNames(variants)])];
}

function bankEntries (variants) {
  return Object.entries(variants ?? {})
    .filter(([key]) => key !== 'exclusions')
    .map(([preset, data]) => ({ preset, data }));
}

/**
 * What the active control can emit, per Combinator's editors.
 *
 * @param {string} control - The control name.
 * @param {object} member - The extended member.
 * @param {Set<string>} disabledValues - Values disabled by exclusions.
 * @returns {Array} Emitted values.
 */
function controlEmissions (control, member, disabledValues) {
  const values = member.values ?? [];
  const cleared = isClearableMember(member) ? [CLEARED_VALUE] : [];
  if (control === 'selection') {
    const enabled = values.filter(value => !isSelectionOptionDisabled(value, disabledValues));
    return [...enabled.map(selectionEmitValue), ...cleared];
  }
  if (control === 'segmented') {
    const map = segmentedValueMap(values);
    return [...values.map(value => map[String(value)]), ...cleared];
  }
  if (control === 'boolean') return [true, false];
  return [];
}

/**
 * Whether the active control can show a value.
 *
 * @param {string} control - The control name.
 * @param {object} member - The extended member.
 * @param {*} value - The candidate.
 * @param {*} runtimeDefault - Vue's default for the prop.
 * @param {object} [sliderConfig] - The slider's grid in this state, from `getSliderControlConfig`.
 * @returns {boolean}
 */
function isRepresentable (control, member, value, runtimeDefault, sliderConfig) {
  if (isClearableMember(member) && (value == null || sameValue(value, runtimeDefault))) return true;
  if (control === 'slider') return isSliderControlValue(value, sliderConfig);
  if (control === 'selection' || control === 'segmented') {
    return (member.values ?? []).some(option => String(option) === String(value));
  }
  if (control === 'boolean') return typeof value === 'boolean';
  if (control === 'string') return typeof value === 'string';
  if (control === 'number') return typeof value === 'number';
  return true;
}

function presetAssignments (variants, presetName) {
  const assigned = {};
  for (const data of [variants?.defaults, variants?.[presetName]]) {
    for (const [name, entry] of Object.entries(data?.props ?? {})) {
      if (Object.hasOwn(entry, 'initialValue')) assigned[name] = entry.initialValue;
    }
  }
  return assigned;
}

function presetState ({ component, documentation, variants, declarations }, preset) {
  const info = buildVariantInfo(component, documentation, variants, preset);
  const { props: propValues = {}, slots: slotValues = {} } = getInitialValues(info);
  const inactive = computeDisabledMembers(info, propValues, slotValues);
  // As the preview renders (renderer_target.vue): every member is bound, even when unset, except
  // disabled ones. A bound undefined isn't Boolean-cast by Vue; an omitted one is.
  const rawBindings = Object.fromEntries(Object.entries(propValues).filter(([name]) => !inactive.has(name)));
  return {
    info,
    propValues,
    slotValues,
    assigned: presetAssignments(variants, preset),
    isActive: member => !inactive.has(member.name) &&
      !shouldClear(member.name, 'props', info.exclusions, propValues, slotValues),
    rejects: (member, value) => validateCandidate(declarations, rawBindings, member.name, value),
  };
}

// 3a-preset: a value the bank sets.
function checkPresetValue (state, member, report) {
  if (!Object.hasOwn(state.assigned, member.name)) return;
  const reason = state.rejects(member, state.assigned[member.name]);
  if (reason) report('invalid-preset-value', state.assigned[member.name], reason);
}

// 3a: the value the control starts at, and every value it can emit.
function checkEmittedValues (state, member, control, report) {
  if (!Object.hasOwn(state.assigned, member.name) && member.initialValue !== undefined) {
    const reason = state.rejects(member, member.initialValue);
    if (reason) report('emitted-value-rejected', member.initialValue, `the control starts at it, and ${reason}`);
  }
  // Sliders validate their own grid against the documented values (slider_control.js).
  if (control === 'slider') return;
  const disabledValues = getDisabledValues(member.name, state.info.exclusions, state.propValues, state.slotValues);
  for (const emitted of controlEmissions(control, member, disabledValues)) {
    const reason = state.rejects(member, emitted);
    if (reason) report('emitted-value-rejected', emitted, reason);
  }
}

// 3b, 3c: documented and preset values Vue accepts must be showable, and not on a Boolean switch.
function checkAcceptedValues (state, member, control, { documentedValues, runtimeDefault, sliderConfig }, report) {
  const presetValue = Object.hasOwn(state.assigned, member.name) ? [state.assigned[member.name]] : [];
  const accepted = [...documentedValues, ...presetValue].filter(value => !state.rejects(member, value));
  for (const value of accepted) {
    if (!isRepresentable(control, member, value, runtimeDefault, sliderConfig)) {
      report('missing-value', value, `the ${control} control can't show it`);
    }
  }
  if (control === 'boolean' && hasModeValues(accepted)) {
    const modes = accepted.filter(value => typeof value !== 'boolean');
    report('boolean-control-for-modes', modes, 'the prop accepts modes, but the control is an on/off switch');
  }
}

// 3d(iii): Vue's default, judged against the control the prop gets at that default.
function checkVueDefault (member, runtimeDefault, sliderConfig, report) {
  if (runtimeDefault === undefined) return;
  const [, control] = getMemberControls(member, runtimeDefault);
  if (!isRepresentable(control, member, runtimeDefault, runtimeDefault, sliderConfig)) {
    const pair = `${valueKey(runtimeDefault)}->(${control} control)`;
    report('default-mismatch', pair, `the ${control} control can't show Vue's default`);
  }
}

/**
 * Checks one preset state of one component (rules 3a–3c, 3d(iii)).
 *
 * @param {object} context - From `sweepComponent`.
 * @param {string} preset - The preset name.
 * @returns {object[]} Findings.
 */
function sweepPreset (context, preset) {
  const state = presetState(context, preset);
  const findings = [];
  for (const member of state.info.props ?? []) {
    // Deprecated props are hidden by default (3f covers them).
    if (!context.declarations[member.name] || isDocDeprecated(member) || !state.isActive(member)) continue;
    const report = (rule, value, detail) => {
      findings.push({ rule, component: context.name, prop: member.name, preset, value, detail });
    };
    checkPresetValue(state, member, report);
    // Structured props (objects, arrays, functions) have no options for the control checks.
    if (isStructured(member)) continue;
    const [, control] = getMemberControls(member, state.propValues[member.name]);
    const runtimeDefault = context.vueDefaults[member.name];
    const sliderConfig = getSliderControlConfig(member, state.propValues);
    checkEmittedValues(state, member, control, report);
    const documentedValues = context.documentedValues[member.name] ?? [];
    checkAcceptedValues(state, member, control, { documentedValues, runtimeDefault, sliderConfig }, report);
    checkVueDefault(member, runtimeDefault, sliderConfig, report);
  }
  return findings;
}

// Deprecated values are published as text; read them with the prop's value types, as @values are.
// On a string|number prop, '100' and 100 are the same value, as the component accepts both.
function isDeprecatedValue (member, value) {
  const types = member.types ?? [];
  const textOrNumber = acceptsTextAndNumber(types);
  return (member.deprecatedValues ?? []).some(entry => {
    const deprecated = normalizeDocValue(entry.value, types);
    return textOrNumber && typeof value === 'number' ? deprecated === String(value) : deprecated === value;
  });
}

// 3d(ii), 3e, 3f over each raw bank entry.
function checkBankEntries ({ variants, vueDefaults, docProps }, knows, report) {
  for (const { preset, data } of bankEntries(variants)) {
    for (const group of MEMBER_GROUPS) {
      for (const [memberName, entry] of Object.entries(data[group] ?? {})) {
        knows(group, memberName, preset, `the ${preset} entry`);
        const docProp = group === 'props' && docProps[memberName];
        if (!docProp) continue;
        const vueDefault = vueDefaults[memberName];
        if (Object.hasOwn(entry, 'defaultValue') && !sameValue(entry.defaultValue, vueDefault)) {
          const pair = `${valueKey(vueDefault)}->${valueKey(entry.defaultValue)}`;
          report('default-mismatch', memberName, preset, pair, 'the bank\'s defaultValue differs from Vue\'s default');
        }
        // An explicit null only selects behavior when it isn't already the default.
        const sets = Object.hasOwn(entry, 'initialValue') && (entry.initialValue !== null || vueDefault !== null);
        if (sets && isDocDeprecated(docProp)) {
          report('preset-sets-deprecated', memberName, preset, entry.initialValue, 'the prop is deprecated');
        } else if (sets && isDeprecatedValue(docProp, entry.initialValue)) {
          report('preset-sets-deprecated', memberName, preset, entry.initialValue, 'the value is deprecated');
        }
      }
    }
  }
}

// 3e over the members each exclusion rule names.
function checkExclusionReferences (variants, knows) {
  for (const rule of variants?.exclusions ?? []) {
    Object.keys(rule.when ?? {}).forEach(prop => knows('props', prop, 'exclusions', 'an exclusion\'s when'));
    Object.keys(rule.whenSlots ?? {}).forEach(slot => knows('slots', slot, 'exclusions', 'an exclusion\'s whenSlots'));
    for (const key of ['hide', 'disable', 'clear']) {
      for (const [group, names] of Object.entries(rule[key] ?? {})) {
        names.forEach(memberName => knows(group, memberName, 'exclusions', `an exclusion's ${key}`));
      }
    }
    Object.keys(rule.disableValues?.props ?? {})
      .forEach(prop => knows('props', prop, 'exclusions', 'an exclusion\'s disableValues'));
  }
}

// 3d(iv): the default the Combinator reads before bank overrides. A factory is compared by
// declaration, because calling it can give a fresh value each time (unique IDs).
function checkCombinatorDefaults ({ declarations, vueDefaults, combinatorDefaults, docProps }, report) {
  for (const [prop, declaration] of Object.entries(declarations)) {
    if (!docProps[prop] || !Object.hasOwn(declaration, 'default')) continue;
    const combinator = combinatorDefaults[prop] ?? {};
    const agrees = hasFactoryDefault(declaration)
      ? combinator.declaration?.default === declaration.default
      : sameValue(combinator.default, vueDefaults[prop]);
    if (!agrees) {
      const pair = `${valueKey(vueDefaults[prop])}->${valueKey(combinator.default)}`;
      report('default-mismatch', prop, 'combinator', pair, 'the Combinator reads a different default than Vue');
    }
  }
}

/**
 * Checks a component's bank and the defaults the Combinator reads (rules 3d(ii), 3d(iv), 3e, 3f).
 *
 * @param {object} context - From `sweepComponent`.
 * @returns {object[]} Findings.
 */
function sweepBank (context) {
  const findings = [];
  const info = buildVariantInfo(context.component, context.documentation, undefined, 'default');
  const members = Object.fromEntries(MEMBER_GROUPS.map(group => {
    return [group, new Set((info[group] ?? []).map(member => member.name))];
  }));
  const report = (rule, prop, preset, value, detail) => {
    findings.push({ rule, component: context.name, prop, preset, value, detail });
  };
  const knows = (group, memberName, preset, where) => {
    if (members[group]?.has(memberName)) return;
    const member = `${group.replace(/s$/, '')} "${memberName}"`;
    report('unknown-member', memberName, preset, null, `${where} names ${member}, which the component doesn't have`);
  };
  checkBankEntries(context, knows, report);
  checkExclusionReferences(context.variants, knows);
  checkCombinatorDefaults(context, report);
  return findings;
}

/**
 * Default pairs are already keyed `<vue>-><other>`; every other value is typed.
 *
 * @param {object} finding
 * @returns {string} The exception key for a finding's value.
 */
function exceptionValueKey (finding) {
  return finding.rule === 'default-mismatch' ? finding.value : valueKey(finding.value);
}

/**
 * Runs every rule for one component.
 *
 * @param {object} target
 * @param {string} target.name - The export name, e.g. `DtBadge`.
 * @param {object} target.component - The component options object.
 * @param {object} target.documentation - The component's docs entry.
 * @param {object} [target.variants] - The component's variant bank.
 * @param {object} [target.combinatorDefaults] - The defaults the Combinator reads, before bank overrides.
 * @returns {object[]} Findings, deduplicated by rule, prop and value.
 */
export function sweepComponent (target) {
  const { name, component, documentation, variants, combinatorDefaults = getComponentDefaults(component) } = target;
  const declarations = resolvePropDeclarations(component);
  // Docs props before bank overrides: their @values are what the component documents.
  const docMembers = getComponentInfo(component, documentation).props ?? [];
  const docProps = Object.fromEntries(docMembers.map(member => [member.name, member]));
  const context = {
    name,
    component,
    documentation,
    variants,
    declarations,
    docProps,
    documentedValues: Object.fromEntries(Object.entries(docProps).map(([prop, member]) => [prop, member.values ?? []])),
    vueDefaults: resolveProps(declarations, {}),
    combinatorDefaults,
  };
  const findings = [...sweepBank(context), ...listPresets(variants).flatMap(preset => sweepPreset(context, preset))];
  const file = variants ? variantsFile(name) : sourceFile(documentation);
  const unique = new Map();
  for (const finding of findings) {
    const key = [finding.rule, finding.prop, exceptionValueKey(finding)].join('|');
    if (!unique.has(key)) unique.set(key, { ...finding, file, source: sourceFile(documentation) });
  }
  return [...unique.values()];
}

/**
 * Removes findings covered by an exception, and reports exceptions that are invalid or stale.
 *
 * @param {object[]} findings - All findings.
 * @param {object} exceptions - `{ DtName: { prop: { rule: { valueKey: reason } } } }`.
 * @returns {{ findings: object[], problems: string[] }}
 */
export function applyExceptions (findings, exceptions) {
  const used = new Set();
  const remaining = findings.filter(finding => {
    const key = [finding.component, finding.prop, finding.rule, exceptionValueKey(finding)];
    if (!exceptions[key[0]]?.[key[1]]?.[key[2]]?.[key[3]]) return true;
    used.add(key.join('\u0000'));
    return false;
  });
  const problems = [];
  for (const [component, props] of Object.entries(exceptions)) {
    for (const [prop, rules] of Object.entries(props)) {
      for (const [rule, entries] of Object.entries(rules)) {
        for (const [value, reason] of Object.entries(entries)) {
          const name = `exception ${component} ${prop} ${rule} ${value}`;
          if (typeof reason !== 'string' || !reason.trim()) problems.push(`${name} has no reason`);
          else if (!used.has([component, prop, rule, value].join('\u0000'))) {
            problems.push(`${name} is stale: its finding no longer fires. Remove it from ${EXCEPTIONS_FILE}`);
          }
        }
      }
    }
  }
  return { findings: remaining, problems };
}

function sameDefault (documented, runtime, declaration) {
  const types = (Array.isArray(declaration.type) ? declaration.type : [declaration.type]).map(type => type?.name);
  return acceptsTextAndNumber(types) ? String(documented) === String(runtime) : sameValue(documented, runtime);
}

/**
 * Rule 3g: compares each documented prop default (after `@default` tags) with the
 * default Vue resolves from the winning declaration.
 *
 * @param {object} target
 * @param {string} target.name - The export name.
 * @param {object} target.component - The component options object.
 * @param {object} target.documentation - The component's docs entry.
 * @returns {object[]} Findings.
 */
export function checkDocumentedDefaults ({ name, component, documentation }) {
  const declarations = resolvePropDeclarations(component);
  const findings = [];
  const source = sourceFile(documentation);
  const add = (rule, prop, value, detail) => findings.push({
    rule, component: name, prop, preset: 'docs', value, detail, file: source, source,
  });
  for (const prop of documentation.props ?? []) {
    const propName = prop.tags?.model?.[0]?.description ?? prop.name;
    const declaration = declarations[propName];
    if (!declaration) continue;
    const documented = prop.defaultValue?.value;
    const runtime = staticDefault(declaration);
    // A factory isn't called: some have side effects, such as a unique ID counter.
    if (typeof runtime === 'function') continue;
    if (runtime === undefined) {
      if (documented !== undefined && documented !== 'undefined') {
        add('documented-default-mismatch', propName, documented, 'the docs show a default, but the prop has none');
      }
      continue;
    }
    if (documented === undefined) {
      add('undocumented-default', propName, runtime, 'the prop has a default the docs don\'t show');
      continue;
    }
    let parsed;
    try {
      parsed = parseDocValue(documented);
    } catch {
      add('unresolved-default', propName, documented, 'the docs show source text, not a value; add @default <literal>');
      continue;
    }
    if (!sameDefault(parsed, runtime, declaration)) {
      const detail = `the docs show ${documented}, but the default is ${valueKey(runtime)}`;
      add('documented-default-mismatch', propName, documented, detail);
    }
  }
  return findings;
}

const FIXES = {
  'emitted-value-rejected': finding => `Fix: correct @values in ${finding.source}, or the control's value mapping.`,
  'invalid-preset-value': finding => `Fix: use a valid value in ${finding.file}.`,
  'missing-value': finding => `Fix: restore it in @values in ${finding.source}.`,
  'boolean-control-for-modes': () => 'Fix: let the control offer the modes (packages/combinator/src/lib/control.js).',
  'default-mismatch': finding => `Fix: align the default in ${finding.file} or ${finding.source}.`,
  'unknown-member': finding => `Fix: rename or remove it in ${finding.file}.`,
  'preset-sets-deprecated': finding => `Fix: set the replacement instead in ${finding.file}.`,
  'unresolved-default': finding => `Fix: add @default <literal> to the prop in ${finding.source}.`,
  'documented-default-mismatch': finding => `Fix: correct the @default tag or the default in ${finding.source}.`,
  'undocumented-default': finding => `Fix: add @default <literal> to the prop in ${finding.source}.`,
};

/**
 * @param {object} finding
 * @returns {string} One line: the problem, the fix, then the exception route.
 */
export function formatFinding (finding) {
  return `[combinator-drift] ${finding.rule} ${finding.component} prop "${finding.prop}" ` +
    `(preset "${finding.preset}", ${finding.file}): ${exceptionValueKey(finding)}: ${finding.detail}. ` +
    `${FIXES[finding.rule](finding)} ` +
    `Only if this is intentional, add a reasoned entry for this value to ${EXCEPTIONS_FILE}.`;
}
