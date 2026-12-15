import { it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformContent } from './index.mjs';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.mjs');
const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dialtone_migrate/index.mjs');

it('moves a static d-fw-wrap on either Stack casing to the wrap prop', () => {
  for (const [before, after] of [
    ['<dt-stack direction="row" class="d-fw-wrap" gap="75">', '<dt-stack direction="row" wrap gap="75">'],
    ['<DtStack class=\'d-p-100 d-fw-wrap\' />', '<DtStack wrap class=\'d-p-100\' />'],
    ['<dt-stack class="d-fw-wrap d-fw-nowrap">', '<dt-stack wrap class="d-fw-nowrap">'],
    // Font-family d-ff-* and responsive font-weight classes don't set flex-wrap.
    ['<dt-stack class="d-ff-mono md:d-fw-bold d-fw-wrap">', '<dt-stack wrap class="d-ff-mono md:d-fw-bold">'],
    ['<dt-stack class="d-fw-wrap" :class="{ \'d-p-100\': compact }">', '<dt-stack wrap :class="{ \'d-p-100\': compact }">'],
    // A :class of quoted strings, objects with quoted keys and arrays of them is readable.
    ['<dt-stack class="d-fw-wrap" :class="[\'d-p-100\', { \'d-m-0\': flat(a, b) }]">', '<dt-stack wrap :class="[\'d-p-100\', { \'d-m-0\': flat(a, b) }]">'],
    ['<dt-stack\n  direction="row"\n  class="d-fw-wrap d-p-100"\n>', '<dt-stack\n  direction="row"\n  wrap\n  class="d-p-100"\n>'],
  ]) {
    const result = transformContent(before);
    assert.equal(result.transformed, after);
    assert.equal(result.count, 1);
    assert.equal(transformContent(after).transformed, after, 'second run changes nothing');
  }
});

it('leaves other elements, other flex-wrap classes and examples outside live markup alone', () => {
  const example = '<dt-stack class="d-fw-wrap">';
  for (const input of [
    '<div class="d-d-flex d-fw-wrap">',
    '<dt-stack class="d-fw-wrap-reverse md:d-fw-wrap d-fw-wrapper">',
    `<!-- ${example} --><div title='${example}'>{{ '${example}' }}</div><div v-pre>${example}</div>`,
    `<script>const s = '${example}';</script>`,
  ]) {
    const result = transformContent(input);
    assert.equal(result.transformed, input);
    assert.deepEqual(result.diagnostics, []);
  }
  assert.equal(transformContent(`<docs>${example}</docs>`, { vue: true }).count, 0);
});

it('reports uncertain Stacks without changing them', () => {
  const setByHand = /Set the wrap prop and remove d-fw-wrap manually/;
  // d-fw-wrap is !important and the prop is not, so removing it here would stop wrapping.
  const reconcileFirst = /Reconcile the flex-wrap values/;
  for (const [attrs, action] of [
    ['class="d-fw-wrap" v-bind="props"', setByHand],
    ['class="d-fw-wrap" :[name]="value"', setByHand],
    ['class="d-fw-wrap" :wrap="compact"', setByHand],
    ['class="d-fw-wrap" wrap', setByHand],
    ['class="d-fw-wrap" v-model:wrap="compact"', setByHand],
    [':class="{ \'d-fw-wrap\': compact }"', setByHand],
    ['class="d-fw-wrap"gap="200"', setByHand],
    ['class="d-fw-wrap" style="FLEX-WRAP:nowrap"', reconcileFirst],
    ['class="d-fw-wrap" :style="{ flexFlow: flow }"', reconcileFirst],
    ['class="d-ff-row-nowrap d-fw-wrap"', reconcileFirst],
    ['class="d-fw-wrap d-f-flow-unset"', reconcileFirst],
    ['class="d-fw-wrap md:d-fw-nowrap"', reconcileFirst],
    // A binding can supply a competing value the codemod can't read.
    ['class="d-fw-wrap" :style="stackStyles"', reconcileFirst],
    ['class="d-fw-wrap" :class="{ \'d-ff-row-nowrap\': compact }"', reconcileFirst],
    ['class="d-fw-wrap" :class="`d-p-100\n      d-ff-row-nowrap`"', reconcileFirst],
    ['class="d-fw-wrap" :class="layoutClass"', reconcileFirst],
    ['class="d-fw-wrap" :class="[size, layout]"', reconcileFirst],
    ['class="d-fw-wrap" :class="`d-ff-${flow}`"', reconcileFirst],
    // Reconciling comes first even when wrap is already set or a spread is present.
    ['wrap class="d-fw-wrap d-ff-row-nowrap"', reconcileFirst],
    ['class="d-fw-wrap d-ff-row-nowrap" v-bind="attrs"', reconcileFirst],
  ]) {
    const input = `\n  <dt-stack ${attrs}>`;
    const result = transformContent(input);
    assert.equal(result.transformed, input, attrs);
    assert.equal(result.diagnostics.length, 1, attrs);
    assert.deepEqual([result.diagnostics[0].line, result.diagnostics[0].column], [2, 3]);
    assert.match(result.diagnostics[0].action, action, attrs);
  }
  // Outside .vue files, template-engine syntax can make the class conditional.
  for (const attrs of ['class="{% if narrow %} d-fw-wrap {% endif %}"', 'class="d-fw-wrap {{ extra }}"', 'class="d-fw-wrap <%= cls %>"']) {
    const input = `<dt-stack ${attrs}>`;
    const result = transformContent(input);
    assert.equal(result.transformed, input, attrs);
    assert.match(result.diagnostics[0]?.reason ?? '', /template syntax/, attrs);
  }
});

