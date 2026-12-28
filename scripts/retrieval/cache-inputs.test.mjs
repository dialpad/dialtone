import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
assert.equal(
  require('nx/package.json').version,
  '19.8.0',
  'Nx private input contracts require 19.8.0; inspect the new implementation before updating this guard',
);
const {
  getInputs,
  filterUsingGlobPatterns,
} = require('nx/src/hasher/task-hasher');
const nx = JSON.parse(readFileSync(new URL('../../nx.json', import.meta.url)));
const generatorInputs = [
  'scripts/build-dialtone-vue-docs.mjs',
  'scripts/lib/vue-component-identity.mjs',
  'common/utils/server.mjs',
];
function inputs(name, target = 'build') {
  const root = `packages/${name}`;
  const config = JSON.parse(
    readFileSync(new URL(`../../${root}/project.json`, import.meta.url)),
  );
  const graph = {
    nodes: { [name]: { name, type: 'lib', data: { ...config, root } } },
    dependencies: { [name]: [] },
  };
  return getInputs(
    {
      id: `${name}:${target}`,
      target: { project: name, target },
      overrides: {},
    },
    graph,
    nx,
  );
}
function covered(paths, patterns) {
  if (!patterns.length) return [];
  return filterUsingGlobPatterns(
    '.',
    paths.map((file) => ({ file, hash: 'probe' })),
    patterns,
  ).map((value) => value.file);
}
// Workspace-relative file patterns from a project's own build inputs.
function selfPatterns(name, target = 'build') {
  return inputs(name, target)
    .selfInputs.filter((input) => input.fileset)
    .map((input) =>
      input.fileset
        .replace('{workspaceRoot}/', '')
        .replace('{projectRoot}', `packages/${name}`),
    );
}
test('documentation assembly hashes compiler/parser declarations, pins and source helpers', () => {
  const paths = ['package.json', 'pnpm-lock.yaml', 'apps/dialtone-documentation/package.json', 'packages/dialtone-css/package.json', 'packages/dialtone-docs/src/generators/example-template.mjs', 'packages/dialtone-docs/src/generators/source-examples.mjs', 'scripts/retrieval/example-consumer.mjs', 'packages/dialtone-vue/directives/tooltip_directive/index.js'];
  assert.deepEqual(covered(paths, selfPatterns('dialtone-docs')), paths);
});
test('Vue generator and its shared helpers participate in the build hash', () => {
  assert.deepEqual(
    covered(generatorInputs, selfPatterns('dialtone-vue')),
    generatorInputs,
  );
});
test('Vue and Storybook builds hash localization code and translations', () => {
  const paths = [
    'packages/dialtone-vue/localization/index.js',
    'packages/dialtone-vue/localization/en-US.ftl',
  ];
  for (const target of ['build', 'build-storybook']) {
    assert.deepEqual(covered(paths, selfPatterns('dialtone-vue', target)), paths, target);
  }
});
test('standalone Vue release selection includes generator and shared-helper fixes', async () => {
  const directory = await mkdtemp(
    join(tmpdir(), 'dialtone-release-selection-'),
  );
  const git = (...args) =>
    execFileSync('git', args, { cwd: directory, encoding: 'utf8' }).trim();
  const commit = (message) =>
    git(
      '-c',
      'user.name=Retrieval fixture',
      '-c',
      'user.email=retrieval@example.invalid',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.hooksPath=/dev/null',
      'commit',
      '--quiet',
      '-m',
      message,
    );
  try {
    git('init', '--quiet');
    await writeFile(join(directory, 'README.md'), 'release selection fixture');
    git('add', 'README.md');
    commit('chore: initial fixture');
    const from = git('rev-parse', 'HEAD');
    const paths = [
      ...generatorInputs,
      'packages/dialtone-vue/components/button/button.vue',
    ];
    const unrelated = [
      'scripts/unrelated.mjs',
      'scripts/lib/nested/helper.mjs',
      'scripts/lib/component-name.mjs',
    ];
    for (const path of [...paths, ...unrelated]) {
      await mkdir(dirname(join(directory, path)), { recursive: true });
      await writeFile(join(directory, path), 'fixture');
      git('add', path);
      commit(`fix(vue): DLT-3652 ${path}`);
    }
    const getCommits = require('semantic-release-plus/lib/get-commits');
    const config = require('../../packages/dialtone-vue/release-ci.config.cjs');
    const selected = await getCommits({
      cwd: directory,
      lastRelease: { gitHead: from },
      logger: { log() {} },
      options: { commitPaths: config.commitPaths },
    });
    assert.deepEqual(
      selected.map((value) => value.message).sort(),
      paths.map((path) => `fix(vue): DLT-3652 ${path}`).sort(),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
test('MCP client rules participate in the build hash', () => {
  assert.deepEqual(
    covered(
      ['packages/dialtone-mcp-server/client-rules.json'],
      selfPatterns('dialtone-mcp-server'),
    ),
    ['packages/dialtone-mcp-server/client-rules.json'],
  );
});
test('documentation parser, profile and dependencies participate in the docs build hash', () => {
  const manifests = [
    'packages/dialtone-docs/package.json',
    'apps/dialtone-documentation/package.json',
    'apps/dialtone-documentation/docs/_data/new-items.json',
    'apps/dialtone-documentation/docs/.vuepress/theme/utils/newItems.js',
    'apps/dialtone-documentation/docs/.vuepress/theme/utils/componentCombinator.js',
    'apps/dialtone-documentation/docs/.vuepress/plugins/fenced-demo-shared.js',
    'scripts/retrieval/profiles.mjs',
    'scripts/retrieval/release-profile.mjs',
  ];
  assert.deepEqual(covered(manifests, selfPatterns('dialtone-docs')), manifests);
});
test('the selected example release manifest participates by bytes, not only by path', () => {
  const self = inputs('dialtone-docs').selfInputs;
  assert.ok(self.some(input => input.env === 'DIALTONE_EXAMPLE_RELEASE_MANIFEST'));
  const runtime = self.find(input => input.runtime)?.runtime;
  assert.equal(runtime, 'node scripts/retrieval/release-profile.mjs --fingerprint');
  const root = new URL('../../', import.meta.url);
  const fingerprint = env => execFileSync(runtime.split(' ')[0], runtime.split(' ').slice(1), { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' });
  assert.equal(fingerprint({ DIALTONE_EXAMPLE_RELEASE_MANIFEST: '' }).trim(), 'source-manifests');
  // Nx and the docs build run from different directories; a relative selection must hash the same file.
  const script = new URL('release-profile.mjs', import.meta.url).pathname;
  const fromDocs = execFileSync('node', [script, '--fingerprint'], { cwd: new URL('../../packages/dialtone-docs/', import.meta.url), env: { ...process.env, DIALTONE_EXAMPLE_RELEASE_MANIFEST: 'scripts/retrieval/legacy-button.json' }, encoding: 'utf8' });
  const absolute = fingerprint({ DIALTONE_EXAMPLE_RELEASE_MANIFEST: new URL('legacy-button.json', import.meta.url).pathname });
  assert.match(absolute.trim(), /^[a-f0-9]{64}$/);
  assert.equal(fromDocs, absolute);
});
test('core and adapters hash the generated data they consume through dependency outputs', () => {
  const consumed = [
    'packages/dialtone-css/lib/dist/dialtone-docs.json',
    'packages/dialtone-css/lib/dist/tokens-docs.json',
    'packages/dialtone-vue/dist/component-documentation.json',
    'packages/dialtone-docs/dist/public-docs.json',
  ];
  const manifests = [
    'dialtone-css', 'dialtone-vue', 'dialtone-icons', 'dialtone-docs',
  ].map(name => `packages/${name}/package.json`);
  assert.deepEqual(
    covered(manifests, selfPatterns('dialtone-query-core')),
    manifests,
    'dataset versions read by bundled provenance participate in the core hash',
  );
  const coreOutputs = [
    'packages/dialtone-query-core/build/tools/components.js',
    'packages/dialtone-query-core/build/types.d.ts',
  ];
  for (const name of [
    'dialtone-query-core',
    'dialtone-cli',
    'dialtone-mcp-server',
  ]) {
    const outputs = inputs(name)
      .depsOutputs.filter((input) => input.transitive)
      .map((input) => input.dependentTasksOutputFiles);
    assert.deepEqual(covered(consumed, outputs), consumed, name);
    if (name !== 'dialtone-query-core')
      assert.deepEqual(covered(coreOutputs, outputs), coreOutputs, name);
  }
});
test('dialtone-css build hashes the token outputs it reads through dependency outputs', () => {
  // Token reads come from the build sources, not from built files (dist may not exist).
  const cssRoot = new URL('../../packages/dialtone-css/', import.meta.url);
  const sources = [
    'gulpfile.cjs',
    ...readdirSync(new URL('postcss/', cssRoot))
      .filter((file) => file.endsWith('.cjs') && !file.endsWith('.test.cjs'))
      .map((file) => `postcss/${file}`),
    ...readdirSync(new URL('lib/build/less/', cssRoot), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(fileURLToPath(cssRoot), join(entry.parentPath, entry.name))),
  ];
  const scanned = new Map();
  for (const source of sources) {
    const text = readFileSync(new URL(source, cssRoot), 'utf8');
    // Match any subpath: a read through an export (themes/*, postcss/*) hides its dist/ file and fails below. Require the dist/ path instead.
    for (const [, rest] of text.matchAll(/['"`][^'"`\n]*dialtone-tokens\/([^'"`\n]+)['"`]/g)) {
      // A glob (gulp's css/*.css) can't be matched as a literal path: probe it with a made-up file name.
      scanned.set(`packages/dialtone-tokens/${rest.replaceAll('*', '__probe__')}`, source);
      // The glob also reads every top-level CSS file the tokens build writes: one per theme ($themes.json) plus the two debug files (build.js).
      if (rest === 'dist/css/*.css') {
        const themes = JSON.parse(readFileSync(new URL('../../packages/dialtone-tokens/tokens/$themes.json', import.meta.url), 'utf8'));
        for (const name of [...themes.map((theme) => `${theme.group}-${theme.name}`), 'debug-base', 'debug-dp'])
          scanned.set(`packages/dialtone-tokens/dist/css/tokens-${name}.css`, source);
      }
    }
  }
  const read = [...scanned.keys()];
  // Sanity: the scan must at least find today's reads (new reads are checked against the inputs below).
  const known = [
    'packages/dialtone-tokens/dist/css/__probe__.css',
    'packages/dialtone-tokens/dist/css/tokens-base-light.css',
    'packages/dialtone-tokens/dist/css/tokens-dp-light.css',
    'packages/dialtone-tokens/dist/css/tokens-dp-dark.css',
    'packages/dialtone-tokens/dist/doc.json',
    'packages/dialtone-tokens/dist/tokens-base-light.json',
    'packages/dialtone-tokens/dist/tokens-dp-light.json',
  ];
  assert.deepEqual(known.filter((path) => !read.includes(path)), [], 'the scan missed known token reads');
  const unread = [
    'packages/dialtone-tokens/dist/tokens-dp-dark.json',
    'packages/dialtone-tokens/dist/css/layered/tokens-core.css',
    'packages/dialtone-tokens/dist/less/tokens-dp-light.less',
    'packages/dialtone-tokens/dist/android/res/values/colors-dp-light.xml',
  ];
  const css = JSON.parse(readFileSync(new URL('../../packages/dialtone-css/project.json', import.meta.url)));
  assert.ok(css.targets.build.dependsOn?.includes('dialtone-tokens:build'));
  const deps = inputs('dialtone-css').depsOutputs;
  assert.ok(deps.every((input) => !input.transitive), 'direct dependency outputs are enough');
  const outputs = deps.map((input) => input.dependentTasksOutputFiles);
  const hashed = covered(read, outputs);
  const uncovered = read.filter((path) => !hashed.includes(path)).map((path) => `${path} (read in ${scanned.get(path)})`);
  assert.deepEqual(uncovered, [], 'token reads not covered by the dependency outputs');
  assert.deepEqual(covered(unread, outputs), []);
});

test('preset generation hashes authored presets, serializers and component defaults', () => {
  const paths = [
    'packages/combinator/src/variants/variants_button.js',
    'packages/combinator/src/lib/code_copy.js',
    'packages/combinator/src/lib/variant_state.js',
    'packages/combinator/src/components/code_editor/code_editor.vue',
    'packages/combinator/scripts/generate-preset-examples.mjs',
    'packages/combinator/scripts/classify-preset-example.mjs',
    'packages/dialtone-icons/gulpfile.cjs',
    'packages/dialtone-icons/transformSVGtoVue.cjs',
    'packages/dialtone-icons/src/IconTemplate.vue',
    'packages/dialtone-icons/src/IllustrationTemplate.vue',
    'packages/dialtone-icons/src/utils.js',
    'packages/dialtone-icons/src/constants.js',
    'packages/dialtone-icons/vue/vite.config.js',
    'packages/dialtone-icons/vue/package.json',
    'packages/combinator/vite.config.js',
    'packages/combinator/package.json',
    'packages/dialtone-vue/components/Button/Button.vue',
    'packages/dialtone-vue/vite.config.js',
    'packages/dialtone-vue/dist/component-documentation.json',
    'scripts/lib/vue-component-identity.mjs',
    'package.json',
    'pnpm-lock.yaml',
  ];
  assert.deepEqual(covered(paths, selfPatterns('combinator', 'generate-examples')), paths);
  const docs = JSON.parse(readFileSync(new URL('../../packages/dialtone-docs/project.json', import.meta.url)));
  assert.ok(docs.targets.build.dependsOn?.includes('dialtone-combinator:generate-examples'));
  const generated = ['packages/combinator/.generated/preset-examples.json'];
  assert.deepEqual(covered(generated, inputs('dialtone-docs').depsOutputs.map(input => input.dependentTasksOutputFiles)), generated);

});

test('icon Vue builds hash tracked generator sources', () => {
  const paths = [
    'packages/dialtone-icons/src/svg/icons/alerts/alert-circle.svg',
    'packages/dialtone-icons/src/IconTemplate.vue',
    'packages/dialtone-icons/src/IllustrationTemplate.vue',
    'packages/dialtone-icons/src/utils.js',
    'packages/dialtone-icons/transformSVGtoVue.cjs',
    'packages/dialtone-icons/gulpfile.cjs',
    'packages/dialtone-icons/vue/vite.config.js',
  ];
  assert.deepEqual(covered(paths, selfPatterns('dialtone-icons/vue')), paths);
});
