import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import {
  diagnosticBatch,
  diagnosticSelection,
  fontAbRoot,
  diagnosticRoot,
  captureOutput,
  assertDiagnosticMonospace,
} from '../lib/percy-diagnostic.mjs';
import {
  assertDiagnosticFontPair,
  diagnosticFontconfigPath,
  prepareDiagnosticFontconfig,
} from '../lib/percy-fontconfig.mjs';
import { diagnosticDockerArgs } from '../lib/percy-diagnostic-server.mjs';

function queryFamily(query, mode, sansFamily) {
  if (query.startsWith('Liberation Sans')) return sansFamily;
  if (query === 'sans-serif') return 'DejaVu Sans';
  if (query.startsWith('monospace') && mode === 'default')
    return 'WenQuanYi Zen Hei Mono';
  return 'Liberation Mono';
}

// Execute the actual scripts sent to Docker, with only the OS/font commands stubbed.
function nativeCommands(
  mode,
  {
    family,
    file,
    status = 0,
    environment,
    sansFamily = 'Liberation Sans',
  } = {},
) {
  const calls = [],
    writes = new Map();
  const run = (command, args, options) => {
    calls.push({ command, args, options });
    assert.equal(command, 'docker');
    assert.deepEqual(args.slice(0, 6), [
      'exec',
      '--interactive',
      'percy-diagnostic-ab',
      'node',
      '-e',
      args[5],
    ]);
    let stdout = '';
    const fs = {
      mkdirSync: (directory) =>
        assert.equal(directory, '/home/pwuser/.percy-font-ab'),
      writeFileSync: (target, content) => writes.set(target, content),
      readFileSync: (target) =>
        target === 0 ? options.input : Buffer.from('installed font bytes'),
    };
    const cp = {
      spawnSync: (command, args) => {
        assert.equal(command, 'fc-match');
        assert.equal(args[0], '-f');
        assert.equal(args[1], '%{family}\n%{style}\n%{file}');
        const generic = args[2].startsWith('monospace');
        const resolved = queryFamily(args[2], mode, sansFamily);
        return {
          status,
          stderr: status ? 'font query failed' : '',
          stdout: [
            generic && family ? family : resolved,
            args[2].includes('Bold') ? 'Bold' : 'Regular',
            file ??
              '/usr/share/fonts/truetype/liberation2/LiberationMono-Regular.ttf',
          ].join('\n'),
        };
      },
    };
    try {
      runInNewContext(args[5], {
        require: (name) =>
          ({
            'node:fs': fs,
            'node:crypto': { createHash },
            'node:child_process': cp,
          })[name],
        process: {
          env:
            environment ??
            (mode === 'default'
              ? {}
              : { FONTCONFIG_FILE: diagnosticFontconfigPath }),
        },
        console: {
          log: (value) => {
            stdout += value;
          },
        },
      });
      return { status: 0, stdout };
    } catch (error) {
      return { status: 1, stderr: String(error) };
    }
  };
  return { run, calls, writes };
}

test('font A/B audits installed fonts and writes only the fixed alias preset to its container', () => {
  for (const mode of ['default', 'monospace-liberation']) {
    const fixture = nativeCommands(mode);
    const result = prepareDiagnosticFontconfig(
      'percy-diagnostic-ab',
      mode,
      fixture.run,
    );
    assert.equal(result.mode, mode);
    assert.equal(result.fonts.length, 6);
    assert.equal(result.fonts[4].family, 'Liberation Sans');
    assert.equal(result.fonts[5].style, 'Bold');
    assert.equal(result.fonts[2].style, 'Bold');
    assert.equal(fixture.calls.length, mode === 'default' ? 1 : 2);
    if (mode === 'default') assert.equal(fixture.writes.size, 0);
    else {
      const preset = fixture.writes.get(diagnosticFontconfigPath);
      assert.match(
        preset,
        /<include ignore_missing="no">\/etc\/fonts\/fonts.conf<\/include>/,
      );
      assert.match(preset, /Liberation Mono/);
      assert.equal(
        result.presetSha256,
        createHash('sha256').update(preset).digest('hex'),
      );
    }
  }
});

test('font audit fails closed on ignored aliases, wrong environment, unavailable commands and unexpected paths', () => {
  for (const [options, pattern] of [
    [{ family: 'WenQuanYi Zen Hei Mono' }, /alias was not applied/],
    [{ sansFamily: 'Fallback Font' }, /proportional font is unavailable/],
    [{ environment: {} }, /Unexpected fontconfig environment/],
    [{ status: 1 }, /fc-match failed/],
    [{ file: '/tmp/unreviewed-font.ttf' }, /Unexpected font file/],
  ]) {
    const fixture = nativeCommands('monospace-liberation', options);
    assert.throws(
      () =>
        prepareDiagnosticFontconfig(
          'percy-diagnostic-ab',
          'monospace-liberation',
          fixture.run,
        ),
      pattern,
    );
  }
  assert.throws(
    () => prepareDiagnosticFontconfig('arbitrary', 'default'),
    /match/,
  );
  assert.throws(
    () => prepareDiagnosticFontconfig('percy-diagnostic-ab', 'custom'),
    /Unknown/,
  );
});

