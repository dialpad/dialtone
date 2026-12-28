import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  isRasterMode,
  rasterPreset,
  rasterInspectionScript,
  assertRasterAudit,
} from './percy-raster.mjs';

export const diagnosticFontconfigPath =
  '/home/pwuser/.percy-font-ab/fonts.conf';
const preset = readFileSync(
  new URL('../font-config/monospace-liberation.conf', import.meta.url),
  'utf8',
);
const writePreset = `const fs = require('node:fs'); fs.mkdirSync('/home/pwuser/.percy-font-ab', {recursive:true}); fs.writeFileSync('${diagnosticFontconfigPath}', fs.readFileSync(0));`;
const fontQueries = Object.freeze([
  'sans-serif',
  'monospace',
  'monospace:style=Bold',
  'Liberation Mono',
  'Liberation Sans',
  'Liberation Sans:style=Bold',
]);
const inspectFonts = `
const fs=require('node:fs'), crypto=require('node:crypto'), cp=require('node:child_process');
const queries=${JSON.stringify(fontQueries)};
const fonts=queries.map(query=>{
 const result=cp.spawnSync('fc-match',['-f','%{family}\\n%{style}\\n%{file}',query],{encoding:'utf8',timeout:10000});
 if(result.error||result.status!==0)throw new Error('fc-match failed: '+query+' '+(result.stderr||result.error));
 const [family,style,file]=result.stdout.trim().split('\\n');
 if(!/^\\/usr\\/(?:local\\/)?share\\/fonts\\/.*\\.(?:ttf|otf|ttc)$/i.test(file||''))throw new Error('Unexpected font file: '+file);
 return {query,family,style,file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')};
});
console.log(JSON.stringify({fontconfig:process.env.FONTCONFIG_FILE??null,fonts}));`;

export function prepareDiagnosticFontconfig(name, mode, run = spawnSync) {
  assert.match(name, /^percy-diagnostic-[a-f0-9-]+$/);
  assert.ok(
    ['default', 'monospace-liberation'].includes(mode) || isRasterMode(mode),
    'Unknown fontconfig control',
  );
  const execute = (script, input) => {
    const result = run(
      'docker',
      ['exec', '--interactive', name, 'node', '-e', script],
      {
        encoding: 'utf8',
        timeout: 30000,
        ...(input === undefined ? {} : { input }),
      },
    );
    if (result.error) throw result.error;
    assert.equal(
      result.status,
      0,
      result.stderr || 'Diagnostic fontconfig command failed',
    );
    return result.stdout;
  };
  const selectedPreset = selectPreset(mode);
  if (selectedPreset !== undefined) execute(writePreset, selectedPreset);
  const result = JSON.parse(execute(inspectFonts));
  assertFontSelection(result, mode, selectedPreset);
  const raster = inspectRasterControl(mode, execute, result.fonts);
  return {
    mode,
    ...(raster ? { raster } : {}),
    ...result,
    ...(selectedPreset !== undefined
      ? {
          presetSha256: createHash('sha256')
            .update(selectedPreset)
            .digest('hex'),
        }
      : {}),
  };
}

function selectPreset(mode) {
  if (mode === 'monospace-liberation') return preset;
  return isRasterMode(mode) ? rasterPreset(mode) : undefined;
}
function inspectRasterControl(mode, execute, fonts) {
  if (!isRasterMode(mode)) return undefined;
  const raster = JSON.parse(execute(rasterInspectionScript(fonts)));
  assertRasterAudit(raster, mode);
  return raster;
}
function assertFontSelection(result, mode, selectedPreset) {
  assert.equal(
    result.fontconfig,
    selectedPreset !== undefined ? diagnosticFontconfigPath : null,
    'Unexpected fontconfig environment',
  );
  assert.deepEqual(
    result.fonts.map((font) => font.query),
    fontQueries,
  );
  for (const font of result.fonts) assert.match(font.sha256, /^[a-f0-9]{64}$/);
  assertInstalledFontFamilies(result.fonts);
  if (mode === 'monospace-liberation')
    for (const font of result.fonts.filter((font) =>
      font.query.startsWith('monospace'),
    ))
      assert.equal(
        font.family,
        'Liberation Mono',
        'Fontconfig alias was not applied',
      );
}

function assertInstalledFontFamilies(fonts) {
  assert.equal(
    fonts.find((font) => font.query === 'Liberation Mono').family,
    'Liberation Mono',
    'Pinned monospace font is unavailable',
  );
  for (const font of fonts.filter((font) =>
    font.query.startsWith('Liberation Sans'),
  ))
    assert.equal(
      font.family,
      'Liberation Sans',
      'Diagnostic proportional font is unavailable',
    );
}

export function assertDiagnosticFontPair(control, alias) {
  assert.equal(control.mode, 'default');
  assert.equal(alias.mode, 'monospace-liberation');
  for (const query of [
    'sans-serif',
    'Liberation Mono',
    'Liberation Sans',
    'Liberation Sans:style=Bold',
  ]) {
    const before = control.fonts.find((font) => font.query === query);
    const after = alias.fonts.find((font) => font.query === query);
    assert.ok(before && after, 'Missing unchanged font control: ' + query);
    assert.deepEqual(
      after,
      before,
      'Font alias changed an unrelated font control: ' + query,
    );
  }
}
