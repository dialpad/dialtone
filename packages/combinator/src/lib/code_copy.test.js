import { getCodeTarget, serializeExampleTemplate } from './code_copy';
import { applyNamePickers } from '../variants/name_pickers';
import * as iconComponents from '@dialpad/dialtone-icons/vue';
import iconNames from '@dialpad/dialtone-icons/icons.js';
import variantBank from '../variants/variants';
import filterPillVariants from '../variants/variants_filter_pill';

it.each(['-->', '--!>'])('keeps copy notices containing %s inside one template comment', terminator => {
  const template = serializeExampleTemplate({
    info: {
      displayName: 'DtButton',
      metadata: { copyNotice: `Snapshot ${terminator} <script>bad()</script>` },
      bindings: { get: () => [] },
    },
    options: { bindings: { get: () => ({}) } },
    disabledMembers: new Set(),
  });
  const container = document.createElement('div');
  container.innerHTML = template;
  expect([...container.childNodes].map(node => node.nodeName)).toEqual(['#comment', '#text', 'DT-BUTTON']);
  expect(container.firstChild.textContent).toContain('<script>bad()</script>');
});

it.each([
  { pattern: 'controlled-single-selection',
    presets: ['controlled default', 'controlled active', 'controlled empty options', 'controlled counts'] },
  { pattern: 'controlled-multiple-selection', presets: ['controlled multiple', 'controlled deferred'] },
])('links $pattern presets to their public pattern', ({ pattern, presets }) => {
  const destination = `https://dialtone.dialpad.com/components/filter-pill.html#${pattern}`;
  for (const preset of presets) {
    const metadata = filterPillVariants[preset].metadata;
    expect(metadata.copyNotice).toContain(destination);
  }
  const template = serializeExampleTemplate({
    info: {
      displayName: 'DtFilterPill',
      metadata: filterPillVariants[presets[0]].metadata,
      bindings: { get: () => [] },
    },
    options: { bindings: { get: () => ({}) } },
    disabledMembers: new Set(),
  });
  expect(template).toContain(destination);
});

const bindings = values => ({ bindings: { get: () => values } });

function pickerInfo () {
  const picked = applyNamePickers('DtIcon', variantBank().DtIcon);
  return {
    displayName: 'DtIcon',
    metadata: picked.defaults.metadata,
    props: [{ name: 'name', values: picked.defaults.props.name.values }],
  };
}

it('names the icon component only for a listed, enabled name', () => {
  const info = pickerInfo();

  expect(getCodeTarget(info, bindings({ name: 'settings' }))).toEqual({
    name: 'dt-icon-settings',
    omitted: 'name',
    importLine: '<!-- import { DtIconSettings } from \'@dialpad/dialtone-icons/vue\' -->',
  });
  for (const name of ['nope', '']) {
    expect(getCodeTarget(info, bindings({ name }))).toEqual({ name: 'dt-icon' });
  }
  expect(getCodeTarget(info, bindings({ name: 'settings' }), new Set(['name']))).toEqual({ name: 'dt-icon' });
});

it('prints an import that the icons package exports for every listed name', () => {
  const info = pickerInfo();
  const missing = iconNames.filter(name => {
    const { importLine } = getCodeTarget(info, bindings({ name }));
    return !iconComponents[importLine.match(/\{ (\w+) \}/)[1]];
  });

  expect(missing).toEqual([]);
});
