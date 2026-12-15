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

it('turns d-fw-wrap into the wrap prop when the installed DtStack has it', () => {
  const { result } = migrate('<div class="d-d-flex d-fw-wrap d-ff-mono" title=\'Use :style="x" to wrap\'>a</div>', '10.6.0');
  assert.match(result, /<dt-stack direction="row" wrap class="d-ff-mono" title='Use :style="x" to wrap'>a<\/dt-stack>/);
});

it('keeps flex-wrap classes the boolean prop cannot express, and font-weight classes', () => {
  for (const cls of ['d-fw-wrap-reverse', 'd-fw-nowrap', 'd-fw-bold']) {
    const { result } = migrate(`<div class="d-d-flex d-fw-wrap ${cls}">a</div>`, '10.19.0');
    assert.match(result, new RegExp(`<dt-stack direction="row" wrap class="${cls}">a</dt-stack>`), cls);
  }
});

it('keeps d-fw-wrap where another flex-wrap value or a spread could win over the prop', () => {
  for (const attrs of [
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
  ]) {
    const { output, result } = migrate(`<div ${attrs}>a</div>`, '10.19.0');
    assert.match(result, /<dt-stack direction="row" class="[^"]*d-fw-wrap[^"]*"/, attrs);
    assert.match(output, /Kept d-fw-wrap: /, attrs);
  }
  const { output: html, result: page } = migrate('<div class="d-d-flex {% if narrow %} d-fw-wrap {% endif %}">a</div>', '10.19.0', 'page.html');
  assert.match(page, /d-fw-wrap/);
  assert.match(html, /Kept d-fw-wrap: .*template syntax/);
  const { output } = migrate('<div class="d-d-flex d-fw-wrap" v-bind="attrs">a</div>', '9.190.0');
  assert.match(output, /Kept d-fw-wrap: @dialpad\/dialtone 9\.190\.0 has no DtStack wrap prop/, 'version comes first');
});

it('keeps d-fw-wrap and says why when the installed DtStack has no wrap prop', () => {
  for (const version of ['9.190.0', undefined]) {
    const { output, result } = migrate('<div class="d-d-flex d-fw-wrap">a</div>', version);
    assert.match(result, /<dt-stack direction="row" class="d-fw-wrap">a<\/dt-stack>/, version);
    assert.match(output, /Kept d-fw-wrap: .*(9\.190\.0|no package\.json)/, version);
  }
});
