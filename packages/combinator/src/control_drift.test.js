import { describe, expect, it } from 'vitest';
import documentation from '@dialpad/dialtone-vue/component-documentation.json';
import * as modules from '@dialpad/dialtone-vue';
import { DIALTONE_PREFIX } from '@/src/lib/constants';
import { isSupportedComponent } from '@/src/lib/component_support';
import variantBank from '@/src/variants/variants';
import exceptions from './control_drift_exceptions.json';
import { applyExceptions, checkDocumentedDefaults, formatFinding, sweepComponent } from './control_drift';

// The components the Combinator app offers (App.vue), with their docs and banks.
function supportedTargets () {
  const banks = variantBank();
  return Object.entries(modules)
    .filter(([name, value]) => {
      return typeof value === 'object' && name.toLowerCase().startsWith(DIALTONE_PREFIX) && value.name;
    })
    .filter(([name]) => isSupportedComponent(name, documentation))
    .map(([name, component]) => ({
      name,
      component,
      documentation: documentation.find(doc => doc.displayName === component.name),
      variants: banks[name],
    }));
}

const docProp = (name, type, extra = {}) => ({ name, type: { name: type }, ...extra });

function sweep ({ props, docProps, variants, mixins, combinatorDefaults }) {
  return sweepComponent({
    name: 'DtFixture',
    component: { name: 'DtFixture', props, mixins },
    documentation: {
      displayName: 'DtFixture',
      props: docProps,
      identity: { source: { path: 'components/Fixture/Fixture.vue' } },
    },
    variants,
    combinatorDefaults,
  }).map(({ rule, prop, preset, value }) => ({ rule, prop, preset, value }));
}

const SIZE = {
  props: { size: { type: String, default: 'md', validator: value => ['sm', 'md', 'lg', 'xl'].includes(value) } },
};

