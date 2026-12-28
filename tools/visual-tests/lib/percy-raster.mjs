import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspectSfnt } from './percy-sfnt.mjs';

export const rasterStories = Object.freeze([
  'components-badge--default',
  'components-codeblock--default',
  'components-text--variants',
  'components-root-layout--sticky-header',
]);
const policies = {
  control: null,
  none: { hinting: 'False', hintstyle: '0', autohint: 'False' },
  slight: { hinting: 'True', hintstyle: '1', autohint: 'False' },
  full: { hinting: 'True', hintstyle: '3', autohint: 'False' },
  autohint: { hinting: 'True', hintstyle: '1', autohint: 'True' },
};
export const rasterProfiles = Object.freeze(
  Object.fromEntries(
    Object.keys(policies).map((policy) => [
      'raster-' + policy,
      {
        execution: 'docker',
        browserVersion: '156.0.8078.80',
        args: ['--disable-lcd-text'],
        batch: 'font-raster',
        rasterMode: 'raster-' + policy,
        stories: rasterStories,
      },
    ]),
  ),
);
export const rasterFontHashes = Object.freeze({
  'Liberation Mono':
    '395fa5ab8d40c8eba390ced528744ea75a7f69aabf3e68b6f925ca0e39a27370',
  'Liberation Sans':
    '4659bc0c58c5028dd488ec928d41d9265db43d9b669fc14ca8b0832daca7b144',
  'Liberation Sans:style=Bold':
    '3973aa5054fb467dd5627245d3dc82e37bf16fe075756156a570455871351582',
});
export const isRasterMode = (mode) => Object.hasOwn(rasterProfiles, mode);
export function rasterPreset(mode) {
  assert.ok(isRasterMode(mode), 'Unknown raster control');
  if (mode === 'raster-control') return undefined;
  return readFileSync(
    new URL('../font-config/' + mode + '.conf', import.meta.url),
    'utf8',
  );
}
export function rasterInspectionScript(fonts) {
  const selected = fonts.filter((font) =>
    Object.hasOwn(rasterFontHashes, font.query),
  );
  assert.equal(selected.length, 3, 'Missing raster font identities');
  return `
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const files=${JSON.stringify(selected)}.map(font=>{
 const bytes=fs.readFileSync(font.file);
 try{return {...font,sha256:hash(bytes),...(${inspectSfnt.toString()})(bytes,hash)};}
 catch(error){throw new Error('Raster font inspection failed: '+font.query+' '+error.message);}
});
const queries=[12,16,26].flatMap(size=>['Liberation Sans:pixelsize='+size,'Liberation Sans:style=Bold:pixelsize='+size]);
const settings=queries.map(query=>{
 const result=cp.spawnSync('fc-match',['-f','%{family}\\n%{style}\\n%{file}\\n%{antialias}\\n%{hinting}\\n%{hintstyle}\\n%{autohint}\\n%{pixelsize}',query],{encoding:'utf8',timeout:10000});
 if(result.error||result.status!==0)throw new Error('Raster fc-match failed: '+query+' '+(result.stderr||result.error?.message||''));
 const [family,style,file,antialias,hinting,hintstyle,autohint,pixelsize]=result.stdout.trimEnd().split('\\n');
 return {query,family,style,file,antialias,hinting,hintstyle,autohint,pixelsize};
});
const packages=cp.spawnSync('dpkg-query',['--show','--showformat=\${Package}\\t\${Version}\\n','fontconfig','libfreetype6','libharfbuzz0b','fonts-liberation'],{encoding:'utf8',timeout:10000});
console.log(JSON.stringify({files,settings,packages:{status:packages.status,stdout:packages.stdout??'',stderr:packages.stderr??'',error:packages.error?.message}}));`;
}
export function assertRasterAudit(audit, mode) {
  assert.ok(isRasterMode(mode), 'Unknown raster control');
  assert.equal(audit.files.length, 3);
  assert.deepEqual(
    audit.files.map((font) => font.query).sort(),
    Object.keys(rasterFontHashes).sort(),
  );
  for (const font of audit.files) {
    assert.equal(
      font.sha256,
      rasterFontHashes[font.query],
      'Raster control changed audited font bytes',
    );
    assert.ok(font.versionStrings.length, 'Missing font version');
    for (const tag of ['head', 'name', 'cmap', 'glyf', 'hmtx'])
      assert.match(
        font.tables[tag] ?? '',
        /^[a-f0-9]{64}$/,
        'Missing raster font table: ' + tag,
      );
  }
  const queries = [12, 16, 26].flatMap((size) => [
    'Liberation Sans:pixelsize=' + size,
    'Liberation Sans:style=Bold:pixelsize=' + size,
  ]);
  assert.deepEqual(
    audit.settings.map((row) => row.query),
    queries,
  );
  const policy = policies[mode.slice('raster-'.length)];
  for (const row of audit.settings) {
    const identity = audit.files.find(
      (font) =>
        font.query ===
        (row.query.includes('style=Bold')
          ? 'Liberation Sans:style=Bold'
          : 'Liberation Sans'),
    );
    assert.equal(row.family, 'Liberation Sans');
    assert.equal(
      row.file,
      identity.file,
      'Raster settings selected a different font',
    );
    assert.equal(
      Number(row.pixelsize),
      Number(row.query.split('pixelsize=')[1]),
    );
    assert.equal(row.antialias, 'True', 'Raster controls require antialiasing');
    if (policy) {
      for (const [key, value] of Object.entries(policy))
        assert.equal(row[key], value, 'Ignored raster property: ' + key);
    }
  }
}
export function assertRasterPair(control, variant) {
  assert.equal(control.mode, 'raster-control');
  assert.ok(isRasterMode(variant.mode));
  assert.deepEqual(
    variant.fonts,
    control.fonts,
    'Raster controls changed font identities',
  );
  assert.deepEqual(
    variant.raster.files,
    control.raster.files,
    'Raster controls changed font table identities',
  );
}
export function assertRasterTypography(typography, profile, story) {
  if (!profile?.rasterMode) return;
  assert.ok(rasterStories.includes(story), 'Unexpected raster story');
  const expected =
    story === 'components-codeblock--default'
      ? 'Liberation Mono'
      : 'Liberation Sans';
  const fonts = typography.nodes
    .flatMap((node) => node.fonts ?? [])
    .filter((font) => font.glyphCount > 0);
  assert.ok(fonts.length, 'Missing raster glyph telemetry');
  assert.ok(
    fonts.every((font) => font.familyName === expected),
    'Unexpected raster glyph family',
  );
}
