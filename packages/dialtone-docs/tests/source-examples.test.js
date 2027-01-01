import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import matter from 'gray-matter';
import { buildRecords, chunkSections } from '../src/generators/build-public-docs.mjs';
import { buildExampleRecords, buildExampleCoverage } from '../src/generators/documentation-examples.mjs';
import { sourceSetup } from '../src/generators/example-template.mjs';

const vuePackage = JSON.parse(readFileSync(new URL('../../dialtone-vue/package.json', import.meta.url)));
const fence = markup => `\`\`\`vue demo\n${markup}\n\`\`\``;
const annotation = value => `<!-- @example ${JSON.stringify(value)} -->\n\n`;
function input(rawFile) {
  const { content } = matter(rawFile);
  const sections = chunkSections(content);
  return {
    rawFile, sections, filePath: 'apps/dialtone-documentation/docs/components/example.md', vuePackage,
    records: sections.map(({ headingPath, baseSlug }) => ({ id: `components/example#${baseSlug ?? headingPath.join('-').toLowerCase()}`, docId: 'components/example', category: 'components', headingPath })),
    componentPage: { components: [{ canonicalName: 'DtButton', relation: 'api' }] },
    lineOffset: rawFile.slice(0, rawFile.length - content.length).split('\n').length - 1,
  };
}
const produce = raw => buildExampleRecords(input(raw));
const ordinary = `## Default\n${fence('<dt-button>Save</dt-button>')}`;

