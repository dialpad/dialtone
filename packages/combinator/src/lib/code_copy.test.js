import { serializeExampleTemplate } from './code_copy';
import { parseDocValue } from './parse';
import filterPillVariants from '../variants/variants_filter_pill';

// The copied tag, read back the way a browser parses it.
function copiedElement (label, value) {
  const template = serializeExampleTemplate({
    info: {
      displayName: 'DtButton',
      metadata: {},
      bindings: { get: () => [{ name: 'member', label, defaultValue: undefined }] },
    },
    options: { bindings: { get: () => ({ member: value }) } },
    disabledMembers: new Set(),
  });
  const container = document.createElement('div');
  container.innerHTML = template;
  return container.firstElementChild;
}

it('copies a string attribute with quotes and ampersands so it reads back exactly', () => {
  const value = 'Say "hi" & bye &amp; more';
  expect(copiedElement('aria-label', value).getAttribute('aria-label')).toBe(value);
});

it('copies a bound array with quotes and ampersands so it reads back exactly', () => {
  const value = [{ label: 'A "quote" & co', href: '#' }, { label: 'Plain', href: '#' }];
  expect(parseDocValue(copiedElement('breadcrumbs', value).getAttribute(':breadcrumbs'))).toEqual(value);
});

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
