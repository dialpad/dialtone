import { it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.mjs');

// Runs the script on one file in a project that declares and installs the given @dialpad/dialtone.
function migrate (template, dialtoneVersion, file = 'App.vue') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dlt-flex-to-stack-'));
  try {
    if (dialtoneVersion) {
      fs.writeFileSync(path.join(root, 'package.json'),
        JSON.stringify({ name: 'app', dependencies: { '@dialpad/dialtone': `^${dialtoneVersion}` } }));
      fs.mkdirSync(path.join(root, 'node_modules/@dialpad/dialtone'), { recursive: true });
      fs.writeFileSync(path.join(root, 'node_modules/@dialpad/dialtone/package.json'),
        JSON.stringify({ name: '@dialpad/dialtone', version: dialtoneVersion }));
    }
    const vue = file.endsWith('.vue');
    fs.writeFileSync(path.join(root, file), vue ? `<template>\n${template}\n</template>\n` : `${template}\n`);
    const output = execFileSync(process.execPath, [script, '--cwd', root, '--yes', '--no-import', '--ext', path.extname(file)],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { output, result: fs.readFileSync(path.join(root, file), 'utf8') };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const suggestion = /Suggestion: replace d-fw-wrap with the wrap prop/;

it('keeps d-fw-wrap and suggests the wrap prop when the installed DtStack has it', () => {
  const title = 'title=\'Use :style="x" to wrap\'';
  const { output, result } = migrate(`<div class="d-d-flex d-fw-wrap d-ff-mono" ${title}>a</div>`, '10.6.0');
  assert.ok(result.includes(`<dt-stack direction="row" class="d-fw-wrap d-ff-mono" ${title}>a</dt-stack>`), result);
  assert.match(output, suggestion);
});

it('leaves elements it does not own, or whose author already set a generated prop', () => {
  for (const template of [
    // markup quoted in an attribute, and a class= inside another attribute's text
    '<my-code snippet=\'<div class="d-d-flex">x</div>\' />',
    '<div title=\'Example class="d-d-flex"\'>x</div>',
    // an app component that shares a native element's name
    '<Button class="d-d-flex">x</Button>',
    // explicit values the author already set
    '<div class="d-d-flex d-g-100" :gap="userGap">x</div>',
    '<div class="d-d-flex" direction="column">x</div>',
    '<section class="d-d-flex" as="article">x</section>',
  ]) {
    const { result } = migrate(template, '10.19.0');
    assert.equal(result, `<template>\n${template}\n</template>\n`);
  }
});

it('closes the element it opened, past a self-closing child and quoted closing tags', () => {
  const { result } = migrate('<div class="d-d-flex"><div /><div data-x="</div>">c</div></div>', '10.19.0');
  assert.ok(result.includes('<dt-stack direction="row"><div /><div data-x="</div>">c</div></dt-stack>'), result);
});

it('converts an element with > inside an attribute value', () => {
  const { result } = migrate('<li class="d-d-flex" :class="{ \'d-bt\': index > 0 }">x</li>', '10.19.0');
  assert.ok(result.includes('<dt-stack as="li" direction="row" :class="{ \'d-bt\': index > 0 }">x</dt-stack>'), result);
});

it('keeps an element whose ref is used on the DOM node across a line break', () => {
  const template = '<ul class="d-d-flex" ref="list">x</ul>\n<script setup>\nlist.value\n  ?.querySelector(\'li\');\n</script>';
  const { result } = migrate(template, '10.19.0');
  assert.equal(result, `<template>\n${template}\n</template>\n`);
});

it('leaves an element with a bound :ref, and says so', () => {
  const template = '<button :ref="el => el && el.focus()" class="d-d-flex">Save</button>';
  const { result, output } = migrate(template, '10.19.0');
  assert.equal(result, `<template>\n${template}\n</template>\n`);
  assert.match(output, /Bound :ref/);
});

it('suggests nothing where another flex-wrap value, a binding or the DtStack version rules the prop out', () => {
  const cases = [

    'class="d-d-flex d-fw-wrap" style="flex-wrap: nowrap"',
    'class="d-d-flex d-ff-row-nowrap d-fw-wrap"',
    'class="d-d-flex d-fw-wrap" v-bind="attrs"',
    'class="d-d-flex d-fw-wrap" :[name]="value"',
    'class="d-d-flex d-fw-wrap" :style="layout"',
    'class="d-d-flex d-fw-wrap" :style=layout',
    'class="d-d-flex d-fw-wrap" :class="{ \'d-ff-row-nowrap\': compact }"',
    'class="d-d-flex d-fw-wrap" :class="layoutClass"',
    'class="d-d-flex d-fw-wrap" :class="[size, layout]"',
    'class="d-d-flex d-fw-wrap" :class="`d-ff-${flow}`"',
  ].map(attrs => [`<div ${attrs}>a</div>`, '10.19.0']);
  cases.push(
    ['<div class="d-d-flex {% if narrow %} d-fw-wrap {% endif %}">a</div>', '10.19.0', 'page.html'],
    ['<div class="d-d-flex d-fw-wrap">a</div>', '9.190.0'],
    ['<div class="d-d-flex d-fw-wrap">a</div>', undefined],
  );
  for (const [template, version, file] of cases) {
    const { output, result } = migrate(template, version, file);
    assert.match(result, /<dt-stack direction="row" class="[^"]*d-fw-wrap/, template);
    assert.doesNotMatch(output, suggestion, `${template} on ${version}`);
  }
});
