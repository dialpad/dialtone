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

  it('3b: flags a value Vue accepts that the control can\'t show', () => {
    expect(sweep({
      ...SIZE,
      docProps: [docProp('size', 'string', { values: ['sm', 'md', 'lg'] })],
      variants: { huge: { props: { size: { initialValue: 'xl' } } } },
    })).toEqual([{ rule: 'missing-value', prop: 'size', preset: 'huge', value: 'xl' }]);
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

describe('Combinator controls match component props', () => {
  it('has no findings outside the reasoned exceptions', () => {
    const findings = [
      ...supportedTargets().flatMap(target => sweepComponent(target)),
      ...publicTargets().flatMap(checkDocumentedDefaults),
    ];
    const { findings: remaining, problems } = applyExceptions(findings, exceptions);

    expect([...remaining.map(formatFinding), ...problems]).toEqual([]);
  });
});
