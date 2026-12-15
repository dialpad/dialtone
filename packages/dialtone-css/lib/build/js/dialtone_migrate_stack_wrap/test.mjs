import { it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listCandidates } from './index.mjs';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.mjs');
const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '../dialtone_migrate/index.mjs');
const useWrapProp = /Replace d-fw-wrap with the wrap prop/;

it('lists a static d-fw-wrap on either Stack casing as ready for the wrap prop', () => {
  for (const input of [
    '<dt-stack direction="row" class="d-fw-wrap" gap="75">',
    '<DtStack class=\'d-p-100 d-fw-wrap\' />',
    '<dt-stack class="d-fw-wrap d-fw-nowrap">',
    // Font-family d-ff-* and responsive font-weight classes don't set flex-wrap.
    '<dt-stack class="d-ff-mono md:d-fw-bold d-fw-wrap">',
    '<dt-stack class="d-fw-wrap" :class="{ \'d-p-100\': compact }">',
    // A :class of quoted strings, objects with quoted keys and arrays of them is readable.
    '<dt-stack class="d-fw-wrap" :class="[\'d-p-100\', { \'d-m-0\': flat(a, b) }]">',
    '<dt-stack\n  direction="row"\n  class="d-fw-wrap d-p-100"\n>',
  ]) {
    const [candidate, ...rest] = listCandidates(`\n  ${input}`);
    assert.deepEqual(rest, [], input);
    assert.deepEqual([candidate.line, candidate.column, candidate.ready], [2, 3, true], input);
    assert.match(candidate.action, useWrapProp, input);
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
    assert.deepEqual(listCandidates(input), [], input);
  }
  assert.deepEqual(listCandidates(`<docs>${example}</docs>`, { vue: true }), []);
});

it('lists uncertain Stacks with the reason and what to do by hand', () => {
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
    // A binding can supply a competing value the migration can't read.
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
    const candidates = listCandidates(`\n  <dt-stack ${attrs}>`);
    assert.equal(candidates.length, 1, attrs);
    assert.deepEqual([candidates[0].line, candidates[0].column, candidates[0].ready], [2, 3, false], attrs);
    assert.match(candidates[0].action, action, attrs);
  }
  // Outside .vue files, template-engine syntax can make the class conditional.
  for (const attrs of ['class="{% if narrow %} d-fw-wrap {% endif %}"', 'class="d-fw-wrap {{ extra }}"', 'class="d-fw-wrap <%= cls %>"']) {
    const [candidate] = listCandidates(`<dt-stack ${attrs}>`);
    assert.equal(candidate?.ready, false, attrs);
    assert.match(candidate.reason, /template syntax/, attrs);
  }
});

it('lists each use with what to do for the installed DtStack, and never changes files', () => {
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
    const dynamic = '<template>\n  <dt-stack :class="{ \'d-fw-wrap\': wide }" />\n</template>\n';
    fs.writeFileSync(path.join(root, 'old/Dynamic.vue'), dynamic);
    // Markdown mixes prose about markup with live markup, so it is never scanned.
    fs.writeFileSync(path.join(root, 'new/page.md'), 'Use `<dt-stack class="d-fw-wrap">` here:\n\n<dt-stack class="d-fw-wrap" />\n');
    const output = execFileSync(process.execPath, [script, '--cwd', root, '--yes'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(output, /new\/App\.vue:2:3: Static d-fw-wrap\. Replace d-fw-wrap with the wrap prop\./);
    assert.match(output, /old\/App\.vue:2:3: Keep d-fw-wrap: @dialpad\/dialtone 9\.190\.0 has no DtStack wrap prop/);
    assert.match(output, /old\/Dynamic\.vue:2:3: Keep d-fw-wrap: /);
    assert.match(output, /none\/App\.vue:2:3: Keep d-fw-wrap: no package\.json .* declares @dialpad\/dialtone/);
    assert.doesNotMatch(output, /page\.md/);
    assert.doesNotMatch(output, /Set the wrap prop/, 'no prop advice where DtStack has no wrap prop');
    assert.match(output, /1 can use the wrap prop, 0 to review by hand, 3 to keep .*No files were changed\./);
    // Through the runner too, as documented: no prompt to modify files, no change, and
    // manual work rather than done.
    const runner = execFileSync(process.execPath, [cli, '--only', 'stack-wrap', '--cwd', path.join(root, 'new')],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.doesNotMatch(runner, /Modifications will occur/);
    assert.match(runner, /App\.vue:2:3: Static d-fw-wrap/);
    assert.match(runner, /MANUAL\s+Stack Wrap Class to Prop/);
    // A selection with a stage that writes still asks first.
    const mixed = execFileSync(process.execPath, [cli, '--only', 'stack-wrap,text-variant', '--cwd', path.join(root, 'new')],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(mixed, /Modifications will occur/);
    for (const dir of ['new', 'old', 'none']) assert.equal(fs.readFileSync(path.join(root, dir, 'App.vue'), 'utf8'), input, dir);
    assert.equal(fs.readFileSync(path.join(root, 'old/Dynamic.vue'), 'utf8'), dynamic);
    const health = dir => execFileSync(process.execPath, [cli, '--health-check', '--cwd', path.join(root, dir)], { encoding: 'utf8' });
    assert.match(health('new'), /\[PENDING\].*\(stack-wrap\)/);
    // Across projects on both versions, the kept uses still show beside the pending one.
    assert.match(health(''), /\[PENDING\][^\n]*\(stack-wrap\)\n[^\n]*\n\s*→ 3 kept: needs DtStack with wrap/);
    // Uses kept for an older DtStack are neither done nor pending.
    assert.match(health('old'), /\[KEPT\].*\(stack-wrap\)[\s\S]*2 kept: needs DtStack with wrap/);
    fs.writeFileSync(path.join(root, 'old/App.vue'), input.replace(' class="d-fw-wrap"', ''));
    fs.rmSync(path.join(root, 'old/Dynamic.vue'));
    assert.match(health('old'), /\[DONE\].*\(stack-wrap\)/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
