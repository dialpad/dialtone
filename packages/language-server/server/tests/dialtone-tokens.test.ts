// Provider-level tests: a real Volar language service over the Dialtone language
// plugin and tokens service, so ranges are mapped back to the source document.
// Run: pnpm nx run dialtone-language-server:test
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createLanguage } from '@volar/language-core';
import { createLanguageService, type Diagnostic } from '@volar/language-service';
import { CompletionItemTag, DiagnosticTag } from '@volar/language-server/node';
import { URI } from 'vscode-uri';
import { dialtoneLanguagePlugin } from '../src/language-plugin';
import { create as createTokensService } from '../src/services/dialtone-tokens';

function setUp() {
  const files = new Map<string, string>();
  const snapshot = (text: string) => ({ getText: (start: number, end: number) => text.slice(start, end), getLength: () => text.length, getChangeRange: () => undefined });
  const language = createLanguage<URI>([dialtoneLanguagePlugin], new Map(), id => {
    const text = files.get(id.toString());
    if (text === undefined) language.scripts.delete(id);
    else language.scripts.set(id, snapshot(text));
  });
  const service = createLanguageService(language, [createTokensService()], { workspaceFolders: [] }, {});
  const open = (name: string, text: string) => {
    const uri = URI.file(`/project/${name}`);
    files.set(uri.toString(), text);
    return uri;
  };
  return { service, open };
}

// The source line of each diagnostic and the text its range covers, in source order.
const located = (diagnostics: Diagnostic[], text: string) => diagnostics
  .map(({ range: { start, end } }) => ({ start, text: text.split('\n')[start.line].slice(start.character, end.character) }))
  .sort((a, b) => a.start.line - b.start.line || a.start.character - b.start.character)
  .map(({ start, text: covered }) => [start.line, covered]);

const VUE = [
  '<template><div class="d-p-100" /></template>',
  '<style>',
  '.a { padding: var(--dt-spacing-100); }',
  '</style>',
  '<style lang="less">',
  '.b { margin: var(--dt-size-300) var(--dt-size-500); width: var(--dt-typography-body-sm); }',
  '</style>',
].join('\n');

describe('deprecated tokens in a Vue file with two style blocks', () => {
  it('maps each warning to its token in the second block, two on one line', async () => {
    const { service, open } = setUp();
    const diagnostics = await service.getDiagnostics(open('a.vue', VUE));
    assert.deepEqual(located(diagnostics, VUE), [[5, '--dt-size-300'], [5, '--dt-size-500']]);
    for (const diagnostic of diagnostics) {
      assert.equal(diagnostic.source, 'dialtone');
      assert.deepEqual(diagnostic.tags, [DiagnosticTag.Deprecated]);
      assert.match(diagnostic.message, /^Deprecated in Dialtone 10: --dt-size-/);
    }
  });

  it('hovers the second token on the line with its replacements first', async () => {
    const { service, open } = setUp();
    const hover = await service.getHover(open('a.vue', VUE), { line: 5, character: VUE.split('\n')[5].indexOf('--dt-size-500') + 3 });
    const text = (hover?.contents as { value: string }).value;
    assert.ok(text.startsWith('**Deprecated in Dialtone 10.**'), text);
    assert.match(text, /- layout: `--dt-layout-25`/);
  });

  it('tags deprecated completions in the second block', async () => {
    const { service, open } = setUp();
    const line = VUE.split('\n')[5];
    const items = (await service.getCompletionItems(open('a.vue', VUE), { line: 5, character: line.indexOf('--dt-size-300') + 5 })).items;
    assert.deepEqual(items.find(item => item.label === '--dt-size-300')?.tags, [CompletionItemTag.Deprecated]);
    assert.equal(items.find(item => item.label === '--dt-spacing-50')?.tags, undefined);
  });

  it('clears the warning once the token is replaced', async () => {
    const { service, open } = setUp();
    const uri = open('a.vue', VUE);
    assert.equal((await service.getDiagnostics(uri)).length, 2);
    const fixed = VUE.replace('var(--dt-size-300) var(--dt-size-500)', 'var(--dt-spacing-50) var(--dt-layout-25)');
    open('a.vue', fixed);
    assert.deepEqual(await service.getDiagnostics(uri), []);
  });
});

describe('deprecated tokens in standalone stylesheets', () => {
  for (const name of ['a.css', 'a.less']) {
    it(`warns in ${name}`, async () => {
      const { service, open } = setUp();
      const text = '.a {\n  padding: var(--dt-space-400);\n}\n';
      assert.deepEqual(located(await service.getDiagnostics(open(name, text)), text), [[1, '--dt-space-400']]);
    });
  }
});

describe('text that is not live CSS', () => {
  it('ignores a style example in a script string and a token in a comment', async () => {
    const { service, open } = setUp();
    const text = [
      '<script>',
      'const example = `<style>.x { padding: var(--dt-size-300); }</style>`;',
      '</script>',
      '<style>',
      '/* was: var(--dt-size-300) */',
      '.a { padding: var(--dt-size-500); }',
      '</style>',
    ].join('\n');
    assert.deepEqual(located(await service.getDiagnostics(open('a.vue', text)), text), [[5, '--dt-size-500']]);
  });

  it('hovers a reference written with spaces inside var()', async () => {
    const { service, open } = setUp();
    const text = '.a {\n  padding: var( --dt-size-300 );\n}\n';
    const hover = await service.getHover(open('a.css', text), { line: 1, character: text.split('\n')[1].indexOf('--dt-size-300') + 2 });
    assert.match((hover?.contents as { value: string }).value, /^\*\*Deprecated in Dialtone 10\.\*\*/);
  });
});

describe('finding the style blocks and live Less', () => {
  it('reads indented and same-line top-level blocks, not a style example in a multiline script string', async () => {
    const { service, open } = setUp();
    const text = [
      '<template><div /></template><style>.a { padding: var(--dt-size-300); }</style>',
      '<script>',
      'const example = `',
      '<style>.x { padding: var(--dt-size-300); }</style>',
      '`;',
      '</script>',
      '  <style lang="less">',
      '.b { width: var(--dt-size-500); }',
      '  </style>',
    ].join('\n');
    assert.deepEqual(located(await service.getDiagnostics(open('a.vue', text)), text), [[0, '--dt-size-300'], [7, '--dt-size-500']]);
  });

  it('skips Less line comments but reads ~"…" escapes', async () => {
    const { service, open } = setUp();
    const text = '// old: var(--dt-size-300)\n.a {\n  width: ~"calc(100% - var(--dt-size-500))";\n}\n';
    assert.deepEqual(located(await service.getDiagnostics(open('a.less', text)), text), [[2, '--dt-size-500']]);
  });
});