describe('control drift rules', () => {
  it('3a: checks a preset value on a structured prop, which has no options', () => {
    expect(sweep({
      props: { items: { type: Array, default: () => [] } },
      docProps: [docProp('items', 'array')],
      variants: { broken: { props: { items: { initialValue: 'invalid' } } } },
    })).toEqual([{ rule: 'invalid-preset-value', prop: 'items', preset: 'broken', value: 'invalid' }]);
  });

  it('3a: flags an option the validator rejects, and a preset value it rejects', () => {
    expect(sweep({
      ...SIZE,
      docProps: [docProp('size', 'string', { values: ['sm', 'md', 'huge'] })],
      variants: { big: { props: { size: { initialValue: 'giant' } } } },
    })).toEqual([
      { rule: 'emitted-value-rejected', prop: 'size', preset: 'default', value: 'huge' },
      { rule: 'invalid-preset-value', prop: 'size', preset: 'big', value: 'giant' },
    ]);
  });

  it('3a: validates against Vue-resolved props, so a validator can read a sibling', () => {
    const props = {
      min: { type: Number, default: 5 },
      max: { type: Number, default: 10, validator: (value, all) => value > all.min },
    };

    expect(sweep({ props, docProps: [docProp('min', 'number'), docProp('max', 'number', { values: [3, 10] })] }))
      .toEqual([{ rule: 'emitted-value-rejected', prop: 'max', preset: 'default', value: 3 }]);
  });

  it('3a: validates without the bindings the preview drops for disabled members', () => {
    const props = {
      min: { type: Number, default: 0 },
      max: { type: Number, default: 10, validator: (value, all) => value > all.min },
    };
    const findings = sweep({
      props,
      docProps: [docProp('min', 'number'), docProp('max', 'number', { values: [3, 10] })],
      variants: {
        raised: { props: { min: { initialValue: 5 } } },
        exclusions: [{ when: { min: 5 }, disable: { props: ['min'] } }],
      },
    });

    // The preview drops the disabled min, so Vue validates max against min's default, 0.
    expect(findings).toEqual([]);
  });

  it('3a: keeps an unset binding bound, as the preview does, so Vue doesn\'t cast it', () => {
    const props = {
      compact: { type: Boolean },
      max: { type: Number, default: 3, validator: (value, all) => all.compact === false || value < 5 },
    };

    // The preview binds compact as undefined, which Vue leaves undefined rather than casting to false.
    expect(sweep({ props, docProps: [docProp('compact', 'boolean'), docProp('max', 'number', { values: [3, 10] })] }))
      .toEqual([{ rule: 'emitted-value-rejected', prop: 'max', preset: 'default', value: 10 }]);
  });

  it('3b: flags a value Vue accepts that the control can\'t show', () => {
    expect(sweep({
      ...SIZE,
      docProps: [docProp('size', 'string', { values: ['sm', 'md', 'lg'] })],
      variants: { huge: { props: { size: { initialValue: 'xl' } } } },
    })).toEqual([{ rule: 'missing-value', prop: 'size', preset: 'huge', value: 'xl' }]);
  });

  it('3b: flags a preset value that is off the slider grid', () => {
    const props = { value: { type: Number, default: 0, validator: value => value >= 0 && value <= 100 } };
    const slider = { value: { slider: { min: 0, max: 100, step: 1 } } };

    expect(sweep({
      props,
      docProps: [docProp('value', 'number')],
      variants: {
        defaults: { props: slider },
        default: { props: { value: { initialValue: 66 } } },
        partial: { props: { value: { initialValue: 66.5 } } },
      },
    })).toEqual([{ rule: 'missing-value', prop: 'value', preset: 'partial', value: 66.5 }]);
  });

  it('3c: flags a Boolean switch on a prop with modes, but not on a nullable switch', () => {
    const props = {
      sticky: { type: [Boolean, String], default: false },
      open: { type: Boolean, default: null },
    };
    const findings = sweep({
      props,
      docProps: [
        docProp('sticky', 'boolean', { values: ['true', 'false', 'reference'] }),
        docProp('open', 'boolean', { values: ['null', 'true', 'false'] }),
      ],
      // A bank that narrows the options to on/off brings back the switch.
      variants: { defaults: { props: { sticky: { values: [true, false] } } } },
    });

    expect(findings.filter(finding => finding.rule === 'boolean-control-for-modes'))
      .toEqual([{ rule: 'boolean-control-for-modes', prop: 'sticky', preset: 'default', value: ['reference'] }]);
  });

  it('3d: flags bank, control and Combinator defaults that differ from Vue\'s', () => {
    const props = {
      size: { type: String, default: 'md', validator: value => ['sm', 'md'].includes(value) },
      placement: { type: String, default: 'middle' },
      id: { type: String, default: () => 'id-1' },
    };
    const findings = sweep({
      props,
      docProps: [
        docProp('size', 'string', { values: ['sm', 'md'] }),
        docProp('placement', 'string', { values: ['top', 'bottom'] }),
        docProp('id', 'string'),
      ],
      variants: { defaults: { props: { size: { defaultValue: 'sm' } } } },
      combinatorDefaults: {
        size: { default: 'xs' },
        placement: { default: 'middle' },
        id: { declaration: { default: () => 'id-1' } },
      },
    });

    expect(findings.filter(finding => finding.rule === 'default-mismatch')).toEqual([
      { rule: 'default-mismatch', prop: 'size', preset: 'defaults', value: '"md"->"sm"' },
      { rule: 'default-mismatch', prop: 'size', preset: 'combinator', value: '"md"->"xs"' },
      { rule: 'default-mismatch', prop: 'id', preset: 'combinator', value: '"id-1"->undefined' },
      { rule: 'default-mismatch', prop: 'placement', preset: 'default', value: '"middle"->(selection control)' },
    ]);
  });

  it('3e: flags bank entries and exclusion references to members that don\'t exist', () => {
    expect(sweep({
      ...SIZE,
      docProps: [docProp('size', 'string', { values: ['sm', 'md'] })],
      variants: {
        default: { props: { width: { initialValue: 'wide' } } },
        exclusions: [{ whenSlots: { icon: () => true }, hide: { props: ['size'] } }],
      },
    }).filter(finding => finding.rule === 'unknown-member')).toEqual([
      { rule: 'unknown-member', prop: 'width', preset: 'default', value: null },
      { rule: 'unknown-member', prop: 'icon', preset: 'exclusions', value: null },
    ]);
  });

  it('3f: flags a bank that sets a deprecated prop, except an explicit null that is already the default', () => {
    const props = { kind: { type: String, default: null }, tone: { type: String, default: 'muted' } };
    const deprecated = { tags: { deprecated: [{ title: 'deprecated', description: 'Use variant' }] } };

    expect(sweep({
      props,
      docProps: [docProp('kind', 'string', deprecated), docProp('tone', 'string', deprecated)],
      variants: { default: { props: { kind: { initialValue: null }, tone: { initialValue: null } } } },
    }).filter(finding => finding.rule === 'preset-sets-deprecated')).toEqual([
      { rule: 'preset-sets-deprecated', prop: 'tone', preset: 'default', value: null },
    ]);
  });

  it('3f: flags a bank that sets a deprecated value of that prop only', () => {
    const props = { justify: { type: String, default: 'start' }, spread: { type: String, default: 'grow' } };

    expect(sweep({
      props,
      docProps: [
        docProp('justify', 'string', {
          values: ['start', 'between'],
          deprecatedValues: [{ value: 'between', replacement: null }],
        }),
        docProp('spread', 'string', { values: ['grow', 'between'] }),
      ],
      variants: { spaced: { props: { justify: { initialValue: 'between' }, spread: { initialValue: 'between' } } } },
    }).filter(finding => finding.rule === 'preset-sets-deprecated')).toEqual([
      { rule: 'preset-sets-deprecated', prop: 'justify', preset: 'spaced', value: 'between' },
    ]);
  });

  it('3f: matches a deprecated value with the prop\'s value types', () => {
    const props = {
      columns: { type: Number, default: 2 },
      sticky: { type: [Boolean, String], default: false },
      size: { type: [String, Number], default: '200' },
    };
    const findings = sweep({
      props,
      docProps: [
        docProp('columns', 'number', { values: ['0', '2'], deprecatedValues: [{ value: '0', replacement: '2' }] }),
        docProp('size', 'string|number', {
          values: ['100', '200'],
          deprecatedValues: [{ value: '100', replacement: '200' }],
        }),
        docProp('sticky', 'boolean|string', {
          values: ['true', 'false'],
          deprecatedValues: [{ value: 'true', replacement: null }],
        }),
      ],
      variants: {
        dense: { props: { columns: { initialValue: 0 }, sticky: { initialValue: true }, size: { initialValue: 100 } } },
      },
    });

    expect(findings.filter(finding => finding.rule === 'preset-sets-deprecated')).toEqual([
      { rule: 'preset-sets-deprecated', prop: 'columns', preset: 'dense', value: 0 },
      { rule: 'preset-sets-deprecated', prop: 'sticky', preset: 'dense', value: true },
      { rule: 'preset-sets-deprecated', prop: 'size', preset: 'dense', value: 100 },
    ]);
  });

  it('an exception covers only its exact typed value, and fails when it has no reason or no longer fires', () => {
    const findings = [
      { component: 'DtText', prop: 'slide', rule: 'missing-value', value: true },
      { component: 'DtText', prop: 'slide', rule: 'missing-value', value: 'true' },
    ];
    const { findings: remaining, problems } = applyExceptions(findings, {
      DtText: {
        slide: { 'missing-value': { true: 'true is the same as once.', '"loop"': 'reviewed', '"once"': ' ' } },
      },
    });

    expect(remaining).toEqual([findings[1]]);
    expect(problems).toEqual([
      expect.stringMatching(/DtText slide missing-value "loop" is stale/),
      'exception DtText slide missing-value "once" has no reason',
    ]);
  });
});