test('only the fixed monospace control adds a font environment to the isolated Docker server', () => {
  const base = {
    version: '1.64.1',
    image: 'mcr.microsoft.com/playwright:v1.64.1-noble',
    name: 'percy-diagnostic-ab',
    port: 12345,
    endpointPath: '/ab',
  };
  const original = diagnosticDockerArgs(base);
  assert.deepEqual(
    diagnosticDockerArgs({ ...base, fontconfig: 'default' }),
    original,
  );
  assert.ok(!original.includes('--env'));
  const alias = diagnosticDockerArgs({
    ...base,
    fontconfig: 'monospace-liberation',
  });
  const index = alias.indexOf('--env');
  assert.equal(alias[index + 1], 'FONTCONFIG_FILE=' + diagnosticFontconfigPath);
  alias.splice(index, 2);
  assert.deepEqual(alias, original);
  assert.throws(
    () => diagnosticDockerArgs({ ...base, fontconfig: '/tmp/custom.conf' }),
    /Unknown/,
  );
});

test('an unknown diagnostic batch is refused by the runner before native setup or output cleanup', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/run-percy-diagnostic.mjs', '--list'],
    {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, PERCY_DIAGNOSTIC_BATCH: 'arbitrary' },
      encoding: 'utf8',
    },
  );
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unknown diagnostic batch/);
});

test('font A/B is an opt-in 42-case factorial and separate modal focus pair', () => {
  const batch = diagnosticBatch('font-ab');
  assert.equal(batch.root, fontAbRoot);
  assert.notEqual(batch.root, diagnosticRoot);
  assert.equal(Object.keys(batch.profiles).length, 6);
  assert.equal(
    Object.keys(batch.profiles).flatMap(diagnosticSelection).length,
    42,
  );
  assert.deepEqual(
    Object.values(batch.profiles).map((profile) => Boolean(profile.monospace)),
    [false, false, true, true, false, false],
  );
  for (const [name, profile] of Object.entries(batch.profiles)) {
    assert.equal(profile.execution, 'docker');
    assert.ok(
      captureOutput(name).startsWith(
        path.join(fontAbRoot, 'profiles') + path.sep,
      ),
    );
    assert.ok(profile.args.includes('--disable-lcd-text'));
  }
  assert.deepEqual(diagnosticSelection('modal-focused'), [
    'components-modal--default',
  ]);
  assert.deepEqual(diagnosticSelection('modal-blurred'), [
    'components-modal--default',
  ]);
  assert.throws(
    () => diagnosticBatch('../profiles'),
    /Unknown diagnostic batch/,
  );
  assert.throws(() => diagnosticSelection('arbitrary'), /Unknown/);
});

test('monospace controls audit real generic code and kbd glyphs while leaving other profiles alone', () => {
  const node = {
    role: 'kbd',
    text: 'Arrow keys',
    fontFamily: 'monospace',
    fonts: [{ familyName: 'Liberation Mono', glyphCount: 10 }],
  };
  assert.doesNotThrow(() =>
    assertDiagnosticMonospace({ nodes: [node] }, 'ab-monospace'),
  );
  assert.throws(
    () =>
      assertDiagnosticMonospace(
        {
          nodes: [
            {
              ...node,
              fonts: [{ familyName: 'WenQuanYi Zen Hei Mono', glyphCount: 10 }],
            },
          ],
        },
        'ab-monospace',
      ),
    /did not resolve/,
  );
  assert.throws(
    () =>
      assertDiagnosticMonospace({ nodes: [{ ...node, fonts: [] }] }, 'ab-both'),
    /Missing/,
  );
  assert.doesNotThrow(() =>
    assertDiagnosticMonospace(
      { nodes: [{ ...node, fonts: [] }] },
      'ab-control',
    ),
  );
});

test('the alias container must retain identical unrelated font controls', () => {
  const control = prepareDiagnosticFontconfig(
    'percy-diagnostic-ab',
    'default',
    nativeCommands('default').run,
  );
  const alias = prepareDiagnosticFontconfig(
    'percy-diagnostic-ab',
    'monospace-liberation',
    nativeCommands('monospace-liberation').run,
  );
  assert.doesNotThrow(() => assertDiagnosticFontPair(control, alias));
  for (const query of [
    'sans-serif',
    'Liberation Mono',
    'Liberation Sans',
    'Liberation Sans:style=Bold',
  ]) {
    const changed = structuredClone(alias);
    changed.fonts.find((font) => font.query === query).sha256 = 'f'.repeat(64);
    assert.throws(
      () => assertDiagnosticFontPair(control, changed),
      /unrelated font control/,
    );
  }
});