it('rewrites only where the installed DtStack has wrap, and dry runs write nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-stack-wrap-'));
  try {
    const input = '<template>\n  <dt-stack class="d-fw-wrap" />\n</template>\n';
    for (const [dir, version] of [['new', '10.6.0'], ['old', '9.190.0'], ['none']]) {
      fs.mkdirSync(path.join(root, dir, 'node_modules/@dialpad/dialtone'), { recursive: true });
      if (version) {
        fs.writeFileSync(path.join(root, dir, 'package.json'),
          JSON.stringify({ name: dir, dependencies: { '@dialpad/dialtone': `^${version}` } }));
        fs.writeFileSync(path.join(root, dir, 'node_modules/@dialpad/dialtone/package.json'),
          JSON.stringify({ name: '@dialpad/dialtone', version }));
      }
      fs.writeFileSync(path.join(root, dir, 'App.vue'), input);
    }
    fs.writeFileSync(path.join(root, 'old/Dynamic.vue'), '<template>\n  <dt-stack :class="{ \'d-fw-wrap\': wide }" />\n</template>\n');
    // Markdown mixes prose about markup with live markup, so it is never scanned.
    const page = 'Use `<dt-stack class="d-fw-wrap">` here:\n\n<dt-stack class="d-fw-wrap" />\n';
    fs.writeFileSync(path.join(root, 'new/page.md'), page);
    const run = flag => execFileSync(process.execPath, [script, '--cwd', root, flag],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const dryRun = run('--dry-run');
    assert.match(dryRun, /1 to convert, 3 kept/);
    assert.doesNotMatch(dryRun, /Set the wrap prop/, 'no prop advice where DtStack has no wrap prop');
    assert.equal(fs.readFileSync(path.join(root, 'new/App.vue'), 'utf8'), input);
    const output = run('--yes');
    assert.equal(fs.readFileSync(path.join(root, 'new/App.vue'), 'utf8'), input.replace('class="d-fw-wrap"', 'wrap'));
    assert.equal(fs.readFileSync(path.join(root, 'old/App.vue'), 'utf8'), input);
    assert.equal(fs.readFileSync(path.join(root, 'none/App.vue'), 'utf8'), input);
    assert.equal(fs.readFileSync(path.join(root, 'new/page.md'), 'utf8'), page);
    assert.match(output, /old\/App\.vue: kept 1 d-fw-wrap: @dialpad\/dialtone 9\.190\.0 has no DtStack wrap prop/);
    assert.match(output, /none\/App\.vue: kept 1 d-fw-wrap: no package\.json .* declares @dialpad\/dialtone/);
    const health = dir => execFileSync(process.execPath, [cli, '--health-check', '--cwd', path.join(root, dir)], { encoding: 'utf8' });
    fs.writeFileSync(path.join(root, 'new/App.vue'), input);
    assert.match(health('new'), /\[PENDING\].*\(stack-wrap\)/);
    // Uses kept for an older DtStack are neither done nor pending.
    assert.match(health('old'), /\[KEPT\].*\(stack-wrap\)[\s\S]*2 kept: needs DtStack with wrap/);
    fs.writeFileSync(path.join(root, 'old/App.vue'), input.replace(' class="d-fw-wrap"', ''));
    fs.rmSync(path.join(root, 'old/Dynamic.vue'));
    assert.match(health('old'), /\[DONE\].*\(stack-wrap\)/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