describe('source-driven component examples', () => {
  it('delivers the controlled starters, withholds bounded-setup sections and retains legacy FilterPill IDs', () => {
    const filePath = resolve('../../apps/dialtone-documentation/docs/components/filter-pill.md');
    const records = buildRecords(filePath);
    const byId = new Map(records.filter(record => record.example).map(record => [record.id, record]));
    const options = input(readFileSync(filePath, 'utf8'));
    options.filePath = 'apps/dialtone-documentation/docs/components/filter-pill.md';
    const coverage = buildExampleCoverage({ ...options, records });
    // The release profile replaced version-only exclusions; unsupported setup stays withheld.
    for (const section of ['intro', 'controlled-single-selection', 'controlled-multiple-selection'])
      expect(byId.has(`examples/docs/components/filter-pill/${section}`), section).toBe(true);
    for (const section of ['usage-closing-before-removal', 'labels-and-counts']) {
      const id = `examples/docs/components/filter-pill/${section}`;
      expect(byId.has(id), id).toBe(false);
      const candidate = coverage.candidates.find(candidate => candidate.id === id);
      expect(candidate, id).toMatchObject({ disposition: 'excluded' });
      expect(candidate.owner, id).toMatch(/\S/);
      expect(candidate.reason, id).toMatch(/\S/);
    }
    for (const section of [
      'variants-base', 'variants-active', 'variants-disabled', 'variants-read-only',
      'interaction-patterns-clearable', 'interaction-patterns-non-clearable', 'interaction-patterns-defer-selection',
      'slots-default', 'slots-default/overflow', 'slots-content', 'content-mode',
    ]) {
      expect(byId.has(`examples/docs/components/filter-pill/${section}`), section).toBe(true);
    }
  });

  it('delivers the ListItem starters that fill forwarded slots', () => {
    const records = buildRecords(resolve('../../apps/dialtone-documentation/docs/components/list-item.md'));
    const ids = records.filter(record => record.example).map(record => record.id);
    for (const section of ['intro', 'base-style', 'disabled', 'links'])
      expect(ids).toContain(`examples/docs/components/list-item/${section}`);
  });

  it('delivers an unannotated public demo with a derived exact ID', () => {
    const [record] = produce(ordinary);
    expect(record?.id).toBe('examples/docs/components/example/default');
    expect(record.example.components.map(x => x.canonicalName)).toEqual(['DtButton']);
    expect(record.content).toContain('<dt-button>Save</dt-button>');
    expect(record.example.validation.consumerBuild).toBe('unverified');
    expect(record.content).toContain('not verified against the pinned dependencies');
  });

  it('fails delivery-affecting ambiguity and preserves the base ID with a key', () => {
    const second = fence('<dt-button>Cancel</dt-button>');
    expect(() => produce(ordinary + '\n' + second)).toThrow(/example.md:\d+.*Default.*lines \d+, \d+/);
    expect(() => produce(ordinary + '\n' + second)).toThrow('<!-- @example {"key":"short-name"} -->');
    const records = produce(ordinary + '\n' + annotation({ key: 'compact' }) + second);
    expect(records.map(x => x.id)).toEqual(['examples/docs/components/example/default', 'examples/docs/components/example/default/compact']);
  });

  it.each([
    ['unknown field', annotation({ responsibilities: 'Hand-maintained guidance' }) + fence('<dt-button>Save</dt-button>')],
    ['orphan annotation', annotation({ key: 'lost' }) + 'Intervening prose.\n\n' + fence('<dt-button>Save</dt-button>')],
    ['legacy marker', '<!-- example-id: examples/button-default -->\n\n' + fence('<dt-button>Save</dt-button>')],
  ])('rejects %s rather than silently ignoring authored intent', (_, raw) => {
    expect(() => produce('## Default\n' + raw)).toThrow();
  });

  it.each([undefined, 'planned'])('retains an owned exclusion and physical location with status %s', status => {
    const rawFile = `---\ntitle: Example\n${status ? `status: ${status}\n` : ''}---\n\n## Default\n` + annotation({ id: 'examples/guide-demo', exclude: { reason: 'Needs an application service.', owner: 'Component owner' } }) + fence('<dt-button>Save</dt-button>');
    const options = input(rawFile);
    const records = buildExampleRecords(options);
    const coverage = buildExampleCoverage({ ...options, records });
    expect(records).toEqual([]);
    expect(coverage.candidates[0].disposition).toBe('excluded');
    expect(coverage.candidates[0].reason).toBe('Needs an application service.');
    expect(coverage.candidates[0].owner).toBe('Component owner');
    expect(rawFile.split('\n')[coverage.candidates[0].sourceLine - 1]).toBe('```vue demo');
  });

  it.each([
    ['excluded', '---\nstatus: planned\n---\n\n## 🧪\n' + fence('<dt-button>Save</dt-button>'), 'components', 'excluded', 'not-ready'],
    ['unresolved', '## 🧪\n' + fence('<dt-button :disabled="missing">Save</dt-button>'), 'components', 'remaining', 'missing'],
    ['outside the enabled area', '## 🧪\n' + fence('<dt-button>Save</dt-button>'), 'guides', 'remaining', 'outside'],
    ['static representation on a component page', '## Default\n' + annotation({ representation: 'static-html', targetUtilities: ['d-ww-normal'] }) + fence('<p class="d-ww-normal">Wrap</p>'), 'components', 'remaining', 'outside'],
  ])('keeps %s candidates undelivered and accounted for in coverage',(_, raw, area, disposition, reason) => {
    const options = input(raw);
    options.filePath = `apps/dialtone-documentation/docs/${area}/example.md`;
    expect(buildExampleRecords(options)).toEqual([]);
    const coverage = buildExampleCoverage(options);
    expect(coverage.candidates[0].disposition).toBe(disposition);
    expect(coverage.candidates[0].reason).toContain(reason);
  });

  it('classifies a deprecated prop value as deprecated API', () => {
    const coverage = buildExampleCoverage(input(`## Default\n${fence('<dt-button kind="inverted">Save</dt-button>')}`));

    expect(coverage.candidates[0].syntax).toEqual({
      kind: 'deprecated-api', reason: 'API deprecated-value: DtButton.kind=inverted deprecated',
    });
  });

  it('keeps a non-string readiness value published like the prose reader', () => {
    const [record] = produce('---\nstatus: [beta]\n---\n\n' + ordinary);
    expect(record?.id).toBe('examples/docs/components/example/default');
  });

  it.each([
    ['deprecated API', 'Default', '<dt-text kind="body">Text</dt-text>', 'components', /deprecated/i],
    ['contextual guidance', 'Avoid this', '<dt-button>Save</dt-button>', 'components', /Contextual/],
    ['outside the enabled area', 'Default', '<dt-button>Save</dt-button>', 'guides', /outside/],
    ['planned page', 'Default', '<dt-button>Save</dt-button>', 'components', /not-ready/, '---\nstatus: planned\n---\n\n'],
    ['beta page', 'Default', '<dt-button>Save</dt-button>', 'components', /not-ready/, '---\nstatus: beta\n---\n\n'],
    ['wip page', 'Default', '<dt-button>Save</dt-button>', 'components', /not-ready/, '---\nstatus: wip\n---\n\n'],
  ])('fails instead of silently retiring an explicit ID with %s', (_, heading, markup, area, reason, frontmatter = '') => {
    const options = input(`${frontmatter}## ${heading}\n` + annotation({ id: 'examples/guide-demo' }) + fence(markup));
    options.filePath = `apps/dialtone-documentation/docs/${area}/example.md`;
    expect(() => buildExampleRecords(options)).toThrow(/example.md:\d+:.*examples\/guide-demo/);
    expect(() => buildExampleRecords(options)).toThrow(reason);
    expect(() => buildExampleRecords(options)).toThrow(/fix.*source.*exclude/i);
  });

  it('rejects non-publishable derived IDs when the candidate would be delivered', () => {
    expect(() => produce('## 🧪\n' + fence('<dt-button>Save</dt-button>'))).toThrow(/invalid example ID/);
  });

  it('validates explicit IDs even when the source is excluded', () => {
    const raw = '---\nstatus: planned\n---\n\n## Default\n'
      + annotation({ id: 'examples/Invalid' }) + fence('<dt-button>Save</dt-button>');
    expect(() => produce(raw)).toThrow(/invalid example ID/);
  });

  it('locates invalid static source and preserves the underlying error', () => {
    const options = input('## Default\n'
      + annotation({ representation: 'static-html', targetUtilities: ['d-ww-normal'] })
      + fence('<p class="d-ww-normal">{{ label }}</p>'));
    options.filePath = 'apps/dialtone-documentation/docs/utilities/typography/word-wrap.md';
    expect(() => buildExampleRecords(options)).toThrowError(expect.objectContaining({
      message: expect.stringMatching(/word-wrap.md:\d+:.*interpolation/),
      cause: expect.objectContaining({ message: expect.stringContaining('interpolation') }),
    }));
  });

  it('does not let a future reference fence change a live demo address', () => {
    const records = produce(ordinary + '\n```vue code-only\n<dt-button>Reference</dt-button>\n```');
    expect(records.map(x => x.id)).toEqual(['examples/docs/components/example/default']);
  });

  it('keeps usage comparisons with their guidance instead of delivering a discouraged fragment', () => {
    const raw = '## Usage\n<dialtone-usage>\n<template #dont>\n\n' + fence('<dt-button>Delete</dt-button>') + '\n\n</template>\n</dialtone-usage>';
    expect(produce(raw)).toEqual([]);
    expect(buildExampleCoverage(input(raw)).candidates[0].reason).toContain('Contextual');
  });

  it.each(['commented', 'nested'])('rejects %s scripts as authored top-level state', kind => {
    const script = '<script setup>\nimport { ref } from "vue";\nconst checked = ref(true);\n</script>';
    const raw = kind === 'commented' ? '<!--\n' + script + '\n-->' : '<div>\n' + script + '\n</div>';
    expect(() => sourceSetup(raw, ['checked'])).toThrow(/Missing/);
  });

  it('infers referenced Boolean state without a source annotation', () => {
    const raw = '<script setup>\nimport { ref } from "vue";\nconst checked = ref(false);\nconst unused = ref("outside this cohort");\n</script>\n\n## Model\n'
      + fence('<dt-toggle v-model="checked">Enable alerts</dt-toggle>');
    const [record] = produce(raw);
    expect(record).toBeDefined();
    expect(record.content).toContain('const checked = ref(false);');
    expect(record.content).not.toContain('outside this cohort');
    expect(record.example.validation.consumerBuild).toBe('unverified');
  });

  it('keeps unsupported referenced state pending instead of inventing setup', () => {
    const raw = '<script setup>\nimport { ref } from "vue";\nconst checked = ref(loadSettings());\n</script>\n\n## Model\n'
      + fence('<dt-toggle v-model="checked">Enable alerts</dt-toggle>');
    expect(produce(raw)).toEqual([]);
    expect(buildExampleCoverage(input(raw)).candidates[0].reason).toContain('checked');
  });

  it('flows edits, heading renames and removals through the actual source reader', () => {
    const [before] = produce(ordinary);
    const [edited] = produce(ordinary.replace('Save', 'Submit'));
    expect(before).toBeDefined();
    expect(edited).toBeDefined();
    expect(edited.id).toBe(before.id);
    expect(edited.example.validation.payloadHash).not.toBe(before.example.validation.payloadHash);
    expect(produce(ordinary.replace('## Default', '## Renamed'))[0].id).toBe('examples/docs/components/example/renamed');
    expect(produce('## Default\nNo live source remains.')).toEqual([]);
  });

  it('selects real top-level Boolean state rather than a fenced script sample', () => {
    const raw = '```vue\n<script setup>\nimport { ref } from "vue";\nconst checked = ref(true);\n</script>\n```\n\n<script setup>\nimport { ref } from "vue";\nconst checked = ref(false);\n</script>';
    expect(sourceSetup(raw, ['checked'])).toContain('ref(false)');
    expect(sourceSetup(raw, ['checked'])).not.toContain('ref(true)');
  });
});
