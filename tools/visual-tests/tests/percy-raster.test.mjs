import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import {
  rasterProfiles,
  rasterFontHashes,
  rasterPreset,
  rasterInspectionScript,
  assertRasterAudit,
  assertRasterPair,
} from '../lib/percy-raster.mjs';
import {
  prepareDiagnosticFontconfig,
  diagnosticFontconfigPath,
} from '../lib/percy-fontconfig.mjs';
import { diagnosticDockerArgs } from '../lib/percy-diagnostic-server.mjs';
import { fontFixture } from './helpers/sfnt.mjs';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
function fixture(mode = 'raster-control') {
  const family = (query) =>
    query === 'sans-serif'
      ? 'WenQuanYi Zen Hei'
      : query.startsWith('monospace')
        ? 'WenQuanYi Zen Hei Mono'
        : query.split(':')[0];
  const fonts = [
    'sans-serif',
    'monospace',
    'monospace:style=Bold',
    ...Object.keys(rasterFontHashes),
  ].map((query) => ({
    query,
    family: family(query),
    style: query.includes('Bold') ? 'Bold' : 'Regular',
    file:
      '/usr/share/fonts/truetype/liberation/' +
      query.replaceAll(' ', '').replace(':style=Bold', '-Bold') +
      '.ttf',
    sha256: rasterFontHashes[query] ?? 'd'.repeat(64),
  }));
  const files = fonts
    .filter((f) => Object.hasOwn(rasterFontHashes, f.query))
    .map((f) => ({
      ...f,
      versionStrings: ['Version fixture'],
      tables: Object.fromEntries(
        ['head', 'name', 'cmap', 'glyf', 'hmtx'].map((tag) => [
          tag,
          'a'.repeat(64),
        ]),
      ),
    }));
  const policy = {
    control: { hinting: 'True', hintstyle: '1', autohint: 'False' },
    none: { hinting: 'False', hintstyle: '0', autohint: 'False' },
    slight: { hinting: 'True', hintstyle: '1', autohint: 'False' },
    full: { hinting: 'True', hintstyle: '3', autohint: 'False' },
    autohint: { hinting: 'True', hintstyle: '1', autohint: 'True' },
  }[mode.slice(7)];
  const settings = [12, 16, 26].flatMap((size) =>
    ['Liberation Sans', 'Liberation Sans:style=Bold'].map((query) => ({
      query: query + ':pixelsize=' + size,
      family: 'Liberation Sans',
      file: files.find((f) => f.query === query).file,
      style: query.includes('Bold') ? 'Bold' : 'Regular',
      antialias: 'True',
      ...policy,
      pixelsize: String(size),
    })),
  );
  return {
    mode,
    fonts,
    raster: {
      files,
      settings,
      packages: { status: 0, stdout: 'fontconfig\tfixture', stderr: '' },
    },
  };
}
test('fixed presets change Sans raster properties only and leave control unconfigured', () => {
  assert.equal(rasterPreset('raster-control'), undefined);
  for (const mode of Object.keys(rasterProfiles).slice(1)) {
    const preset = rasterPreset(mode);
    assert.match(preset, /<match target="font">/);
    assert.match(preset, /<string>Liberation Sans<\/string>/);
    assert.doesNotMatch(preset, /<dir>|name="file"|name="family" mode=/);
    assert.match(preset, /<bool>true<\/bool>/);
    const requested = fixture(mode).raster.settings[0];
    for (const key of ['hinting', 'autohint'])
      assert.ok(
        preset.includes(
          `<edit name="${key}" mode="assign"><bool>${requested[key].toLowerCase()}</bool></edit>`,
        ),
      );
    const style = { 0: 'hintnone', 1: 'hintslight', 3: 'hintfull' }[
      requested.hintstyle
    ];
    assert.ok(
      preset.includes(
        `<edit name="hintstyle" mode="assign"><const>${style}</const></edit>`,
      ),
    );
  }
});
test('raster validators reject changed binaries, ignored policies, missing settings and changed font identity', () => {
  for (const mode of Object.keys(rasterProfiles))
    assert.doesNotThrow(() => assertRasterAudit(fixture(mode).raster, mode));
  const mutations = [
    (x) => (x.files[0].sha256 = 'e'.repeat(64)),
    (x) => (x.files[1].tables.glyf = ''),
    (x) => x.settings.pop(),
    (x) => (x.settings[0].hintstyle = '3'),
    (x) => (x.settings[0].file = '/different.ttf'),
    (x) => (x.settings[0].pixelsize = '99'),
  ];
  for (const mutate of mutations) {
    const x = fixture('raster-none').raster;
    mutate(x);
    assert.throws(() => assertRasterAudit(x, 'raster-none'));
  }
  const disabledAA = fixture().raster;
  disabledAA.settings[0].antialias = 'False';
  assert.throws(
    () => assertRasterAudit(disabledAA, 'raster-control'),
    /require antialiasing/,
  );
  const control = fixture();
  const variant = fixture('raster-full');
  assert.doesNotThrow(() => assertRasterPair(control, variant));
  variant.raster.files[1].tables.glyf = 'b'.repeat(64);
  assert.throws(() => assertRasterPair(control, variant), /table identities/);
});
test('actual container inspection script records real table hashes and requested-size settings', () => {
  const f = fixture('raster-slight'),
    bytes = fontFixture();
  let output;
  runInNewContext(rasterInspectionScript(f.fonts), {
    Buffer,
    TextDecoder,
    require: (name) =>
      ({
        'node:fs': { readFileSync: () => bytes },
        'node:crypto': { createHash },
        'node:child_process': {
          spawnSync: (command, args) => {
            if (command === 'dpkg-query') {
              assert.equal(args[1], '--showformat=${Package}\t${Version}\n');
              return { status: 0, stdout: 'fontconfig\tfixture', stderr: '' };
            }
            assert.equal(command, 'fc-match');
            const row = f.raster.settings.find((row) => row.query === args[2]);
            return {
              status: 0,
              stdout: [
                'Liberation Sans',
                row.style,
                row.file,
                'True',
                'True',
                '1',
                'False',
                row.pixelsize,
              ].join('\n'),
            };
          },
        },
      })[name],
    console: { log: (value) => (output = JSON.parse(value)) },
  });
  assert.equal(output.files[0].sha256, hash(bytes));
  assert.deepEqual(output.files[0].versionStrings, ['Version fixture']);
  assert.equal(output.files[0].tables.glyf, hash(Buffer.from([2, 3])));
  assert.equal(output.settings.length, 6);
});
test('fontconfig preparation and Docker environment stay fixed and isolated for every raster mode', () => {
  for (const mode of Object.keys(rasterProfiles)) {
    const f = fixture(mode),
      calls = [];
    const run = (command, args, options) => {
      assert.equal(command, 'docker');
      calls.push({ args, options });
      const script = args.at(-1);
      if (options.input !== undefined) {
        assert.equal(options.input, rasterPreset(mode));
        return { status: 0, stdout: '' };
      }
      return {
        status: 0,
        stdout: JSON.stringify(
          script.includes('const settings=')
            ? f.raster
            : {
                fontconfig:
                  mode === 'raster-control' ? null : diagnosticFontconfigPath,
                fonts: f.fonts,
              },
        ),
      };
    };
    const prepared = prepareDiagnosticFontconfig(
      'percy-diagnostic-ab',
      mode,
      run,
    );
    assert.equal(prepared.mode, mode);
    assert.equal(calls.length, mode === 'raster-control' ? 2 : 3);
    const args = diagnosticDockerArgs({
      version: '1.64.1',
      image: 'mcr.microsoft.com/playwright:v1.64.1-noble',
      name: 'percy-diagnostic-ab',
      port: 12345,
      endpointPath: '/ab',
      fontconfig: mode,
    });
    assert.equal(args.includes('--env'), mode !== 'raster-control');
    if (mode !== 'raster-control')
      assert.equal(
        args[args.indexOf('--env') + 1],
        'FONTCONFIG_FILE=' + diagnosticFontconfigPath,
      );
  }
});