// Every public component, with or without Combinator support, for the documented-default rule.
function publicTargets () {
  return documentation
    .filter(doc => doc.identity?.kind === 'public')
    .map(doc => {
      const name = doc.identity.canonicalName;
      return { name, component: modules[name], documentation: doc };
    });
}

describe('documented defaults (3g)', () => {
  const docs = props => ({
    displayName: 'DtFixture',
    identity: { source: { path: 'components/Fixture/Fixture.vue' } },
    props: Object.entries(props).map(([name, value]) => {
      return value === undefined ? { name } : { name, defaultValue: { value } };
    }),
  });
  const check = (props, documented, component = { props }) => checkDocumentedDefaults({
    name: 'DtFixture', component, documentation: docs(documented),
  }).map(({ rule, prop, value }) => ({ rule, prop, value }));

  it('flags an unresolved, a wrong and an undocumented default', () => {
    const props = {
      size: { type: Number, default: 200 },
      kind: { type: String, default: 'muted' },
      gap: { type: Number, default: 4 },
    };

    expect(check(props, { size: 'SIZE_DEFAULT', kind: '\'default\'', gap: undefined })).toEqual([
      { rule: 'unresolved-default', prop: 'size', value: 'SIZE_DEFAULT' },
      { rule: 'documented-default-mismatch', prop: 'kind', value: '\'default\'' },
      { rule: 'undocumented-default', prop: 'gap', value: 4 },
    ]);
  });

  it('passes explicit undefined, factories, String/Number unions, Boolean casting and the winning declaration', () => {
    const props = {
      label: { type: String, default: undefined },
      items: { type: Array, default: () => [] },
      size: { type: [String, Number], default: '500' },
      open: { type: Boolean },
      wide: { type: [Boolean, String], default: '' },
    };
    const component = {
      extends: { props: { kind: { type: String, default: 'parent' } } },
      props: { ...props, kind: { type: String, default: 'child' } },
    };
    const documented = {
      label: 'undefined', items: '() => []', size: '500', open: 'false', wide: 'true', kind: '\'child\'',
    };

    expect(check(props, documented, component)).toEqual([]);
  });
});

describe('Combinator controls match component props', () => {
  it('finds an export for every public component', () => {
    expect(publicTargets().filter(target => !target.component).map(target => target.name)).toEqual([]);
  });

  it('has no findings outside the reasoned exceptions', () => {
    const findings = [
      ...supportedTargets().flatMap(target => sweepComponent(target)),
      ...publicTargets().flatMap(checkDocumentedDefaults),
    ];
    const { findings: remaining, problems } = applyExceptions(findings, exceptions);

    expect([...remaining.map(formatFinding), ...problems]).toEqual([]);
  });
});
